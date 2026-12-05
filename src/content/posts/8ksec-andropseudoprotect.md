---
title: "AndroPseudoProtect — 8kSec (Android IPC / exported-component abuse)"
published: 2026-07-16
description: "An exported BroadcastReceiver and Service with no permission, plus an auth token leaked over a system broadcast, let any installed app stop the protection and exfiltrate decrypted files — no root."
tags: [android, 8ksec, mobile-hacking-lab, ipc, broadcast-receiver, exported-components, jni, ida]
category: "mobile"
draft: false
---

> [!NOTE]
> **8kSec — Android Application Exploitation.** Target: `com.eightksec.andropseudoprotect`. A file-protection app undone by insecure IPC — works on Android 8–15, no root, no special privileges.

## Vulnerability

`SecurityReceiver` and `SecurityService` are both `exported=true` with **no** `android:permission`. `MainActivity.startSecurity()` calls `sendBroadcast(intent)` with the `security_token` in the extras — so **any** installed app can receive that token. The token itself is produced by `libsecurity-native.so` (confirmed by static analysis of `Java_..._getSecurityToken()` in IDA Pro), but it never needs to be hardcoded in the attacker app: the victim broadcasts it.

## Attack chain

```text
Victim presses "Enable Protection"
        ↓
MainActivity broadcasts START_SECURITY + token   (no receiver restriction)
        ↓
TokenHarvesterReceiver (attacker) intercepts → extracts token
        ↓
Attacker sends STOP_SECURITY + token to SecurityReceiver (exported, no permission)
        ↓
SecurityService.stopSecurity() → decrypts all protected files
        ↓
FileExfilService copies the plaintext files to attacker-private storage
```

## Token extraction

The token is **not** hardcoded in the PoC — it is read live from the victim's own broadcast:

```java
String token = intent.getStringExtra("security_token");
```

Fallback: static analysis of `libsecurity-native.so` in IDA reveals the value returned by `Java_..._getSecurityToken()`.

## Components exploited

| Component | Issue |
|---|---|
| `SecurityReceiver` | exported, no permission |
| `SecurityService` | exported, no permission |
| `MainActivity.sendBroadcast()` | leaks the auth token to every app |

## Attacker-app permissions

`MANAGE_EXTERNAL_STORAGE` (read victim files), `FOREGROUND_SERVICE` (background exfil), `POST_NOTIFICATIONS` (required for the foreground service), `RECEIVE_BOOT_COMPLETED` (persist across reboots). No root, no special permissions.

## Fix

```xml
<!-- Restrict the receiver/service with a signature-level permission -->
android:permission="com.eightksec.andropseudoprotect.INTERNAL"
```

Prefer `LocalBroadcastManager` (or the modern in-process alternatives) over a global `sendBroadcast()`, or at minimum `sendBroadcast(intent, receiverPermission)` so the token never crosses the app boundary.

## Certificate

![8kSec certificate — AndroPseudoProtect, Ahmed Alnajjar](/img/certs/8ksec/cert1-1.png)
