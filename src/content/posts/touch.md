---
title: "Touch — HTB Season 12 (serial-leak login → kiosk escape → DLL plugin SYSTEM)"
published: 2026-09-20
description: "An airport self-service-kiosk box: an unauthenticated API leaks a device serial that doubles as the admin password, a forced scanner error breaks out of the kiosk to a shell, and a SYSTEM printer service that auto-loads plugins from a writable folder gives root."
image: "/img/htb/solved/touch.png"
tags: [htb, season-12, week-2, touch, windows, easy, kiosk-escape, dll-hijacking, iot, privesc]
category: "network"
draft: false
---

> [!WARNING]
> **Week 2 · Windows · Easy.** Overview only — Season 12 is active content, so this covers the approach and lessons, not a working walkthrough. A full write-up will follow once the box retires.

## At a glance

An airport self-service-kiosk box themed around a "Nexion DeviceHub" building-management device. The whole chain is about trust that was never verified: a device serial number that is both leaked by an unauthenticated API **and** reused as the admin password, a locked-down kiosk you can walk out of through a forced error dialog, and a privileged background service that loads any DLL dropped into a folder the low-privileged user can write to. Foothold is a kiosk breakout as `KioskUser`; root is a SYSTEM-level **DLL plugin hijack**. The box also reuses a name and booking code (`Jenny Crawford` / `KS7X2M`) carried over from Layover.

## Attack path (high level)

1. Scan reveals `135` (RPC), `3389` (RDP), `5985` (WinRM) and the interesting one — `8443`, a custom **Nexion DeviceHub** web app (its `/evox/about` endpoint fingerprints a Niagara/Tridium-style framework).
2. Fuzz under `8443`; `/api/status` answers **without authentication** and leaks the device **serial number** (e.g. `NX-SR-2024-0042`).
3. The DeviceHub login treats the **serial number as the default password** — log in and the dashboard hands over real Windows credentials, `KioskUser` / `K!0sk2026#`.
4. **RDP** in as `KioskUser` — but you land inside a restricted kiosk shell, not a desktop.
5. **Kiosk breakout:** take the document scanner "offline" from the DeviceHub dashboard, then trigger a scan. The resulting error shows a clickable link that opens a browser; `Ctrl+O` → type `C:\Windows\System32\cmd.exe` to launch a real shell as `KIOSK-042\KioskUser` → **user flag**.
6. Enumeration shows a printer service (`C:\Program Files\Nexion Systems\Printer\`) running as **SYSTEM** whose `plugins` folder is writable by `KioskUser` (member of `Printer Administrators`).
7. Decompiling `NexionPrinter.dll` shows the service watches for a `printer-restart.trigger` file and, on each reload, `Assembly.LoadFrom`s every DLL in `plugins` and calls any `Initialize()` method it finds.
8. **Privilege escalation:** drop a malicious plugin exposing `Initialize()` that reads `C:\Users\Administrator\Desktop\root.txt`, write the trigger file, and the SYSTEM service executes it → **root**.

## Key techniques

- Unauthenticated `/api/status` disclosure of a device identifier that is also a credential
- Default-credential logic where the serial number *is* the admin password
- Kiosk/application-whitelisting breakout via a forced error dialog → browser → `Ctrl+O` → `cmd.exe`
- Locating a SYSTEM service with a world-writable plugin directory (`icacls`, `whoami /groups`)
- .NET **DLL plugin hijacking**: `Assembly.LoadFrom` + reflected `Initialize()` + a trigger-file reload loop
- Practical gotchas worth remembering: change the **`<AssemblyName>`** on every rebuild (otherwise .NET serves a cached old assembly), avoid `C:\Windows\Temp` (write-protected here), and prefer a file-write payload over a reverse shell because the host firewall blocks outbound.

## Lessons

- **A serial number is not a secret, and never a password.** Leaking it from an unauthenticated endpoint and accepting it as the admin credential is two failures compounding into instant access.
- **Kiosk lockdowns are only as strong as their error paths.** Any dialog that can reach a file picker or a browser is a breakout; whitelisting must cover the escape hatches, not just the happy path.
- **A privileged service must never load code from a user-writable directory.** The SYSTEM printer service trusting any DLL in `plugins` turned a Modify ACL into full root.
- **Least privilege on group membership matters:** `KioskUser` had no business being in `Printer Administrators` with write access to executable content.
