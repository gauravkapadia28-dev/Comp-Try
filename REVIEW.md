# Companion prototype · Review build

**Build ID** `pass-7-20261222.1` (shown under Prototype in the app)

This build finishes Pass 5 verification, adds the separate Conversation sample (Pass 6) and completes the phone, offline and release checks (Pass 7). Everything runs on the phone with sample data. No request leaves the app's own address.

## Launch

- **On a phone.** Upload the build's files to any HTTPS host, at the domain root or in a subfolder. Open the address once online, then install it from the browser menu. After that first visit it opens in airplane mode.
- **From source.** `npm install`, then `npm run dev`. `npm run build` writes the same build to `dist/`. `npm test` runs the unit tests.

## Reset

- **Everything.** Prototype → Reset to empty → Erase and reset. Clears your draft or companion, messages, connections and the Conversation sample. The app returns to First visit.
- **Only the sample.** Inside it, Prototype → Reset sample → Reset. Returns to Wednesday 20 January 2027, 8:55 pm, with nothing connected. Your own session isn't touched.

Prototype is at the bottom of most screens. From an ongoing Chat it's under Settings → Developer.

## Conversation sample

Prototype → Open Conversation sample. Tap **Prototype** in the strip below Mina's name for the clock and reset. **Leave sample** returns to your own session.

1. Tap Mina's last reply, "want to practise on the 8:10 tomorrow as well?" → **Why they said this** → the memory → a dated message. Back retraces each step to the same reply.
2. The unsent reply already holds a quote and a sample photo. Tap Send, start a connection, cancel, close the app and reopen. All three should still be there and nothing sent.
3. Mina's name → Things to follow up → **Job interview**. Move it to Thursday 21 January and save. Leave and reopen. It should still say muted.
4. In Settings, connect a sample Chat, turn on Texting first and Background work, and set quiet hours from 10 pm. They start at 9 pm, so the reminder shows a clash until you change them.
5. Prototype → **Prepare what's due** → **Advance to 9 pm**. The practice reminder appears once. **Replay 9 pm** adds nothing.
6. Optional: **Advance to Thursday, 7:30 pm**. A muted interview still produces no check-in. Unmute it before preparing to see the difference.

## Sample prompts

The helper and replies follow fixed rules, so only these patterns get a specific answer.

| Where | Try | What it recognises |
| --- | --- | --- |
| Bio helper | `Mina studies accounting. On Fridays she works at the bookshop until 9 pm.` | A course, a workplace, a weekday and hours |
| Bio helper | End the Bio with `Correction: the bookshop shift is on Thursdays, not Fridays.` | A later correction to one of those shifts |
| Bio helper | `She keeps the train tickets from her trips with Leela in a blue tin.` | A keepsake and the person linked to it |
| Your Chat | `Are you working at the shop on Friday?` | Saved shifts by weekday |
| Sample Chat | `When is my interview?` | The interview's current date and whether it's muted |
| Sample Chat | `What about practice tonight?` | The practice reminder |
| Sample Chat | Reply to the 8:10 message, or mention the bus | The commute memory |

## What was checked

Automated in Chromium 159 with touch emulation, on this exact build.

| Check | Result |
| --- | --- |
| Unit tests, type check, production build | 64 of 64 tests pass, no type errors |
| Pass 5 guided creation, side trips, restart, linked people, custom details, search | 32 of 32 |
| Conversation sample, start to reset, at 360, 390 and 430 px | 60 of 60 at each width |
| Both core journeys from empty, reversed, with changed days, names and jobs, with a held result, and edited after the result | 94 of 94 |
| 500-word Bio ending in a correction, focus, lag, Back, reload, close, relaunch | 21 of 21 |
| Failed saves and Retry | 8 of 8 |
| HTTPS: manifest, icons, scope, offline after one visit, update keeps saved work, broken update keeps the old version, reset stays empty, no network calls from simulated actions | 26 of 26 at a domain root, and again in a subfolder |
| Layout on every screen: 360, 390, 430, a 480 px tall viewport, 130% zoom, 130% and 150% text, reduced motion | No sideways scroll, no covered actions. With enlarged text, a long relationship is shortened in one summary row and shown in full above it |

## Fixed along the way

- A delayed Character save could write back an older draft. A helper suggestion said "Added" and then disappeared on some runs.
- Closing or reloading within about a third of a second of typing lost those words.
- Typing in Search or the helper's note lost focus after one letter.
- Save in Physical Features dropped the appearance sketch. Saving one topic also published other topics' private drafts.
- Unfinished edits to people, stories, marks and tags weren't listed on the companion's page.
- Back collected dead steps, and Career → Hours → Back could land on the wrong topic.
- Headers with Back and Skip scrolled away on long pages. The Helper button could sit on the words being typed.
- `npm install` failed on a clean checkout because of an `esbuild` version conflict.
- Fonts came from Google. They're now part of the build, so nothing external loads.

## Still open: needs a real phone

None of these have been done.

- [ ] Install from the browser and launch from the icon, on Android and on iPhone
- [ ] Confirm the installed copy shows the build ID above
- [ ] Airplane-mode launch of the installed copy
- [ ] The phone's own Back gesture, including pressing Back straight after reopening the app without touching the screen first. Android may close the app there
- [ ] A real keyboard over the Bio, a topic field and Chat, on Android and on iPhone. iPhone doesn't resize the page the same way
- [ ] The phone's own text size and display zoom settings
- [ ] Notch and home-bar spacing, and how it feels on a slower phone
- [ ] TalkBack or VoiceOver

## Known omissions

- No live models, keys, notifications or background work. All replies and checks are simulated.
- In the Conversation sample: editing, confirming, forgetting or fading memories, closing a plan as done or called off, reactions, Retry, deleting messages, and Mina's own plans.
- Outside the sample: closeness, feelings, big changes, portraits, import, backup and restore remain entry points or are absent.
- The sample keeps to Mina and the fixed week of 11 to 21 January 2027. Your own Chat stays on Friday 15 January.
