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

export function IconStop(props) {
  return (
    <svg {...base} {...props}>
      <rect x="5.2" y="5.2" width="9.6" height="9.6" rx="1.6" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function IconHistory(props) {
  return (
    <svg {...base} {...props}>
      <path d="M4.2 10a5.8 5.8 0 1 0 1.8-4.2" />
      <path d="M4 4.6v3.2h3.2M10 6.8V10l2.3 1.4" />
    </svg>
  );
}

export function IconSettings(props) {
  return (
    <svg {...base} {...props}>
      <circle cx="10" cy="10" r="2.4" />
      <path d="M10 3.2v1.5M10 15.3v1.5M3.2 10h1.5M15.3 10h1.5M5.2 5.2l1.1 1.1M13.7 13.7l1.1 1.1M14.8 5.2l-1.1 1.1M6.3 13.7l-1.1 1.1" />
    </svg>
  );
}

export function IconMenu(props) {
  return (
    <svg {...base} {...props}>
      <path d="M3.5 5.5h13M3.5 10h13M3.5 14.5h13" />
    </svg>
  );
}

export function IconUser(props) {
  return (
    <svg {...base} {...props}>
      <circle cx="10" cy="7" r="2.6" />
      <path d="M4.5 16.5a5.5 5.5 0 0 1 11 0" />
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
