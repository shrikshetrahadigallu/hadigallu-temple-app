import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';
export default defineConfig({
  root: path.resolve(__dirname, '..'),
  plugins: [react(), { name: 'mock-sb', enforce: 'pre', resolveId(src, imp) { if (src.endsWith('lib/supabase') && imp && !imp.includes('test/')) return path.resolve(__dirname, 'mock-supabase.ts'); return null; } }],
  build: { outDir: path.resolve(__dirname, 'dist-mock'), emptyOutDir: true },
});
