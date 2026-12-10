---
title: "Unclaimed — HTB Season 12 (Prompt injection → SQL sysadmin → SeBackupPrivilege)"
published: 2026-10-25
description: "A Windows/MSSQL box fronted by an AI chatbot. Prompt injection turns the chatbot into an arbitrary SQL client; a chain of SQL impersonations reaches sysadm…"
image: "/img/htb/solved/unclaimed.png"
tags: [htb, season-12, week-7, unclaimed, windows, medium, prompt-injection, mssql, dpapi, sebackupprivilege, privesc]
category: "network"
draft: false
---

## Overview of the Unclaimed Machine on Hack The Box

Unclaimed sits in the Medium tier and is a Windows box fronted by an AI chatbot sitting on top of an MSSQL database. It is a very current flavour of Medium: the entry point is not a classic injection in a form field but a language model that can be talked into doing things it should not, and the rest of the box is a fairly traditional SQL Server escalation once you are behind it.

The mindset that works here is to treat the chatbot as an under-privileged database client with a persuadable front end. Rather than attacking the model for its own sake, you use it as a conduit to the database behind it, and then think in classic MSSQL terms — logins, impersonation, and the privileges of whatever account you eventually become. The AI is the door; SQL Server is the house.

## Initial Foothold

The foothold is a **prompt-injection** attack against the chatbot that turns it into a client for running arbitrary SQL behind the scenes. Once you can issue your own queries through it, you are no longer limited to whatever the application intended to expose.

From that position the chain is a SQL Server escalation: a sequence of login impersonations climbs up to `sysadmin`, which in turn enables command execution and the user flag. The later stages are about recovering an encrypted credential — decrypting it off the Service Master Key through the DPAPI-to-AES path (with the gotcha of using byte length rather than character length when pulling the ciphertext) — and the recovered account (`svc_wtbackup`) holding **SeBackupPrivilege**, which is enough to read protected files and reach root.
