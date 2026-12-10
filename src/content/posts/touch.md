---
title: "Touch - HTB Season 12 (serial-leak login → kiosk escape → DLL plugin SYSTEM)"
published: 2026-09-20
description: "An airport self-service-kiosk box: an unauthenticated API leaks a device serial that doubles as the admin password, a forced scanner error breaks out of the kiosk to a shell, and a SYSTEM printer service that auto-loads plugins from a writable folder gives root."
image: "/img/htb/solved/touch.png"
tags: [htb, season-12, week-2, touch, windows, easy, kiosk-escape, dll-hijacking, iot, privesc]
category: "network"
draft: false
---

## Overview of the Touch Machine on Hack The Box

Touch sits in the Easy tier and is a Windows box built around an airport self-service kiosk - a "Nexion DeviceHub" building-management device. Easy here does not mean trivial; it means the individual steps are clean once you see them, and the whole box is a study in trust that was never verified. A device identifier that should be meaningless turns out to be a password, a locked-down kiosk turns out to have a way out, and a privileged service turns out to run code it should never have loaded.

The mindset that works is to treat every piece of information the device volunteers as a potential credential or a potential escape, rather than as harmless metadata. A serial number, an error dialog, and a plugins folder are not obviously dangerous on their own - the box is about noticing that each of them is exactly one trust assumption away from giving you more than it should.

## Initial Foothold

The scan shows the usual Windows management ports - `135` (RPC), `3389` (RDP), `5985` (WinRM) - and the one that stands out, `8443`, serving a custom **Nexion DeviceHub** web application (its `/evox/about` endpoint even fingerprints a Niagara/Tridium-style framework). The foothold lives entirely on that web surface. Fuzzing underneath it turns up an `/api/status` endpoint that answers **without authentication** and leaks the device serial number.

That serial is the whole key to the front door: the DeviceHub login treats the serial number as the default password, so it logs you straight into the dashboard, which in turn hands over real Windows credentials for `KioskUser`. Those let you RDP in - but you land inside a restricted kiosk shell rather than a normal desktop. The breakout is the clever part: take the document scanner "offline" from the DeviceHub dashboard, trigger a scan, and the resulting error presents a clickable link that opens a browser. From the browser, `Ctrl+O` and typing the path to `C:\Windows\System32\cmd.exe` gives you a real shell as `KIOSK-042\KioskUser`, which is the genuine foothold on the box and where the path toward the SYSTEM-level printer service begins.
