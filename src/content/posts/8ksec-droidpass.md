---
title: "DroidPass — 8kSec (Flutter AOT static key extraction)"
published: 2026-08-07
description: "Static-only reversing of a Flutter app's Dart AOT binary (libapp.so) with blutter to reconstruct the hardcoded encryption key from a 27-integer array, derive the AES key/IV, and decrypt the vault DB."
tags: [android, 8ksec, mobile-hacking-lab, flutter, dart-aot, blutter, reverse-engineering, hardcoded-key, aes]
category: "mobile"
draft: false
---

> [!NOTE]
> **8kSec Battlegrounds: Android** · *DroidPass — Secure Password Management* · `com.eightksec.droidpass`. **Static analysis only** — no hooking, no dynamic tools. Goal: extract the exact base encryption key.
> **Tools:** blutter (Dart AOT disassembler) · jadx · Python.

## 1. Target

DroidPass is a **Flutter** app, so the real logic is compiled ahead-of-time into native ARM64 inside `lib/arm64-v8a/libapp.so` — `jadx` only shows the plugin glue. The encryption lives in an `EncryptionService` Dart class.

## 2. Disassemble the AOT binary

`blutter` converts `libapp.so` into per-class `.dart` disassembly artifacts (human-readable control flow as comments over the real ARM64). The `encryption_service.dart` listing is where the key is built.

## 3. The key-construction function

The key stands out as **27 consecutive blocks** writing one integer each into a freshly allocated array:

```asm
r16 = 130   ; StoreField r0->field_f
r16 = 228   ; StoreField r0->field_13
r16 = 186   ; StoreField r0->field_17
...         ; 27 values total
```

> [!TIP]
> Dart represents small integers (Smis) internally as `value << 1`. Check whether the disassembler already untagged them before treating a stored field as a byte. Here, cross-checking printable values confirmed they were already logical — no `>>1` needed.

## 4. The reversal trick

After the 27 values are stored, the array is sliced with `sublist()` three times and each slice is either reversed (`ReversedListIterable` → `createFromCharCodes`) or built directly:

| Slice | Range | Reversed? |
|---|---|---|
| 1 | 0–17 | yes |
| 2 | 9–17 | no |
| 3 | 18–26 | yes |

Decoding each slice to ASCII and applying the indicated reversal before concatenation yields the real key:

```text
Ar]gd_aAAQUperQecretKey523!
```

The deliberately-misspelled "Qecret…523!" shape is a strong signal the reconstruction is correct, not a decoding artifact.

## 5. Key/IV derivation & cipher

Continuing through `EncryptionService`: the string is SHA-256-hashed for the **AES key**, and `SHA-256(key + "IV_SALT")[:16]` gives the **IV** — classic "derive key/IV from a passphrase" anti-pattern. Cipher: **AES-256-CBC + PKCS7** (ciphertext is Base64, length a multiple of 16).

## 6. Validation

Pulling real ciphertext from the app's own DB (`app_flutter/DroidPass.db`, `passwords` table, Base64 AES-CBC) and decrypting with the derived key/IV returned valid plaintext for `service` and `password` — conclusive proof the whole chain is exactly right.

## 7. Fix

Never ship a hardcoded key in the binary — the array-split + reversal only raises the effort slightly. Derive keys from the **Android Keystore** (hardware-backed, non-exportable); if a passphrase must be used, make it user-supplied and run it through a real KDF (Argon2/PBKDF2) with a random, stored salt.
