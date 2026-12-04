---
title: "RedEye — HTB Season 12 (Windows · Hard)"
published: 2026-11-01
description: "A chain of small trust failures that starts on a Linux geospatial server and ends at Domain Admin through AD CS. Highlights: unauthenticated XSLT execution…"
image: "/img/htb/solved/redeye.webp"
tags: [htb, season-12, week-8, redeye, windows, hard, geonetwork, xslt, rocket-chat, adcs, esc13, ouned, kerberos]
category: "network"
draft: false
---

![Solved — RedEye (ahmedalnajjar00)](/img/htb/solved/redeye.webp)

> [!WARNING]
> **Week 8 · Windows · Hard.** Overview only — Season 12 is active content, so this covers the approach and lessons, not a working walkthrough. A full write-up will follow once the box retires.

## At a glance

A chain of small trust failures that starts on a Linux geospatial server and ends at Domain Admin through **AD CS**. Highlights: unauthenticated XSLT execution in GeoNetwork, a chat-platform event-bus that hands you admin, and a root path built on **ESC13** plus **OUned** GPO poisoning. Two time-sinks — an *expired* (not stale) password and Kerberos clock skew — cost more than the exploitation.

## Attack path (high level)

1. **GeoNetwork** accepts an unauthenticated formatter and executes **XSLT** through Java → RCE on the geo server.
2. A crafted raster definition (VRT) gives file read and command execution as the ingestion user, exposing an environment file with **AD credentials**.
3. Pivot into the internal network with **chisel**.
4. **Rocket.Chat**'s unauthenticated Moleculer event bus lets you change settings and become chat admin; private messages leak a user's **temporary AD password**.
5. The temporary password is **expired, not stale** — a direct logon is rejected, but a **SAMR password change** sets a new one.
6. That user is local admin on a workstation → user flag, and has RDP + GP management on the DC.
7. Root is **ESC13**: enroll in a template whose issuance policy is linked to a privileged group, so PKINIT puts that group's SID in the ticket; **OUned** then poisons an OU's GPO link so a scheduled task runs as SYSTEM on the DC → root.

## Key techniques

- GeoNetwork unauthenticated XSLT RCE; VRT file-read/exec
- chisel pivoting; Rocket.Chat Moleculer bus abuse
- SAMR password change for an expired account; PKINIT with clock-skew correction
- AD CS **ESC13** issuance-policy abuse and **OUned** GPO poisoning

## Lessons

- Check `pwdLastSet` and the computed account flags before assuming a password is simply wrong.
- Sync your clock to the KDC before any PKINIT attempt.
