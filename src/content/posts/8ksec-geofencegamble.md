---
title: "GeofenceGamble - 8kSec (The Ultimate Game of Speed)"
published: 2026-07-15
description: "A full walkthrough of the 8kSec GeofenceGamble challenge: defeating a location-based game's 17-check root/emulator detection, its native JNI checks, and its mock-location detection entirely at runtime with Frida, then collapsing the distance maths so every relic is in range - no static patching."
image: "/img/certs/8ksec/geofencegamble.jpg"
tags: [android, 8ksec, mobile-hacking-lab, frida, geofencing, location-spoofing, root-detection, jni, reverse-engineering]
category: "mobile"
chain: ["RootDetector (17 checks) → false", "NativeRootChecker JNI → false", "LocationUtils distance → 0", "Location.distanceBetween patched", "every relic in range → collect"]
draft: false
---

## The challenge

GeofenceGamble - *The Ultimate Game of Speed* - is a location-based game: you walk around the real world to collect virtual relics when you are physically within range of one. The target package is `com.eightksec.geofencegamble`. The task is to **collect relics without being there**, by finding and abusing a weakness in how the app verifies location - on devices up to Android 15, **with no static patching**, and without tripping the game's anti-cheat.

Hackers are supposed to be lazy, as the brief itself jokes. So instead of travelling, we convince the app the distance to every relic is zero.

Tools: **jadx-gui** for the static review, **IDA Pro** for the native library, and **Frida** for the runtime work.

## Reconnaissance in jadx-gui

Open the APK in **jadx-gui**. The manifest is reassuring for us: `ACCESS_FINE_LOCATION` / `ACCESS_COARSE_LOCATION` (the app uses the standard Android location APIs, so a normal hook applies), `usesCleartextTraffic="true"` (a MITM surface we will not even need), a `<queries>` entry for Google Maps (used for the map display, not anti-cheat), and - tellingly - **no SafetyNet / Play Integrity** metadata. `minSdk=24`, `targetSdk=34`. Package names are not obfuscated, which makes everything that follows easier:

```text
com.eightksec.geofencegamble/
├── security/RootDetector.kt   NativeRootChecker.kt
├── service/LocationService.kt
├── viewmodel/GameViewModel.kt
└── utils/LocationUtils.kt
```

## The anti-cheat, in detail

`RootDetector.isDeviceRootedOrEmulator()` runs **17 independent checks**, and if **any** returns true the app throws a security-failure screen:

```kotlin
fun isDeviceRootedOrEmulator(): Boolean {
    return checkSuPaths() || checkBuildTags() || checkDangerousProps() ||
           canWriteToSystemFolder() || checkForHooks() || checkForMagisk() ||
           checkForRootManagementApps() || checkForDangerousApps() ||
           checkForBusyBox() || checkSELinuxPermissive() || checkForEmulatorFiles() ||
           checkEmulatorProps() || /* …native checks… */
}
```

The native layer (`libgeofencegamble_native.so`, confirmed in **IDA Pro**) adds `checkSuExistsNative()` (an `access()` on SU paths) and `checkReadableProcMapsNative()` (opens `/proc/self/maps` and scans for `xposed`, `magisk`, `substrate`). The crucial gap: that `/proc/self/maps` scanner hunts for `xposed`/`magisk`/`substrate` but **never** for `frida` or `gadget`. That is our way in.

## The location flow

Location is trusted directly, and the distance check is pure client-side maths:

```kotlin
// LocationService.kt reads the device location via standard APIs
// GameViewModel.kt -> collectSelectedRelic() allows the collect when:
if (LocationUtils.isWithinCollectionRadius(userLoc, relicLoc)) { /* allow */ }
// isWithinCollectionRadius() ultimately calls LocationUtils.calculateDistance()
// and android.location.Location.distanceBetween()
```

Nothing on a server validates the device state or the coordinates. Every control - root detection, mock detection, distance - is evaluated in-process. Since static patching is forbidden, **Frida** is the clean path: it works in memory and leaves the APK untouched.

## The Frida script

The script neutralises each layer in turn: the 17 Java root checks, the two native JNI wrappers, the distance maths (both the app's own helper and the Android framework API), and the legacy mock-location setting. This is the real bypass used to solve it:

```javascript
Java.perform(function () {
  // 1) Root / emulator detection (Java)
  var RootDetector = Java.use("com.eightksec.geofencegamble.security.RootDetector");
  RootDetector.isDeviceRootedOrEmulator.implementation = function () { return false; };
  ["checkSuPaths","checkBuildTags","checkDangerousProps","canWriteToSystemFolder",
   "checkForHooks","checkForMagisk","checkForRootManagementApps","checkForDangerousApps",
   "checkForBusyBox","checkSELinuxPermissive","checkForEmulatorFiles","checkEmulatorProps",
   "checkEmulatorHardwareName","checkQemuProps","checkNativeRootIndicators",
   "detectMagiskUnixDomainSocket"].forEach(function (m) {
     try { RootDetector[m].implementation = function () { return false; }; } catch (e) {}
  });

  // 2) Native root checks (JNI wrappers)
  var NRC = Java.use("com.eightksec.geofencegamble.security.NativeRootChecker");
  NRC.checkSuExists.implementation = function () { return false; };
  NRC.checkProcMaps.implementation = function () { return false; };

  // 3) Collapse the distance maths -> every relic is "in range"
  var LU = Java.use("com.eightksec.geofencegamble.utils.LocationUtils");
  LU.isWithinCollectionRadius.implementation = function (u, r) { return true; };
  LU.calculateDistance.implementation = function (a, b, c, d) { return 0.0; };

  // 4) Android framework distance API -> 0 metres
  var Loc = Java.use("android.location.Location");
  Loc.distanceBetween.overload('double','double','double','double','[F')
     .implementation = function (lat1, lon1, lat2, lon2, out) { out[0] = 1.0; out[1] = 0.0; out[2] = 0.0; };

  // 5) Legacy mock-location setting
  var Sec = Java.use("android.provider.Settings$Secure");
  Sec.getString.overload("android.content.ContentResolver","java.lang.String")
     .implementation = function (r, name) {
       return name === "mock_location" ? "0" : this.getString(r, name);
  };
  console.log("[*] GeofenceGamble bypass active");
});
```

Patching the distance to `0.0` (and `isWithinCollectionRadius` to `true`) is cleaner than spoofing GPS coordinates: whatever relic we select, the range check passes, so we never have to know or inject real latitudes and longitudes.

## Running it

```bash
frida -U -f com.eightksec.geofencegamble -l bypass.js --no-pause
```

The "SECURITY CHECK FAILED" screen never appears and the map loads normally. Each `checkXxx -> false` line prints as the app calls it, confirming the hooks fired. We pick any relic and tap **Collect** - because the distance evaluates to `0m`, the collection succeeds, wherever we actually are.

## Why it works

- **Client-side trust** - nothing on a server validates the coordinates or the device state.
- **Standard-API detection** - `isMock()`, `File.exists()`, `Runtime.exec()`, and `Location.distanceBetween()` are all trivial to intercept at runtime.
- **No anti-Frida** - the native scanner hunts for `xposed`/`magisk`/`substrate`, never `frida`/`gadget`.
- **No integrity checks** - no signature verification, no native checksums, no obfuscation to slow a hook down.

## Mitigations

- **Validate movement physics server-side** (feasible speed, distance over time) and cross-check against cell-tower / Wi-Fi BSSID geolocation.
- **Add device attestation** (Play Integrity) before trusting a device's location at all.
- **Detect impossible travel and constant / linear coordinates**, and add Frida-specific detection to the native layer.
- **Never trust a single client-side distance computation** - the one value the whole game hinges on should not be a number the client can rewrite in memory.
