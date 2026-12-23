// Tomo kitchen sprites: Nib (Online, plump tomato) and Pom (Offline, pumpkin
// chef with tall toque). Each is a 16x16 pixel character drawn as crisp SVG
// rectangles, so it scales cleanly and ships offline.

const SPRITES = {
  online: {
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
      r: '#1d6b46',
      d: '#175a3a',
      b: '#c3300f',
      c: '#fff9f2',
      t: '#e6ece8',
      k: '#16211b',
    },
    eyes: { x1: 5, x2: 9, y: 8, w: 2 },
    body: [
      '....kk.kk.kk....',
      '...kttkttkttk...',
      '...kttttttttk...',
      '....kttttttk....',
      '....kbbbbbbk....',
      '..ddrrrrrrrrdd..',
      '.drrddddddddrrd.',
      '.drccccccccccrd.',
      '.drccccccccccrd.',
      '.drccccccccccrd.',
      '.drcccckkccccrd.',
      '.drrrrrrrrrrrrd.',
      '..ddrrrrrrrrdd..',
      '...dddddddddd...',
      '...dd......dd...',
      '...kk......kk...',
    ],
  },
};

const RECTS = {};
function resolveVariant(variant) {
  if (variant === 'offline' || variant === 'full' || variant === 'balanced' || variant === 'lite') {
    return 'offline';
  }
  return 'online';
}

function rectsFor(variant) {
  const key = resolveVariant(variant);
  if (!RECTS[key]) {
    const { body, pixels } = SPRITES[key];
    const list = [];
    body.forEach((row, y) => {
      row.split('').forEach((ch, x) => {
        if (ch !== '.') list.push({ x, y, fill: pixels[ch] });
      });
    });
    RECTS[key] = list;
  }
  return {
    rects: RECTS[key],
    ink: SPRITES[key].pixels.k,
    eyes: SPRITES[key].eyes,
  };
}

export default function Nib({
  size = 40,
  mood = 'idle',
  variant = 'online',
  title,
  className = '',
}) {
  const { rects, ink, eyes } = rectsFor(variant);
  const happy = mood === 'happy';
  const think = mood === 'think';
  const motion = think ? 'nib-think' : 'nib-bob';
  const labelled = Boolean(title);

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
