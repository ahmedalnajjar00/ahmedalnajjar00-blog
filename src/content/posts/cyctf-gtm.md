---
title: "CyCTF GTM — From AES Decoy to JNI Broadcast"
published: 2026-10-01
description: "A multi-stage Android CTF: the AES routine is a decoy, the real flag is built in native JNI code and dispatched over a broadcast — bypassed and intercepted with Frida."
image: "/img/ctf/gtm/01.png"
tags: [android, ctf, cyctf, aes, jni, frida, broadcast-receiver, ghidra, reverse-engineering]
category: "mobile"
draft: false
---

> [!NOTE]
> **CyCTF — GTM challenge.** A multi-stage mobile CTF combining Java reverse engineering, native (JNI) analysis, and dynamic instrumentation with Frida. The obvious AES routine is a **decoy**; the real flag is built in native code and sent over a **broadcast**.

## Summary

This challenge is an excellent example of a multi-stage mobile CTF, combining Java reverse engineering, native (JNI) code analysis, and dynamic instrumentation with Frida.

![GTM challenge app](/img/ctf/gtm/01.png)

## Step 1 — Java layer analysis (the lock)

Analysing `MainActivity.java`, the app requires user input. The core logic is in the button's `onClick` listener:

```java
if (username.equals(decrypted)) {
    Log.i("CTF", "flag sent: ");
    sendFlag(this);           // <-- the real flag is here
    ...
} else {
    Log.i("CTF", "imposter: ");
    Toast.makeText(this, "you look like FIB agent...", 1).show();
}
```

![MainActivity onClick logic](/img/ctf/gtm/02.png)

To call `sendFlag()`, we must provide the input that equals the `decrypted` variable.

## Step 2 — Decrypting the "key"

To find `decrypted`, we need:

- **Key** — from `getDecryptionKey()`: `Wh@T_A_Thi3f!!!!`
- **Ciphertext:** `1vhL9yh+Q/6sXJKHJ8mHB2p0K3HZgpBY9drRMAhDmCk=`
- **Algorithm:** `AES/ECB/PKCS5Padding`

Decrypting gives the plaintext:

```text
Tr3V0R_not_Micheal
```

![AES decryption result](/img/ctf/gtm/03.png)

## Step 3 — The intended solution

So the developer's intended path is: reverse the app, decrypt the string, input `Tr3V0R_not_Micheal`, the `if` becomes true, and `sendFlag()` is called.

![Intended solution confirmed](/img/ctf/gtm/04.png)

## Step 4 — The native layer (the real prize)

The important question: what does `sendFlag()` actually do? It is a native JNI function in `libgtm.so`. Analysing it in **Ghidra** reveals the truth:

- **Builds a new flag** — `Java_com_ctf_gtm_MainActivity_sendFlag` constructs a completely different flag, one that starts with `cyctf{...}`.
- **Dispatch mechanism** — it does not print the flag; it sends it via a system-wide **Broadcast Intent**.
  - Action: `com.ctf.FLAG_ACTION`
  - Extra: the full flag is stored under the key `"flag"`.

![Ghidra — native sendFlag builds and broadcasts the real flag](/img/ctf/gtm/05.png)

## Step 5 — The Frida solution (bypass + intercept)

Why enter the correct text at all when we can bypass the logic entirely? The plan: hook the button's `onClick`, call `sendFlag()` directly, and hook `sendBroadcast` to capture the flag.

```javascript
Java.perform(function () {
    // Part 1: BYPASS
    var MainActivity = Java.use("com.ctf.gtm.MainActivity");
    MainActivity.onCreate.implementation = function (bundle) {
        this.onCreate(bundle);
        try {
            var LambdaClass = Java.use("com.ctf.gtm.MainActivity$$ExternalSyntheticLambda0");
            LambdaClass.onClick.implementation = function (view) {
                // Directly call sendFlag(), bypassing the 'if' check
                var inst = this.f$0.value;
                if (inst) {
                    var activity = Java.cast(inst, MainActivity);
                    activity.sendFlag(activity);
                }
            };
        } catch (err) { /* silent */ }
    };

    // Part 2: INTERCEPT
    var ContextWrapper = Java.use("android.content.ContextWrapper");
    ContextWrapper.sendBroadcast.overload('android.content.Intent').implementation = function (intent) {
        if (intent && intent.getAction() === "com.ctf.FLAG_ACTION") {
            var flag = intent.getStringExtra("flag");
            if (flag) console.log("\n=== FLAG FOUND! ===\n  " + flag + "\n===================\n");
        }
        this.sendBroadcast(intent);
    };
});
```

## Step 6 — Capturing the flag

```bash
frida -U -f com.ctf.gtm -l hook.js --no-pause
```

When the app opens, enter anything (e.g. `test`) and press **Submit** — the bypass calls `sendFlag()` directly and the interceptor prints the real `cyctf{...}` flag from the broadcast.

![Flag captured via Frida](/img/ctf/gtm/06.png)

## Conclusion

A fantastic challenge: the first "flag" (`Tr3V0R_not_Micheal`) was just a **key to open a box**, and the box — the native `sendFlag()` — held the real prize, which it then broadcast. Using Frida to bypass the lock and intercept the broadcast was the most efficient solution.

_Originally published on [Medium](https://medium.com/@ahmed-alnajjar/cyctf-gtm-challenge-from-aes-decoy-to-jni-broadcast-2a5bd3c7a328)._
