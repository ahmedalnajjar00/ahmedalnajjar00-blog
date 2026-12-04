---
title: "Handler — HTB Season 12 (Windows · Insane)"
published: 2026-11-08
description: "Handler sits in the Insane tier: an assumed-breach, Kerberos-only Active Directory box that starts from DPAPI credential-roaming material."
image: "/img/htb/solved/handler.png"
tags: [htb, season-12, week-9, handler, windows, insane, active-directory, kerberos, credential-roaming, dpapi, adcs, pkinit]
category: "network"
draft: false
---

![Solved — Handler (ahmedalnajjar00)](/img/htb/solved/handler.png)

## Overview of the Handler Machine on Hack The Box

Handler sits in the Insane tier, and that label answers the main question straight away: yes, Handler is considered an Insane difficulty machine on HackTheBox. That alone should shape your expectations before you start. Given credentials: ext.dmalik / HTB-AirwaysAudit2026!. Also this time, we have a downloadable zip file – Dmalik-PC01.zip.

Instead of treating Handler like a quick shell challenge, think of it as a test of structure. Your enumeration must be disciplined, your notes must be clean, and your assumptions must be checked often. Insane machines are rarely solved by one lucky guess. They usually demand a full chain, careful validation, and patience from start to finish.

## Initial Foothold

Start with the corporate VPN only, using the provided Dmalik-PC01.ovpn configuration, and verify that you receive tun1 with an address in 10.8.0.0/24 such as 10.8.0.2. You do not need the OT VPN for the very first foothold; that second tunnel becomes relevant later when the path moves toward the operational-technology side. As soon as you begin interacting with the domain, remember two environmental constraints: NTLM is disabled domain-wide, so authentication must be Kerberos, and the domain controller's clock is roughly seven hours ahead of Kali, so Kerberos operations will fail with clock-skew errors unless you wrap them with faketime using the DC's live time from port 88.

Using the provided audit account ext.dmalik and its password, request a Kerberos TGT with getTGT.py against 192.168.37.1, then export the resulting .ccache as KRB5CCNAME. From that point onward, enumerate LDAP with Kerberos-backed tooling rather than trying password or NTLM-based queries. The goal of this enumeration is not to spray every account or chase every service principal; it is to identify which user objects contain credential-roaming material. In particular, look for users whose LDAP attributes include DPAPI-related credential-roaming data, because that is the first real foothold on this box.

A common trap at this stage is Kerberoasting svc_sql; that hash is intentionally not crackable and should not consume your time. Instead, focus on the user objects that expose DPAPI credential-roaming attributes over LDAPS. Read those attributes carefully, determine which account they belong to, and recover the roaming credential material using that account's SID and password. The recovered material leads to a client certificate for an internal web service on the corporate side, which is the actual next step after initial enumeration.
