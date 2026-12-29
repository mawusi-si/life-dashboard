import { spawn } from 'node:child_process';
import path from 'node:path';
import { newestBackupTime } from './store/backup.js';

const HOUR = 3_600_000, EVERY = 24 * HOUR, LATE = 26 * HOUR;
const TOOL = path.join(import.meta.dirname, 'tools/backup.js');

// In its own process, so a big copy never keeps people waiting.
const runTool = () => new Promise((resolve, reject) => {
  const child = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', TOOL, 'make'], { stdio: ['ignore', 'ignore', 'inherit'] });
  child.on('error', reject);
  child.on('exit', (code) => (code === 0 ? resolve() : reject(new Error(`the backup tool stopped with ${code}`))));
});

// One backup a day. The time comes from the newest file, so restarts neither skip nor repeat one.
export function startBackups({ folder, run = runTool, clock = Date.now, newest = newestBackupTime }) {
  let working = false, last = newest(folder);
  const began = clock();
  async function look() {
    if (working || clock() - last < EVERY) return;
    working = true;
    try { await run(); } catch (e) { console.error(new Date().toISOString(), `Backup failed, next try in an hour: ${e.message}`); } finally {
      last = newest(folder);
      working = false;
    }
  }
  const timer = setInterval(look, HOUR), first = setTimeout(look, 60_000);
  timer.unref(); first.unref();
  return { look, late: () => clock() - Math.max(last, began - EVERY) > LATE, stop() { clearInterval(timer); clearTimeout(first); } };
}
