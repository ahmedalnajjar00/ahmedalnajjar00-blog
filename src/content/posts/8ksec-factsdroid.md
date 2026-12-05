---
title: "FactsDroid — 8kSec (Flutter MITM & response tampering)"
published: 2026-08-08
description: "Intercepting and tampering a Flutter app's HTTPS responses without patching the APK: Frida TLS-unpinning + iptables redirect + a Burp Match-and-Replace on the response only."
tags: [android, 8ksec, mobile-hacking-lab, flutter, frida, mitm, burp, tls-pinning]
category: "mobile"
draft: false
---

> [!NOTE]
> **8kSec Battlegrounds: Android** · *FactsDroid — Your Universal Knowledgebase* · `com.eightksec.factsdroid` · Android 14+. Goal: a MITM that **modifies the facts shown to the user** — **without statically patching the APK**, and **without modifying the request**.
> **Tools:** Frida · Burp Suite · ADB/iptables.

## 1. Why the naïve approach fails

FactsDroid is **Flutter**, which brings three obstacles:

- **`dart:io HttpClient` ignores the system proxy** — setting a Wi-Fi proxy shows *nothing* in Burp.
- The app **pins** the API certificate: it ships `assets/.../uselessfacts_jsph_pl.crt` and loads it into a custom `SecurityContext`.
- A Flutter `MethodChannel` **root check** (`isDeviceRooted`) disables the fact button.

So any solution must defeat the pinning, force the traffic through the proxy, and quiet the root check — all at runtime (no APK edits).

## 2. Force the traffic through Burp (no proxy support)

Because Flutter opens a direct socket to `uselessfacts.jsph.pl:443`, redirect at the network layer on the device so the SNI/Host — and therefore the **request** — never change:

```bash
adb shell "iptables -t nat -A OUTPUT -p tcp -d <API_IP> --dport 443 -j DNAT --to-destination <BURP_IP>:443"
```

Run Burp with an **invisible** proxy listener on 443.

## 3. Defeat Flutter TLS pinning with Frida

Flutter uses BoringSSL, not the Java `TrustManager`, so standard unpinning scripts miss it. A Flutter-specific Frida script patches BoringSSL's `ssl_verify_peer_cert` (`disable-flutter-tls.js`) so the custom pinned context accepts Burp's CA:

```bash
frida -U -f com.eightksec.factsdroid -l disable-flutter-tls.js --no-pause
```

(The same session also neutralises the `MethodChannel` root check so the Random-Fact button stays enabled.)

## 4. Tamper the response only

With traffic flowing into Burp and pinning defeated, a **Match & Replace** rule rewrites only the response body's `text` field — the request is untouched, satisfying the rule set:

```text
Type:    Response body
Match:   "text":"[^"]*"
Replace: "text":"BURP POC - this response body was tampered in transit by Burp Suite (8kSec FactsDroid lab)"
```

## 5. Result

The app renders the forged fact and even persists it to its local DB (it shows up later under High-Rated) — it trusted the tampered response as genuine. Full chain: **iptables redirect → Frida BoringSSL unpinning → Burp response rewrite**, no APK modification, request never altered, on Android 14+.

## 6. Fix

Pinning alone is not enough against a rooted device — add response integrity (sign payloads, verify server-side), detect Frida/BoringSSL tampering, and never trust client-persisted content as authoritative.

## Certificate

![8kSec certificate — FactsDroid, Ahmed Alnajjar](/img/certs/8ksec/cert-factsdroid-1.png)
