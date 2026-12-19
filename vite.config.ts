import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { mochyApiPlugin } from './server/mochyApiPlugin';

export default defineConfig({
  plugins: [react(), mochyApiPlugin()],
  server: {
    host: '127.0.0.1',
    port: 5173,
  },
  build: {
    target: 'es2022',
  },
});
