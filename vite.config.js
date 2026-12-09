import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Relative base so the build works under any sub-path, e.g. GitHub Pages at /color-peggle/.
// viteSingleFile inlines JS and assets into dist/index.html so it also opens straight from file://.
export default defineConfig({
  base: './',
  plugins: [viteSingleFile()],
});
