// Deterministic editorial artwork used instead of photos in the prototype (no external images,
// no licensing questions). Real covers come from media_assets / cdn.lentera.co after migration.

const HUES: Record<number, number> = {
  29: 8, 30: 330, 9: 210, 10: 225, 14: 260, 15: 0, 13: 150, 16: 195, 17: 130, 11: 45,
  24: 170, 27: 250, 28: 20, 23: 300, 26: 90, 25: 320, 85: 285, 12: 35, 22: 60, 19: 30, 21: 40, 20: 15, 37: 220,
};

function rand(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

type Props = {
  seed: number;
  src?: string | null;
  alt?: string;
  categoryId: number;
  label?: string;
  ratio?: '16/9' | '4/3' | '1/1' | '3/2' | '9/16';
  className?: string;
  video?: boolean;
};

export function Cover({ seed, src, alt = '', categoryId, label, ratio = '16/9', className = '', video }: Props) {
  const r = rand(seed * 31 + categoryId);
  const hue = HUES[categoryId] ?? 210;
  const h2 = (hue + 25 + Math.floor(r() * 40)) % 360;
  const id = `g${seed}`;
  const circles = Array.from({ length: 3 }, () => ({
    cx: r() * 160, cy: r() * 90, rad: 18 + r() * 42, o: 0.1 + r() * 0.22,
  }));
  const lines = Array.from({ length: 5 }, (_, i) => ({ y: 12 + i * 16 + r() * 6, o: 0.06 + r() * 0.08 }));
  return (
    <div className={`relative overflow-hidden bg-night ${className}`} style={{ aspectRatio: ratio }}>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element -- media is served by R2/cdn.lentera.co, not the Next image optimizer
        <img src={src} alt={alt} className="absolute inset-0 h-full w-full object-cover" loading="lazy" />
      ) : (
      <svg viewBox="0 0 160 90" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full" aria-hidden="true">
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={`hsl(${hue} 62% 34%)`} />
            <stop offset="1" stopColor={`hsl(${h2} 58% 14%)`} />
          </linearGradient>
        </defs>
        <rect width="160" height="90" fill={`url(#${id})`} />
        {lines.map((l, i) => (
          <line key={i} x1="0" x2="160" y1={l.y} y2={l.y - 30} stroke="white" strokeOpacity={l.o} strokeWidth="0.6" />
        ))}
        {circles.map((c, i) => (
          <circle key={i} cx={c.cx} cy={c.cy} r={c.rad} fill={`hsl(${(hue + 40) % 360} 90% 70%)`} fillOpacity={c.o} />
        ))}
        <circle cx={120 + r() * 20} cy={22 + r() * 10} r="7" fill="#f2a541" fillOpacity="0.85" />
      </svg>
      )}
      {label && (
        <span className="absolute bottom-2 left-2 rounded-sm bg-black/55 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white/90">
          {label}
        </span>
      )}
      {video && (
        <span className="absolute inset-0 grid place-items-center">
          <span className="grid h-12 w-12 place-items-center rounded-full bg-white/90 text-night shadow-lg">
            <svg viewBox="0 0 24 24" className="ml-0.5 h-5 w-5" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
          </span>
        </span>
      )}
    </div>
  );
}
