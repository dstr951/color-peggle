import { defineConfig } from 'vite';

export default defineConfig({
  // Relative base so the build works under a sub-path, e.g. GitHub Pages at /color-peggle/editor/.
  base: './',
  // The editor imports the level schema and shared rules from ../src/levels/.
  server: { fs: { allow: ['..'] } },
});
