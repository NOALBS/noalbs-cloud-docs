---
title: Aitum Multistream
description: Start and stop Aitum destinations with your main OBS stream, and control them from the dashboard or chat.
---

With **Aitum Multistream 1.0.9 or newer** or **Aitum Stream Suite** installed in OBS, NOALBS can
start your chosen destinations with your main OBS stream and stop them when it ends. Set up your
destinations in your Aitum plugin first. NOALBS detects streaming destinations from either plugin
and shows them on the same Live card.

Custom FFmpeg outputs in Aitum Stream Suite are not supported: the plugin's WebSocket API does
not let NOALBS distinguish them from recordings.

## Turn it on

Aitum controls are off by default and are enabled per switcher. If you can manage the switcher,
open its **Settings**, find **Aitum Multistream** and turn on **Enable Aitum Multistream controls**.
The **Aitum Multistream** card is then available on the **Live** page.

## Choose what goes live

Turn on the toggle next to each destination you want to start automatically. Once OBS confirms
the main stream is live, NOALBS starts only those destinations, whether you started the main
stream from the dashboard, OBS or with `!start` in chat.

When the main stream stops, NOALBS stops all active Aitum destinations it can see in OBS, even
ones you started by hand. This applies to **Stop stream** on the dashboard, `!stop` in chat,
stopping in OBS and [automatic stops](/guides/switching/), including stops after a raid.

The card shows each destination's status and, when live, its bitrate. This includes vertical
destinations when OBS reports their named outputs. Use **Start** or **Stop** to control one
destination without starting or stopping the main stream. **Start** requires the main stream to
be live and that destination's toggle to be on.

## Control a destination from chat

- `!aitumstart <name>` starts one enabled destination while the main stream is live.
- `!aitumstop <name>` stops one destination.

Use the full destination name, including spaces, for example `!aitumstop Vertical Channel`.
Capitalization doesn't matter. Both commands are **Admin** by default; change their minimum role
or turn them off on the switcher's **Chat & commands** page. See [Chat commands](/reference/chat-commands/#aitum-multistream).

## OBS confirmation dialogs

NOALBS stops Stream Suite destinations, standalone horizontal destinations, and named Vertical
Canvas outputs directly, without opening the OBS stop confirmation popup. Older Vertical Canvas
versions without named destinations may still ask for confirmation on an individual stop.

Starting can still ask in OBS if **Show confirmation dialog when starting streams** is on. If
the card or bot says it's waiting for confirmation, confirm the start in OBS. To skip the prompt
in future, turn off that option in OBS settings.
