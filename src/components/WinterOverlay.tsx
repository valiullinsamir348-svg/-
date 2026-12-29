import { Snowflake } from 'lucide-react';

interface FlakeSpec {
  id: number;
  leftPct: number;
  sizePx: number;
  durationSec: number;
  delaySec: number;
  driftPx: number;
  opacity: number;
  isCrystal: boolean;
}

const FLAKES: FlakeSpec[] = [
  { id: 0, leftPct: 3, sizePx: 5, durationSec: 13, delaySec: -2, driftPx: 26, opacity: 0.75, isCrystal: false },
  { id: 1, leftPct: 8, sizePx: 12, durationSec: 19, delaySec: -7, driftPx: -32, opacity: 0.48, isCrystal: true },
  { id: 2, leftPct: 13, sizePx: 4, durationSec: 11, delaySec: -4, driftPx: 18, opacity: 0.65, isCrystal: false },
  { id: 3, leftPct: 18, sizePx: 6, durationSec: 16, delaySec: -11, driftPx: -24, opacity: 0.7, isCrystal: false },
  { id: 4, leftPct: 24, sizePx: 10, durationSec: 21, delaySec: -5, driftPx: 30, opacity: 0.45, isCrystal: true },
  { id: 5, leftPct: 29, sizePx: 4, durationSec: 12, delaySec: -9, driftPx: -20, opacity: 0.62, isCrystal: false },
  { id: 6, leftPct: 34, sizePx: 5, durationSec: 15, delaySec: -1, driftPx: 22, opacity: 0.72, isCrystal: false },
  { id: 7, leftPct: 39, sizePx: 6, durationSec: 18, delaySec: -14, driftPx: -28, opacity: 0.6, isCrystal: false },
  { id: 8, leftPct: 44, sizePx: 13, durationSec: 23, delaySec: -8, driftPx: 34, opacity: 0.4, isCrystal: true },
  { id: 9, leftPct: 49, sizePx: 4, durationSec: 10, delaySec: -3, driftPx: -16, opacity: 0.68, isCrystal: false },
  { id: 10, leftPct: 54, sizePx: 5, durationSec: 14, delaySec: -10, driftPx: 24, opacity: 0.74, isCrystal: false },
  { id: 11, leftPct: 60, sizePx: 11, durationSec: 20, delaySec: -15, driftPx: -30, opacity: 0.44, isCrystal: true },
  { id: 12, leftPct: 65, sizePx: 4, durationSec: 11.5, delaySec: -6, driftPx: 18, opacity: 0.65, isCrystal: false },
  { id: 13, leftPct: 70, sizePx: 6, durationSec: 17, delaySec: -12, driftPx: -22, opacity: 0.7, isCrystal: false },
  { id: 14, leftPct: 76, sizePx: 12, durationSec: 22, delaySec: -4, driftPx: 28, opacity: 0.42, isCrystal: true },
  { id: 15, leftPct: 81, sizePx: 4, durationSec: 12.5, delaySec: -8, driftPx: -24, opacity: 0.68, isCrystal: false },
  { id: 16, leftPct: 87, sizePx: 5, durationSec: 15.5, delaySec: -1, driftPx: 20, opacity: 0.72, isCrystal: false },
  { id: 17, leftPct: 92, sizePx: 10, durationSec: 19.5, delaySec: -13, driftPx: -26, opacity: 0.46, isCrystal: true },
  { id: 18, leftPct: 97, sizePx: 5, durationSec: 13.5, delaySec: -5, driftPx: 16, opacity: 0.66, isCrystal: false },
  { id: 19, leftPct: 5, sizePx: 3.5, durationSec: 17.5, delaySec: -14, driftPx: 22, opacity: 0.58, isCrystal: false },
  { id: 20, leftPct: 16, sizePx: 4.5, durationSec: 14.5, delaySec: -2, driftPx: -18, opacity: 0.65, isCrystal: false },
  { id: 21, leftPct: 27, sizePx: 5.5, durationSec: 16.5, delaySec: -9, driftPx: 26, opacity: 0.62, isCrystal: false },
  { id: 22, leftPct: 37, sizePx: 3.5, durationSec: 12, delaySec: -6, driftPx: -20, opacity: 0.6, isCrystal: false },
  { id: 23, leftPct: 47, sizePx: 5, durationSec: 18.5, delaySec: -13, driftPx: 20, opacity: 0.66, isCrystal: false },
  { id: 24, leftPct: 58, sizePx: 4, durationSec: 13, delaySec: -3, driftPx: -22, opacity: 0.62, isCrystal: false },
  { id: 25, leftPct: 68, sizePx: 5.5, durationSec: 15, delaySec: -11, driftPx: 24, opacity: 0.68, isCrystal: false },
  { id: 26, leftPct: 78, sizePx: 3.5, durationSec: 11, delaySec: -7, driftPx: -18, opacity: 0.58, isCrystal: false },
  { id: 27, leftPct: 89, sizePx: 4.5, durationSec: 16, delaySec: -15, driftPx: 22, opacity: 0.64, isCrystal: false },
];

const GARLAND_COLORS = [
  '#FDE68A', // warm gold
  '#BAE6FD', // ice blue
  '#FECACA', // soft berry
  '#FFFFFF', // frost white
];

export function WinterOverlay() {
  return (
    <div
      className="pointer-events-none fixed inset-0 z-40 overflow-hidden select-none"
      aria-hidden="true"
    >
      {FLAKES.map((flake) =>
        flake.isCrystal ? (
          <span
            key={flake.id}
            className="winter-flake winter-flake-crystal"
            style={{
              left: `${flake.leftPct}%`,
              opacity: flake.opacity,
              animationDuration: `${flake.durationSec}s`,
              animationDelay: `${flake.delaySec}s`,
              ['--winter-drift' as string]: `${flake.driftPx}px`,
            }}
          >
            <Snowflake
              style={{ width: flake.sizePx, height: flake.sizePx }}
              strokeWidth={1.75}
            />
          </span>
        ) : (
          <span
            key={flake.id}
            className="winter-flake winter-flake-dot"
            style={{
              left: `${flake.leftPct}%`,
              width: `${flake.sizePx}px`,
              height: `${flake.sizePx}px`,
              opacity: flake.opacity,
              animationDuration: `${flake.durationSec}s`,
              animationDelay: `${flake.delaySec}s`,
              ['--winter-drift' as string]: `${flake.driftPx}px`,
            }}
          />
        ),
      )}
    </div>
  );
}

interface WinterGarlandProps {
  tone?: 'light' | 'dark';
}

export function WinterGarland({ tone = 'light' }: WinterGarlandProps) {
  const bulbs = Array.from({ length: 24 }, (_, idx) => idx);
  return (
    <div
      className={`pointer-events-none relative w-full h-2.5 overflow-hidden flex items-start justify-around px-2 ${
        tone === 'dark' ? 'opacity-90' : 'opacity-80'
      }`}
      aria-hidden="true"
    >
      <div
        className={`absolute inset-x-0 top-0 h-px ${
          tone === 'dark' ? 'bg-white/25' : 'bg-[#CBD5E1]/70'
        }`}
      />
      {bulbs.map((idx) => {
        const color = GARLAND_COLORS[idx % GARLAND_COLORS.length];
        const dropClass = idx % 2 === 0 ? 'mt-0.5' : 'mt-1';
        return (
          <span
            key={idx}
            className={`winter-bulb block h-1.5 w-1.5 rounded-full ${dropClass}`}
            style={{
              backgroundColor: color,
              boxShadow: `0 0 6px 1px ${color}`,
              animationDelay: `${(idx * 0.37) % 3}s`,
            }}
          />
        );
      })}
    </div>
  );
}
