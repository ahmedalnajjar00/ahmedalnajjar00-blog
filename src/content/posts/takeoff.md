---
title: "Takeoff — HTB Season 12 (Linux · Hard)"
published: 2026-10-18
description: "Another airport-themed chain, and the big lesson is reverse-engineering a signed boarding-pass QR code. Template injection leaks the signing material, you…"
image: "/img/htb/solved/takeoff.png"
tags: [htb, season-12, week-6, takeoff, linux, hard, qr, ssti, lfi, n8n, container-escape, privesc]
category: "network"
draft: false
---

![Solved — Takeoff (ahmedalnajjar00)](/img/htb/solved/takeoff.png)

> [!WARNING]
> **Week 6 · Linux · Hard.** Overview only — Season 12 is active content, so this covers the approach and lessons, not a working walkthrough. A full write-up will follow once the box retires.

## At a glance

Another airport-themed chain, and the big lesson is **reverse-engineering a signed boarding-pass QR code**. Template injection leaks the signing material, you forge a QR the unauthenticated check-in endpoint trusts, and that lands code execution. Root is a container-to-host story via a bind mount and a cross-boundary SUID binary.

## Attack path (high level)

1. Walk the full web user journey to map the check-in flow and the QR it issues.
2. Analyse the **QR structure and signing rule** so a forged pass can be produced.
3. **SSTI → LFI** exposes the environment secrets, including the signing key material.
4. Forge a QR and hit the **unauthenticated check-in** endpoint → code execution.
5. Abuse the **n8n** automation API to get root inside the container.
6. A **bind mount** maps a host home directory into the container → SSH as that host user.
7. A **SUID** binary visible across the mount boundary gives root on the host.

## Key techniques

- Reverse-engineering and forging a signed QR payload
- SSTI chained into LFI to recover signing secrets
- Unauthenticated-endpoint RCE via a forged token
- n8n automation abuse; bind-mount and cross-boundary SUID for container escape

## Lessons

- Verify you hold the real signing key *before* forging — it saves hours.
- Container isolation is only as strong as the mounts and SUID binaries it shares with the host.
