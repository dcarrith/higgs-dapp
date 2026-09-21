import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'path';
import { handleRequest } from './server/server.js';

function digRelayServerPlugin() {
  return {
    name: 'dig-relay-gateway-plugin',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url && req.url.startsWith('/api/')) {
          handleRequest(req, res);
        } else {
          next();
        }
      });
    }
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), digRelayServerPlugin()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src')
    }
  },
  server: {
    proxy: {
      '/quarky-api': {
        target: 'http://quarky.higgs.global:1234',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/quarky-api/, '')
      },
      '/comfyui-api': {
        target: 'http://quarky.higgs.global:8188',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/comfyui-api/, '')
      }
    }
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './src/test/setup.js',
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      include: ['src/**/*.{js,jsx}'],
      exclude: ['src/test/**']
    }
  }
});
