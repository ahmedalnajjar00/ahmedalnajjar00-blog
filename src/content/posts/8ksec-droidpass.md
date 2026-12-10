---
title: "DroidPass - 8kSec (Static Reverse Engineering of a Flutter Vault)"
published: 2026-08-07
description: "A full walkthrough of the 8kSec DroidPass challenge: recovering a Flutter password manager's hardcoded encryption key by statically reversing its Dart AOT binary - reconstructing a 27-byte array, undoing a slice-and-reverse trick, deriving the AES key/IV, and decrypting the vault."
image: "/img/certs/8ksec/droidpass.jpg"
tags: [android, 8ksec, mobile-hacking-lab, flutter, dart-aot, blutter, reverse-engineering, hardcoded-key, aes]
category: "mobile"
draft: false
---

## The challenge

DroidPass is another password manager, but this one is a **Flutter** app, and the challenge is pure **static reverse engineering**: find and extract the exact base encryption key used to protect the vault - with **no runtime instrumentation, no hooking, and no automated secret-extraction tools**. Just us, a disassembler, and patience. The target package is `com.eightksec.droidpass`.

Tools: **jadx-gui** to confirm it is a Flutter app, **blutter** to disassemble the Dart AOT binary, and **Python** to reassemble the key and verify it.

## Why jadx-gui is only the first step

Open the APK in **jadx-gui** and you quickly see the problem - and the plan. A Flutter app compiles its real logic (not just the UI, but the business logic too) ahead-of-time into native ARM64 and ships it as `lib/arm64-v8a/libapp.so`. jadx-gui shows you the Android shell and the Flutter plugin glue, but the `EncryptionService` we care about is inside that `.so`. So jadx-gui tells us *where* to look; it cannot read the logic for us.

## Disassembling the Dart AOT binary

The right tool for a Dart AOT blob is **blutter**, which turns `libapp.so` into per-class `.dart` listings - a human-readable approximation of the original control flow, written as comments over the real ARM64 instructions. Running it produces, among others, an `encryption_service.dart` listing. It is not real Dart source; it is an annotated disassembly named after the class it represents, which is exactly what we want for tracing the key.

## Finding the key construction

Searching the `EncryptionService` disassembly for anything that looks like key material, one function stands out because of a very distinctive pattern - **27 consecutive blocks**, each writing one integer into a freshly allocated array:

```asm
r16 = 130   ; StoreField r0->field_f
r16 = 228   ; StoreField r0->field_13
r16 = 186   ; StoreField r0->field_17
...         ; 27 values in total
```

Reading the small integer in front of each `StoreField` gives us the 27 values. There is one trap to watch for: Dart stores small integers (Smis) internally as `value << 1`, so before treating a stored field as a byte we have to check whether the disassembler already printed the logical value or the raw tagged one. Cross-checking a handful of them against printable ASCII (letters, digits, symbols you would expect in a "secret" string) confirms they are already in logical form - no `>>1` needed, the values are the bytes.

## Undoing the slice-and-reverse trick

If you just read the 27 bytes left to right you get nonsense, because the developer scrambled them. Right after the values are stored, the disassembly shows the array being sliced three times with `sublist()`, and each slice is either reversed (`ReversedListIterable` → `createFromCharCodes`) or built directly. Tracing the `sublist()` bounds gives the three segments:

| Slice | Range | Reversed? |
|---|---|---|
| 1 | 0 - 17 | yes |
| 2 | 9 - 17 | no |
| 3 | 18 - 26 | yes |

Decoding each slice to ASCII and applying the indicated reversal before concatenating produces the real key:

```text
Ar]gd_aAAQUperQecretKey523!
```

The deliberately misspelled `Qecret…523!` - mixed case, punctuation, a version-like suffix - has exactly the shape of a human-authored "secret," which is a good sign the reconstruction is right rather than a decoding artifact.

## From key string to AES key and IV

Continuing through `EncryptionService`, the recovered string is run through SHA-256 to produce the **AES key**, and `SHA-256(key + "IV_SALT")` (truncated to 16 bytes) produces the **IV** - the classic "derive key/IV from a passphrase by hashing" anti-pattern. The cipher setup and padding routine confirm **AES-256-CBC with PKCS7**, which also matches the stored format: Base64 whose decoded length is always a multiple of 16.

## Verifying against the real database

To be sure this is correct and not merely plausible, we test the derived key and IV against actual ciphertext from the app's own database - `app_flutter/DroidPass.db`, `passwords` table, where `service` and `password` are stored as Base64 AES-CBC:

```python
import base64, hashlib
from Crypto.Cipher import AES
from Crypto.Util.Padding import unpad

key_str = "Ar]gd_aAAQUperQecretKey523!"
key = hashlib.sha256(key_str.encode()).digest()                 # AES-256 key
iv  = hashlib.sha256((key_str + "IV_SALT").encode()).digest()[:16]  # IV

ct = base64.b64decode(ROW_FROM_DROIDPASS_DB)   # a service/password value
pt = unpad(AES.new(key, AES.MODE_CBC, iv).decrypt(ct), 16)
print(pt.decode())        # valid, readable plaintext
```

Decryption returns clean plaintext for both fields - conclusive proof that the key, the derivation, and the cipher parameters are exactly right.

## Mitigations

- **Do not ship a key in the binary.** The array-split and reversal only raise the effort slightly; a determined analyst recovers it anyway.
- **Derive keys from the Android Keystore** (hardware-backed and non-exportable), tied to user authentication.
- **If a passphrase must be used, make it user-supplied** and run it through a real KDF (Argon2 / PBKDF2) with a random, stored salt - never a fixed string hashed once.
