---
title: "Layover — HTB Season 12 (Linux · Medium)"
published: 2026-09-13
description: "An airport/airside-themed box whose whole story is moving between network segments: an assumed-breach workstation leads to an internal Wi-Fi, the Wi-Fi lea…"
image: "/img/htb/solved/layover.png"
tags: [htb, season-12, week-1, layover, linux, medium, rdp, wifi, craft-cms, cve, cups, privesc]
category: "network"
draft: false
---

![Solved — Layover (ahmedalnajjar00)](/img/htb/solved/layover.png)

> [!WARNING]
> **Week 1 · Linux · Medium.** Overview only — Season 12 is active content, so this covers the approach and lessons, not a working walkthrough. A full write-up will follow once the box retires.

## At a glance

An airport/airside-themed box whose whole story is **moving between network segments**: an assumed-breach workstation leads to an internal Wi-Fi, the Wi-Fi leaks web credentials, the web app gives code execution, and a root-running print service finishes the job. Foothold is RDP; root is a **CUPS** privilege escalation.

## Attack path (high level)

1. **RDP** into the airside workstation with the supplied contractor credentials.
2. `sudo -l` shows unrestricted sudo → root on the workstation.
3. Discover and join an internal Wi-Fi ("HTB International WiFi") with `nmcli`; a captive portal lives at `wifi.international.htb`.
4. Put the wireless interface in **monitor mode**, capture traffic, and analyse the HTTP POSTs with `tshark` — recovering plaintext credentials for `jenny` from cleartext HTTP.
5. Those credentials log into **Craft CMS 5.9.8**. Exploit **CVE-2026-28695** (a Yii2 behavior-injection bug) against the element-search endpoint for code execution as `www-data`.
6. Read the application `.env` for `CRAFT_SECURITY_KEY` and use Yii's `decryptByKey` to recover the mail-relay password → credentials for `aporter`.
7. **SSH** in as `aporter` → user flag.
8. **CUPS 2.4.16** runs as root on port 631. Exploit **CVE-2026-34990**: capture the CUPS auth token and abuse a file-scheme printer URI to write a malicious sudoers entry → `sudo -i` → root.

## Key techniques

- Assumed-breach RDP plus a trivial sudo misconfiguration
- Wireless monitor-mode capture and `tshark` credential recovery from cleartext HTTP
- Craft CMS / Yii2 behavior-injection RCE (CVE-2026-28695)
- Yii `decryptByKey` secret recovery from a leaked security key
- CUPS root privilege escalation via auth-token + printer-URI sudoers write (CVE-2026-34990)

## Lessons

- Cleartext HTTP on an "internal" Wi-Fi is just a credential store waiting to be sniffed.
- A leaked framework **security key** turns every "encrypted" value in the database back into plaintext.
- CUPS running as root remains a classic root primitive — keep it patched and off the network.
