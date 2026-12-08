import { defineConfig } from 'vite';

export default defineConfig({
  // The editor imports the level schema and shared rules from ../src/levels/.
  server: { fs: { allow: ['..'] } },
});
