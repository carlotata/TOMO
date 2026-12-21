// Tomo kitchen sprites: Nib (Online, plump tomato), Pip (Offline Lite, tiny
// pea sprout), Pod (Offline Balanced, basil pod with bandana and apron) and
// Pom (Offline Full, pumpkin chef with tall toque). Each is a 16x16 pixel
// character drawn as crisp SVG rectangles, so it scales cleanly and ships
// offline.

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
  lite: {
    pixels: {
      g: '#1d6b46',
      b: '#175a3a',
      t: '#eaf3ec',
      c: '#fff9f2',
      k: '#16211b',
    },
    eyes: { x1: 6, x2: 9, y: 8, w: 1 },
    body: [
      '................',
      '....gg....gg....',
      '...ggg....ggg...',
      '....ggg..ggg....',
      '......gggg......',
      '.....gggggg.....',
      '....gtgggggg....',
      '...ggccccccgg...',
      '...ggccccccgg...',
      '...ggccccccgg...',
      '...ggcckkccgg...',
      '...gggggggggg...',
      '....bggggggb....',
      '.....gg..gg.....',
      '.....bb..bb.....',
      '................',
    ],
  },
  balanced: {
    pixels: {
      g: '#1d6b46',
      b: '#175a3a',
      c: '#fff9f2',
      k: '#16211b',
      a: '#c3300f',
    },
    eyes: { x1: 5, x2: 9, y: 7, w: 2 },
    body: [
      '.......gg.......',
      '......gggg......',
      '...ccccccccccc..',
      '..caaaaaaaaaacc.',
      '..bbbbbbbbbbbb.a',
      '..bggggggggggb..',
      '..bgccccccccgb..',
      '..bgccccccccgb..',
      '..bgccccccccgb..',
      '..bgccckkcccgb..',
      '..bggggggggggb..',
      '..bbccccccccbb..',
      '...bccccccccb...',
      '...bbccccccbb...',
      '....bb....bb....',
      '....kk....kk....',
    ],
  },
  full: {
    pixels: {
      r: '#c3300f',
      d: '#9d260c',
      c: '#fff9f2',
      k: '#16211b',
    },
    eyes: { x1: 5, x2: 9, y: 8, w: 2 },
    body: [
      '....cc.cc.cc....',
      '...cccccccccc...',
      '...cccccccccc...',
      '....cccccccc....',
      '....ccddddcc....',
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
  const key = SPRITES[variant] ? variant : 'online';
  const { rects, ink, eyes } = rectsFor(key);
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
