import path from 'node:path';
import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootEnvDir = path.resolve(__dirname, '..');

export default defineConfig(({ command, mode }) => {
  const rootEnv = loadEnv(mode, rootEnvDir, 'VITE_');

  // Prevent backend NODE_ENV=development in monorepo root .env from creating a dev build
  if (command === 'build') {
    process.env.NODE_ENV = 'production';
    delete process.env.VITE_USER_NODE_ENV;
  }

  const apiBaseUrl = process.env.VITE_API_BASE_URL || rootEnv.VITE_API_BASE_URL || '/api';

  return {
    plugins: [react(), tailwindcss()],
    envDir: command === 'build' ? __dirname : rootEnvDir,
    define: {
      'import.meta.env.VITE_API_BASE_URL': JSON.stringify(apiBaseUrl),
    },
    server: {
      port: 5173,
      proxy: {
        '/api': {
          target: 'http://localhost:5000',
          changeOrigin: true,
        },
      },
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes('node_modules')) return undefined;
            if (id.includes('recharts') || id.includes('d3-') || id.includes('victory-vendor')) {
              return 'vendor-charts';
            }
            if (id.includes('lucide-react')) {
              return 'vendor-icons';
            }
            if (
              id.includes('/react/') ||
              id.includes('\\react\\') ||
              id.includes('react-dom') ||
              id.includes('react-router') ||
              id.includes('scheduler')
            ) {
              return 'vendor-react';
            }
            return 'vendor';
          },
        },
      },
    },
  };
});
