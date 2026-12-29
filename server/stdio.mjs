import { serveStdio } from '@modelcontextprotocol/server/stdio';
import { nextConfig } from './config.mjs';
import { createService } from './service.mjs';
import { serverFactory } from './mcp.mjs';

const service = createService(nextConfig(process.env));
const server = serveStdio(serverFactory(service, 'local-stdio'), { onerror: () => {} });
process.stdin.once('end', () => { service.close(); void server.close(); });
