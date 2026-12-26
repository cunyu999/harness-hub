import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import path from 'node:path';
import { mkdirSync } from 'node:fs';

// esbuild 默认把临时文件写进系统 %TEMP%; 统一收进项目 .local/tmp, 不在工作目录之外留文件。
const esbuildTmp = path.resolve(import.meta.dirname, '..', '..', '.local', 'tmp', 'esbuild-tmp');
mkdirSync(esbuildTmp, { recursive: true });
process.env.TEMP = esbuildTmp;
process.env.TMP = esbuildTmp;

// 前端构建产物直接交给后端静态托管; 开发时把 /api 代理到本机服务。
export default defineConfig({
  root: path.resolve(import.meta.dirname, '.'),
  plugins: [react()],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    sourcemap: false,
  },
  server: {
    host: '127.0.0.1',
    port: 4311,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:4310',
        changeOrigin: false,
      },
    },
  },
});
