---
title: "FactsDroid - 8kSec (Network Interception & Response Tampering)"
published: 2026-08-08
description: "A full walkthrough of the 8kSec FactsDroid challenge: intercepting and tampering a Flutter app's HTTPS responses on Android 14+ without patching the APK - forcing traffic through Burp with iptables, defeating Flutter's BoringSSL pinning with Frida, and rewriting only the response."
image: "/img/certs/8ksec/factsdroid.jpg"
tags: [android, 8ksec, mobile-hacking-lab, flutter, frida, mitm, burp, tls-pinning, reverse-engineering]
category: "mobile"
chain: ["iptables DNAT :443 → Burp", "Frida patches BoringSSL ssl_verify", "Frida quiets the root check", "Burp invisible proxy terminates TLS", "Match & Replace rewrites response text"]
draft: false
---

## The challenge

FactsDroid - *Your Universal Knowledgebase* - is a Flutter app that fetches a random fact from a backend and shows it. The target package is `com.eightksec.factsdroid`. The task is to perform a man-in-the-middle attack and **change the fact the user sees** - intercepting the traffic in a tool that supports tampering (Burp Suite) - under three firm rules: **no static patching of the APK**, **the request must never be modified** (response tampering only), and it has to work on **modern Android (14+)**.

Three obstacles stand between us and that, and all three come from the app being Flutter. We knock them down one at a time.

Tools: **jadx-gui** to understand the app, **Frida** for the runtime hooks, **Burp Suite** to tamper, and **adb** for the device plumbing.

## Static analysis: why the easy way fails

Open the APK in **jadx-gui** / inspect the Flutter assets, and the obstacles become clear. FactsDroid is a standard Flutter layout - `lib/<abi>/libflutter.so` + `libapp.so`, a thin `classes.dex` bridge - and three things break a default proxy setup:

| # | Obstacle | Effect |
|---|---|---|
| 1 | Flutter's `dart:io` `HttpClient` **ignores the Android system proxy** | Setting a Wi-Fi proxy produces **zero** traffic from the app |
| 2 | A custom `SecurityContext` **pins the certificate** (`assets/.../uselessfacts_jsph_pl.crt`) | Even if traffic reached Burp, the pinned trust rejects Burp's CA |
| 3 | A `MethodChannel` **root check** (`com.eightksec.factsdroid/root_check` → `isDeviceRooted`) | On a rooted device the app disables the Random-Fact button itself |

Strings in `libapp.so` also expose the endpoint - `GET https://uselessfacts.jsph.pl/api/v2/facts/random`, `user-agent: Dart/3.7 (dart:io)` - and, as a bonus finding, a hardcoded local-DB key `ThisIsAVeryInsecureHardcodedKey!` (not needed for the interception, but worth noting).

So the plan writes itself: force the traffic to Burp **at the network layer** (leaving the request untouched), defeat the Flutter pinning at runtime, quiet the root check, and tamper only the response.

## Forcing the traffic through Burp

Because Flutter will not honour a proxy, we redirect at the network layer **on the device**, so the SNI and Host - and therefore the request - never change. The DNAT rewrites only the destination route, not the packet's application-layer content:

```bash
# inside the rooted test device (emulator: 10.0.2.2 is the host machine)
adb shell "iptables -t nat -A OUTPUT -p tcp -d 167.235.107.212 --dport 443 \
  -j DNAT --to-destination 10.0.2.2:443"
# on a physical device, DNAT to the researcher machine's LAN IP instead of 10.0.2.2
```

Then run Burp with an **invisible** proxy listener on 443. Invisible proxying is required because the app opens a *direct* TLS session (no HTTP `CONNECT`); Burp reads the target from the TLS **SNI** and relays to the genuine backend, so the outbound request is forwarded byte-for-byte.

## Defeating Flutter's pinning with Frida

Flutter does its TLS through **BoringSSL**, not the Java `TrustManager`, so the usual "universal unpinning" scripts miss it entirely. The reliable approach is a Flutter-specific Frida agent that finds BoringSSL's `ssl_verify_peer_cert` inside `libflutter.so` (by scanning for its byte pattern) and patches it to always return "verified," so the pinned context accepts Burp's CA. The same agent neutralises the `MethodChannel` root check so the Random-Fact button stays enabled while we work:

```bash
frida -U -f com.eightksec.factsdroid -l disable-flutter-tls.js --no-pause
```

The APK itself is never modified - the hook lives in memory only, which keeps us inside the "no static patching" rule.

## Tampering only the response

With traffic flowing into Burp and pinning defeated, we add a **Match & Replace** rule (loaded from `burp_poc_config.json`) that rewrites only the response body's `text` field. The request is never touched:

```text
Type:    Response body (regex)
Match:   "text"\s*:\s*"(?:[^"\\]|\\.)*"
Replace: "text":"BURP POC - this response body was tampered in transit by Burp Suite (8kSec FactsDroid lab)"
```

## The result

The full chain is **iptables redirect → Frida BoringSSL unpinning + root-check bypass → Burp invisible proxy → response rewrite**. Burp's HTTP history shows both sides: the outbound `GET /api/v2/facts/random` identical to what the app sent, and the inbound response with our rewritten `text`. The app renders our forged fact as if it were genuine - and even persists it to its local database, so the tampered content later shows up under High-Rated. It trusted the response completely, with no APK modification, the request left exactly as sent, on Android 14+.

## Mitigations

- **Pinning alone is not enough on a rooted device** - a runtime hook on BoringSSL defeats it. Pair pinning with **response integrity**: sign payloads server-side and verify the signature in-app, so a rewritten body is rejected.
- **Detect runtime tampering** (Frida / BoringSSL patching) and degrade safely rather than continuing.
- **Never treat client-persisted content as authoritative** - a value that arrived over the network and was cached is not trustworthy just because it is now local.
- **Do not ship a hardcoded local-DB key** (`ThisIsAVeryInsecureHardcodedKey!`); derive it from the Keystore instead.
