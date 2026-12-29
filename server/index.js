import { createApp } from './app.js';
import { startBackups } from './backup-timer.js';
import { loadConfig } from './config.js';
import { openStore } from './store/index.js';

process.umask(0o077); // files we make are readable by this user only

function start() {
  const config = loadConfig();
  const store = openStore(config.store);
  const backups = config.backup.folder ? startBackups({ folder: config.backup.folder }) : null;
  if (config.production && !backups) console.warn('No BACKUP_DIR is set, so no backups are being made.');
  const server = createApp({ config, store, backups });
  server.listen(config.port, config.host, () => console.log(`Life dashboard at ${config.origin}`));

  const stop = () => {
    server.close(() => { store.close(); process.exit(0); });
    server.closeIdleConnections();
    setTimeout(() => process.exit(0), 5000).unref();
  };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
}

try {
  start();
} catch (e) {
  console.error(`Cannot start: ${e.message}`);
  process.exit(1);
}
