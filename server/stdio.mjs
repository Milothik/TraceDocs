import { serveStdio } from '@modelcontextprotocol/server/stdio';
import { createService } from './service.mjs';
import { serverFactory } from './mcp.mjs';

const service = createService({ apiKey: process.env.TYPESAFE_API_KEY,
  jevCeiling: Number(process.env.TRACEDOCS_NEXT_JEV_MAX_CALLS ?? 0) });
const server = serveStdio(serverFactory(service, 'local-stdio'), { onerror: () => {} });
process.stdin.once('end', () => { service.close(); void server.close(); });
