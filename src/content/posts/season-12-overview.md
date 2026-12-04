---
title: "Hack The Box Season 12 — Overview"
published: 2026-11-10
description: "Season 12 ran a wide spread: aviation/airport-themed web chains, groupware and mail stacks, and a strong run of Active Directory and cloud/container boxes.…"
image: "/img/htb/season12-results.png"
tags: [htb, season-12, overview]
category: "Hack The Box"
draft: false
---

> [!WARNING]
> **High-level only.** Season 12 machines are active content, so each page is an **overview** — the approach and lessons, not a working walkthrough. Full write-ups are published once a box **retires** (see [Nimbus](/posts/nimbus-htb-writeup/)).

Season 12 ran a wide spread: aviation/airport-themed web chains, groupware and mail stacks, and a strong run of **Active Directory** and **cloud/container** boxes. My run: **Platinum** tier, rank around **#933**.

![My Season 12 results — Platinum tier, machines owned (user and system)](/img/htb/season12-results.png)

## Machines

| Week | Machine | OS | Difficulty | One-line approach |
|---|---|---|---|---|
| 1 | [Layover](/posts/layover/) | Linux | Medium | RDP → Wi-Fi sniff → Craft CMS RCE → CUPS root |
| 2 | [Touch](/posts/touch/) | Windows | Easy | _overview pending_ |
| 3 | [Stream](/posts/stream/) | Linux | Medium | Actuator heapdump → XXE → credential reuse → ClickHouse file-write to root |
| 4 | [Autopilot](/posts/autopilot/) | Windows | Insane | Grommunio web RCE → FPM socket → admin API → Postfix root |
| 5 | [DutyBound](/posts/dutybound/) | Linux | Medium | Boarding-pass forgery → SQLi RCE → X11 pivot → root |
| 6 | [Takeoff](/posts/takeoff/) | Linux | Hard | QR forgery + SSTI/LFI → unauth RCE → n8n → bind-mount → root |
| 7 | [Unclaimed](/posts/unclaimed/) | Windows | Medium | Chatbot prompt-injection SQL → xp_cmdshell → DPAPI decrypt → SeBackupPrivilege |
| 8 | [RedEye](/posts/redeye/) | Windows | Hard | GeoNetwork XSLT RCE → pivot → Rocket.Chat admin → ESC13 + OUned |
| 9 | [Handler](/posts/handler/) | Windows | Insane | Credential Roaming + DPAPI → PKINIT → AD CS cert impersonation |

_More machines are added as I finish and clear them._
