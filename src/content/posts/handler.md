---
title: "Handler — HTB Season 12 (Windows · Insane)"
published: 2026-11-08
description: "An assumed-breach AD box that is deliberately hardened: NTLM disabled, LDAP protections enforced, and a large clock skew on the domain controller. The path…"
tags: [htb, season-12, week-9, handler, windows, insane, active-directory, kerberos, credential-roaming, dpapi, adcs, pkinit]
category: "Hack The Box"
draft: false
---

> [!WARNING]
> **Week 9 · Windows · Insane.** Overview only — Season 12 is active content, so this covers the approach and lessons, not a working walkthrough. A full write-up will follow once the box retires.

## At a glance

An assumed-breach AD box that is deliberately hardened: **NTLM disabled**, LDAP protections enforced, and a large clock skew on the domain controller. The path runs entirely over Kerberos and leans on **Credential Roaming + DPAPI** recovery and an **AD CS** certificate-mapping abuse.

## Attack path (high level)

1. Start from a supplied audit account and VPN profile; enumerate LDAP **over Kerberos only** (NTLM is off, clock must be corrected first).
2. Pull a user's **Credential Roaming** attributes and recover the **DPAPI** master key offline.
3. That unlocks a stored **webmail client certificate**; the mailbox contains an administrator **PFX** and an OT VPN profile.
4. **PKINIT** authentication as the admin mail user.
5. A vulnerable **smartcard-enrollment template** plus write access to another user's `altSecurityIdentities` enables **certificate-based impersonation** of that user.
6. Additional surface: an OT network and Flask HMI, MSSQL on a second server, and a local escalation via `SeRelabelPrivilege`.

## Key techniques

- Kerberos-only enumeration against an NTLM-disabled domain
- Credential Roaming extraction and offline DPAPI master-key recovery
- AD CS certificate mapping via `altSecurityIdentities`; PKINIT impersonation
- `SeRelabelPrivilege` local escalation

## Lessons

- "NTLM disabled" removes your easy wins but not Kerberos and certificate paths.
- Credential Roaming data plus a recoverable DPAPI key is a full credential-theft chain.
