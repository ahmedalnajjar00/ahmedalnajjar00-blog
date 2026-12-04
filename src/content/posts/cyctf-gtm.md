---
title: "CyCTF GTM — From AES Decoy to JNI Broadcast"
published: 2026-10-01
description: "An Android CTF challenge: peeling past an AES decoy, into the JNI/native layer, to an exported broadcast-receiver path that yields the flag."
tags: [android, ctf, cyctf, aes, jni, broadcast-receiver, reverse-engineering]
category: "mobile"
draft: false
---

> [!NOTE]
> **CyCTF — GTM challenge.** An Android reversing CTF where the obvious AES routine is a decoy and the real path runs through the app's JNI/native code into a broadcast receiver.

This one started with an app that *looks* like a straightforward AES-crypto challenge — and that is exactly the trap. The AES routine is a **decoy**; the real logic lives in the native (JNI) layer, and the flag is reached through an exported **broadcast** path rather than the Java crypto you first see.

I wrote the full walk-through — static triage, spotting the decoy, reversing the JNI, and driving the broadcast to recover the flag — on Medium:

**→ [Read the full write-up on Medium](https://medium.com/@ahmed-alnajjar/cyctf-gtm-challenge-from-aes-decoy-to-jni-broadcast-2a5bd3c7a328)**

_(The complete step-by-step, with screenshots and code, is hosted on Medium.)_
