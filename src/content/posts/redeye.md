---
title: "RedEye - HTB Season 12 (XSLT RCE → Rocket.Chat admin → ESC13 root)"
published: 2026-11-01
description: "A chain of small trust failures that starts on a Linux geospatial server and ends at Domain Admin through AD CS. Highlights: unauthenticated XSLT execution…"
image: "/img/htb/solved/redeye.webp"
tags: [htb, season-12, week-8, redeye, windows, hard, geonetwork, xslt, rocket-chat, adcs, esc13, ouned, kerberos]
category: "network"
draft: false
---

## Overview of the RedEye Machine on Hack The Box

RedEye sits in the Hard tier and is best understood as a chain of small trust failures that begins on a Linux geospatial server and ends at Domain Admin through AD CS. It is a Hard that feels long rather than brutal: no single step is impossible, but there are many of them, and they cross from a web application into an Active Directory environment and then deep into certificate-services abuse.

The mindset RedEye rewards is comfort with pivoting across very different technologies in one engagement - a geospatial web stack, a chat platform, and the internals of Active Directory Certificate Services. Each stage leaks just enough to reach the next, so the discipline is to fully exploit each foothold's reach (file read, settings, messages) before moving on, because a secret dropped early is often what makes a much later step possible.

## Initial Foothold

The foothold is on the Linux side. GeoNetwork accepts an unauthenticated formatter and executes **XSLT** through Java, which gives remote code execution on the geo server. That initial execution is then widened with a crafted raster definition (a VRT) that provides file read and command execution as the ingestion user, which in turn exposes an environment file containing Active Directory credentials.

With those credentials in hand, the chain pivots into the internal network with chisel and turns toward the domain. The later path runs through Rocket.Chat's unauthenticated Moleculer event bus to become chat admin and harvest a user's temporary AD password (which must be set via a SAMR password change rather than a direct logon), then onward to a workstation foothold and finally root via **ESC13** and an OU GPO-link abuse that runs a scheduled task as SYSTEM on the DC.
