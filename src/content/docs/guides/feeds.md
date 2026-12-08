---
title: Feeds
description: Save playback addresses, add them to OBS, and share feeds with other workspaces.
---

A **feed** is a saved playback address for a stream OBS can watch, such as a BELABOX Cloud,
SRT Live Server, MediaMTX or RTMP feed. It doesn't send video through NOALBS Cloud. OBS plays
the address directly. A [stream server](/guides/stream-servers/) is separate: it tells NOALBS
where to read stats for automatic switching.

Open **Feeds** in your workspace. On a phone, if you're in a switcher, tap the workspace name
to find **Feeds**.

## Add a feed

1. In **Feeds**, select **Add feed**.
2. Enter a **Name** and paste the **Playback URL** from your provider. Use the watch or read
   address, not the address or key your encoder uses to publish. NOALBS warns about some
   publish keys, but doesn't recognize all of them.
3. For SRT, enter a passphrase and latency in milliseconds if your feed needs them. Put the
   passphrase in its own field, not in the URL.
4. Select **Save feed**. The feed appears under **Your feeds**.

### Link a stream server

Under **Link a stream server (optional)**, pick a switcher and one of its stream servers. This
associates the feed with that server without changing your switching rules. The editor can
suggest a playback address for some server setups when you haven't entered one. Check the
address and port with your provider before saving. A feed without a linked server is **Video only**.

For BELABOX Cloud, a suggestion from the standard stats URL looks like
`srt://<region>.srt.belabox.net:4001?streamid=<key>`. Replace `<region>` with the location in
your BELABOX Cloud ingest address (for example, `usw`). The suggested key is already filled in.

### Import from OBS

If a stream is already playing in OBS, open **Add feed** and use **Import from OBS**. Choose a
switcher with OBS connected and pick a network **Media Source** or a **VLC playlist item**.
The editor fills in the name and playback address, and extracts SRT passphrase and latency
when present. Review the fields and save. Local files aren't listed, and importing doesn't
change the source in OBS.

## Add to scene

On a feed under **Your feeds** or **Shared with you**, select **Add to scene**. Choose a
switcher with OBS connected, a scene, a **Source name** and a **Source type**. Adjust the
options if needed, then add the source.

- **Media Source** works without the VLC source type and is the default. NOALBS enables
  **Close file when inactive** on the new source.
- **VLC Video Source** requires OBS to offer that source type. Use **Media Source** instead
  for SRT stream IDs starting with `#!::`, or SRT passphrases with whitespace, `&` or `#`.

## Share a feed

On your feed's **⋯** menu, select **Share**. Give the share an optional label and choose
when it **Expires**: 1 hour, 24 hours (the default), 7 days, a custom date or **No expiry**.
**Maximum uses** defaults to **1**. Change it to allow more workspaces to accept, or clear it
for unlimited uses. Reaching that number prevents new accepts; it doesn't remove access from
workspaces that already accepted.

Select **Create share** and copy the code or link to send to the recipient. Both are hidden
until revealed, but **Copy** works while they're hidden. You won't be shown the code or link
again after closing the dialog. A feed can have **25 active shares**; revoked, expired and
fully used shares don't count toward that limit.

:::caution[Share only with people you trust]
The recipient doesn't join your workspace, but they can use the feed's playback address
and may be able to copy it from OBS. Ending a share doesn't invalidate an address they've
already copied. If you need to stop playback outside NOALBS, change or disable the watch
address with your provider.
:::

### Accept a share

Open the share link, or go to **Feeds → Accept a shared feed** and paste the **Share code**.
Select the **Workspace** that should receive the feed and select **Accept feed**. You need
to be an admin or owner there. The feed appears under **Shared with you**. Use **Add to
scene** to play it in that workspace's OBS.

### End a share

- To revoke a share as the owner, open **⋯ → Share** on your feed and select **Revoke** next
  to that share. Deleting the feed also ends all its shares.
- To remove a received feed from your workspace, use **⋯ → Leave feed** under **Shared with you**.
- A share also ends when it expires.

When access ends, NOALBS queues removal on the recipient's switchers. It matches by playback
URL, not source name. It removes matching **Media Sources** and matching **VLC playlist
entries**, leaving other entries alone. If no entries remain, it removes the VLC source.
A source using the same URL can be removed even if it wasn't added through NOALBS. A source
whose URL no longer matches is left alone. Deleting your own feed leaves your own OBS
sources in place.

Cleanup runs in the background. If OBS is offline, NOALBS retries with increasing delays,
up to an hour between attempts, and also tries when OBS reconnects. Jobs expire after
30 days; if OBS stays offline that long, remove the source by hand.

## Use a received feed for switching

If the owner linked their feed to a stream server, go to your switcher's **Stream servers**
page and select **Add from a shared feed**. Pick the feed and add it. It counts toward
your switcher's stream server limit. To play the video in OBS, use **Add to scene** separately.

You can change the server name, priority, whether it's enabled, and its **Scene overrides**
and [server combinations](/guides/scenes/#server-combinations). Connect your own OBS to
choose scenes. You can't see or edit the owner's stats URL, server credentials or other
connection settings. If the owner links the feed to a different server, your switcher
follows it and keeps your local settings. If the owner unlinks or deletes that server, or
you lose access to the feed, the shared server is removed from your switcher along with
any combinations that use it.

## Edit a feed already in OBS

When you save a change to a feed's **Playback URL**, SRT passphrase or SRT latency, NOALBS
queues updates for your switchers and those in workspaces that received the feed. It looks
for the old URL, including its player-specific SRT settings, and updates matching network
Media Sources and VLC playlist entries. It doesn't create a source if none matches, rename
an input, or change the rest of a VLC playlist. Pending removals take priority.

These jobs use the same reconnect, retry and expiry rules as cleanup. If the new settings
aren't compatible with VLC, the matching VLC entry stays as it was. A later compatible edit
can catch it up while the job is still pending; in the meantime, use a Media Source.
