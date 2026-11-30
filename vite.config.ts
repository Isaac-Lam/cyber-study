import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    host: true,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:3001',
        changeOrigin: true,
      },
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          const normalized = id.replace(/\\/g, '/');
          if (
            normalized.includes('/node_modules/react/') ||
            normalized.includes('/node_modules/react-dom/') ||
            normalized.includes('/node_modules/react-router/') ||
            normalized.includes('/node_modules/react-router-dom/') ||
            normalized.includes('/node_modules/scheduler/')
          ) {
            return 'react-vendor';
          }
          if (normalized.includes('/node_modules/lucide-react/')) {
            return 'lucide-icons';
          }
          if (normalized.endsWith('/src/data/textbookTree.json')) {
            return 'curriculum-tree';
          }
          const packMatch = normalized.match(/\/src\/data\/packs\/g([1-6])-[^/]+\.json$/);
          if (packMatch) {
            return `packs-g${packMatch[1]}`;
          }
          return undefined;
        },
      },
    },
  },
});
