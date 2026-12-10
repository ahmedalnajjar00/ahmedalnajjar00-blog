---
title: "Autopilot — HTB Season 12 (Grommunio RCE → PHP-FPM → Postfix root)"
published: 2026-10-04
description: "A long groupware-and-mail chain built on Grommunio. The foothold is web-based code execution in the groupware; the escalation walks through a local service…"
tags: [htb, season-12, week-4, autopilot, windows, insane, grommunio, php, php-fpm, postfix, privesc]
category: "network"
draft: false
---

> [!WARNING]
> **Week 4 · Windows · Insane.** Overview only — Season 12 is active content, so this covers the approach and lessons, not a working walkthrough. A full write-up will follow once the box retires.

## At a glance

A long groupware-and-mail chain built on **Grommunio**. The foothold is web-based code execution in the groupware; the escalation walks through a local service socket, an administrative API, and finally the mail transport agent's configuration to reach root. It rewards patience and careful service enumeration.

## Attack path (high level)

1. **Grommunio** web surface → PHP code execution as the groupware web user.
2. Abuse of a local **PHP-FPM socket** to execute in the context of the groupware service account.
3. Takeover of the groupware **admin API** to gain administrative control of the platform.
4. Root on the mail host by abusing a **Postfix** configuration directory that runs attacker-controlled content as the mail daemon.
5. Post-root, the box continues into **S/MIME** mail handling as additional surface.

## Key techniques

- Web-to-RCE in a groupware stack
- Local FPM socket abuse for a service-account pivot
- Administrative-API takeover
- Mail-transport (Postfix) configuration abuse for privilege escalation

## Lessons

- Groupware platforms bundle many services — each one is its own trust boundary.
- A writable daemon configuration directory is a root primitive, not a cosmetic bug.
