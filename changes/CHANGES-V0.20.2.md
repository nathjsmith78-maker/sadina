# SaDina V0.20.2: the chat "..." (More) menu, like WhatsApp (27 November 2026)

**Needs a restart and `npm install`** (steps at the end). This zip has no `node_modules` folder, so `npm install` gets clean packages for your Mac (the 0.20.1 zip's copy was blocked by macOS).

## The "⋯" menu on a chat
Open a chat and tap **⋯** at the top right. Everything here is **for you only**; nobody else's chat changes.
- **Pin to top**: up to 3 chats stay at the top of the list (📌).
- **Mute**: the chat shows its count in grey, and it is left out of the Chat badge and the spoken "new messages" on the voice screens (🔕).
- **Mark as unread**: a dot until you open it again.
- **Archive**: the chat moves to **Archived** at the top of Chats, and isn't counted in the badge. Unarchive from the same menu. New messages arrive there.
- **Clear chat**: hides the messages so far, for you only. New messages show as normal.
- **Delete chat**: clears it and takes it off your list until the next message. In a group, it leaves the group too. The team chat can be cleared, not deleted.
- There's also a **←** button at the top left, back to the chats.

Clear and Delete never erase anything from the records. The other person still has the whole chat, and the audit log notes it. To remove messages for everyone: a manager deletes single messages (0.20), and the admin deletes a whole group (0.20.1).

## Not done yet
- The voice-only screens have no "⋯" menu. Archived and deleted chats are left off their list, and muted ones aren't read out.
- Search in a chat and Export a chat (for later).

## Tests
113 API tests pass (1 new for 0.20.2), plus the rule tests. In a phone-sized browser: the menu, a pinned chat, a muted chat and the Archived row. Not yet tried on real phones.

## Updating
1. Stop SaDina (Control-C in its Terminal window).
2. Unzip `sadina-v0.20.2.zip`. In Terminal type `cd ` (with a space), drag the `sadina-v0.20.2` folder in, press Return.
3. `npm install`, then `npm run share`.
4. On each phone, close SaDina and open it again.
