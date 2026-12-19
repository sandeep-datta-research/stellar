import type { IncomingMessage, ServerResponse } from 'node:http';
import { handleApiRequest } from '../server/mochyApiPlugin.ts';

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  const url = new URL(req.url || '/', 'https://localhost');
  const route = url.searchParams.get('__route') || '';
  url.searchParams.delete('__route');
  req.url = `/api/${route}${url.search}`;
  await handleApiRequest(req, res, () => {
    res.statusCode = 404;
    res.end();
  });
}
