# SaDina V0.21.4: photos and videos, a bigger chat box, archive by swipe, and update notices (6 December 2026)

## Photos and videos in Chat
- In a chat, tap **📷 Photo or video**. On a phone you can take one there and then, or pick one from your photos.
- Anything typed in the box goes with it as its caption. A photo or video can also be sent on its own.
- Photos show in the chat; tap one to see it full size. Videos play right in the chat.
- Photos are made smaller before sending (2000 pixels). **Videos can be up to 60 MB, about a minute on most phones.** A longer one gets a message asking for a shorter one.
- The chats list says "📷 Photo" or "🎥 Video", and so does the phone alert.
- **Who can see a photo or video:** only the people in that chat. In the team group, that means everyone in the organisation.
- **What deletes a photo or video, and what doesn't:**

  | Action | Photo or video |
  |---|---|
  | A manager deletes the message (for everyone) | Deleted |
  | The admin deletes a whole group | Deleted, with all its messages |
  | **Archive** a chat | **Kept.** It's only moved out of your list, for you |
  | Clear chat or Delete chat (⋯ menu) | **Kept.** It's hidden for you only; the others still have it |

  Only the first two free up space on Railway.

## Photos and videos in Notes
- On Notes, tap **📷 Add a photo or video**. It goes on your to-do list as a new item. Anything typed in the box becomes the item's words; otherwise it's called "Photo" or "Video".
- A small picture shows on the item; tap it to see it full size, or to play the video.
- Your manager sees it on your page, as with your other notes.
- Deleting the note deletes the photo or video too.

## A bigger message box
- **Inside a chat, the bottom bar (Home, Chat, Shares, Account) now hides**, as in WhatsApp, so nothing covers the box. Tap ← to go back to your chats, and the bar comes back.
- The box has its own full-width row and starts two lines tall. It grows as you type, up to about half the screen.
- The buttons sit on the row under it: Photo or video, mic, keyboard, send.

## Archive a chat by swiping, like WhatsApp
- On the Chats list, **swipe a chat left** and tap **Archive**. It moves to **Archived** at the top of the list.
- In Archived, swipe left and tap **Unarchive** to bring it back.
- The ⋯ menu inside a chat still has Archive too (0.20.2). Archiving is for you only; nobody else's chats change.

## Update notices, like a phone update
- **While SaDina is open, it checks for a new version every 5 minutes**, and each time the app comes back on screen. When there is one, a bar at the top says **"A new version of SaDina is ready"**, with the version, the date and the main change. Tap **Update** and SaDina reloads on the new version. Tap ✕ to do it later; it asks again in 30 minutes.
- **After an update, "What's new in SaDina"** shows once, with the version, the date and a few lines on what changed.
- **Account → General** now shows the **Version** and the date it was **Updated**. It also has **What's new** (the last few versions) and **Check for an update**.
- Nobody needs to sign out and back in.
- For whoever makes the next version: add a line to `lib/releases.js` with the date and what's new.

## Storage on Railway
Photos and videos are kept on the Railway volume with everything else, and backups include them. **Videos fill it fast:** a one-minute video is often 30 to 60 MB, and your volume is 500 MB with about 200 MB used. Keep an eye on it in Railway, and make the volume bigger if the team sends many videos.

## Your data
Nothing is deleted. This update adds a table for photos and videos, a column on chat messages and on to-dos, and a `media` folder next to the receipts. I checked that a 0.21.3 database upgrades cleanly.

## Not done yet
- The voice-only screens can't send a photo or video in chat yet, though they show "📷 Photo" when one arrives.
- An existing to-do can't have a photo added to it yet; a photo makes a new item.

## Tests
131 API tests pass. The 3 new ones cover photos and videos in Chat (who can see them, video playing in parts as iPhones need, deleted with the message), photos in Notes, and the version and what's new. Checked in a phone-sized browser: a chat with a photo and a long message, swipe to archive, a photo on Notes, What's new, the update bar, and Account.

## Putting it on Railway
On GitHub, open the SaDina repository, then **Add file**, **Upload files**. Drag in everything inside the `sadina-v0.21.4` folder, then **Commit changes**. Railway redeploys by itself. Anyone with SaDina open gets the "new version is ready" bar from the next version onwards. This time, close SaDina on the phone and open it again; Account should say 0.21.4.
