# Stage 6: whole-app check and security review

Done on 28 December 2026 on the local development server, by the same author who wrote the code. It does not replace the outside security test listed in [PLAN.md](PLAN.md).

## Security problems found and fixed

Each fix marked "test" has an automated test under "Found in the stage 6 review" in `test/http/server.test.js`.

| Problem | What could happen | Fix | Checked by |
|---|---|---|---|
| Removing a record that never existed still stored a row, with no limit | A member could grow the database for ever | Nothing is stored | Test |
| A photo made of millions of tiny parts used about 500 MB of memory | One member could crash a small server | At most 1,000 parts | Test |
| A "book" of nested brackets used about 540 MB of memory | Same | Depth is counted before the file is read as JSON | Test |
| Uploads were held in memory before any limit was checked | Many uploads at once could use up the memory | Limits come first. 3 uploads at once per person, 12 in all | Test |
| Only each account had a storage limit | Many accounts together could fill the disk | `MAX_DATA_GB` for the whole server, 20 by default | Test |
| 2-step codes were limited per address, not per account | Someone who had the password could try codes from many addresses | 10 tries an hour and 40 a day per account | Test |
| An action could finish on a device that was signed out while its password was being checked | A thief could win a race against the owner | Session and password are looked at again after the check | Test |
| Signing in again left the browser's old session open | Forgotten open sessions | The old one is closed | Test |
| After signing out, other open tabs showed private entries for up to a minute | Someone at a shared computer could read them | All tabs sign out at once | Browser |
| Opening a very full account kept the server busy and was allowed 90 times a minute | One member could slow everyone down | 12 times a minute above 2 MB | Not tested on its own |
| Each save read the whole account to measure its size | Slow saves for big accounts | An index, added as database version 2. About 20 times faster | Timed |

## Security checks that passed

- Paths outside the public folder, the database file and the key file: 404.
- Wrong host, missing or foreign origin, made-up session, conflicting length headers, oversized headers: refused.
- The database file holds no readable entries. Usernames are readable, as stated in the plan.
- After account deletion, neither the username nor any entry was left in the database file.
- No use of `innerHTML`, `eval`, or browser storage in the page code. Saved text is always shown as text.

## Known limits, accepted for now

- Someone with 10 or more addresses can block sign-in to a known username for up to an hour by guessing 100 times. Devices already signed in keep working, and so does the recovery code.
- Sign-up says when a username is taken, so usernames can be checked, 30 an hour from one address.
- Attempt counters live in memory. They start again when the server restarts, and they suit one server process only.
- The iPhone key keeps working after a password change. It can only add steps and period days, and it can be removed in Settings.
- Whoever runs the server and holds the main key could read the data.

## Whole-app checks

| Check | Result |
|---|---|
| Two devices change the same day, one of them offline | Both changes kept |
| Offline | A clear message, then saved by itself once back online |
| Signed out from another device with unsaved changes | Changes saved after signing in again |
| Reload, data download, account deletion | Work |
| Keyboard only | Fixed: skip-the-menu button, focus starts at the new page's title, focus stays put when a card moves or an item is removed, Ctrl or Cmd + Z for Undo |
| Labels, headings and contrast on every page, giraffe look | Fixed: menu highlight, most book cover colours, two headings. Nothing left below 4.5 to 1 for text |
| Container (Node 26 and Caddy on a Mac) | All tests pass. The app has no internet access, no extra rights and a read-only disk. https, sign-in limits with forged addresses, daily backup, restore, restore with an older key, and a key change work. Fixed: the copy command in the guide left out `public/js/data/`; Caddy offered HTTP/3 on a closed port |
| Phone 390 wide and small phone 320 wide | Fixed at 320: Week page and bottom menu |

## Not checked

- A real phone, Safari or Firefox. All browser checks ran in one Chromium browser.
- A real screen reader. Labels and focus were checked by script only.
- The container on a real Linux server with a real domain: the public certificate, and that only user 1000 can read the key file.
- Many people using it at the same time.
