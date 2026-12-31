import { isIP } from 'node:net';

// Only use the header explicitly selected for an origin behind a trusted proxy.
export function clientIp(req, header) {
  const peer = req.socket.remoteAddress || '';
  if (header !== 'cf-connecting-ip' && header !== 'x-forwarded-for') return peer;
  const raw = req.headers[header];
  if (typeof raw !== 'string') return peer;
  const candidate = (header === 'x-forwarded-for' ? raw.split(',').at(-1) : raw).trim();
  return isIP(candidate) ? candidate : peer;
}
