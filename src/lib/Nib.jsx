// Nib, the Tomo kitchen sprite. A 14x14 pixel character drawn as crisp SVG
// rectangles, so it scales cleanly and ships offline.

const PIXELS = {
  r: '#c3300f',
  d: '#9d260c',
  c: '#fff9f2',
  k: '#16211b',
  g: '#1d6b46',
};

const BODY = [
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
];

const RECTS = [];
BODY.forEach((row, y) => {
  row.split('').forEach((ch, x) => {
    if (ch !== '.') RECTS.push({ x, y, fill: PIXELS[ch] });
  });
});

export default function Nib({
  size = 40,
  mood = 'idle',
  title,
  className = '',
}) {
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
      {RECTS.map((rect, index) => (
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
          <rect x="4" y="8" width="2" height="1" fill={PIXELS.k} />
          <rect x="8" y="8" width="2" height="1" fill={PIXELS.k} />
        </>
      ) : (
        <g className="nib-blink">
          <rect x="4" y="7" width="2" height="2" fill={PIXELS.k} />
          <rect x="8" y="7" width="2" height="2" fill={PIXELS.k} />
        </g>
      )}
    </svg>
  );
}
