---
title: "Unclaimed — HTB Season 12 (Windows · Medium)"
published: 2026-10-25
description: "A Windows/MSSQL box fronted by an AI chatbot. Prompt injection turns the chatbot into an arbitrary SQL client; a chain of SQL impersonations reaches sysadm…"
image: "/img/htb/solved/unclaimed.png"
tags: [htb, season-12, week-7, unclaimed, windows, medium, prompt-injection, mssql, dpapi, sebackupprivilege, privesc]
category: "network"
draft: false
---

![Solved — Unclaimed (ahmedalnajjar00)](/img/htb/solved/unclaimed.png)

> [!WARNING]
> **Week 7 · Windows · Medium.** Overview only — Season 12 is active content, so this covers the approach and lessons, not a working walkthrough. A full write-up will follow once the box retires.

## At a glance

A Windows/MSSQL box fronted by an **AI chatbot**. Prompt injection turns the chatbot into an arbitrary SQL client; a chain of SQL impersonations reaches `sysadmin` and a shell. The heart of the box is **decrypting a stored SQL credential** (Service Master Key + DPAPI + AES), where a subtle `LEN()` vs `DATALENGTH()` mistake stalls everyone.

## Attack path (high level)

1. **Prompt injection** against the chatbot → run arbitrary SQL behind it.
2. SQL-login impersonation chain escalates to `sysadmin`, enabling command execution → user flag.
3. Enumerate stored **proxies and credentials**; identify an encrypted secret worth recovering (and an intended bait job to avoid).
4. **Decrypt the credential** off the Service Master Key → DPAPI → AES path. The gotcha: use byte length (`DATALENGTH`), not character length (`LEN`), when pulling the ciphertext.
5. The recovered account (`svc_wtbackup`) holds **SeBackupPrivilege** → read protected files → root.

## Key techniques

- LLM prompt injection as a SQL-execution channel
- MSSQL login impersonation to `sysadmin`
- Service Master Key / DPAPI / AES credential decryption
- `SeBackupPrivilege` for privileged file read

## Lessons

- An AI feature wired to a database is just another injection surface.
- When decrypting, byte length and character length are not the same — that one detail gates the whole box.
