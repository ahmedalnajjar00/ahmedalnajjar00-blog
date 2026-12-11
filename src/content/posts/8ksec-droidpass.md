---
title: "DroidPass - 8kSec (Static Reverse Engineering of a Flutter Vault)"
published: 2026-08-07
description: "A full walkthrough of the 8kSec DroidPass challenge: recovering a Flutter password manager's hardcoded encryption key by statically reversing its Dart AOT binary - reconstructing a 27-byte array, undoing a slice-and-reverse trick, deriving the AES key/IV, and decrypting the vault."
image: "/img/certs/8ksec/droidpass.jpg"
tags: [android, 8ksec, mobile-hacking-lab, flutter, dart-aot, blutter, reverse-engineering, hardcoded-key, aes]
category: "mobile"
chain: ["Flutter libapp.so", "blutter disassembly", "27-byte array (slice + reverse)", "key Ar]gd_aAAQUperQecretKey523!", "SHA-256 key/IV → decrypt DroidPass.db"]
draft: false
---

## The challenge

DroidPass is another password manager, but this one is a **Flutter** app, and the challenge is pure **static reverse engineering**: find and extract the exact base encryption key used to protect the vault - with **no runtime instrumentation, no hooking, and no automated secret-extraction tools**. Just us, a disassembler, and patience. The target package is `com.eightksec.droidpass`.

Tools: **jadx-gui** to confirm it is a Flutter app, **blutter** to disassemble the Dart AOT binary, and **Python** to reassemble the key and verify it.

## Why jadx-gui is only the first step

Open the APK in **jadx-gui** and the problem - and the plan - become clear. A Flutter app compiles its real logic (not just the UI, but the business logic too) ahead-of-time into native ARM64 and ships it as `lib/arm64-v8a/libapp.so`. jadx-gui shows the Android shell and the Flutter plugin glue, but the `EncryptionService` we care about is inside that `.so`. So jadx-gui tells us *where* to look; it cannot read the logic for us.

## Disassembling the Dart AOT binary

The right tool for a Dart AOT blob is **blutter**, which turns `libapp.so` into per-class `.dart` listings - a human-readable approximation of the original control flow, written as comments over the real ARM64 instructions:

```bash
# blutter <path-to-extracted-apk>/lib/arm64-v8a  droidpass_out
unzip -o DroidPass.apk -d droidpass_apk
python3 blutter.py droidpass_apk/lib/arm64-v8a droidpass_out
```

Among the output is `encryption_service.dart`. It is not real Dart source; it is an annotated disassembly named after the class it represents - which is exactly what we want for tracing the key.

## Finding the key construction

Searching the `EncryptionService` disassembly for anything that looks like key material, one function stands out because of a very distinctive pattern - **27 consecutive blocks**, each writing one integer into a freshly allocated array (`AllocateArray` with `TypeArguments: <int>` right before the run):

```asm
r16 = 130   ; StoreField r0->field_f
r16 = 228   ; StoreField r0->field_13
r16 = 186   ; StoreField r0->field_17
...         ; 27 values in total
```

Twenty-seven single-byte stores in a row is the signature of a **hardcoded byte array built one element at a time** - a classic (and weak) way to keep a secret out of the binary's string table. Reading the small integer in front of each `StoreField` gives us the 27 values.

There is one trap: Dart stores small integers (Smis) internally as `value << 1`. Before treating a stored field as a byte we have to check whether the disassembler printed the logical value or the raw tagged one. Cross-checking a handful against printable ASCII (`65 = 'A'`, `103 = 'g'`, `100 = 'd'`, `95 = '_'`, `97 = 'a'`) confirms they are already in logical form - no `>>1` needed, the values are the bytes.

## Undoing the slice-and-reverse trick

If you read the 27 bytes left to right you get nonsense, because the developer scrambled them. Right after the values are stored, the disassembly shows the array converted to a `GrowableArray` and sliced three times with `sublist()`, each slice either reversed (`ReversedListIterable` → `createFromCharCodes`) or built directly. Tracing the `sublist()` bounds gives the three segments:

| Slice | Range | Reversed? |
|---|---|---|
| 1 | 0–17 | yes |
| 2 | 9–17 | no |
| 3 | 18–26 | yes |

Decoding each slice to ASCII and applying the indicated reversal before concatenating produces the real key:

```text
Ar]gd_aAAQUperQecretKey523!
```

The deliberately misspelled `Qecret…523!` - mixed case, punctuation, a version-like suffix - has exactly the shape of a human-authored "secret," a good sign the reconstruction is right rather than a decoding artifact.

## From key string to AES key and IV

Continuing through `EncryptionService`, the recovered string is run through SHA-256 to produce the **AES key**, and `SHA-256(key + "IV_SALT")` (truncated to 16 bytes) produces the **IV** - the classic "derive key/IV from a passphrase by hashing" anti-pattern. The cipher setup and padding routine confirm **AES-256-CBC with PKCS7**, matching the stored format (Base64 whose decoded length is always a multiple of 16):

```python
import hashlib
key_str = "Ar]gd_aAAQUperQecretKey523!"
key = hashlib.sha256(key_str.encode()).digest()                    # AES-256 key, 32 bytes
iv  = hashlib.sha256((key_str + "IV_SALT").encode()).digest()[:16] # IV, first 16 bytes
```

## Verifying against the real database

To be sure this is correct and not merely plausible, we test the derived key and IV against actual ciphertext from the app's own database - `app_flutter/DroidPass.db`, `passwords` table, where `service` and `password` are stored as Base64 AES-CBC. The PoC reads the DB straight off the device and decrypts every row:

```python
import base64, hashlib, sqlite3, sys
from Crypto.Cipher import AES
from Crypto.Util.Padding import unpad

key_str = "Ar]gd_aAAQUperQecretKey523!"
key = hashlib.sha256(key_str.encode()).digest()
iv  = hashlib.sha256((key_str + "IV_SALT").encode()).digest()[:16]

def dec(b64):
    ct = base64.b64decode(b64)
    return unpad(AES.new(key, AES.MODE_CBC, iv).decrypt(ct), 16).decode()

db = sqlite3.connect(sys.argv[1])            # DroidPass.db pulled from the device
for service, password in db.execute("SELECT service, password FROM passwords"):
    print(dec(service), "->", dec(password)) # clean, readable plaintext
```

```bash
adb pull /data/data/com.eightksec.droidpass/app_flutter/DroidPass.db
python3 droidpass_poc.py DroidPass.db
```

Decryption returns clean plaintext for both fields on every row - conclusive proof that the key, the derivation, and the cipher parameters are exactly right.

## Mitigations

- **Do not ship a key in the binary.** The array-split and reversal only raise the effort slightly; a determined analyst recovers it anyway.
- **Derive keys from the Android Keystore** (hardware-backed, non-exportable), tied to user authentication.
- **If a passphrase must be used, make it user-supplied** and run it through a real KDF (Argon2 / PBKDF2) with a random, stored salt - never a fixed string hashed once, and never a fixed `"IV_SALT"` producing a predictable IV.
