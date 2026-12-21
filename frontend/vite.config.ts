/// <reference types="vitest" />
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import path from 'node:path';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    plugins: [
      react(),
      VitePWA({
        registerType: 'autoUpdate',
        // 목 모드에서는 MSW 서비스 워커와 충돌하지 않도록 PWA 서비스 워커를 끈다.
        disable: mode === 'mock' || mode === 'test',
        includeAssets: ['icons/icon.svg'],
        manifest: {
          name: '창의나눔튜터링 도우미',
          short_name: '튜터링',
          description: '튜터링 회차 기록, 현장 촬영 증빙, 보고서 자동 생성, 과제 채점',
          lang: 'ko',
          start_url: '/',
          display: 'standalone',
          background_color: '#ffffff',
          theme_color: '#c3002f',
          icons: [
            { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
            { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
            { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
        },
        workbox: {
          navigateFallbackDenylist: [/^\/api\//],
          // Monaco 등 큰 청크도 캐시
          maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        },
      }),
    ],
    resolve: { alias: { '@': path.resolve(__dirname, 'src') } },
    build: {
      rollupOptions: {
        output: {
          manualChunks: {
            react: ['react', 'react-dom', 'react-router-dom'],
            query: ['@tanstack/react-query', 'react-hook-form', 'zod', '@hookform/resolvers'],
            charts: ['recharts'],
          },
        },
      },
    },
    server: {
      port: 5173,
      proxy: {
        '/api': { target: env.VITE_DEV_API_PROXY || 'http://localhost:8080', changeOrigin: true },
      },
    },
    test: {
      globals: true,
      environment: 'jsdom',
      setupFiles: ['./src/test/setup.ts'],
      css: false,
      coverage: { provider: 'v8', include: ['src/**/*.{ts,tsx}'], exclude: ['src/mocks/**', 'src/test/**', 'src/main.tsx'] },
    },
  };
});
