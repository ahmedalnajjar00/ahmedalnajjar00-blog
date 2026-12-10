---
title: "Layover — HTB Season 12 (Wi-Fi sniff → Craft CMS RCE → CUPS root)"
published: 2026-09-13
description: "An airport/airside-themed box whose whole story is moving between network segments: an assumed-breach workstation leads to an internal Wi-Fi, the Wi-Fi lea…"
image: "/img/htb/solved/layover.png"
tags: [htb, season-12, week-1, layover, linux, medium, rdp, wifi, craft-cms, cve, cups, privesc]
category: "network"
draft: false
---

## Overview of the Layover Machine on Hack The Box

Layover sits in the Medium tier, and it is a Linux box, but the difficulty label undersells what makes it interesting: this is really a lesson in moving between network segments. You start with an assumed-breach foothold on an airside workstation and finish on a root-owned print service, and almost every step in between is about reaching a part of the network you could not see a moment earlier.

The mindset the box rewards is treating each new vantage point as its own small recon problem. The workstation is not the target; it is a window onto an internal Wi-Fi. The Wi-Fi is not the target either; it is where credentials are leaking in the clear. If you keep asking "what can I see from here that I could not see before," the chain unfolds naturally rather than feeling like a series of disconnected tricks.

## Initial Foothold

Begin with the supplied contractor credentials over RDP into the airside workstation. The first thing worth checking on any assumed-breach host is your own sudo rights, and here `sudo -l` shows unrestricted sudo — so you are effectively root on the workstation straight away. That matters less for flags and more for what it lets you do next: bring up and inspect network interfaces.

From the workstation you can discover and join an internal wireless network ("HTB International WiFi") with `nmcli`, which puts you in front of a captive portal on the internal segment. The real foothold is not the portal itself but the traffic around it. Put the wireless interface into monitor mode, capture, and analyse the HTTP POSTs with `tshark`: the portal speaks cleartext HTTP, so a user's credentials pass by in plaintext and can be read straight off the wire. Those recovered credentials are what carry you off the workstation and into the application layer — a Craft CMS instance — where the path toward code execution and, eventually, a root-running CUPS service begins.
