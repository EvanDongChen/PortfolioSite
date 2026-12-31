import { readFileSync } from 'fs';
import path from 'path';
import { defineConfig, Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * Has index.html ask for the opening page's files (`firstPage` in ThemeContext)
 * along with the main code, which otherwise only sends for them once it's running.
 */
const preloadFirstPage = (): Plugin => ({
  name: 'preload-first-page',
  apply: 'build',
  transformIndexHtml: {
    order: 'post',
    handler(_html, { bundle, chunk: entry }) {
      const first = readFileSync(path.resolve(__dirname, 'contexts/ThemeContext.tsx'), 'utf8').match(/firstPage = '(\w+)'/)?.[1] ?? '';
      const file = { aquarium: 'App', reef: 'PixelApp' }[first] ?? `${first[0]?.toUpperCase()}${first.slice(1)}App`;
      const files = Object.values(bundle ?? {});
      const page = files.find(f => f.type === 'chunk' && f.facadeModuleId?.endsWith(`/pages/${file}.tsx`));
      if (page?.type !== 'chunk') { console.warn(`No page to preload for "${first}".`); return []; }
      const scripts = new Set([page.fileName]), styles = new Set<string>();
      const have = new Set([entry?.fileName, ...(entry?.imports ?? [])]);
      for (const name of scripts) {
        const chunk = bundle?.[name];
        if (chunk?.type !== 'chunk') continue;
        chunk.viteMetadata?.importedCss.forEach(css => styles.add(css));
        for (const other of chunk.imports) if (!have.has(other)) scripts.add(other);
      }
      const worker = files.find(f => f.fileName.includes(`/${first}Worker-`));
      const link = (attrs: Record<string, string | boolean>) => ({ tag: 'link', attrs, injectTo: 'head' as const });
      return [
        ...[...scripts].map(name => link({ rel: 'modulepreload', crossorigin: true, href: `/${name}` })),
        ...[...styles].map(name => link({ rel: 'preload', as: 'style', crossorigin: true, href: `/${name}` })),
        // Browsers won't preload a worker, but it can be in the cache by the time the page starts it.
        ...(worker ? [link({ rel: 'prefetch', href: `/${worker.fileName}` })] : []),
      ];
    },
  },
});

export default defineConfig(() => {
    return {
      base: '/',
      server: {
        port: 3000,
        host: '0.0.0.0',
      },
      plugins: [react(), preloadFirstPage()],
      build: {
        rollupOptions: {
          output: {
            manualChunks: {
              vendor: ['react', 'react-dom'],
            },
          },
        },
      },
      resolve: {
        alias: {
          '@': path.resolve(__dirname, '.'),
        }
      }
    };
});
