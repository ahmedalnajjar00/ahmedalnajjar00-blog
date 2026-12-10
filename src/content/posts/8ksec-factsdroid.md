---
title: "FactsDroid — 8kSec (Network Interception & Response Tampering)"
published: 2026-08-08
description: "A full walkthrough of the 8kSec FactsDroid challenge: intercepting and tampering a Flutter app's HTTPS responses on Android 14+ without patching the APK — forcing traffic through Burp with iptables, defeating Flutter's BoringSSL pinning with Frida, and rewriting only the response."
image: "/img/certs/8ksec/factsdroid.jpg"
tags: [android, 8ksec, mobile-hacking-lab, flutter, frida, mitm, burp, tls-pinning, reverse-engineering]
category: "mobile"
draft: false
---

## The challenge

FactsDroid — *Your Universal Knowledgebase* — is a Flutter app that fetches a random fact from a backend and shows it. The target package is `com.eightksec.factsdroid`. The task is to perform a man-in-the-middle attack and **change the fact the user sees** — intercepting the traffic in a tool that supports tampering (Burp Suite) — with three firm rules: **no static patching of the APK**, **the request must never be modified** (response tampering only), and it has to work on **modern Android (14+)**.

Three things stand between us and that, and all three come from the app being Flutter. We will knock them down one at a time.

Tools: **jadx-gui** to understand the app, **Frida** for the runtime hooks, **Burp Suite** to tamper, and **adb** for the device plumbing.

## Why the easy way fails

Open the APK in **jadx-gui** and the obstacles become clear:

- **Flutter ignores the system proxy.** `dart:io`'s `HttpClient` does not read the Wi-Fi proxy setting, so simply pointing the device at Burp shows *nothing* — the app opens a direct socket to the API.
- **The app pins the certificate.** It ships `assets/.../uselessfacts_jsph_pl.crt` and loads it into a custom `SecurityContext`, so even if traffic reached Burp, the pinned trust would reject Burp's CA.
- **There is a root check.** A Flutter `MethodChannel` (`isDeviceRooted`) disables the Random-Fact button on a rooted device.

So the plan writes itself: force the traffic to Burp at the network layer (leaving the request untouched), defeat the Flutter pinning at runtime, quiet the root check, and tamper only the response.

## Forcing the traffic through Burp

Because Flutter will not honour a proxy, we redirect at the network layer **on the device**, so the SNI and Host — and therefore the request — never change:

```bash
adb shell "iptables -t nat -A OUTPUT -p tcp -d <API_IP> --dport 443 \
  -j DNAT --to-destination <BURP_IP>:443"
```

Then we run Burp with an **invisible** proxy listener on 443, which accepts the redirected TLS connection as if it were the real server.

## Defeating Flutter's pinning with Frida

Flutter does its TLS through **BoringSSL**, not the Java `TrustManager`, so the usual "universal unpinning" scripts miss it entirely. The reliable approach is a Flutter-specific Frida script that patches BoringSSL's `ssl_verify_peer_cert` so the custom pinned context accepts Burp's CA:

```bash
frida -U -f com.eightksec.factsdroid -l disable-flutter-tls.js --no-pause
```

The same Frida session also neutralises the `MethodChannel` root check, so the Random-Fact button stays enabled while we work.

## Tampering only the response

With the traffic flowing into Burp and pinning defeated, we add a **Match & Replace** rule that rewrites only the response body's `text` field. The request is never touched, which keeps us inside the rules:

```text
Type:    Response body
Match:   "text":"[^"]*"
Replace: "text":"BURP POC - this response body was tampered in transit by Burp Suite (8kSec FactsDroid lab)"
```

## The result

The app renders our forged fact as if it were genuine — and even persists it to its local database, so the tampered content shows up later under High-Rated. It trusted the response completely. The full chain is **iptables redirect → Frida BoringSSL unpinning → Burp response rewrite**, with no APK modification, the request left exactly as the app sent it, on Android 14+.

## Mitigations

- **Pinning alone is not enough on a rooted device** — a runtime hook on BoringSSL defeats it. Pair pinning with **response integrity**: sign payloads server-side and verify the signature in-app, so a rewritten body is rejected.
- **Detect runtime tampering** (Frida / BoringSSL patching) and degrade safely.
- **Never treat client-persisted content as authoritative** — a value that arrived over the network and was cached is not trustworthy just because it is now local.
