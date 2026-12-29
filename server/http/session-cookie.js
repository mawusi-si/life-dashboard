import { ABSOLUTE_MS } from '../store/sessions.js';

// __Host- makes browsers insist on https and on this exact host.
export function sessionCookie(production) {
  const name = production ? '__Host-sid' : 'sid';
  const build = (value, seconds) => `${name}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${seconds}${production ? '; Secure' : ''}`;
  return {
    read(req) {
      const part = (req.headers.cookie || '').split(';').map((s) => s.trim()).find((s) => s.startsWith(`${name}=`));
      return part ? part.slice(name.length + 1) : null;
    },
    set(res, token) { res.setHeader('Set-Cookie', build(token, ABSOLUTE_MS / 1000)); },
    // Also empties what this browser kept from the site.
    clear(res) {
      res.setHeader('Set-Cookie', build('', 0));
      res.setHeader('Clear-Site-Data', '"cache", "storage"');
    },
  };
}
