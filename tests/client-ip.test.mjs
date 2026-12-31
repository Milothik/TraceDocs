import test from 'node:test';
import assert from 'node:assert/strict';
import { clientIp } from '../client_ip.mjs';

test('Node uses its peer unless a specific trusted proxy header is configured', () => {
  const req = { socket: { remoteAddress: '192.0.2.1' }, headers: {
    'cf-connecting-ip': '192.0.2.2', 'x-forwarded-for': '192.0.2.3, 192.0.2.4'
  }};
  assert.equal(clientIp(req), '192.0.2.1');
  assert.equal(clientIp(req, 'cf-connecting-ip'), '192.0.2.2');
  assert.equal(clientIp(req, 'x-forwarded-for'), '192.0.2.4');
  req.headers['cf-connecting-ip'] = 'invalid';
  assert.equal(clientIp(req, 'cf-connecting-ip'), '192.0.2.1');
});
