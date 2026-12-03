/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    // `@/…` imports resolve through tsconfig.json "paths".
    tsconfigPaths: true,
  },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 1200,
    rolldownOptions: {
      output: {
        // Heavy, rarely-changing libraries get their own long-cacheable chunks.
        // jsPDF is not listed: it is dynamically imported only when a PDF is generated.
        codeSplitting: {
          groups: [
            { name: 'three', test: /node_modules[\\/](three|three-stdlib)[\\/]/ },
            { name: 'r3f', test: /node_modules[\\/](@react-three|@use-gesture|maath|zustand[\\/]vanilla)/ },
            { name: 'konva', test: /node_modules[\\/](konva|react-konva)[\\/]/ },
            { name: 'react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/ },
          ],
        },
      },
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
