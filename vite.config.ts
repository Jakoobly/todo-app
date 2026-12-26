import { appendFile, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

const version = Date.now().toString(36);
const apiPort = process.env.PORT ?? '3000';

export default defineConfig({
  root: 'src/web',
  publicDir: '../../public',
  plugins: [
    react(),
    tailwindcss(),
    {
      name: 'version-file',
      apply: 'build',
      generateBundle() {
        this.emitFile({ type: 'asset', fileName: 'version.txt', source: version });
      },
    },
    {
      // The list from Vite only covers code. The font license asks to be shipped as well.
      name: 'font-license',
      apply: 'build',
      enforce: 'post',
      async writeBundle({ dir = '' }) {
        const text = await readFile('node_modules/@fontsource-variable/inter/LICENSE', 'utf8');
        await appendFile(join(dir, 'licenses.txt'), `\n---\n\n## Inter (OFL-1.1)\n\n${text}`);
      },
    },
  ],
  define: { APP_VERSION: JSON.stringify(version) },
  build: {
    outDir: '../../dist/web',
    emptyOutDir: true,
    sourcemap: false,
    // The licenses of bundled packages must be shipped together with their code.
    license: { fileName: 'licenses.txt' },
  },
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    proxy: { '/api': `http://127.0.0.1:${apiPort}` },
  },
  test: {
    root: '.',
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
