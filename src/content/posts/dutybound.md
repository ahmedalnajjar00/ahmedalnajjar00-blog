---
title: "DutyBound - HTB Season 12 (BCBP SQLi → X11 pivot → script root)"
published: 2026-10-11
description: "An airport duty-free themed box. The standout stage is reconstructing a valid boarding-pass barcode (BCBP) by using the application as an oracle - field by…"
image: "/img/htb/solved/dutybound.webp"
tags: [htb, season-12, week-5, dutybound, linux, medium, barcode, sql-injection, x11, privesc]
category: "network"
draft: false
---

## Overview of the DutyBound Machine on Hack The Box

DutyBound sits in the Medium tier and is a Linux box with an airport duty-free theme. The stage that defines it is reconstructing a valid boarding-pass barcode - a BCBP - by using the application itself as an oracle, field by field. It is a Medium that leans on understanding a data format and an application's responses rather than on a dramatic single exploit.

The mindset that pays off is treating the app as something that will answer questions if you phrase them as inputs. The verification flow only reacts to a well-formed boarding pass, so instead of attacking it head-on you coax it into confirming each field of the pass for you. Once you internalise that the application is leaking its own validation rules through how it responds, rebuilding a valid barcode becomes methodical.

## Initial Foothold

Web enumeration shows a verification flow that only triggers once a valid boarding pass is supplied, which is the lock you have to pick first. Rebuild a valid BCBP by probing the app as an oracle for each field's length and accepted value, letting its responses tell you when a field is correct until the whole pass is well-formed and accepted.

With a pass the application will process, one of the supplied fields reaches the database, turning the verification feature into a **SQL injection**. From there a stacked query gives code execution as the database user - the foothold on the box. The remainder of the path pivots through the running desktop session with synthetic X11 input (XTEST) to act as the kiosk user for the user flag, and finishes with a root-run script that processes an attacker-controllable file for privilege escalation.
