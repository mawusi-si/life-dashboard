# The key and the backups

You need two things to bring everything back: a backup file and the main key. **Keep them in different places.** Someone who has both can read everything.

## The main key

- It is in `secrets/data_key` on the server, and a copy belongs in your password manager.
- It locks each person's own key, and each backup file.
- Lost key: nothing can be read again, backups included.
- Key seen by someone else: change it, as below. If they may also have a copy of the database or a backup, treat that data as read. Changing the key does not help for copies they already have.

### Changing it

1. Make a backup.
2. Save the new key next to the old one in your password manager. Label the old one "for backups before" with today's date.
3. Put the old key in `.env` as `DATA_KEY_OLD=…`, and the new one in `secrets/data_key`, owned by user 1000 as before.
4. Run `docker compose up -d --force-recreate`, and check that you can sign in.
5. Remove `DATA_KEY_OLD` from `.env`, run the same command again, and make a new backup.

Backups from before the change still need the old key.

## Backups

The server makes one a day by itself and keeps the newest 7 (`BACKUP_KEEP`). Each is read back and checked before it counts. The files are encrypted.

| Do this | Command |
|---|---|
| Make one now | `docker compose exec app node server/tools/backup.js make` |
| List them | `docker compose exec app node server/tools/backup.js list` |
| Check one | `docker compose exec app node server/tools/backup.js check <file>` |

### A copy somewhere else

These files are on the same server, so they do not help if the server is lost. Once a week or more, copy them to another place, for example from your own computer:

```bash
ssh you@your-server 'cd life-dashboard && docker compose exec -T app tar -C /backups -cf - .' > dashboard-backups.tar
```

Remove your older copies after a while. A deleted account is only really gone when the last backup that holds it is gone.

## Restoring

Everything saved after the backup is lost, and everyone has to sign in again. The database from before is moved aside, not deleted.

1. Stop the app: `docker compose stop app`
2. Restore: `docker compose run --rm app node server/tools/backup.js restore <file>`
3. Start it: `docker compose start app`
4. Sign in and look around. Then delete the old copy, `dashboard.db.before-restore-…`, in `/data`.

For a backup made with an older key, add `-e DATA_KEY_OLD=…` right after `run --rm` in step 2.

On a new server, follow [ONLINE.md](ONLINE.md) with the **old** key in step 4, start once, copy the backup in with the command below, then restore as above.

```bash
docker compose exec -T app sh -c 'cat > /backups/<file>' < <file>
```

**Practise this once before you rely on it,** and again every few months.
