---
title: "CyCTF GTM — From AES Decoy to JNI Broadcast"
published: 2026-10-01
description: "A multi-stage Android CTF: the AES routine is a decoy, the real flag is built in native JNI code and dispatched over a broadcast — found with jadx + Ghidra and solved with Frida."
image: "/img/ctf/gtm/01.png"
tags: [android, ctf, cyctf, aes, jni, frida, broadcast-receiver, ghidra, reverse-engineering]
category: "mobile"
draft: false
---

> [!NOTE]
> **CyCTF — GTM challenge.** A multi-stage mobile CTF that layers Java reverse engineering, native (JNI) analysis, and dynamic instrumentation. The obvious AES routine is a **decoy**; the real flag is built in native code and sent over a **broadcast**. Tools: `jadx` · `Ghidra` · `Frida` · a bit of AES tooling.

## Overview

GTM looks like a simple "enter the right text" crypto challenge. It is not. There are **two** flags:

1. A Java-side AES string that the author *wants* you to find — the **decoy / key**.
2. The **real** `cyctf{…}` flag, assembled inside a native library and dispatched as an Android **broadcast** — never printed to the screen.

The quickest, cleanest solution ignores the input box entirely and uses Frida to call the native dispatcher directly, then catches the broadcast.

## Step 1 — Java layer analysis (the lock)

Decompile the APK and open `MainActivity` in `jadx-gui`:

```bash
jadx -d gtm_src GTM.apk        # or just: jadx-gui GTM.apk
```

The submit button's `onClick` compares the user input against a `decrypted` value and, only on a match, calls `sendFlag()`:

```java
if (username.equals(decrypted)) {
    Log.i("CTF", "flag sent: ");
    sendFlag(this);            // <-- the real work happens here
    ...
} else {
    Log.i("CTF", "imposter: ");
    Toast.makeText(this, "you look like FIB agent...", 1).show();
}
```

![MainActivity onClick logic in jadx](/img/ctf/gtm/02.png)

Two things stand out: `decrypted` is produced by an AES routine, and `sendFlag()` is where the prize is — so the whole "equals" check is just a gate in front of it.

## Step 2 — Decrypting the "key"

Tracing `decrypted`, the inputs are all hardcoded in the app:

- **Key** (from `getDecryptionKey()`): `Wh@T_A_Thi3f!!!!` — exactly 16 bytes → AES-128.
- **Ciphertext** (Base64): `1vhL9yh+Q/6sXJKHJ8mHB2p0K3HZgpBY9drRMAhDmCk=`
- **Algorithm:** `AES/ECB/PKCS5Padding` (ECB → no IV, the key is used directly).

Decrypt it in a few lines:

```python
import base64
from Crypto.Cipher import AES
from Crypto.Util.Padding import unpad

key = b"Wh@T_A_Thi3f!!!!"
ct  = base64.b64decode("1vhL9yh+Q/6sXJKHJ8mHB2p0K3HZgpBY9drRMAhDmCk=")
pt  = unpad(AES.new(key, AES.MODE_ECB).decrypt(ct), 16)
print(pt.decode())          # -> Tr3V0R_not_Micheal
```

```text
Tr3V0R_not_Micheal
```

![AES decryption result](/img/ctf/gtm/03.png)

## Step 3 — The intended solution (and why it's a decoy)

So the designed path is: reverse the app → recover the key and ciphertext → decrypt → type `Tr3V0R_not_Micheal` → the `equals` check passes → `sendFlag()` runs. Typing that string *does* trigger the real flag — but `Tr3V0R_not_Micheal` itself is **not** the flag. It is only the correct combination for the lock. The real content is whatever `sendFlag()` produces, so that is where the analysis has to go next.

![Intended solution confirmed](/img/ctf/gtm/04.png)

## Step 4 — The native layer (the real prize)

`sendFlag()` is declared `native`, so its body lives in a shared object (`libgtm.so`), not in the DEX. Pull the right ABI out of the APK and load it in **Ghidra**:

```bash
unzip -o GTM.apk -d gtm_apk
# analyse gtm_apk/lib/arm64-v8a/libgtm.so in Ghidra
```

JNI methods follow a fixed export-naming convention, so the function is easy to find:

```text
Java_com_ctf_gtm_MainActivity_sendFlag
```

Reversing it reveals the twist:

- It **builds a brand-new string** — the genuine flag, starting with `cyctf{…}` — that has nothing to do with the Java-side AES value.
- It never shows or logs the flag. Instead it constructs an `Intent`, sets an **action**, attaches the flag as an **extra**, and calls `sendBroadcast()`:
  - Action: `com.ctf.FLAG_ACTION`
  - Extra key: `"flag"`

![Ghidra — native sendFlag builds and broadcasts the real flag](/img/ctf/gtm/05.png)

That design is the whole point of the challenge: the secret leaves the app over the broadcast bus, so the way to capture it is to **listen on that bus** (or hook the send) rather than read the UI.

## Step 5 — The Frida solution (bypass + intercept)

There is no need to type the correct input at all. Two hooks do everything:

1. **Bypass the lock** — replace the button's `onClick` so it calls `sendFlag()` directly, skipping the `equals` check. On modern Android the lambda is compiled into a synthetic class (`MainActivity$$ExternalSyntheticLambda0`) whose `f$0` field holds the `MainActivity` instance.
2. **Intercept the flag** — hook `ContextWrapper.sendBroadcast(Intent)`, and whenever the action is `com.ctf.FLAG_ACTION`, read the `"flag"` extra before forwarding the call.

```javascript
Java.perform(function () {
    // Part 1: BYPASS — call sendFlag() directly from the button handler
    var MainActivity = Java.use("com.ctf.gtm.MainActivity");
    MainActivity.onCreate.implementation = function (bundle) {
        this.onCreate(bundle);
        try {
            var Lambda = Java.use("com.ctf.gtm.MainActivity$$ExternalSyntheticLambda0");
            Lambda.onClick.implementation = function (view) {
                var inst = this.f$0.value;                 // the MainActivity captured by the lambda
                if (inst) {
                    var activity = Java.cast(inst, MainActivity);
                    activity.sendFlag(activity);           // skip the equals() gate entirely
                }
            };
        } catch (err) { /* lambda not found yet — ignore */ }
    };

    // Part 2: INTERCEPT — read the flag out of the broadcast
    var ContextWrapper = Java.use("android.content.ContextWrapper");
    ContextWrapper.sendBroadcast.overload('android.content.Intent').implementation = function (intent) {
        if (intent && intent.getAction() === "com.ctf.FLAG_ACTION") {
            var flag = intent.getStringExtra("flag");
            if (flag) console.log("\n=== FLAG FOUND! ===\n  " + flag + "\n===================\n");
        }
        this.sendBroadcast(intent);                        // let the app behave normally
    };
});
```

> [!TIP]
> Hooking `sendBroadcast` is more reliable than registering your own receiver: you catch the flag even if the broadcast is sent with a package restriction or a custom permission, because you read it at the source.

## Step 6 — Capturing the flag

```bash
frida -U -f com.ctf.gtm -l hook.js --no-pause
```

When the app opens, type anything (e.g. `test`) and press **Submit**. The bypass calls `sendFlag()` directly and the interceptor prints the real `cyctf{…}` flag from the broadcast.

![Flag captured via Frida](/img/ctf/gtm/06.png)

## Lessons

- **Native ≠ safe.** Moving the secret into `libgtm.so` only changes the tool (Ghidra instead of jadx); the export name gives the function away immediately.
- **Broadcasts leak.** A flag (or any secret) sent with `sendBroadcast()` is readable by anything that can register for the action — or by hooking the send. Use `LocalBroadcastManager`/explicit intents, or don't put secrets in extras at all.
- **Client-side gates are advisory.** The `equals()` lock was bypassed without ever knowing the answer, because the privileged action (`sendFlag`) was reachable directly.

**Tools:** jadx / jadx-gui · Ghidra · Frida · Python (PyCryptodome) for the AES step.

_Originally published on [Medium](https://medium.com/@ahmed-alnajjar/cyctf-gtm-challenge-from-aes-decoy-to-jni-broadcast-2a5bd3c7a328)._
