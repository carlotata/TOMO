// One drawn icon set: 20px grid, 1.8 stroke, round joins. Never emoji.

const base = {
  viewBox: '0 0 20 20',
  width: 16,
  height: 16,
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': 'true',
  focusable: 'false',
};

export function IconSearch(props) {
  return (
    <svg {...base} {...props}>
      <circle cx="8.6" cy="8.6" r="5" />
      <path d="M12.4 12.4 17 17" />
    </svg>
  );
}

export function IconCheck(props) {
  return (
    <svg {...base} {...props}>
      <path d="M4 10.6 8.2 14.6 16 5.8" />
    </svg>
  );
}

export function IconClose(props) {
  return (
    <svg {...base} {...props}>
      <path d="M5 5l10 10M15 5 5 15" />
    </svg>
  );
}

export function IconClock(props) {
  return (
    <svg {...base} {...props}>
      <circle cx="10" cy="10" r="7" />
      <path d="M10 6.2v4.2l2.7 1.6" />
    </svg>
  );
}

export function IconArrow(props) {
  return (
    <svg {...base} {...props}>
      <path d="M4 10h11.5M11 5.2 15.8 10 11 14.8" />
    </svg>
  );
}

export function IconSort(props) {
  return (
    <svg {...base} {...props}>
      <path d="M7 4.2v11.6M4.2 7 7 4.2 9.8 7" />
      <path d="M13 15.8V4.2M10.2 13 13 15.8 15.8 13" />
    </svg>
  );
}

export function IconSend(props) {
  return (
    <svg {...base} {...props}>
      <path d="M10 16V4.8M5.4 9.4 10 4.8l4.6 4.6" />
    </svg>
  );
}

export function IconChat(props) {
  return (
    <svg {...base} {...props}>
      <path d="M4.2 4.8h11.6a1.4 1.4 0 0 1 1.4 1.4v6.2a1.4 1.4 0 0 1-1.4 1.4h-5.2L7 16.6v-2.8H4.2a1.4 1.4 0 0 1-1.4-1.4V6.2a1.4 1.4 0 0 1 1.4-1.4z" />
      <path d="M6.8 9.3h.01M10 9.3h.01M13.2 9.3h.01" />
    </svg>
  );
}

export function IconKitchen(props) {
  return (
    <svg {...base} {...props}>
      <path d="M3.2 8h13.6l-1.3 7.4H4.5L3.2 8z" />
      <path d="M7 8a3 3 0 0 1 6 0M8 11.2v1.6M12 11.2v1.6" />
    </svg>
  );
}

export function IconList(props) {
  return (
    <svg {...base} {...props}>
      <path d="M3.8 5.5h12.4M3.8 10h12.4M3.8 14.5h7.6" />
    </svg>
  );
}

export function IconGlobe(props) {
  return (
    <svg {...base} {...props}>
      <circle cx="10" cy="10" r="7" />
      <path d="M3.2 10h13.6M10 3c2.2 2 3.3 4.4 3.3 7s-1.1 5-3.3 7c-2.2-2-3.3-4.4-3.3-7S7.8 5 10 3z" />
    </svg>
  );
}

export function IconStop(props) {
  return (
    <svg {...base} {...props}>
      <rect x="5.2" y="5.2" width="9.6" height="9.6" rx="1.6" fill="currentColor" stroke="none" />
    </svg>
  );
}

// Cog with eight teeth, drawn from one generated outline.
function gearPath() {
  const cx = 10;
  const cy = 10;
  const outer = 8.2;
  const inner = 6.1;
  const teeth = 8;
  const points = [];
  for (let i = 0; i < teeth; i += 1) {
    const mid = (i * 360) / teeth - 90;
    for (const [offset, radius] of [
      [-18, inner],
      [-10, outer],
      [10, outer],
      [18, inner],
    ]) {
      const rad = ((mid + offset) * Math.PI) / 180;
      points.push([(cx + Math.cos(rad) * radius).toFixed(2), (cy + Math.sin(rad) * radius).toFixed(2)]);
    }
  }
  return `M${points.map(([x, y]) => `${x} ${y}`).join('L')}Z`;
}

const GEAR = gearPath();

export function IconSettings(props) {
  return (
    <svg {...base} {...props}>
      <path d={GEAR} strokeLinejoin="round" />
      <circle cx="10" cy="10" r="2.5" />
    </svg>
  );
}

export function IconShuffle(props) {
  return (
    <svg {...base} {...props}>
      <path d="M3 6.2h3c3.8 0 5.4 7.6 9.2 7.6H18M14.8 11.2 17.8 13.8l-3 2.6" />
      <path d="M3 13.8h3c1.5 0 2.6-1.1 3.6-2.7M13.4 8.8c.5-.5 1.1-.8 1.8-.8H18M14.8 5.4 17.8 8l-3 2.6" />
    </svg>
  );
}

export function IconGrid(props) {
  return (
    <svg {...base} {...props}>
      <rect x="3.4" y="3.4" width="5.4" height="5.4" rx="1" />
      <rect x="11.2" y="3.4" width="5.4" height="5.4" rx="1" />
      <rect x="3.4" y="11.2" width="5.4" height="5.4" rx="1" />
      <rect x="11.2" y="11.2" width="5.4" height="5.4" rx="1" />
    </svg>
  );
}

export function IconBack(props) {
  return (
    <svg {...base} {...props}>
      <path d="M16 10H4.5M9 5.2 4.2 10 9 14.8" />
    </svg>
  );
}

export function IconPlus(props) {
  return (
    <svg {...base} {...props}>
      <path d="M10 4.5v11M4.5 10h11" />
    </svg>
  );
}

export function IconChevron(props) {
  return (
    <svg {...base} {...props}>
      <path d="M6 8l4 4 4-4" />
    </svg>
  );
}

export function IconCheckCircle(props) {
  return (
    <svg {...base} {...props}>
      <circle cx="10" cy="10" r="7" />
      <path d="M6.9 10.2 9.1 12.4 13.2 7.6" />
    </svg>
  );
}

export function IconDownload(props) {
  return (
    <svg {...base} {...props}>
      <path d="M10 3.8v8.4M6.4 8.8 10 12.4l3.6-3.6M4.2 15.8h11.6" />
    </svg>
  );
}

export function IconTrash(props) {
  return (
    <svg {...base} {...props}>
      <path d="M4.2 5.8h11.6M8 5.8V4.2h4v1.6M5.8 5.8l.7 9.4h7l.7-9.4M8.4 8.6v4.2M11.6 8.6v4.2" />
    </svg>
  );
}

export function IconEdit(props) {
  return (
    <svg {...base} {...props}>
      <path d="M4 16l.6-3.2L13.4 4 16 6.6l-8.8 8.8L4 16zM11.6 5.8l2.6 2.6" />
    </svg>
  );
}

export function IconCloud(props) {
  return (
    <svg {...base} {...props}>
      <path d="M6.2 14.8h8.2a3 3 0 0 0 .4-6 4.4 4.4 0 0 0-8.5-1 3.5 3.5 0 0 0-.1 7z" />
    </svg>
  );
}

export function IconMenu(props) {
  return (
    <svg {...base} {...props}>
      <path d="M3.6 5.5h12.8M3.6 10h12.8M3.6 14.5h12.8" />
    </svg>
  );
}

export function IconPlay(props) {
  return (
    <svg {...base} {...props}>
      <path d="M7 4.6 15.2 10 7 15.4V4.6z" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function IconPause(props) {
  return (
    <svg {...base} {...props}>
      <rect x="5.4" y="4.8" width="3.2" height="10.4" rx="0.8" fill="currentColor" stroke="none" />
      <rect x="11.4" y="4.8" width="3.2" height="10.4" rx="0.8" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function IconTimer(props) {
  return (
    <svg {...base} {...props}>
      <circle cx="10" cy="11" r="6" />
      <path d="M10 7.8V11l2 1.4M8 3h4M10 3v2" />
    </svg>
  );
}

export function IconRefresh(props) {
  return (
    <svg {...base} {...props}>
      <path d="M16 10a6 6 0 1 1-1.8-4.3M16 4.4v3.4h-3.4" />
    </svg>
  );
}

export function IconBulb(props) {
  return (
    <svg {...base} {...props}>
      <path d="M7.4 13.4a5 5 0 1 1 5.2 0c-.5.4-.8 1-.8 1.6H8.2c0-.6-.3-1.2-.8-1.6zM8.4 17h3.2" />
    </svg>
  );
}

export function IconCpu(props) {
  return (
    <svg {...base} {...props}>
      <rect x="5.2" y="5.2" width="9.6" height="9.6" rx="1.6" />
      <path d="M8 2.8v2.4M12 2.8v2.4M8 14.8v2.4M12 14.8v2.4M2.8 8h2.4M2.8 12h2.4M14.8 8h2.4M14.8 12h2.4M8.4 8.4h3.2v3.2H8.4z" />
    </svg>
  );
}
