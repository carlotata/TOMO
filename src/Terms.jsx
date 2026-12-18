import { IconArrow } from './lib/icons.jsx';

export default function Terms() {
  return (
    <div className="min-h-dvh bg-paper text-ink">
      <header className="bg-tomato text-cream pt-safe">
        <div className="ui-page flex items-center justify-between gap-3 py-3">
          <a href="/app" className="flex min-w-0 items-center gap-2.5">
            <span className="grid size-9 flex-none place-items-center rounded-lg bg-cream">
              <span className="font-display text-lg font-extrabold text-tomato">T</span>
            </span>
            <span className="font-display text-title font-extrabold uppercase leading-none tracking-[0.02em]">
              Tomo
            </span>
          </a>
          <a href="/app" className="ui-btn-cream min-h-10 px-3 text-xs">
            Open the app
          </a>
        </div>
      </header>

      <main className="ui-page py-8">
        <h1 className="ui-title text-2xl">Terms and Services</h1>
        <p className="mt-2 text-sm text-ink-mute text-pretty">
          Last updated: December 18, 2026
        </p>

        <div className="mt-6 space-y-5 text-body text-ink-soft text-pretty">
          <section>
            <h2 className="ui-title text-lg text-ink">1. Using Tomo</h2>
            <p className="mt-1.5">
              Tomo helps you plan meals from ingredients you have. It is provided
              as-is, for personal, non-commercial use. You are responsible for
              how you use the suggestions and for your own food safety.
            </p>
          </section>

          <section>
            <h2 className="ui-title text-lg text-ink">2. Accounts</h2>
            <p className="mt-1.5">
              You may use Tomo as a guest or sign in with Google. Account data is
              stored with our sync provider. You are responsible for keeping your
              account secure.
            </p>
          </section>

          <section>
            <h2 className="ui-title text-lg text-ink">3. Your content</h2>
            <p className="mt-1.5">
              Recipes and pantry items you create stay yours. By sharing them in a
              family kitchen, you allow other members of that family to view them.
            </p>
          </section>

          <section>
            <h2 className="ui-title text-lg text-ink">4. Acceptable use</h2>
            <p className="mt-1.5">
              Do not misuse the service, attempt to access other users' data, or
              use Tomo in a way that breaks the law.
            </p>
          </section>

          <section>
            <h2 className="ui-title text-lg text-ink">5. Changes</h2>
            <p className="mt-1.5">
              These terms may change. Continued use of Tomo means you accept the
              updated terms.
            </p>
          </section>

          <section>
            <h2 className="ui-title text-lg text-ink">6. Contact</h2>
            <p className="mt-1.5">
              Questions about these terms? Open the app and reach out through the
              settings page.
            </p>
          </section>
        </div>

        <div className="mt-8">
          <a href="/app" className="ui-btn-primary">
            Back to Tomo
            <IconArrow width={16} height={16} />
          </a>
        </div>
      </main>
    </div>
  );
}
