import { useState } from 'react';

export default function Onboarding({ open, updatePrefs, onClose }) {
  const [step, setStep] = useState(1);
  const [name, setName] = useState('');

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[90] overflow-y-auto bg-paper">
      <div className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center gap-6 px-5 py-10">
        {step === 1 ? (
          <>
            <div>
              <h1 className="font-display text-hero-sm font-extrabold uppercase tracking-[0.012em] text-ink">
                Welcome to Tomo
              </h1>
              <p className="mt-2 text-sm text-ink-mute text-pretty">
                Cook from what you have. Everything stays on this device.
              </p>
            </div>
            <ul className="space-y-2 text-sm text-ink-soft">
              <li>Tick the ingredients in your kitchen.</li>
              <li>Ask Nib for ideas, offline.</li>
            </ul>
            <button
              type="button"
              onClick={() => setStep(2)}
              className="ui-btn-primary w-full"
            >
              Get started
            </button>
          </>
        ) : (
          <>
            <div>
              <h1 className="font-display text-hero-sm font-extrabold uppercase tracking-[0.012em] text-ink">
                Set up Tomo
              </h1>
              <p className="mt-2 text-sm text-ink-mute text-pretty">
                This happens once. Your choices are saved on this device.
              </p>
            </div>
            <div className="space-y-2">
              <label className="ui-label" htmlFor="onboarding-name">
                Your name
              </label>
              <input
                id="onboarding-name"
                type="text"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="e.g. Alex"
                className="ui-input w-full"
              />
            </div>
            <div className="space-y-2">
              <p className="ui-label">How should Tomo answer?</p>
              <button
                type="button"
                disabled={!name.trim()}
                onClick={() => {
                  updatePrefs({ profileName: name.trim(), chatEngine: 'local', aiEnabled: true });
                  onClose();
                }}
                className="ui-btn-primary w-full justify-start disabled:opacity-50"
              >
                Download the offline Tomo Model (works anywhere)
              </button>
              <button
                type="button"
                disabled={!name.trim()}
                onClick={() => {
                  updatePrefs({ profileName: name.trim(), chatEngine: 'local', aiEnabled: false });
                  onClose();
                }}
                className="ui-btn-secondary w-full justify-start disabled:opacity-50"
              >
                Use recipes only, no AI
              </button>
            </div>
            <button
              type="button"
              onClick={() => setStep(1)}
              className="text-sm font-semibold text-tomato-deep underline underline-offset-2"
            >
              Back
            </button>
          </>
        )}
      </div>
    </div>
  );
}
