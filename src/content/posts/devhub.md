---
title: "DevHub — HTB Season 11 (Linux)"
published: 2026-06-10
description: "A very current box themed around MCP (Model Context Protocol) tooling. The foothold is command injection in an MCP inspector's STDIO transport; the finish…"
tags: [htb, season-11, devhub, linux, mcp, command-injection, jupyter, authorization, privesc]
category: "Hack The Box"
draft: false
---

> [!WARNING]
> **Season 11 · Linux.** Overview only — the approach and lessons, not a working walkthrough. A full write-up will follow once the box retires.

## At a glance

A very current box themed around **MCP (Model Context Protocol) tooling**. The foothold is command injection in an MCP inspector's STDIO transport; the finish is calling a **hidden admin tool** that the server exposes but does not advertise. In between, a Jupyter API is driven with nothing but the standard library.

## Attack path (high level)

1. Reach an **MCP inspector** web UI that lets you register a server over a STDIO transport.
2. The STDIO command field is **injectable** → command execution as the MCP dev user (the initial SSRF hypothesis is a dead end; STDIO is the real sink).
3. Lateral movement to an `analyst` user by driving a local **Jupyter API** — no external libraries required.
4. Read the source of an internal ops MCP server and find a **hidden tool**: the `/tools/call` endpoint accepts tool names that are not listed in `/tools/list`.
5. Call that **undocumented admin tool** → root.

## Key techniques

- Command injection via an MCP STDIO transport
- Jupyter API abuse using only the standard library
- Enumerating callable-but-unlisted MCP tools (`/tools/call` vs `/tools/list`)

## Lessons

- "Not listed" is not "not callable" — an endpoint that trusts a tool name is an authorization gap.
- New protocol, same bug classes: injection and missing authorization show up in MCP tooling too.
