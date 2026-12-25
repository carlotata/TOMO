import { existsSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { POST as chatPost } from './api/chat.js';
import { GET as downloadsGet } from './api/downloads.js';

const BUILD_ID = new Date().toISOString().replace(/[:.]/g, '-');
const BUILD_TIME = Date.now();
// App version comes from package.json. Bump it for a release so installed
// apps show the update notice only for a real new version, not every deploy.
// nativeMin is the oldest APK shell that can run this web bundle. When a
// change needs a new native plugin or permission, raise nativeMin so older
// APKs are asked to install the APK instead of syncing over the air.
const PACKAGE_JSON = JSON.parse(
  readFileSync(new URL('./package.json', import.meta.url), 'utf8')
);
const APP_VERSION = PACKAGE_JSON.version;
const NATIVE_MIN = PACKAGE_JSON.nativeMin || APP_VERSION;

// Static import closure of the app entry and the workspace App chunk: the
// shell JS and CSS the app needs to boot. Lazy route and panel chunks are
// left out and get cached at runtime by the service worker fetch handler.
function collectShellFiles(bundle) {
  const files = new Set();
  const visit = (chunk) => {
    if (!chunk || chunk.type !== 'chunk' || files.has(chunk.fileName)) return;
    files.add(chunk.fileName);
    for (const imported of chunk.imports || []) visit(bundle[imported]);
    for (const css of chunk.viteMetadata?.importedCss || []) files.add(css);
  };
  for (const item of Object.values(bundle)) {
    if (item.type !== 'chunk') continue;
    const facade = String(item.facadeModuleId || '').replace(/\\/g, '/');
    if (item.isEntry || item.name === 'App' || facade.endsWith('/src/App.jsx')) {
      visit(item);
    }
  }
  return files;
}

// Builds sw.js from sw.template.js and injects the shell JS, CSS and font
// files, so the service worker can precache them on install. Lazy route and
// panel chunks and the WebLLM library are left out; the fetch handler caches
// lazy chunks on first use. Also emits version.json with the full asset list
// for updates.
function tomoServiceWorker() {
  let outDir = 'dist';
  let appHref = '';
  return {
    name: 'tomo-sw',
    apply: 'build',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
    },
    // Starts the workspace chunk fetch in parallel with the entry JS on `/`
    // and `/app`, while landing and terms do not download it. Runs after Vite
    // writes index.html.
    closeBundle() {
      if (!appHref) return;
      const htmlPath = resolve(outDir, 'index.html');
      const html = readFileSync(htmlPath, 'utf8');
      if (html.includes('l.rel=\'modulepreload\'')) return;
      const script =
        `<script>var p=location.pathname;while(p.length>1&&p.endsWith('/'))p=p.slice(0,-1);` +
        `var entered=false;try{entered=localStorage.getItem('tomo:entered-app')==='1'}catch(e){}` +
        `var native=false;try{native=location.protocol==='capacitor:'||!!(window.Capacitor&&window.Capacitor.isNativePlatform&&window.Capacitor.isNativePlatform())}catch(e){}` +
        `if(p==='/app'||(p==='/'&&(entered||native))){var l=document.createElement('link');` +
        `l.rel='modulepreload';l.crossOrigin='anonymous';` +
        `l.href='${appHref}';document.head.appendChild(l)}</script>`;
      writeFileSync(htmlPath, html.replace('</head>', `  ${script}\n  </head>`));
    },
    generateBundle(_options, bundle) {
      const appChunk = Object.values(bundle).find(
        (item) => item.type === 'chunk' && item.name === 'App'
      );
      if (appChunk) appHref = '/' + appChunk.fileName;
      const builtEntries = Object.entries(bundle);
      const allBuilt = builtEntries
        .filter(([file]) => /\.(js|css|woff2?|ttf|html)$/.test(file))
        .map(([file]) => '/' + file)
        .sort();
      // Ingredient pictures are not precached: the kitchen caches them on the
      // first use through the service worker fetch handler. The Android OTA
      // list still carries them so the APK bundle stays complete.
      const ingredientAssets = readdirSync(resolve('public/ingredients'))
        .filter((name) => name.endsWith('.svg'))
        .map((name) => `/ingredients/${name}`)
        .sort();
      const shellFiles = collectShellFiles(bundle);
      const precacheBuilt = builtEntries
        .filter(([file]) => /\.(js|css|woff2?|ttf)$/.test(file))
        .filter(([file]) => shellFiles.has(file) || /\.(woff2?|ttf)$/.test(file))
        .map(([file]) => '/' + file)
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
          ...ingredientAssets,
          // Every built JS/CSS asset, including the lazy WebLLM library chunk.
          // The Android OTA app serves only the downloaded bundle, so a
          // missing chunk would make the offline model fail after an update.
          ...allBuilt.filter((file) => file !== '/sw.js'),
        ]),
      ];
      this.emitFile({
        type: 'asset',
        fileName: 'version.json',
        source: JSON.stringify(
          {
            version: APP_VERSION,
            nativeMin: NATIVE_MIN,
            build: BUILD_ID,
            buildTime: BUILD_TIME,
            apkUrl: 'https://github.com/carlotata/TOMO/releases/download/apk/tomo.apk',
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
  const handleDownloads = (req, res) => {
    if (req.method !== 'GET') {
      res.statusCode = 405;
      res.setHeader('content-type', 'application/json');
      res.end(JSON.stringify({ error: 'method_not_allowed' }));
      return;
    }
    (async () => {
      const request = new Request('http://127.0.0.1/api/downloads', { method: 'GET' });
      const response = await downloadsGet(request);
      res.statusCode = response.status;
      res.setHeader('content-type', response.headers.get('content-type') || 'application/json');
      res.setHeader('cache-control', 'no-store');
      res.end(await response.text());
    })().catch(() => {
      if (!res.headersSent) res.statusCode = 500;
      res.end(JSON.stringify({ ok: false, downloads: null, error: 'proxy_error' }));
    });
  };
  return {
    name: 'tomo-chat-proxy',
    configureServer(server) {
      server.middlewares.use('/api/chat', handle);
      server.middlewares.use('/api/downloads', handleDownloads);
    },
    configurePreviewServer(server) {
      server.middlewares.use('/api/chat', handle);
      server.middlewares.use('/api/downloads', handleDownloads);
    },
  };
}

// The local APK copy in public/tomo.apk is only for local testing. Vite copies
// the whole public folder, and `cap sync` copies dist/ into the next APK, so
// without this guard each build would pack a 167 MB copy of itself inside the
// app. Remove that file after Vite writes the output.
function dropLocalApk() {
  let outDir = 'dist';
  return {
    name: 'tomo-drop-local-apk',
    apply: 'build',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      const apk = resolve(outDir, 'tomo.apk');
      if (!existsSync(apk)) return;
      rmSync(apk);
      console.log('tomo-drop-local-apk: removed public/tomo.apk from the build output');
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    define: {
      __APP_VERSION__: JSON.stringify(APP_VERSION),
      __APP_BUILD__: JSON.stringify(BUILD_ID),
      __APP_BUILD_TIME__: JSON.stringify(BUILD_TIME),
    },
    plugins: [react(), tailwindcss(), tomoServiceWorker(), dropLocalApk(), chatDevProxy(env)],
    build: {
      rollupOptions: {
        output: {
          manualChunks: {
            react: ['react', 'react-dom'],
            dexie: ['dexie'],
          },
        },
      },
    },
    server: { host: '127.0.0.1', port: 5173 },
    preview: { host: '127.0.0.1', port: 4173 },
  };
});
