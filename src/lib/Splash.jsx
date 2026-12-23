import Nib from './Nib.jsx';

// Removes the inline #boot-splash from index.html once real content paints.
export function dismissBootSplash() {
  document.getElementById('boot-splash')?.remove();
}

// Boot splash. The same markup is inlined in index.html so it paints before
// React or the lazy chunks load.
export default function Splash() {
  return (
    <div
      className="fixed inset-0 z-[100] grid place-items-center bg-paper"
      role="status"
      aria-live="polite"
      aria-label="Loading Tomo"
    >
      <div className="flex flex-col items-center px-6 text-center">
        <Nib size={96} mood="think" variant="tomo" />
        <p className="mt-4 font-display text-hero font-extrabold uppercase tracking-[0.015em] text-ink">
          Tomo
        </p>
        <p className="mt-2 text-meta font-semibold uppercase tracking-[0.08em] text-ink-mute">
          Setting the table
        </p>
        <div className="mt-5 flex gap-1.5" aria-hidden="true">
          {[0, 1, 2, 3, 4, 5].map((index) => (
            <span
              key={index}
              className="splash-block size-2.5 rounded-xs border-[1.5px] border-basil"
              style={{ animationDelay: `${index * 110}ms` }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
