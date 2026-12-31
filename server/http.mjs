import { timingSafeEqual } from 'node:crypto';
import { createService, ServiceError } from './service.mjs';
import { exportRequest } from './artifacts.mjs';
import { mcpHandler } from './mcp.mjs';
import { makeReceipt } from '../public_src/next/receipt.js';
import { toAnnotations } from '../public_src/next/annotations.js';

const json = (body, status = 200) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });
const loopback = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);
const localHost = new Set(['localhost', '127.0.0.1', '[::1]']);

function authorize(request, peer, token, allowLoopback) {
  const url = new URL(request.url);
  // No browser needs the Next data API. Studio uses the engine directly.
  const origin = request.headers.get('origin');
  if (origin && (!localHost.has(url.hostname) || origin !== url.origin)) throw new ServiceError('ORIGIN_DENIED', 403);
  if (allowLoopback && !token && loopback.has(peer) && localHost.has(url.hostname)) return 'loopback';
  if (!token || token.length < 32) throw new ServiceError('REMOTE_ACCESS_DISABLED', 403);
  const supplied = Buffer.from(request.headers.get('authorization') || '');
  const expected = Buffer.from('Bearer ' + token);
  if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected))
    throw new ServiceError('UNAUTHORIZED', 401);
  return 'private-operator';
}

function errorResponse(e) {
  return e instanceof ServiceError ? json({ error: e.message }, e.status) : json({ error: 'INVALID_REQUEST' }, 400);
}

function streamAudit(service, input, context) {
  const encoder = new TextEncoder();
  const controller = new AbortController();
  const signal = AbortSignal.any([controller.signal, context.signal]);
  const stream = new ReadableStream({
    async start(stream) {
      function send(row) { if (!signal.aborted) stream.enqueue(encoder.encode(JSON.stringify(row) + '\n')); }
      let last = -Infinity;
      function onProgress({ completed, total, calls }) {
        if (completed !== total && completed - last < Math.max(1, Math.ceil(total / 50))) return;
        last = completed;
        send({ type: 'progress', completed, total, calls });
      }
      try {
        const output = await service.execute('verify_answer', input, { ...context, signal, onProgress });
        send({ type: 'result', output });
      } catch (error) {
        send({ type: 'error', code: error instanceof ServiceError ? error.message : 'REQUEST_FAILED' });
      } finally { if (!controller.signal.aborted) stream.close(); }
    },
    cancel() { controller.abort(); }
  });
  return new Response(stream, { headers: { 'content-type': 'application/x-ndjson', 'cache-control': 'no-store' } });
}

export function createNextHTTP({ token, allowLoopback = true, ...options } = {}) {
  const service = createService(options);
  const mcp = mcpHandler(service);
  return {
    async fetch(request, peer) {
      try {
        const principal = authorize(request, peer, token, allowLoopback);
        const path = new URL(request.url).pathname;
        if (path === '/mcp/next') {
          const response = await mcp.fetch(request, { authInfo: { token: '', clientId: principal, scopes: [] } });
          const headers = new Headers(response.headers);
          headers.set('cache-control', 'no-store');
          return new Response(response.body, { status: response.status, headers });
        }
        if (request.method !== 'POST') return json({error: 'POST_REQUIRED'}, 405);
        if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type') ?? ''))
          return json({error: 'JSON_REQUIRED'}, 415);
        const operation = path.slice('/api/next/'.length);
        const input = await request.json();
        if (operation === 'export_audit') {
          if (!exportRequest.safeParse(input).success) return json({error:'INVALID_EXPORT'},400);
          const report = service.exportAudit(input.handle, principal);
          if (input.format === 'receipt') return json(await makeReceipt(report, input.claimId));
          if (input.format === 'annotations') return json(await toAnnotations(report));
          return json(report);
        }
        const context = { principal, signal: request.signal };
        if (operation === 'verify_answer' && request.headers.get('accept') === 'application/x-ndjson')
          return streamAudit(service, input, context);
        return json(await service.execute(operation, input, context));
      } catch (e) { return errorResponse(e); }
    },
    close() { service.close(); return mcp.close(); }
  };
}
