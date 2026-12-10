---
title: "Stream - HTB Season 12 (Actuator heapdump → XXE → ClickHouse root)"
published: 2026-09-27
description: "An aviation data-platform box. The foothold comes from an unauthenticated Spring Boot Actuator endpoint leaking secrets from memory; root comes from a Clic…"
image: "/img/htb/solved/stream.webp"
tags: [htb, season-12, week-3, stream, linux, medium, spring-boot, actuator, xxe, clickhouse, credential-reuse, privesc]
category: "network"
draft: false
---

## Overview of the Stream Machine on Hack The Box

Stream sits in the Medium tier and is a Linux box themed around an aviation data platform. What makes it a good Medium is that it is built on very real-world mistakes: a management endpoint left exposed, a parser that trusts external entities, and passwords reused across services. None of those is exotic, but stacked together they take you from an anonymous visitor to a shell and then onward toward root.

The mindset to carry through Stream is to follow secrets rather than exploits. Each stage hands you a piece of credential material, and the question is always "where else does this unlock something." The box rewards careful note-keeping about which account can read which service, because the escalation path is really a map of trust between the database, the message bus, and the system accounts.

## Initial Foothold

The foothold begins with the data platform's Spring Boot backend. An unauthenticated **Actuator** endpoint - a heapdump - is exposed, and dumping it leaks database credentials straight out of the application's memory. That is the first secret, and it is enough to start reading data you should not be able to reach.

From there the chain turns an **XXE** in the flight-data ingest parser into an exfiltration channel, pulling information into ClickHouse that the leaked account can read. The genuine shell comes from credential reuse: the message-bus (Kafka) password turns out to also be an SSH password, giving a login as a service user. That is the real foothold on the host, and the path toward root continues through a leaked ClickHouse default password and a `file()`-function write against a script a root systemd oneshot executes.
