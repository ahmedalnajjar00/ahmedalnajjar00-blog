---
title: "Stream — HTB Season 12 (Linux · Medium)"
published: 2026-09-27
description: "An aviation data-platform box. The foothold comes from an unauthenticated Spring Boot Actuator endpoint leaking secrets from memory; root comes from a Clic…"
image: "/img/htb/solved/stream.webp"
tags: [htb, season-12, week-3, stream, linux, medium, spring-boot, actuator, xxe, clickhouse, credential-reuse, privesc]
category: "network"
draft: false
---

![Solved — Stream (ahmedalnajjar00)](/img/htb/solved/stream.webp)

> [!WARNING]
> **Week 3 · Linux · Medium.** Overview only — Season 12 is active content, so this covers the approach and lessons, not a working walkthrough. A full write-up will follow once the box retires.

## At a glance

An aviation data-platform box. The foothold comes from an **unauthenticated Spring Boot Actuator** endpoint leaking secrets from memory; root comes from a **ClickHouse file-write** that poisons a script a root service runs on a timer. The spine of the box is *credential reuse* and *backup hygiene*.

## Attack path (high level)

1. An unauthenticated Actuator **heapdump** leaks in-memory database credentials.
2. An **XXE** in the flight-data ingest parser becomes an exfiltration channel into ClickHouse, readable with the leaked account.
3. **Credential reuse** — the message-bus (Kafka) password is also an SSH password, giving a shell as a service user.
4. No rate-limiting on `su` allows brute-forcing another local user → user flag.
5. A **backup snapshot** of the database logs leaks the ClickHouse default password.
6. ClickHouse's `file()` function overwrites a script executed by a **root systemd oneshot** → root.

## Key techniques

- Mining a Spring Boot Actuator heapdump for live secrets
- XXE used as a database-backed exfiltration oracle
- Credential reuse across Kafka / SSH / ClickHouse
- `su` brute force with no lockout
- Backups as loot; a DB `file()` write as a root code-exec primitive

## Lessons

- Secrets in a process heap are as good as plaintext — never expose Actuator unauthenticated.
- One reused password collapses several trust boundaries at once.
- Treat backup snapshots as sensitive as the live data they copy.
