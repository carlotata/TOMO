// Tomo brand mark and kitchen companion sprites:
// - 'tomo': original 16x16 red pixel tomato brand mark (masthead, splash, icons)
// - 'online' (default): Nib, smooth geometric vector companion in Jade-Teal
// - 'offline' (and legacy tiers): Pom, 16x16 pixel-art Roasted Amber pumpkin chef

const PIXEL_SPRITES = {
  tomo: {
    pixels: {
      r: '#c3300f',
      d: '#9d260c',
      h: '#ffe7da',
      c: '#fff9f2',
      k: '#16211b',
      g: '#1d6b46',
    },
    eyes: { x1: 5, x2: 9, y: 7, w: 2 },
    body: [
      '.......gg.......',
      '.....gggggg.....',
      '....gg.gg.gg....',
      '...rrrrrrrrrr...',
      '..rhrrrrrrrrrr..',
      '.rrrrrrrrrrrrrr.',
      '.rrccccccccccrr.',
      '.rrccccccccccrr.',
      '.rrccccccccccrr.',
      '.rrccccccccccrr.',
      '.rrcccckkccccrr.',
      '.rrrrrrrrrrrrrr.',
      '..rrrrrrrrrrrr..',
      '...drrrrrrrrd...',
      '....rr....rr....',
      '....dd....dd....',
    ],
  },
  offline: {
    pixels: {
      c: '#fff9f2',
      s: '#e8ded0',
      b: '#78350f',
      g: '#1d6b46',
      d: '#b45309',
      a: '#d97706',
      h: '#f59e0b',
      k: '#16211b',
    },
    eyes: { x1: 6, x2: 10, y: 9, w: 2 },
    body: [
      '....cc..cc..cc..',
      '...cccccccccccc.',
      '...ccsccccccscc.',
      '....cccccccccc..',
      '....ccbbbbbbcc..',
      '.......gggg.....',
      '..ddaahhaahadd..',
      '.daaaahaaaaaaaad',
      '.daahccccccccadd',
      '.daacccccccccadd',
      '.daacccccccccadd',
      '.daacccccccccadd',
      '.ddaaahhhaahaadd',
      '..bbdddaaaaddbb.',
      '...bbdd....ddbb.',
      '...kkkk....kkkk.',
    ],
  },
};

const RECTS = {};

function resolveVariant(variant) {
  if (variant === 'tomo') return 'tomo';
  if (
    variant === 'offline' ||
    variant === 'full' ||
    variant === 'balanced' ||
    variant === 'lite'
  ) {
    return 'offline';
  }
  return 'online';
}

function rectsFor(key) {
  if (!RECTS[key]) {
    const { body, pixels } = PIXEL_SPRITES[key];
    const list = [];
    body.forEach((row, y) => {
      row.split('').forEach((ch, x) => {
        if (ch !== '.' && pixels[ch]) list.push({ x, y, fill: pixels[ch] });
      });
    });
    RECTS[key] = list;
  }
  return {
    rects: RECTS[key],
    ink: PIXEL_SPRITES[key].pixels.k,
    eyes: PIXEL_SPRITES[key].eyes,
  };
}

export default function Nib({
  size = 40,
  mood = 'idle',
  variant = 'online',
  title,
  className = '',
}) {
  const key = resolveVariant(variant);
  const happy = mood === 'happy';
  const think = mood === 'think';
  const motion = think ? 'nib-think' : 'nib-bob';
  const labelled = Boolean(title);

  if (key === 'online') {
    return (
      <svg
        viewBox="0 0 48 48"
        width={size}
        height={size}
        role={labelled ? 'img' : undefined}
        aria-label={labelled ? title : undefined}
        aria-hidden={labelled ? undefined : true}
        focusable="false"
        className={`${motion} ${className}`}
      >
        <line
          x1="24"
          y1="13"
          x2="24"
          y2="6"
          stroke="#115e59"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
        <path
          d="M24 7 C19 2, 13 3, 15 9 C18 10, 22 9, 24 7Z"
          fill="#14b8a6"
          stroke="#16211b"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <path
          d="M24 7 C29 2, 35 3, 33 9 C30 10, 26 9, 24 7Z"
          fill="#0f766e"
          stroke="#16211b"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <path
          d="M39 7 L40.2 9.8 L43 11 L40.2 12.2 L39 15 L37.8 12.2 L35 11 L37.8 9.8 Z"
          fill="#fde047"
        />
        <rect
          x="6"
          y="13"
          width="36"
          height="29"
          rx="14"
          fill="#0f766e"
          stroke="#16211b"
          strokeWidth="2.4"
        />
        <rect x="11" y="16" width="20" height="4.5" rx="2.2" fill="#14b8a6" />
        <rect
          x="11"
          y="21"
          width="26"
          height="15"
          rx="7.5"
          fill="#fff9f2"
          stroke="#16211b"
          strokeWidth="1.8"
        />
        {happy ? (
          <>
            <path
              d="M16.5 28.5 Q19 25.8 21.5 28.5"
              fill="none"
              stroke="#16211b"
              strokeWidth="2.1"
              strokeLinecap="round"
            />
            <path
              d="M26.5 28.5 Q29 25.8 31.5 28.5"
              fill="none"
              stroke="#16211b"
              strokeWidth="2.1"
              strokeLinecap="round"
            />
          </>
        ) : think ? (
          <>
            <rect x="16.6" y="27" width="4.8" height="2" rx="1" fill="#16211b" />
            <rect x="26.6" y="27" width="4.8" height="2" rx="1" fill="#16211b" />
          </>
        ) : (
          <g className="nib-blink">
            <ellipse cx="19" cy="28" rx="2.4" ry="3" fill="#16211b" />
            <ellipse cx="29" cy="28" rx="2.4" ry="3" fill="#16211b" />
            <circle cx="18.2" cy="26.8" r="0.9" fill="#fff9f2" />
            <circle cx="28.2" cy="26.8" r="0.9" fill="#fff9f2" />
          </g>
        )}
        <ellipse cx="15" cy="31.3" rx="2" ry="1.2" fill="#f9a8a0" />
        <ellipse cx="33" cy="31.3" rx="2" ry="1.2" fill="#f9a8a0" />
        <path
          d="M21 31.2 Q24 33.8 27 31.2"
          fill="none"
          stroke="#16211b"
          strokeWidth="1.7"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  const { rects, ink, eyes } = rectsFor(key);

  return (
    <svg
      viewBox="0 0 16 16"
      width={size}
      height={size}
      shapeRendering="crispEdges"
      role={labelled ? 'img' : undefined}
      aria-label={labelled ? title : undefined}
      aria-hidden={labelled ? undefined : true}
      focusable="false"
      className={`${motion} ${className}`}
    >
      {rects.map((rect, index) => (
        <rect
          key={index}
          x={rect.x}
          y={rect.y}
          width="1"
          height="1"
          fill={rect.fill}
        />
      ))}
      {happy ? (
        <>
          <rect x={eyes.x1} y={eyes.y + 1} width={eyes.w} height="1" fill={ink} />
          <rect x={eyes.x2} y={eyes.y + 1} width={eyes.w} height="1" fill={ink} />
        </>
      ) : think ? (
        <>
          <rect x={eyes.x1} y={eyes.y} width={eyes.w} height="1" fill={ink} />
          <rect x={eyes.x2} y={eyes.y} width={eyes.w} height="1" fill={ink} />
        </>
      ) : (
        <g className="nib-blink">
          <rect x={eyes.x1} y={eyes.y} width={eyes.w} height="2" fill={ink} />
          <rect x={eyes.x2} y={eyes.y} width={eyes.w} height="2" fill={ink} />
        </g>
      )}
    </svg>
  );
}
