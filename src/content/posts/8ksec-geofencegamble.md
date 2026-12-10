---
title: "GeofenceGamble — 8kSec (The Ultimate Game of Speed)"
published: 2026-07-15
description: "A full walkthrough of the 8kSec GeofenceGamble challenge: defeating a location-based game's 17-check root/emulator detection, its native JNI checks, and its mock-location detection entirely at runtime with Frida, then teleporting to collect relics — no static patching."
image: "/img/certs/8ksec/geofencegamble.jpg"
tags: [android, 8ksec, mobile-hacking-lab, frida, geofencing, location-spoofing, root-detection, jni, reverse-engineering]
category: "mobile"
draft: false
---

## The challenge

GeofenceGamble — *The Ultimate Game of Speed* — is a location-based game: you walk around the real world to collect virtual relics when you are physically within range of them. The target package is `com.eightksec.geofencegamble`. The task is to **collect relics remotely, without actually being there**, by finding and abusing a weakness in how the app verifies location — all on devices up to Android 15, **with no static patching**, and without tripping the game's anti-cheat.

Hackers are supposed to be lazy, as the brief itself jokes. So instead of travelling, we will convince the app we already have.

Tools: **jadx-gui** for the static review, **IDA Pro** for the native library, and **Frida** for the runtime work.

## Reconnaissance in jadx-gui

Open the APK in **jadx-gui**. The manifest is reassuring for us: `ACCESS_FINE_LOCATION` / `ACCESS_COARSE_LOCATION` (the app uses the standard Android location APIs, so a normal location injection applies in principle), `usesCleartextTraffic="true"` (a MITM surface we will not even need), and **no SafetyNet / Play Integrity** metadata. `minSdk=24`, `targetSdk=34`.

The security and gameplay live in a handful of classes:

| Component | Purpose |
|---|---|
| `RootDetector.kt` | 17 client-side root / emulator checks (Java) |
| `NativeRootChecker.kt` + `libgeofencegamble_native.so` | native JNI checks (`/proc/self/maps` scan, `access()` on SU paths) |
| `LocationService.kt` | location via `GpsMyLocationProvider` (osmdroid → `LocationManager`) |
| `GameViewModel.kt` | game state, distance validation (`<= 50m`), relic collection |
| `LocationUtils.kt` | Haversine distance |

## The anti-cheat, in detail

`RootDetector.isDeviceRootedOrEmulator()` runs **17 independent checks**, and if **any** returns true the app throws a security-failure screen. Reading them in jadx-gui, the Java layer covers SU paths, `Build.TAGS` test-keys, dangerous props (`ro.debuggable` / `ro.secure`), writable `/system`, Magisk files + `/proc/net/unix`, root-management / dangerous packages, BusyBox, `getenforce`, emulator files / props / QEMU, and a `checkForHooks()` that walks the stack trace looking for Xposed / Substrate / VirtualApp. The native layer (`libgeofencegamble_native.so`, which we confirm in **IDA Pro**) adds `checkSuExistsNative()` (`access()` on SU paths) and `checkReadableProcMapsNative()` (opens `/proc/self/maps` and scans for `xposed`, `magisk`, `substrate`).

Location is trusted directly:

```kotlin
// LocationService.kt — onLocationChanged()
val isMock = if (Build.VERSION.SDK_INT >= 31) location.isMock() else location.isFromMockProvider()
// GameViewModel.kt — collectSelectedRelic()
if (calculateDistance(userLat, userLng, relicLat, relicLng) <= 50.0) { /* allow */ }
```

The important observation: **every control is client-side**. No server validates device integrity or GPS, and — crucially — the `/proc/self/maps` scanner looks for `xposed`, `magisk`, and `substrate`, but **never** for `frida` or `gadget`. That gap is our way in.

## The plan

Because the checks are all evaluated through standard Java / Android APIs, and static patching is forbidden, **Frida** is the clean path — it works in memory and leaves the APK untouched:

1. Neutralise root / emulator detection — force every `RootDetector` / `NativeRootChecker` method to `false` / `0`.
2. Spoof location — hook `Location.isMock()`, `isFromMockProvider()`, `getLatitude()`, `getLongitude()`.
3. Block the legacy `Settings.Secure.getString("mock_location")` check.
4. Teleport and collect — inject the relic's coordinates so the distance check evaluates to `0m`.

## The Frida script

```javascript
// GeofenceGamble - full bypass (root + location spoofing)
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

  // 3) Location spoofing (set to the target relic)
  var TARGET_LAT = 65.962938, TARGET_LNG = -18.530400;
  var Location = Java.use("android.location.Location");
  try { Location.isMock.implementation = function () { return false; }; } catch (e) {}
  Location.isFromMockProvider.implementation = function () { return false; };
  Location.getLatitude.implementation  = function () { return TARGET_LAT; };
  Location.getLongitude.implementation = function () { return TARGET_LNG; };

  // 4) legacy mock_location setting
  var Sec = Java.use("android.provider.Settings$Secure");
  Sec.getString.overload("android.content.ContentResolver","java.lang.String")
     .implementation = function (r, name) {
       return name === "mock_location" ? "0" : this.getString(r, name);
  };

  // 5) native exports (/proc/self/maps + SU access) -> force 0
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

## Running it

```bash
frida -U -f com.eightksec.geofencegamble -l bypass.js --no-pause
```

The "SECURITY CHECK FAILED" screen never appears and the map loads normally. We pick a relic and tap **Collect** — because the injected coordinates match the relic, `calculateDistance()` returns `0m` and the collection succeeds, wherever we actually are.

## Why it works

- **Client-side trust** — nothing on a server validates the coordinates or the device state.
- **Standard-API detection** — `isMock()`, `File.exists()`, `Runtime.exec()` are all trivial to intercept at runtime.
- **No anti-Frida** — the native scanner hunts for `xposed` / `magisk` / `substrate`, never `frida` / `gadget`.
- **No integrity checks** — no signature verification, no native checksums, no obfuscation to slow a hook down.

## Mitigations

- **Validate movement physics server-side** (feasible speed, distance over time) and cross-check against cell-tower / Wi-Fi BSSID geolocation.
- **Add device attestation** (Play Integrity) before trusting a device's location at all.
- **Detect impossible travel and constant / linear coordinates**, and add Frida-specific detection to the native layer.
- **Combine `isMock()` with other signals** — provider count, provider names, `LOCATION_MODE` — rather than trusting a single API.
