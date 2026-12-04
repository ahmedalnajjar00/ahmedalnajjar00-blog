---
title: "GeofenceGamble — 8kSec (Android · Frida geofence + root bypass)"
published: 2026-07-15
description: "Bypassing a location-based Android game's geofencing, 17-check root/emulator detection and native JNI checks entirely at runtime with Frida — no static patching."
tags: [android, 8ksec, mobile-hacking-lab, frida, geofencing, location-spoofing, root-detection, jni, reverse-engineering]
category: "mobile"
draft: false
---

> [!NOTE]
> **8kSec — Android Application Exploitation.** Challenge: *GeofenceGamble: The Ultimate Game of Speed* · Target: `com.eightksec.geofencegamble` · Android ≤ 15 · Approach: dynamic instrumentation with Frida (no static patching).

## 1. Objective

Bypass the geofencing restrictions in a location-based game to collect virtual relics remotely — without physically standing at the target coordinates — while defeating the client-side anti-cheat and the root/emulator detection.

## 2. Reconnaissance

**Manifest:** `ACCESS_FINE_LOCATION` / `ACCESS_COARSE_LOCATION` (standard Android location APIs), `usesCleartextTraffic="true"` (a MITM surface, not needed here), no SafetyNet / Play Integrity metadata, `minSdk=24` / `targetSdk=34`.

The app's security and gameplay sit in a handful of components:

| Component | Purpose |
|---|---|
| `RootDetector.kt` | 17 client-side root/emulator checks (Java) |
| `NativeRootChecker.kt` + `libgeofencegamble_native.so` | Native JNI checks (`/proc/self/maps` scan, `access()` on SU paths) |
| `LocationService.kt` | Location via `GpsMyLocationProvider` (osmdroid → `LocationManager`) |
| `GameViewModel.kt` | Game state + distance validation (`<= 50m`) + relic collection |
| `LocationUtils.kt` | Haversine distance |

## 3. Anti-cheat analysis

`RootDetector.isDeviceRootedOrEmulator()` runs **17 independent checks** — any `true` throws a security-failure screen. Java layer: SU paths, `Build.TAGS` test-keys, dangerous props (`ro.debuggable`/`ro.secure`), writable `/system`, Magisk files + `/proc/net/unix`, root-management/dangerous packages, BusyBox, `getenforce`, emulator files/props/QEMU, and `checkForHooks()` (stack-trace inspection for Xposed/Substrate/VirtualApp). Native layer (`libgeofencegamble_native.so`): `checkSuExistsNative()` (`access()` on SU paths) and `checkReadableProcMapsNative()` (opens `/proc/self/maps` and scans for `xposed`, `magisk`, `substrate`).

Location trust:

```kotlin
// LocationService.kt — onLocationChanged()
val isMock = if (Build.VERSION.SDK_INT >= 31) location.isMock() else location.isFromMockProvider()
// GameViewModel.kt — collectSelectedRelic()
if (calculateDistance(userLat, userLng, relicLat, relicLng) <= 50.0) { /* allow */ }
```

> [!TIP]
> **Key insight:** every control is **client-side**. No server validates device integrity or GPS coordinates, and nothing scans for `frida`/`gadget` — only `xposed`/`magisk`/`substrate`.

## 4. Strategy

Because all controls are evaluated through standard Java/Android APIs and the challenge forbids static patching, Frida is the clean path — in-memory, APK untouched:

1. Neutralise root/emulator detection — force every `RootDetector`/`NativeRootChecker` method to `false`/`0`.
2. Spoof location — hook `Location.isMock()`, `isFromMockProvider()`, `getLatitude()`, `getLongitude()`.
3. Block the legacy `Settings.Secure.getString("mock_location")` check.
4. Teleport & collect — inject the relic's coordinates so the distance check evaluates to `0m`.

## 5. The Frida script

```javascript
// GeofenceGamble - Full Bypass (Root + Location Spoofing)
Java.perform(function () {
  // 1) RootDetector (Java)
  var RootDetector = Java.use("com.eightksec.geofencegamble.security.RootDetector");
  RootDetector.isDeviceRootedOrEmulator.implementation = function () { return false; };
  ["checkSuPaths","checkBuildTags","checkDangerousProps","canWriteToSystemFolder",
   "checkForHooks","checkForMagisk","checkForRootManagementApps","checkForDangerousApps",
   "checkForBusyBox","checkSELinuxPermissive","checkForEmulatorFiles","checkEmulatorProps",
   "checkEmulatorHardwareName","checkQemuProps","checkNativeRootIndicators",
   "detectMagiskUnixDomainSocket"].forEach(function (m) {
     try { RootDetector[m].implementation = function () { return false; }; } catch (e) {}
  });

  // 2) NativeRootChecker (Java wrappers)
  var NRC = Java.use("com.eightksec.geofencegamble.security.NativeRootChecker");
  NRC.checkSuExists.implementation = function () { return false; };
  NRC.checkProcMaps.implementation = function () { return false; };

  // 3) Location spoofing  (set to the target relic)
  var TARGET_LAT = 65.962938, TARGET_LNG = -18.530400;
  var Location = Java.use("android.location.Location");
  try { Location.isMock.implementation = function () { return false; }; } catch (e) {}
  Location.isFromMockProvider.implementation = function () { return false; };
  Location.getLatitude.implementation  = function () { return TARGET_LAT; };
  Location.getLongitude.implementation = function () { return TARGET_LNG; };

  // 4) Legacy mock_location setting
  var Sec = Java.use("android.provider.Settings$Secure");
  Sec.getString.overload("android.content.ContentResolver","java.lang.String")
     .implementation = function (r, name) {
       return name === "mock_location" ? "0" : this.getString(r, name);
  };

  // 5) Native exports (/proc/self/maps + SU access) -> force 0
  var lib = "libgeofencegamble_native.so";
  var t = setInterval(function () {
    if (Process.findModuleByName(lib)) {
      clearInterval(t);
      ["Java_com_eightksec_geofencegamble_security_NativeRootChecker_checkSuExistsNative",
       "Java_com_eightksec_geofencegamble_security_NativeRootChecker_checkReadableProcMapsNative"]
      .forEach(function (exp) {
        var addr = Module.findExportByName(lib, exp);
        if (addr) Interceptor.attach(addr, { onLeave: function (r) { r.replace(0); } });
      });
    }
  }, 200);
});
```

## 6. Execution

```bash
frida -U -f com.eightksec.geofencegamble -l bypass.js --no-pause
```

The "SECURITY CHECK FAILED" screen never appears; the map loads. Pick a relic → **Collect**. The injected coordinates match the relic, so `calculateDistance()` returns `0m` and the collection succeeds regardless of physical location.

## 7. Why it works

- **Client-side trust** — no server validation of coordinates or device state.
- **Standard-API detection** — `isMock()`, `File.exists()`, `Runtime.exec()` are trivial to intercept.
- **No anti-Frida** — the `/proc/self/maps` scanner looks for `xposed`/`magisk`/`substrate`, never `frida`/`gadget`.
- **No integrity checks** — no signature verification, no native checksums, no obfuscation.

## 8. Mitigations

Validate movement physics server-side (speed/feasibility) and cross-check against cell/Wi-Fi geolocation; pin certificates and encrypt location payloads; add Play Integrity device attestation; detect impossible travel and constant/linear coordinates; obfuscate native symbols and add Frida-specific detection; combine `isMock()` with provider-count and `LOCATION_MODE` signals.

**Tools:** Frida · jadx · IDA Pro · Android Studio/Logcat.
