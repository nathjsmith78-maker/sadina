# SaDina 0.21.8: pilot consent (FPIC), organisations kept apart, managers run their own organisation (12 December 2026)

This release covers three must-dos from the v0.21.7 review, all needed before the pilot starts.

## 1. Consent first (FPIC: free, prior and informed consent)

- **The first thing after signing in.** Everyone except the admin sees it on every phone until they say yes. Nothing else opens until then: no records, chats, photos or voice notes. The server refuses everything else (status 428), so the app cannot get around it.
- **The words** name the admin (taken from the admin's account):
  > Before you start. SaDina is being tried out in a pilot. During the pilot, Nathan Smith is the administrator. Nathan can see what is in your SaDina account: your hours, receipts, notes, chats, voice recordings and photos. This is to check that SaDina works and to fix problems. The managers in your organisation can see your records, as before. You can say no. If you say no, you cannot use SaDina yet, and Nathan Smith will contact you to talk about it. You can ask questions before you agree.
- **Two buttons:** **I agree** or **I don't agree**. A **Read it out to me** button reads the words aloud.
- **Voice only:** SaDina reads the words out by itself, then says "To agree, tap the green tick. To say no, tap the red cross." There is nothing to read, and **Hear it again** repeats it.
- **If someone says no:**
  - SaDina stays shut for them.
  - The admin gets a Chat message straight away, with their name, organisation and phone or email: "⚠ Mere Vula (NCC) said NO to the SaDina consent (FPIC) and cannot use SaDina yet. Reach them: +679… Please contact them and explain why it is needed."
  - A second no within 12 hours sends no second message.
  - The person is asked again each time they open SaDina, and **I've changed my mind** brings the question straight back.
  - If they later agree, the admin is told.
- **Who said what:**
  - **Settings → Users** shows "said no to consent" or "consent not answered yet" beside each person who hasn't agreed.
  - Every answer is in the audit log (`fpic-agree`, `fpic-decline`), with the version of the words the person saw.
- **Changing the words:** edit `fpicText` in `server.js` and change `FPIC_VERSION`. Everyone is then asked again.
- Existing users are asked the next time they open the app.
- "Use recordings to help SaDina learn" is unchanged: it stays on unless the person turns it off.

## 2. Organisations never see each other

Organisations such as NCC and Matanataki Pte Ltd can't see each other's people at all. Only the admin sees across organisations.

- **Chat** works like WhatsApp, but inside each organisation:
  - New chat lists only your own organisation's people, plus the admin, shown as "SaDina admin".
  - One-to-one messages to someone in another organisation are refused by the server.
- **Groups** hold one organisation's people. Nobody can add someone from another organisation, the admin included. The admin can join any group.
- **Old chats** made before 0.21.8 that cross organisations are hidden from the people in them, one-to-one and groups alike. Nothing is deleted, and the admin still sees them and can delete them in Settings.
- **Spoken names** ("message Mere", group names) only match people in your own organisation and the admin.
- **Profile photos** of people in other organisations no longer open.
- **Organisation names:** only the admin gets the list of organisation names. Everyone else sees only their own.
- **The admin picks the organisation from a list** when adding or editing a person, or picks **New organisation…** on purpose. A slightly different spelling can no longer create a stray organisation; an existing name typed differently is caught.
- **Month sign-offs:**
  - Each organisation sees its own sign-offs.
  - A sign-off that closes the month for everyone shows that the month is closed, but its figures are shown to the admin only.
  - A sign-off from before 0.18 also counts as for everyone, so only the admin reopens it.

## 3. Managers and C-suite run their own organisation

The **Manager** and **C-suite** roles can now do the following, for their own organisation only:

- switch a person off (**Can sign in**), but not themselves or the admin
- turn the **Assistant** on or off for a person
- see the **audit log**: what their people did and what was done to them, with the latest 50 under **Show the latest** in Settings → Users
- download the **speech recordings** training set, made of their own people who agreed

Bookkeepers are unchanged.

## Tests

- 137 API tests pass, including three new ones: the consent, organisations kept apart, and managers running their own organisation.
- The old test that checked chat across organisations now checks that it is refused.
- The group test now uses one organisation.
- The test helper says yes to the consent for tests that are about something else.

## Not done / to check

- The consent words are in English only. Voice-only people who use Vakaviti, Fiji Hindi or Rotuman hear them in English. A checked translation of the words should be added before those people join the pilot.
- Everyone can still message the admin, and the admin can message anyone. That is needed for the consent follow-up and problem reports.
