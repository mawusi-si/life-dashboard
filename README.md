# Life dashboard

A private life dashboard for many people, each with their own account: plans, habits, reading, health, money, meals, goals and more. What people write is encrypted before it is stored.

Node 22.16 or newer and SQLite. No npm packages, no build step.

## Start

```bash
npm run fetch
```

Gets the Bible, classics, fonts, paintings and PDF reader. Needed once, takes about two minutes. The app works without them, but those parts stay empty.

```bash
npm start
```

Then open http://localhost:3000.

| Also | With |
|---|---|
| Run all tests | `npm test` |
| Make a main key | `npm run keygen` |
| Make a backup | `npm run backup make` |

## Where things are

```text
server/            the server
  http/            headers, cookies, request bodies, static files
  routes/          what each address does
  security/        encryption, passwords, codes, limits
  domain/          what a valid record or photo is
  store/           all database access and backups
  tools/           backup command
public/            everything the browser gets
  css/
  js/
    app.js         starts the app and draws the screen
    frame/         menu, pop-up sheets and the forms in them
    pages/         one file per page or group of pages
    home/          cards used on Home and other pages
    actions/       what buttons do
    rules/         calculations, with no screen or network code
    data/          talking to the server, sync between devices
    import/        books, PDF, Apple Health, calendar files
    export/        download of all data
    content/       words, recipes, plans
    art/           drawings and icons
    ui/            small building blocks
tools/fetch/       downloads and checks the texts, fonts and pictures
test/              tests, in the same groups; shared helpers in test/helpers/
docs/              see below
```

`Dockerfile`, `compose.yml` and `Caddyfile` run it on a server. `.env.example` lists the settings.

## Documents

- [Plan and design](docs/PLAN.md)
- [Rules behind the numbers](docs/RULES.md)
- [Security review and known limits](docs/REVIEW.md)
- [Putting it online](docs/ONLINE.md)
- [The key, backups and restoring](docs/BACKUPS.md)

## Never commit

`data/`, `secrets/`, `backups/` and `.env`. They hold people's data and the key that opens it. `.gitignore` leaves them out.
