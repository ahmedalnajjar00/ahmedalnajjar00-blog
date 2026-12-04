---
title: "DutyBound — HTB Season 12 (Linux · Medium)"
published: 2026-10-11
description: "An airport duty-free themed box. The standout stage is reconstructing a valid boarding-pass barcode (BCBP) by using the application as an oracle — field by…"
image: "/img/htb/solved/dutybound.webp"
tags: [htb, season-12, week-5, dutybound, linux, medium, barcode, sql-injection, x11, privesc]
category: "network"
draft: false
---

![Solved — DutyBound (ahmedalnajjar00)](/img/htb/solved/dutybound.webp)

> [!WARNING]
> **Week 5 · Linux · Medium.** Overview only — Season 12 is active content, so this covers the approach and lessons, not a working walkthrough. A full write-up will follow once the box retires.

## At a glance

An airport duty-free themed box. The standout stage is **reconstructing a valid boarding-pass barcode (BCBP)** by using the application as an oracle — field by field — until it accepts the payload. From there it is a database-injection foothold and a clever **X11** pivot to a desktop user before a scripting flaw gives root.

## Attack path (high level)

1. Web enumeration shows a verification flow that only triggers once a valid boarding pass is supplied.
2. Rebuild a valid **BCBP** by probing the app as an oracle for each field length and value.
3. A supplied field reaches the database → **SQL injection**, then code execution via a stacked query (as the database user).
4. **X11 pivot**: drive the running desktop session with synthetic input (XTEST) to act as the kiosk user → user flag.
5. Privilege escalation: a root-run script processes an attacker-controllable file; abusing it yields root (watch the systemd cgroup behaviour that kills naive attempts).

## Key techniques

- Protocol/oracle reconstruction of a signed boarding-pass barcode
- SQL injection to stacked-query code execution
- X11 / XTEST synthetic-input pivot to a desktop user
- Root-run script abuse with a systemd cgroup gotcha

## Lessons

- When a check "just works," model its input format precisely — the oracle is usually the app itself.
- A reachable X server is a lateral-movement surface, not just a GUI.
