# Security

This file lists the current security controls, known risks and next steps for
Tomo. Update it whenever the API, environment variables, deployment config or
Android code changes.

## Secret handling

- Never commit `.env`, `.env.local` or any real key. `.env.local` is ignored by
  git and must stay local.
- Only values with the `VITE_` prefix reach the browser. The app reads no
  `VITE_*` variable. Never put a secret key or database password in a `VITE_*`
  variable.
- `GEMINI_API_KEY` is server-only. It is read by `api/chat.js` on the server
  and by the Vite dev proxy on the developer machine. In production, set it in
  Vercel Project Settings, not in the repo.
- Do not ask for secrets in chat and do not print secret values in logs or
  replies. If an agent is asked to save a local key, it may edit `.env.local`
  without echoing the value. Other people or agents with file access can read
  `.env.local`, so trust only tools you allow on your computer.
- **Rotate the current Gemini key.** It was pasted into chat and must be
  treated as exposed. Make a new key in Google AI Studio, update `.env.local`
  and the Vercel environment variable, then delete the old key.
- Enable GitHub secret scanning and push protection for the repository.
- The repository was scanned: no Gemini key, Supabase secret key, service role
  key or database password was found in tracked files. `.env.example` has empty
  secret fields. After the rework, `dist/` was checked: it contains no
  `GEMINI_API_KEY`, no Supabase key or URL, and no local secret value. The only
  `AIza...` match is an internal token string inside the WebLLM library
  (`dist/assets/lib-*.js`), not our key.

## Current controls

- **Server-only AI key:** the browser calls `/api/chat` (or the live origin in
  the Android app); it never receives the Gemini key. The serverless function
  returns generic errors and does not echo upstream details or keys.
- **Rate limiting, quota governor & circuit breaker:** `api/chat.js` enforces:
  - Per-IP limits (`GEMINI_RATE_LIMIT_PER_MIN`, default `15`/min; `GEMINI_IP_DAILY_LIMIT`, default `200`/day).
  - Global daily request governor (`GEMINI_GLOBAL_DAILY_LIMIT`, default `1000`/day) with estimated token tracking.
  - Concurrency cap (`GEMINI_MAX_CONCURRENT`, default `4` active streams per instance).
  - Circuit breaker: opens on `401`/`403` auth errors (5 min cooldown), upstream `429` (respects `Retry-After`, no retry storm), or 3 consecutive `5xx`/network failures (60 s cooldown).
  - Configurable output token cap (`GEMINI_MAX_OUTPUT_TOKENS`, default `1400`, max `2048`).
  - Note: these counters are in memory per warm serverless instance. For strict cross-instance global limits, attach a shared store (e.g. Upstash Redis) or Vercel Firewall rate limits.
- **Request limits:** JSON `POST` only (`415` otherwise), same-origin browser
  requests only (`403` for a different `Origin`), body read as a stream and
  stopped at 16 KB (`413`), system text capped at 8,000 characters, user text
  capped at 7,000 characters, and output capped at 1,400 tokens (temperature 0.8,
  topP 0.95). The raised cap leaves room for detailed steps plus the hidden
  `LEARN:` recipe line so answers are not cut off mid-step.
- **Native app origins:** `https://localhost`, `http://localhost` and
  `capacitor://localhost` are on an explicit allowlist for the Capacitor
  wrapper. Only those origins get CORS headers, and `OPTIONS` returns 204 for
  them. Other origins get no CORS headers and are rejected.
- **Upstream timeout:** Gemini calls abort after 30 seconds, combined with the
  client abort signal. The SSE stream stops when the client disconnects.
- **No CORS for arbitrary origins:** the API does not allow other browser
  origins to read responses.
- **Deployment headers:** `vercel.json` sends `X-Content-Type-Options`,
  `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`,
  `Strict-Transport-Security` and a narrow CSP (`frame-ancestors 'none';
  base-uri 'self'; object-src 'none'`). It adds
  `Access-Control-Allow-Origin: *` only for `/version.json`, `/assets/*` and
  `/index.html` (static files needed by the Android OTA sync).
- **Android OTA updater (`TomoUpdaterPlugin.java`):** fixed origin
  `https://tomokitchen.vercel.app` (caller origin ignored); every URL must
  start with that origin; same-origin redirects are followed for at most 3
  hops and any redirect to another host is refused; size caps are 512 KB
  manifest / 12 MB per file / 80 MB total with a 400 file limit; file paths
  must match a safe regex and resolve inside the app's web root; one sync at a
  time with an `AtomicBoolean`. A downloaded bundle is activated only after
  validation: manifest build/time must match, every listed file must exist,
  every asset referenced by `index.html` (including the inline workspace
  preload) must be in the manifest, and a JS chunk must contain the manifest
  build. Boot runs the same check against the stored bundle and deletes it on
  failure, so partial or mixed-version files cannot be served. `getProgress()`
  returns only local counters (phase, files done/total, bytes, percent).
- **Android model download (`TomoDownloadService.java`):** the native
  foreground service accepts only HTTPS model URLs and refuses redirects off
  HTTPS, caps JSON reads at 16 MB, and stores files in app-private
  `filesDir/model_store` keyed by SHA-256 of the URL. `readChunk` only serves
  files whose model id, scope and 64-hex hash match that store, with chunks
  capped at 1 MB. No model file is exposed on a network socket or shared
  storage. The service stops and removes partial downloads on cancel; delete
  removes the native copy too.
- **Android manifest:** `allowBackup="false"` so local data is not included in
  Android cloud backup. Permissions: `POST_NOTIFICATIONS` (asked at runtime),
  `RECEIVE_BOOT_COMPLETED` (reschedules meal alarms after a reboot),
  `SCHEDULE_EXACT_ALARM` (exact meal and timer alarms),
  `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_DATA_SYNC` and `WAKE_LOCK` (model
  download service). `TomoRemindersPlugin` schedules alarms with `AlarmManager`;
  the receiver posts local notifications only and sends no data.
- **Notifications and timers:** Notification permission is requested only when
  the cook turns on meal reminders, starts a recipe timer, or starts an Android
  model download (the native download shows a progress notification). The web
  timer uses the Notification API while the page is open; the Android plugin
  uses local alarms. No notification content leaves the device.
- **XSS:** chat text and recipe text render as React text nodes. There is no
  `dangerouslySetInnerHTML` or `innerHTML` use in app code. Model output is
  split into plain text paragraphs and stripped of markdown symbols.
- **Local-only data:** there is no account and no server sync. Kitchen,
  saved recipes, settings, cooked log, cooking timer, daily ideas and chat live
  in `localStorage` and IndexedDB on the device. Online mode sends the message,
  kitchen list, country, usual servings, recent chat and randomizer style to the
  server and Gemini when the cook sends it; Today's ideas sends the kitchen,
  country, usual servings and time of day once per day when Online mode is
  connected (in Offline mode it runs on the device only when the cook taps
  "Suggest meals"). Downloading the Tomo Model fetches weights from the
  configured model hosts; the Android download service accepts only HTTPS. The
  app sends no kitchen or chat data while downloading a model. Platform labels
  (`apk`, `pwa`, `web`) stay on the device.
- **Dependencies:** `motion` and the Supabase packages were removed;
  `npm audit --omit=dev` reported 0 vulnerabilities at the last check.

## Known risks and follow-ups

1. **In-memory rate limit is not global.** Serverless instances do not share
   memory and cold starts reset the maps. It stops simple bursts from one IP on
   one instance, but not a distributed DDoS or a botnet. Use Vercel Firewall /
   platform rate limits or a shared store (for example Upstash Redis) for
   production-grade limits. Add alerts on Gemini spend.
2. **Old Supabase objects are still hosted.** Earlier migrations created
   `tomo_messages`, `tomo_state`, `tomo_threads` and family tables with public
   or membership RLS policies. The app no longer uses Supabase, so nothing new
   is written there. Do not store private data in those tables. Ask the user
   before any hosted change, and consider removing the unused tables later.
3. **The chat API has no user sign-in.** Anyone who can call `/api/chat`
   (outside a browser or with an allowed `Origin`) can spend Gemini quota,
   subject to the limiter. Output is up to 1,400 tokens per request, so watch
   Gemini spend. Add sign-in checks on the server if the app becomes public at
   scale.
4. **No full CSP yet.** The narrow CSP blocks framing and object/base injection
   only. The optional WebLLM model loads weights from external hosts, so a full
   `script-src` / `connect-src` policy needs an explicit allowlist and a test
   of the on-device model first.
5. **Local data is not encrypted.** Chat history, the pantry and own recipes
   live in browser storage (IndexedDB / localStorage). Anyone with access to
   the browser profile or device can read them. Do not store secrets in chat.
6. **Abuse monitoring is missing.** Add logging of `429` counts and upstream
   failures, and alert on unusual Gemini usage.
7. **Secrets in `.env.local`.** A saved key is readable by any process or agent
   running as your user. Keep the file out of backups/sync folders you do not
   trust, and rotate keys if a machine or agent is compromised.
8. **Debug-signed APK.** The APK is debug-signed for direct install. Use a
   release key before wider distribution.

## Reporting

Do not open a public issue with exploit details. Contact the project owner
privately and include the affected file or endpoint, steps to reproduce and
the impact.
