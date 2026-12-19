import type { Plugin, Connect } from 'vite';
import { handleApiRequest } from './apiHandler';

function attachRoutes(middlewares: Connect.Server) {
  middlewares.use((req, res, next) => {
    const rawUrl = req.url || '';
    if (!rawUrl.startsWith('/api/')) return next();
    void handleApiRequest(req, res);
  });
}

export function mochyApiPlugin(): Plugin {
  return {
    name: 'stellar-music-api',
    configureServer(server) {
      attachRoutes(server.middlewares);
    },
    configurePreviewServer(server) {
      attachRoutes(server.middlewares);
    },
  };
}
