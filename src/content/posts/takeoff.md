---
title: "Takeoff — HTB Season 12 (SSTI/LFI → forged-QR RCE → SUID root)"
published: 2026-10-18
description: "Another airport-themed chain, and the big lesson is reverse-engineering a signed boarding-pass QR code. Template injection leaks the signing material, you…"
image: "/img/htb/solved/takeoff.png"
tags: [htb, season-12, week-6, takeoff, linux, hard, qr, ssti, lfi, n8n, container-escape, privesc]
category: "network"
draft: false
---

## Overview of the Takeoff Machine on Hack The Box

Takeoff sits in the Hard tier and is a Linux box, another entry in the season's airport theme — and the standout lesson here is reverse-engineering a signed boarding-pass QR code. Hard is the right label, because the box asks you to understand a system well enough to forge something it considers trustworthy, rather than simply finding a single bug and firing an exploit.

The mindset Takeoff rewards is patience with the application's own logic before reaching for an exploit. You need to map how the check-in flow works and how the QR is constructed and signed, because the foothold is not "break the server" so much as "produce a pass the server will believe." Treat the web app as a specification to be learned, and the later injection bugs become the means to recover the one secret that makes the forgery possible.

## Initial Foothold

Start by walking the full web user journey, mapping the check-in flow and the QR code it issues to a passenger. With that behaviour understood, analyse the QR's structure and the rule by which it is signed — this is the groundwork that makes a forged pass possible rather than guesswork.

The exploit that unlocks the forgery is a template-injection chain: **SSTI leads to LFI**, which exposes the environment secrets, including the signing-key material the application uses to validate passes. Armed with that key you can forge a QR code and submit it to the unauthenticated check-in endpoint, which treats it as genuine and gives you code execution. That is the foothold; from there the path runs through the n8n automation API for root inside a container, a bind-mounted host home directory for an SSH pivot, and a SUID binary visible across the mount boundary for root on the host.
