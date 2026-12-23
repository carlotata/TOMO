import { useEffect } from 'react';
import Nib from './lib/Nib.jsx';
import { dismissBootSplash } from './lib/Splash.jsx';
import { IconArrow, IconBack } from './lib/icons.jsx';

const ISSUES_URL = 'https://github.com/carlotata/TOMO/issues';

function cameFromLanding() {
  try {
    const from = new URLSearchParams(window.location.search).get('from');
    if (from === 'landing') return true;
    if (from === 'app') return false;
    return /\/landing(?:[/?#]|$)/.test(document.referrer || '');
  } catch {
    return false;
  }
}

export default function Terms() {
  useEffect(() => {
    dismissBootSplash();
  }, []);
  const fromLanding = cameFromLanding();
  const backHref = fromLanding ? '/landing' : '/app';
  const backLabel = fromLanding ? 'Back to landing' : 'Back to the app';
  const otherHref = fromLanding ? '/app' : '/landing';
  const otherLabel = fromLanding ? 'Open Tomo' : 'About Tomo';

  return (
    <div className="min-h-dvh bg-paper text-ink">
      <header className="bg-tomato pt-safe text-cream">
        <div className="ui-page flex items-center justify-between gap-3 py-3">
          <a href={backHref} className="flex min-w-0 items-center gap-2.5">
            <span className="grid size-10 flex-none place-items-center rounded-lg bg-cream">
              <Nib size={32} variant="tomo" title="Tomo kitchen logo" />
            </span>
            <span className="font-display text-title font-extrabold uppercase leading-none tracking-[0.02em] text-cream">
              Tomo
            </span>
          </a>
          <div className="flex flex-none items-center gap-2">
            <a
              href={backHref}
              className="inline-flex min-h-11 items-center gap-1.5 px-2 text-sm font-semibold text-cream-soft hover:text-cream"
            >
              <IconBack width={16} height={16} />
              Back
            </a>
            <a href="/app" className="ui-btn-cream">
              Open the app
              <IconArrow width={16} height={16} />
            </a>
          </div>
        </div>
      </header>

      <main className="ui-page max-w-[760px] py-8">
        <h1 className="font-display text-hero-sm font-extrabold uppercase leading-[0.98] tracking-[0.012em] text-ink">
          Terms and Services
        </h1>
        <p className="mt-2 text-sm text-ink-mute">Last updated: December 18, 2026</p>

        <div className="mt-6 space-y-6 text-body text-ink-soft text-pretty">
          <section>
            <h2 className="ui-title text-lg text-ink">1. Using Tomo</h2>
            <p className="mt-1.5">
              Tomo helps you plan meals from ingredients you have. It is
              provided as-is, for personal, non-commercial use, with no
              guarantee that it will always be available or free of errors. You
              are responsible for how you use the suggestions and for your own
              food safety, including allergies and checking that ingredients are
              safe to eat. AI answers can be wrong, so check them before you
              cook.
            </p>
          </section>

          <section>
            <h2 className="ui-title text-lg text-ink">2. No account, data on your device</h2>
            <p className="mt-1.5">
              Tomo has no account and no sign-in. Your kitchen list, saved
              recipes, settings and chat history are stored on this device only.
              Tomo does not back them up or sync them to a server. If you clear
              the app or browser data, or uninstall the app, that local data is
              removed.
            </p>
          </section>

          <section>
            <h2 className="ui-title text-lg text-ink">3. Online mode and the AI provider</h2>
            <p className="mt-1.5">
              In Online mode, when you send a message, Tomo sends that message,
              your ticked kitchen list, your country, recent chat and the cooking
              style for a randomizer roll to Tomo&apos;s server. The server passes
              them to a third-party AI provider (Google Gemini) to write the
              answer and does not keep a copy of your message. The provider
              processes the request under its own terms. Do not send personal or
              sensitive information in chat. Tomo limits how often the server
              can be used and may block abusive traffic.
            </p>
          </section>

          <section>
            <h2 className="ui-title text-lg text-ink">4. Offline Tomo Model</h2>
            <p className="mt-1.5">
              In Offline mode, the Tomo Model is downloaded once from a public
              model host and stored on your device. It runs on your device and
              sends nothing to Tomo or to the AI provider. You can delete the
              model in Chat settings at any time. The model can make mistakes.
              If it is not downloaded or you are on the website, Nib asks you to
              download it in the Android app (APK) or switch to Online mode.
            </p>
          </section>

          <section>
            <h2 className="ui-title text-lg text-ink">5. Acceptable use</h2>
            <p className="mt-1.5">
              Do not misuse the online service, try to bypass its limits, or use
              Tomo in a way that breaks the law. Do not attempt to disrupt the
              service or access data that is not yours.
            </p>
          </section>

          <section>
            <h2 className="ui-title text-lg text-ink">6. Changes and contact</h2>
            <p className="mt-1.5">
              These terms may change. When they change, the date above is
              updated. Continued use of Tomo means you accept the updated terms.
              Questions about these terms? Open an issue at{' '}
              <a
                href={ISSUES_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="ui-link"
              >
                github.com/carlotata/TOMO/issues
              </a>
              .
            </p>
          </section>

          <section>
            <h2 className="ui-title text-lg text-ink">7. Food icons</h2>
            <p className="mt-1.5">
              Food pictures in the Kitchen image style come from Twemoji,
              licensed under CC-BY 4.0.
            </p>
          </section>
        </div>

        <div className="mt-8 flex flex-wrap gap-3">
          <a href={backHref} className="ui-btn-primary">
            <IconBack width={16} height={16} />
            {backLabel}
          </a>
          <a href={otherHref} className="ui-btn-secondary">
            {otherLabel}
          </a>
        </div>
      </main>
    </div>
  );
}
