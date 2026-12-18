import { readFileSync } from 'node:fs';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { POST as geminiPost } from './api/chat.js';

const BUILD_ID = new Date().toISOString().replace(/[:.]/g, '-');
const BUILD_TIME = Date.now();

// Builds public/sw.js from sw.template.js and injects the hashed JS, CSS and
// font files, so the service worker can precache all of them on install.
// Also emits version.json with the full asset file list so both Web and the
// Android APK can sync live updates directly inside the app.
// Lazy chunks (the optional on-device model library) are left out on purpose.
function tomoServiceWorker() {
  return {
    name: 'tomo-sw',
    apply: 'build',
    generateBundle(_options, bundle) {
      const allBuilt = Object.keys(bundle)
        .filter((file) => /\.(js|css|woff2?|ttf|html)$/.test(file))
        .map((file) => '/' + file)
        .sort();
      const precacheBuilt = Object.keys(bundle)
        .filter((file) => /\.(js|css|woff2?|ttf)$/.test(file))
        .filter((file) => {
          const item = bundle[file];
          return !(item && item.type === 'chunk' && item.isDynamicEntry);
        })
        .map((file) => '/' + file)
        .sort();
      const template = readFileSync(
        new URL('./sw.template.js', import.meta.url),
        'utf8'
      );
      const source = template
        .replace('__CACHE_VERSION__', JSON.stringify(`tomo-${BUILD_ID}`))
        .replace(
          '...__BUILT_ASSETS__',
          precacheBuilt.map((file) => JSON.stringify(file)).join(',\n  ')
        );
      this.emitFile({ type: 'asset', fileName: 'sw.js', source });
      const otaFiles = [
        ...new Set([
          '/index.html',
          '/manifest.webmanifest',
          '/icon.svg',
          '/icon-maskable.svg',
          '/icon-192.png',
          '/icon-512.png',
          '/icon-maskable-192.png',
          '/icon-maskable-512.png',
          '/apple-touch-icon.png',
          '/nib.png',
          ...precacheBuilt,
          ...allBuilt.filter((f) => !f.includes('lib-')),
        ]),
      ];
      this.emitFile({
        type: 'asset',
        fileName: 'version.json',
        source: JSON.stringify(
          {
            build: BUILD_ID,
            buildTime: BUILD_TIME,
            apkUrl: 'https://github.com/carlotata/TOMO/releases/latest/download/tomo.apk',
            files: otaFiles,
          },
          null,
          2
        ),
      });
    },
  };
}

// Runs the same /api/chat handler that Vercel hosts, so online answers work
// with `bun run dev` and `bun run preview` when GEMINI_API_KEY is in .env.
function geminiDevProxy(env) {
  if (env.GEMINI_API_KEY) process.env.GEMINI_API_KEY = env.GEMINI_API_KEY;
  if (env.GEMINI_MODEL) process.env.GEMINI_MODEL = env.GEMINI_MODEL;
  const handle = (req, res) => {
    if (req.method !== 'POST') {
      res.statusCode = 405;
      res.end();
      return;
    }
    (async () => {
      const chunks = [];
      let total = 0;
      for await (const chunk of req) {
        total += chunk.length;
        if (total > 16000) {
          res.statusCode = 413;
          res.setHeader('content-type', 'application/json');
          res.end(JSON.stringify({ error: 'too_large' }));
          return;
        }
        chunks.push(chunk);
      }
      const headers = {
        'content-type': req.headers['content-type'] || 'application/json',
        'x-forwarded-for':
          req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '',
        'x-forwarded-host': req.headers.host || '127.0.0.1:5173',
      };
      if (req.headers.origin) headers.origin = req.headers.origin;
      const request = new Request('http://127.0.0.1/api/chat', {
        method: 'POST',
        headers,
        body: Buffer.concat(chunks),
      });
      const response = await geminiPost(request);
      res.statusCode = response.status;
      res.setHeader(
        'content-type',
        response.headers.get('content-type') || 'application/json'
      );
      res.setHeader('cache-control', 'no-store');
      const retryAfter = response.headers.get('retry-after');
      if (retryAfter) res.setHeader('retry-after', retryAfter);
      if (!response.body) {
        res.end();
        return;
      }
      const reader = response.body.getReader();
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        res.write(Buffer.from(value));
      }
      res.end();
    })().catch(() => {
      res.statusCode = 500;
      res.end(JSON.stringify({ error: 'proxy_error' }));
    });
  };
  return {
    name: 'tomo-gemini-proxy',
    configureServer(server) {
      server.middlewares.use('/api/chat', handle);
    },
    configurePreviewServer(server) {
      server.middlewares.use('/api/chat', handle);
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    define: {
      __APP_BUILD__: JSON.stringify(BUILD_ID),
      __APP_BUILD_TIME__: JSON.stringify(BUILD_TIME),
    },
    plugins: [react(), tailwindcss(), tomoServiceWorker(), geminiDevProxy(env)],
    server: { host: '127.0.0.1', port: 5173 },
    preview: { host: '127.0.0.1', port: 4173 },
  };
});
