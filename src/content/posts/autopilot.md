---
title: "Autopilot — HTB Season 12 (Grommunio RCE → PHP-FPM → Postfix root)"
published: 2026-10-04
description: "A long groupware-and-mail chain built on Grommunio. The foothold is web-based code execution in the groupware; the escalation walks through a local service…"
tags: [htb, season-12, week-4, autopilot, windows, insane, grommunio, php, php-fpm, postfix, privesc]
category: "network"
draft: false
---

## Overview of the Autopilot Machine on Hack The Box

Autopilot sits in the Insane tier and is a long groupware-and-mail chain built on Grommunio. The Insane label is earned less by any single hard exploit and more by the length and discipline the box demands: it is a sequence of context shifts, each one moving you from one service identity to the next, and losing track of which account you are at any moment is the easiest way to get lost.

The mindset Autopilot rewards is the same one that works on a real mail platform assessment — think in terms of the services and the accounts that run them. The groupware web tier, the PHP-FPM worker, the service account, and the mail daemon are distinct trust boundaries, and the whole chain is about crossing them one at a time. Keep clean notes on what each identity can touch, because the escalation is a walk across those boundaries rather than a single leap.

## Initial Foothold

The foothold is web-based code execution in the Grommunio groupware surface, giving you execution as the groupware web user. That is the entry point, and it is deliberately not the end of the story — the web user is a low-privileged identity with little of direct value.

From there the escalation walks through a local **PHP-FPM socket** to execute in the context of the groupware service account, then takes over the groupware admin API to gain administrative control of the platform. Root on the mail host comes from abusing a Postfix configuration directory that runs attacker-controlled content as the mail daemon, and the box continues past that point into S/MIME mail handling as additional surface.
