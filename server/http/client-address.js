import { isIPv6 } from 'node:net';

// The address used for counting attempts.
export function clientAddress(remote, forwarded, trustProxy) {
  // Only the last entry was written by our own proxy. Earlier ones can be made up by the sender.
  let ip = (trustProxy && forwarded ? String(forwarded).split(',').pop() : remote || '').trim();
  if (ip.startsWith('::ffff:') && ip.includes('.')) ip = ip.slice(7);
  if (!isIPv6(ip)) return ip;
  // One IPv6 customer usually holds a whole /64, so count that as one address.
  const [head, tail = ''] = ip.split('::');
  const a = head ? head.split(':') : [], b = tail ? tail.split(':') : [];
  const groups = ip.includes('::') ? [...a, ...Array(8 - a.length - b.length).fill('0'), ...b] : a;
  return groups.slice(0, 4).map((g) => parseInt(g, 16).toString(16)).join(':');
}
