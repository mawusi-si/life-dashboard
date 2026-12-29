# Putting it online

These steps use one rented Linux server that you control, with Docker. It fits this app best: the data stays in one place, and one server is what the app is built for. Never run two copies of the app on the same data.

## What you need

- A Linux server with 2 GB of memory and 40 GB of disk or more, with Docker and Docker Compose. Choose a region whose privacy law you are willing to follow.
- A domain name, such as `dashboard.example.com`, with an A record that points to the server.
- Ports 80 and 443 open to everyone. Port 22 (SSH) open for you, with a key and not a password. Nothing else open.

## First time

1. On your computer, run `npm run fetch`, then `npm test`.
2. Copy the project to the server, without `data/`, `downloads/` and `secrets/`. Keep the slash in front of each name: without it, the app's own `public/js/data/` is left out too and the app does not work.

   ```bash
   rsync -av --exclude /data --exclude /downloads --exclude /secrets --exclude /backups --exclude /.env --exclude /.git ./ you@your-server:life-dashboard/
   ```

3. On the server, in `life-dashboard`, make the settings file and write your domain in it:

   ```bash
   cp .env.example .env && nano .env
   ```

4. Make the main key. The app runs as user 1000, so that user must own the file:

   ```bash
   mkdir -p secrets && openssl rand -base64 32 > secrets/data_key && sudo chown 1000:1000 secrets/data_key && sudo chmod 400 secrets/data_key
   ```

5. **Save a copy of the key in your password manager now.** `sudo cat secrets/data_key` shows it. Without it, all data and all backups are unreadable for ever. Nobody can recover it.
6. Start:

   ```bash
   docker compose up -d --build
   ```

7. Open your domain. The first visit can take a minute while the certificate is made.
8. Create the first account. To keep others out for now, put `SIGNUPS_OPEN=0` in `.env` and run `docker compose up -d` again.

## Check it

| Check | Expected |
|---|---|
| `docker compose ps` | `app` is healthy |
| `docker compose logs app` | "Life dashboard at https://…", no errors |
| `http://` in front of your domain | Moves to `https://` |
| `https://your-domain/healthz` | `{"ok":true}` |
| `https://your-domain/healthz/backup` a day later | `{"ok":true}` |

Point a free uptime monitor at both `/healthz` addresses, so you hear about it when the app or its backups stop.

## Updating

Make a backup, copy the new files over as in step 2, then:

```bash
docker compose exec app node server/tools/backup.js make
```

```bash
docker compose up -d --build --pull always
```

Do the second one about once a month even without changes, because it brings security fixes for Node and Caddy. Update the server's own system too. Node 26 gets fixes until April 2029.

An update may change the database. To go back to an older version, restore the backup from before the update.

## Another kind of host

A host that runs the container for you also works if it offers a lasting disk, runs exactly one copy, and handles https. Use the second part of `.env.example`. Set `TRUST_PROXY=1` only if the host puts the visitor's address last in `X-Forwarded-For`. If that is wrong, sign-in limits can be dodged, or one person can block everybody.

## Before strangers join

- A privacy policy and terms, checked by a lawyer. Cycle and health data has special protection in many countries. Say in them that you, who run the server, could technically read the data, and that deleted accounts stay in backups until those are removed.
- A security test by someone who did not write this.
- A way for people to report problems.
- A decision about email recovery. Today a lost password and a lost recovery code mean a lost account.
