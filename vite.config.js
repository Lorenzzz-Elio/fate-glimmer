import { defineConfig } from 'vite';

export default defineConfig({
  css: {
    postcss: { plugins: [] },
  },
  build: {
    lib: {
      entry: 'src/index.js',
      formats: ['es'],
      fileName: () => 'index.js',
    },
    outDir: 'dist',
    emptyOutDir: true,
    rollupOptions: {
      external: [
        /^\.\.\/\.\.\/\.\.\//,
        /^\/scripts\//,
        /^\/script\.js$/,
      ],
      output: {
        inlineDynamicImports: true,
      },
    },
    cssCodeSplit: false,
  },
});
