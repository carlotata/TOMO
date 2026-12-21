# Privacy Policy

> **Owner placeholder:** Replace `[OPERATOR_NAME]`, `[CONTACT_EMAIL]`, and `[JURISDICTION]` before public launch. This document describes Tomo's technical behavior and is not legal advice.

## 1. Offline-first design

Tomo stores your kitchen inventory, custom items, saved and learned recipes, cooked log, cooking timer, daily ideas, settings, and chat history **on your device** (`localStorage` and IndexedDB via Dexie). There are no user accounts, no cloud sync, and no analytics trackers in the app.

## 2. What leaves your device

- **Offline mode (default):** Nothing is sent to Tomo's servers or to Gemini during chat. When you explicitly choose to download an offline model, your device downloads model weights over HTTPS from the configured model host. No kitchen or chat data is sent during the download.
- **Online mode (optional):** When you send a message in Online mode (or when Today's ideas runs automatically while Online mode is connected), Tomo sends the prompt, your ticked kitchen ingredient names, country setting, usual servings, and recent conversation turns to Tomo's Vercel proxy (`/api/chat`), which forwards the request to the Google Gemini API.

## 3. Data retention and deletion

- Tomo has no server-side database of user conversations or recipes.
- You can clear chat history in **Chat settings**, delete saved recipes in the Recipe Book, delete downloaded offline models, or clear site/app storage to remove all local data.

## 4. Third-party processors

- **Vercel** hosts the static web app and the `/api/chat` serverless proxy.
- **Google (Gemini API)** processes Online mode prompts according to Google's Gemini API terms and privacy policy.

## 5. Philippine Data Privacy Act of 2012 (RA 10173)

If Tomo is offered to users in the Philippines, the operator (`[OPERATOR_NAME]`) should review obligations under the Data Privacy Act of 2012 (RA 10173) and National Privacy Commission (NPC) guidance with qualified legal counsel.

## 6. Contact

For privacy inquiries, contact `[CONTACT_EMAIL]`.
