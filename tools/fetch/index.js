// npm run fetch: gets the fonts, PDF reader, Bible, classics and paintings, and puts them in public/.
// Run it on your own computer. The server never fetches anything.
import path from 'node:path';
import { createDownloader } from './download.js';
import { install } from './install.js';
import { HOSTS } from './sources.js';

const home = path.join(import.meta.dirname, '../..');
const get = createDownloader({ folder: path.join(home, 'downloads'), lockFile: path.join(import.meta.dirname, 'lock.json'), hosts: HOSTS });
console.log('This takes about two minutes. It waits between files to be polite to the libraries.');
const failed = await install({ get, folder: path.join(home, 'public'), say: console.log });
console.log(failed.length ? `\n${failed.length} did not work. Run it again: what is already here is kept.` : '\nAll done. Restart the server to use them.');
process.exitCode = failed.length ? 1 : 0;
