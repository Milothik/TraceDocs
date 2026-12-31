import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { nextConfig } from './server/config.mjs';
import { createNextHTTP } from './server/http.mjs';
import { clientIp } from './client_ip.mjs';
import { createServer } from 'node:http';
import worker from './worker/index.js';
import { createUsageStore } from './quota_store.mjs';

const basePath = `/${(process.env.TRACEDOCS_BASE_PATH || 'TraceDocs').replace(/^\/+|\/+$/g, '')}`;
const listenHost = process.env.TRACEDOCS_HOST || '127.0.0.1';
const staticOnly = process.env.TRACEDOCS_STATIC_ONLY === '1';
const env = {
  TYPESAFE_API_KEY: staticOnly ? '' : process.env.TYPESAFE_API_KEY || '',
  ...createUsageStore(process.env.TRACEDOCS_DATA_FILE || './data/ip-usage.json'),
};

const next = createNextHTTP({
  token: process.env.TRACEDOCS_TOKEN,
  allowLoopback: ['127.0.0.1','::1','localhost'].includes(listenHost),
  ...nextConfig(staticOnly ? {} : process.env)
});
const server = createServer(async (req, res) => {
  try {
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > 1800000) { res.writeHead(413).end('Request too large'); return; }
      chunks.push(chunk);
    }
    const headers = new Headers();
    for (const [name, value] of Object.entries(req.headers)) {
      if (Array.isArray(value)) headers.set(name, value.join(', '));
      else if (value !== undefined) headers.set(name, value);
    }
    headers.delete('cf-connecting-ip');
    headers.delete('x-forwarded-for');
    headers.delete('x-tracedocs-client-ip');
    headers.set('x-tracedocs-client-ip', clientIp(req, process.env.TRACEDOCS_PROXY_HEADER));
    const host = req.headers.host || 'localhost';
    const incoming = new URL(`http://${host}${req.url || '/'}`);
    if (incoming.pathname === '/') { res.writeHead(302, { location: `${basePath}/` }).end(); return; }
    if (incoming.pathname === basePath) { res.writeHead(308, { location: `${basePath}/` }).end(); return; }
    if (!incoming.pathname.startsWith(`${basePath}/`)) { res.writeHead(404).end('Not found'); return; }
    incoming.pathname = incoming.pathname.slice(basePath.length) || '/';
    if (staticOnly && /^\/(?:mcp|api)(?:\/|$)/.test(incoming.pathname)) {
      res.writeHead(404).end('Not found');
      return;
    }
    const abort = new AbortController();
    res.once('close', () => { if (!res.writableFinished) abort.abort(); });
    const request = new Request(incoming, {
      signal: abort.signal,
      method: req.method,
      headers,
      ...(chunks.length && req.method !== 'GET' && req.method !== 'HEAD' ? { body: Buffer.concat(chunks) } : {}),
    });
    const isNext = incoming.pathname === '/mcp/next' || incoming.pathname.startsWith('/api/next/');
    const response = isNext ? await next.fetch(request, req.socket.remoteAddress) : await worker.fetch(request, env);
    const responseHeaders = Object.fromEntries(response.headers.entries());
    res.writeHead(response.status, responseHeaders);
    if (response.body) await pipeline(Readable.fromWeb(response.body), res);
    else res.end();
  } catch (error) {
    if (res.destroyed) return;
    console.error('TraceDocs request failed');
    if (!res.headersSent) res.writeHead(500, { 'content-type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ error: 'Internal server error' }));
  }
});
const port = Number(process.env.PORT || 3000);
server.requestTimeout = 30000;
server.headersTimeout = 10000;
server.listen(port, listenHost,
  () => console.log('TraceDocs Next listening on ' + server.address().port));
server.once('close', () => { void next.close(); });
