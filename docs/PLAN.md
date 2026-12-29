# Build plan: 2027 life dashboard

It is made for many people, each with their own private account. It should look and work as close to the original artifact as possible, but run as its own secure multi-user web app.

## Where things stand

- **Stage 1 done.** The original's functions, rules and styling are read. The rules are written down in [RULES.md](RULES.md). Its meal and book lists were not read: ours are written fresh.
- **Stage 2 done.** The draft server was replaced by small modules, each with tests. Run them with `npm test`.
- **Stage 3 done.** All rules and the EPUB, text, Apple Health and calendar importers are in `public/js/` with tests.
- **Stage 4 done.** Sign-in, recovery code, first visit, menu, dock, Quick add, Home with its 21 cards, Edit my dashboard and a short Settings page work. Seen at 390 by 844 and 1280 by 800. Screen tests are in `test/ui/`.
- **Stage 5 done.** Every page is built, including Insights, Wrapped and the full Settings page: goals, fasting, cycle, money, calendar file, own tabs, password, recovery code, 2-step sign-in, iPhone key, data download and account deletion. `test/ui/controls-*.test.js` uses every control on every page and checks that the server accepts what it saves.
- **Stage 6 done.** Eleven security problems were found and fixed, two devices, offline use and keyboard use were checked. Results, known limits and what was not checked are in [REVIEW.md](REVIEW.md).
- **Stage 7 is built, not finished.** Backups, restore, the key file, the fetch script, PDF books, paintings and the instructions are written and tested. Production mode ran on this Mac behind a test https address, with a backup and restore drill.
- **Fetch done.** `npm run fetch` installed all 21 parts: Bible, 12 classics, fonts, six paintings and the PDF reader. Each book was compared with its source, and a real PDF was read in the browser.
- **Container checked** on a Mac with Docker: all 198 tests on Node 26, https through Caddy, backup, restore and key change as the guides say.
- **Left in stage 7:** choose a host and follow [ONLINE.md](ONLINE.md) there.
- Not yet tried on a real phone.

## What will match

| Page | Functions |
|---|---|
| Home | Greeting that changes each visit, hero picture, walking giraffe, level bar, daily steps row, 21 cards, sticky notes, welcome-back card, Sunday reset, unfinished tasks |
| Edit | Drag or tap to reorder cards, hide and restore cards, turn tabs on and off, add own tabs (list, checklist, page) |
| Today | Top 3, hour-by-hour schedule, tasks, habits, mood, water, steps, sleep, energy, focus timer, win and photo of the day |
| Week, Month, Year | Focus, habit grid, reflection, stars, Sunday reset, calendars, repeating events, important dates, word of the year |
| Tasks, Notes | Today, upcoming, someday, done, promote to Top 3, notes |
| Bible and prayer | 365-day plan, passages in the app, Bible app links and versions, prayer points, reflections, prayer list, kept verses, start again from today |
| Reading, Books | Book of the month, page reader with chapters and text size, page goal, own books from EPUB, PDF or text, tracked books, watchlist |
| Habits, Routines, Glow up | Month grid, 7/21/66-day badges, 16-week heat map, ready-made routines, 90-day challenge, bingo, affirmations, before and after |
| Fitness | Weight chart, fasting timer and stages, steps, tennis, sleep, water, Apple Health import |
| Cycle and mood | Phases, predictions, flow, symptoms, own pattern, cycle and mood calendars, gentler fasts near a period |
| Money | Budget and lock, spending, bills, savings jars, log, pie chart, shares with purchases and prices |
| Meals | 14-day plan, swaps, recipes, targets, shopping list |
| Home care, Baking, Goals, Journal, Style, Travel | Repeating chores, bakes with scaling and cup converter, vision board, goal steps, wheel of life, guided questions, diary, lists with photos |
| Insights, Wrapped | Levels, stats, year in moods, charts, 20 badges, yearly slide show |
| Settings | Avatar, six vibes with spirit animals, colours, goals, fasting, cycle, income, sections, plus sign-in security, data download and account deletion |
| Everywhere | Quick add, undo, +XP pop-ups, confetti, phone dock, desktop side menu |

## What cannot match exactly

| Original | Here | Why |
|---|---|---|
| Its code, devotions, recipes, greetings and drawings | Same functions and layout, with new code, words and a new giraffe | They are someone else's work |
| Live Google Calendar | Import of a calendar file (`.ics`) | The original uses Claude's own connection. A live link needs a Google Cloud project in your name |
| iPhone steps through a Google calendar | The iPhone shortcut sends steps straight to the app with its own limited key | Same result, with no Google account involved |
| Monthly market analysis | A place to write market notes, and prices typed by hand | The original's analysis is written into it from outside |
| Saving through the Claude account | Username and password | The app runs outside Claude |

## Files that need downloading

The Bible text, classic books, paintings, fonts and PDF reader come from Project Gutenberg, The Met and npm. `npm run fetch` gets them. They are not kept in the repository. Without them those parts show a clear message and the rest works.

## How it is built

- **Server:** Node 22 with no npm packages, so there is no third-party server code to go wrong. SQLite database.
- **Browser:** plain JavaScript modules, no framework, no build step.
- **Rule for data:** every kind of record has one strict definition on the server. The interface is written against that list, not the other way round.
- **Devices:** phone and laptop stay in step. If both change the same thing, the change is redone on the newest copy.

## Security

| Risk | Protection |
|---|---|
| Stolen database file | Health, mood, money, photo and book data encrypted (AES-256-GCM), one key per person, main key kept outside the database |
| Password guessing | scrypt hashing, 12-character minimum, attempt limits, optional 6-digit code from an authenticator app |
| Stolen session | Cookie that scripts cannot read, 7-day idle limit, sign out other devices, password asked again for sensitive actions |
| Malicious text or books | Strict browser content rules, all saved text shown as text and never as code |
| Requests from other sites | Same-site cookie and origin check on every change |
| Photos revealing location | Location and camera details stripped on the server |
| Seeing someone else's data | Every query is tied to the signed-in person |
| Forgotten password | One-time recovery code shown at sign-up. There is no email reset |

Usernames, dates of activity and record types are not encrypted. Whoever runs the server and holds the main key could technically read the data. Tell people that before they log their cycle or diary.

## Built for many people

- No feature may assume one user. Every stored row belongs to an account, and tests prove one account cannot reach another's data.
- Nothing personal is built in: no names, weights, income or currency tied to the first user, except GH₵ as the starting currency.
- All database access sits in `server/store/`. SQLite on one server is the starting point. Moving to PostgreSQL later changes that folder, not the rest.
- Every word, recipe and picture must be ours or public domain, because the app will be offered to others.

Needed before strangers sign up, and not part of this build: a privacy policy and terms checked by a lawyer (cycle and health data has special legal protection in many countries), an outside security test, monitored backups, a way to report problems, and a decision on email recovery.

## How the code is written

1. One file, one job. Route files contain no SQL. Store files contain no HTTP.
2. For each file: write it, test it, run all tests, then start the next.
3. Security rules get tests that try to break them, not only tests of normal use.
4. A failed test stops the work until the cause is fixed.
5. No new package without a stated reason.
6. Comments explain why, not what.

## Stages, each finished only when its check passes

1. **Finish reading the original.** One approval prompt for the unread files. *Check:* each function in the table above is listed with its rule.
2. **Server.** Review the draft against this plan and fix it. *Check:* automated tests pass for sign-up, login, 6-digit code, recovery, limits, access between two accounts, bad input, photo cleaning, conflicts and encrypted storage.
3. **Rules without screens.** XP, streaks, cycle, fasting, bills, meals, Bible plan, import parsers. *Check:* tests with known answers, including month ends and leap years.
4. **Look and frame.** Giraffe, vibes, login, menu, dock, Home. *Check:* seen in the browser at phone and laptop size.
5. **Remaining pages, one group at a time:** Plan, Faith and Read, Glow, Life, You. *Check:* every button and form on a page used once in the browser, with no console errors, before the next group starts.
6. **Whole-app check.** Two devices, reload, sign-out, export, account deletion, keyboard use, security review. *Check:* results written down, including anything that fails.
7. **Putting it online.** Container file, backup and key instructions. *Check:* the container starts locally in production mode. You choose the host.

## Stage 7 design

| Part | Files | Job |
|---|---|---|
| Backups | `server/store/backup.js`, `server/tools/backup.js`, `server/backup-timer.js` | One encrypted file per copy. Make, check and restore from the command line. The server makes one a day when `BACKUP_DIR` is set |
| Key | `server/config.js` | The main key can come from a file (`DATA_KEY_FILE`), so it does not show in container settings |
| Texts and fonts | `tools/fetch/` | Run once on your computer. Only named hosts, size limits, pinned checksums where the source gives one, and each result is checked (66 Bible books, 31,102 verses, right number of chapters) before it is installed |
| PDF books | `public/js/import/pdf.js` | Opens a PDF on the reader's own device with Mozilla's PDF reader. Its scripting is never used |
| Package | `Dockerfile`, `compose.yml`, `Caddyfile` | The app without extra rights and with a read-only disk, behind Caddy, which handles https |
| Instructions | `README.md`, `docs/ONLINE.md`, `docs/BACKUPS.md` | Going online, the key, backups, updates |

Decisions:

- Backups are encrypted as a whole with a key made from the main key, because the database itself shows usernames and dates. A copy can then be kept anywhere, but it is useless without the main key.
- After a restore everyone signs in again. Otherwise a device that was signed out after the backup would be let back in.
- The list of classics changed. *A Room with a View* is protected until 2041 in countries that count 70 years after the author's death. The rights in the *Heidi* translation could not be confirmed. *The Age of Innocence* and *The Wind in the Willows* take their places.

## Defaults

- Opens in the giraffe vibe, with the name asked on first visit.
- Money in GH₵, like the original, changeable in Settings.
- Weight, fasting and cycle start empty. Nothing about anyone's body is assumed.
- Sign-up stays open as you chose. One setting closes it.
