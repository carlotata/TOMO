// Tomo kitchen sprites: Nib (Online, tomato), Pip (Offline Lite, pea) and
// Pom (Offline Full, pumpkin chef). Each is a 14x14 pixel character drawn as
// crisp SVG rectangles, so it scales cleanly and ships offline.

const SPRITES = {
  online: {
    pixels: {
      r: '#c3300f',
      d: '#9d260c',
      c: '#fff9f2',
      k: '#16211b',
      g: '#1d6b46',
    },
    body: [
      '......gg......',
      '.....gggg.....',
      '......gg......',
      '...rrrrrrrr...',
      '..rrrrrrrrrr..',
      '.rrrrrrrrrrrr.',
      '.rrccccccccrr.',
      '.rrccccccccrr.',
      '.rrccccccccrr.',
      '.rrccckkcccrr.',
      '.rrrrrrrrrrrr.',
      '..rrrrrrrrrr..',
      '...rr....rr...',
      '...dd....dd...',
    ],
  },
  lite: {
    pixels: {
      r: '#1d6b46',
      d: '#175a3a',
      c: '#fff9f2',
      k: '#16211b',
      g: '#175a3a',
    },
    body: [
      '.....g..g.....',
      '....gg..gg....',
      '.....gggg.....',
      '...rrrrrrrr...',
      '..rrrrrrrrrr..',
      '.rrrrrrrrrrrr.',
      '.rrccccccccrr.',
      '.rrccccccccrr.',
      '.rrccccccccrr.',
      '.rrccckkcccrr.',
      '.rrrrrrrrrrrr.',
      '..rrrrrrrrrr..',
      '...rr....rr...',
      '...dd....dd...',
    ],
  },
  full: {
    pixels: {
      r: '#9d260c',
      d: '#16211b',
      c: '#fff9f2',
      k: '#16211b',
      g: '#1d6b46',
    },
    body: [
      '...cccccccc...',
      '..cccccccccc..',
      '...ccrrrrcc...',
      '......gg......',
      '..rrrrrrrrrr..',
      '.rrrrrrrrrrrr.',
      '.rrccccccccrr.',
      '.rrccccccccrr.',
      '.rrccccccccrr.',
      '.rrccckkcccrr.',
      '.rrrrrrrrrrrr.',
      '..rrrrrrrrrr..',
      '...rr....rr...',
      '...dd....dd...',
    ],
  },
};

const RECTS = {};
function rectsFor(variant) {
  const key = SPRITES[variant] ? variant : 'online';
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
  return { rects: RECTS[key], ink: SPRITES[key].pixels.k };
}

export default function Nib({
  size = 40,
  mood = 'idle',
  variant = 'online',
  title,
  className = '',
}) {
  const key = variant === 'lite' || variant === 'full' ? variant : 'online';
  const { rects, ink } = rectsFor(key);
  const happy = mood === 'happy';
  const think = mood === 'think';
  const motion = think ? 'nib-think' : 'nib-bob';
  const labelled = Boolean(title);

  return (
    <svg
      viewBox="0 0 14 14"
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
          <rect x="4" y="8" width="2" height="1" fill={ink} />
          <rect x="8" y="8" width="2" height="1" fill={ink} />
        </>
      ) : (
        <g className="nib-blink">
          <rect x="4" y="7" width="2" height="2" fill={ink} />
          <rect x="8" y="7" width="2" height="2" fill={ink} />
        </g>
      )}
    </svg>
  );
}
