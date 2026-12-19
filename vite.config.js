import { readFileSync, readdirSync } from 'node:fs';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { POST as chatPost } from './api/chat.js';

const BUILD_ID = new Date().toISOString().replace(/[:.]/g, '-');
const BUILD_TIME = Date.now();

const WEBLLM_HINT = '@mlc-ai/web-llm';

// True for the lazy WebLLM library chunk. That chunk is large and only needed
// after the cook downloads the Tomo Model, so the service worker skips it.
function isWebllmChunk(item) {
  if (!item || item.type !== 'chunk') return false;
  const ids = Object.keys(item.modules || {});
  return ids.some((id) => id.includes(WEBLLM_HINT)) || /(^|\/)lib-/.test(item.fileName || '');
}

// Builds sw.js from sw.template.js and injects the hashed JS, CSS and font
// files, so the service worker can precache all of them on install. Chat,
// landing and terms chunks are precached too; only the WebLLM library is left
// out. Also emits version.json with the asset list for Android live updates.
function tomoServiceWorker() {
  return {
    name: 'tomo-sw',
    apply: 'build',
    generateBundle(_options, bundle) {
      const builtEntries = Object.entries(bundle);
      const allBuilt = builtEntries
        .filter(([file]) => /\.(js|css|woff2?|ttf|html)$/.test(file))
        .map(([file]) => '/' + file)
        .sort();
      const ingredientAssets = (() => {
        try {
          return readdirSync('public/ingredients')
            .filter((name) => name.endsWith('.svg'))
            .map((name) => `/ingredients/${name}`)
            .sort();
        } catch {
          return [];
        }
      })();
      const precacheBuilt = [
        ...builtEntries
          .filter(([file]) => /\.(js|css|woff2?|ttf)$/.test(file))
          .filter(([, item]) => !isWebllmChunk(item))
          .map(([file]) => '/' + file),
        ...ingredientAssets,
      ].sort();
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
          ...allBuilt.filter((file) => file !== '/sw.js' && !/(^|\/)lib-/.test(file)),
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

// Runs the same /api/chat handler that Vercel hosts, so Online mode works
// with `npm run dev` and `npm run preview` when GEMINI_API_KEY is in .env.local.
function chatDevProxy(env) {
  if (env.GEMINI_API_KEY) process.env.GEMINI_API_KEY = env.GEMINI_API_KEY;
  if (env.GEMINI_MODEL) process.env.GEMINI_MODEL = env.GEMINI_MODEL;
  const handle = (req, res) => {
    if (req.method !== 'POST') {
      res.statusCode = 405;
      res.setHeader('content-type', 'application/json');
      res.end(JSON.stringify({ error: 'method_not_allowed' }));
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
      const response = await chatPost(request);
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
      if (!res.headersSent) res.statusCode = 500;
      res.end(JSON.stringify({ error: 'proxy_error' }));
    });
  };
  return {
    name: 'tomo-chat-proxy',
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
    plugins: [react(), tailwindcss(), tomoServiceWorker(), chatDevProxy(env)],
    server: { host: '127.0.0.1', port: 5173 },
    preview: { host: '127.0.0.1', port: 4173 },
  };
});
