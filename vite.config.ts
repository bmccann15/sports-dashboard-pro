import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  base: '/sports-dashboard-pro/',
  build: {
    outDir: 'dist',
    sourcemap: false
  }
});
