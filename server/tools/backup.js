// Usage: node server/tools/backup.js make | list | check <file> | restore <file>
import path from 'node:path';
import { loadConfig } from '../config.js';
import { BackupProblem, checkBackup, listBackups, makeBackup, restoreBackup } from '../store/backup.js';

process.umask(0o077);

const count = ({ people, entries, files }) => `${people} accounts, ${entries} entries, ${files} photos and books`;

async function run([action, given]) {
  const { store, backup } = loadConfig(), keys = { file: store.file, mainKey: store.mainKey, oldMainKey: store.oldMainKey };
  const folder = backup.folder ?? path.join(path.dirname(store.file), 'backups');
  if (action === 'make') {
    const made = await makeBackup({ ...keys, folder, keep: backup.keep });
    return `Backup made and read back: ${path.join(folder, made.name)} (${(made.size / 1e6).toFixed(1)} MB)`;
  }
  if (action === 'list') return listBackups(folder).join('\n') || `No backups in ${folder}`;
  if ((action === 'check' || action === 'restore') && given) {
    const from = path.basename(given) === given ? path.join(folder, given) : path.resolve(given);
    if (action === 'check') return `Good: ${count(await checkBackup({ ...keys, backup: from }))}`;
    const { aside, ...found } = await restoreBackup({ ...keys, backup: from });
    return `Restored: ${count(found)}. Everyone has to sign in again.${aside ? `\nThe database from before is kept as ${aside}. Delete it once all is well.` : ''}`;
  }
  throw new BackupProblem('Use: make, list, check <file> or restore <file>');
}

try {
  console.log(await run(process.argv.slice(2)));
} catch (e) {
  console.error(e instanceof BackupProblem || !e.stack ? e.message : `Backup failed: ${e.message}`);
  process.exitCode = 1;
}
