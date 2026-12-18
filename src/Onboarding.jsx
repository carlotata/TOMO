import { useEffect, useRef, useState } from 'react';

export default function Onboarding({ open, updatePrefs, onClose }) {
  const canvasRef = useRef(null);
  const [step, setStep] = useState(1);
  const [name, setName] = useState('');

  useEffect(() => {
    if (!open) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let raf;
    let x = 40;
    let dir = 1;
    let frame = 0;
    const resize = () => {
      canvas.width = canvas.offsetWidth * devicePixelRatio;
      canvas.height = canvas.offsetHeight * devicePixelRatio;
      ctx.scale(devicePixelRatio, devicePixelRatio);
    };
    resize();
    window.addEventListener('resize', resize);
    const draw = () => {
      const w = canvas.offsetWidth;
      const h = canvas.offsetHeight;
      ctx.clearRect(0, 0, w, h);
      // ground
      ctx.strokeStyle = '#c5cdc4';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, h - 40);
      ctx.lineTo(w, h - 40);
      ctx.stroke();
      // Tomo (simple walking sprite)
      const y = h - 90 + Math.sin(frame * 0.15) * 4;
      const leg = Math.sin(frame * 0.2) * 8;
      ctx.fillStyle = '#c3300f';
      ctx.beginPath();
      ctx.arc(x, y, 18, 0, Math.PI * 2);
      ctx.fill();
      // eyes
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(x - 6, y - 3, 3, 0, Math.PI * 2);
      ctx.arc(x + 6, y - 3, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#16211b';
      ctx.beginPath();
      ctx.arc(x - 6, y - 3, 1.5, 0, Math.PI * 2);
      ctx.arc(x + 6, y - 3, 1.5, 0, Math.PI * 2);
      ctx.fill();
      // legs
      ctx.strokeStyle = '#9d260c';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x - 6, y + 16);
      ctx.lineTo(x - 6 + leg, y + 32);
      ctx.moveTo(x + 6, y + 16);
      ctx.lineTo(x + 6 - leg, y + 32);
      ctx.stroke();
      x += dir * 1.6;
      if (x > w - 40) dir = -1;
      if (x < 40) dir = 1;
      frame += 1;
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, [open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[90] overflow-hidden bg-paper">
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
      <div className="relative z-10 mx-auto flex min-h-dvh max-w-lg flex-col justify-center gap-6 px-5 py-10">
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
              <li>Ask Nib for ideas, online or offline.</li>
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
                  updatePrefs({ profileName: name.trim(), chatEngine: 'local', aiEnabled: false });
                  onClose();
                }}
                className="ui-btn-primary w-full justify-start disabled:opacity-50"
              >
                Use the offline Tomo Model (works anywhere)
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
                Use local recipes only (no AI)
              </button>
            </div>
            <button
              type="button"
              onClick={() => setStep(1)}
              className="ui-btn-secondary w-full"
            >
              Back
            </button>
          </>
        )}
      </div>
    </div>
  );
}
