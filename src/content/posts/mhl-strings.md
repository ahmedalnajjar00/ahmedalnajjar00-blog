---
title: "Strings - Mobile Hacking Labs (Exported Activity + Native Flag via Frida)"
published: 2026-01-19
description: "A full walkthrough of the Mobile Hacking Labs Strings challenge: reconstructing the deep-link key from a hardcoded AES constant to reach an exported activity, then scanning the loaded native library in memory with Frida to read the MHL{...} flag directly - no smali patching."
image: "/img/certs/mhl/strings.jpg"
tags: [android, mobile-hacking-lab, mhl, exported-components, deep-link, frida, native-library, aes, reverse-engineering]
category: "mobile"
chain: ["Exported activity + deep link", "Hardcoded key reconstruction", "Native lib loaded", "Frida memory scan → flag"]
draft: false
---

## The challenge

Strings is a Mobile Hacking Labs challenge. The target app is `com.mobilehackinglab.challenge`, and the flag lives inside a **native library** (`libflag.so`), reachable only after an exported activity's checks pass. The intended path is to satisfy those checks; the fast path is to let the library load and then read the flag straight out of memory with **Frida** - no static patching, no smali edits.

Tools: **jadx-gui** for the static review, and **Frida** for the runtime memory scan.

## Reading the manifest in jadx-gui

Open the APK in **jadx-gui**. `Activity2` is exported with a `BROWSABLE` deep link on scheme `mhl`, host `labs`:

```xml
<activity android:name="com.mobilehackinglab.challenge.Activity2" android:exported="true">
  <intent-filter>
    <action android:name="android.intent.action.VIEW"/>
    <category android:name="android.intent.category.DEFAULT"/>
    <category android:name="android.intent.category.BROWSABLE"/>
    <data android:scheme="mhl" android:host="labs"/>
  </intent-filter>
</activity>
```

So the entry point is a deep link of the form `mhl://labs/<something>`, reachable by any app or `adb`.

## The three checks in Activity2

Reading `Activity2.onCreate()`, the protected code (which loads `libflag.so` and calls its `getflag()`) only runs after three conditions:

1. **Intent** - a `VIEW` intent matching `mhl://labs/...` with a final path segment.
2. **Date** - `SharedPreferences("DAD4").getString("UUU0133")` must equal a generated date (set by an internal `KLOW()` routine).
3. **Decryption** - the final path segment, Base64-decoded, must match the plaintext of a hardcoded encrypted constant.

The crypto constants are all in the code, so the key segment is reconstructable:

```text
ciphertext = bqGrDKdQ8zo26HflRsGvVA==
key        = your_secret_key_1234567890123456
iv         = 1234567890123456
-> decrypts to:  mhl_secret_1337
-> Base64(mhl_secret_1337) = bWhsX3NlY3JldF8xMzM3
```

So the deep link that satisfies the intent + decryption checks is:

```text
mhl://labs/bWhsX3NlY3JldF8xMzM3
```

## Why go to memory instead

The flag string itself lives in `libflag.so`, and once that library is loaded into the process it sits in memory as the ASCII bytes for `MHL{` (`4D 48 4C 7B`). Rather than fully satisfy the date check and recover whatever `getflag()` returns, the reliable, minimal approach is to let the activity load the library (via the valid intent) and then **scan the library's memory** for the flag pattern with Frida. No smali patching is required.

## The exploit

Spawn the app under Frida, fire the deep link so `Activity2` runs and `libflag.so` loads, then scan its memory for `MHL{`:

```javascript
// scan_libflag.js
setImmediate(function () {
  Java.perform(function () {
    try {
      var lib = Process.getModuleByName("libflag.so");
      Memory.scan(lib.base, lib.size, "4D 48 4C 7B", {   // "MHL{"
        onMatch: function (addr) {
          console.log("[+] Found at " + addr + " => " + Memory.readCString(addr));
        },
        onComplete: function () { console.log("[*] Scan complete"); }
      });
    } catch (e) { console.log("[!] libflag.so not loaded yet: " + e); }
  });
});
```

```bash
# 1) spawn under Frida
frida -U -f com.mobilehackinglab.challenge -l scan_libflag.js --no-pause

# 2) fire the deep link so Activity2 loads libflag.so
adb shell am start -a android.intent.action.VIEW \
  -n com.mobilehackinglab.challenge/.Activity2 \
  -d "mhl://labs/bWhsX3NlY3JldF8xMzM3"
```

Once `libflag.so` is loaded, the scan hits the `MHL{` bytes and prints the flag straight from memory - no need to defeat the native logic itself.

## Mitigations

- **Do not export the activity** that reveals the flag, or guard it with a `signature` permission; move the sensitive `getflag()` path into a non-exported component.
- **Never hardcode keys and IVs** in the app - here the fixed key/IV let the deep-link token be reconstructed trivially.
- **Protect the native layer.** A secret sitting in a `.so` as plain ASCII is one `Memory.scan` away; decrypt it dynamically and wipe it after use, and add anti-instrumentation if the value really must live client-side.
