import { formatXOF, fmtCompact } from '../lib/utils';

export function Bars({ data, color = 'var(--color-forest-600)', height = 150, money = false }: {
  data: { label: string; value: number }[]; color?: string; height?: number; money?: boolean;
}) {
  if (!data.length) return <p className="py-6 text-center text-sm text-muted">Aucune donnée</p>;
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className="flex items-end gap-1.5 sm:gap-2" style={{ height }}>
      {data.map((d, i) => (
        <div key={i} className="group flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1">
          <span className="text-[9px] font-bold text-muted sm:text-[10px]">
            {money ? fmtCompact(d.value) : Math.round(d.value)}
          </span>
          <div
            className="w-full max-w-[34px] rounded-t-md transition-all duration-500"
            style={{ height: `${Math.max(3, (d.value / max) * 100)}%`, background: color, opacity: d.value ? 1 : 0.25 }}
            title={`${d.label} : ${money ? formatXOF(d.value) : d.value}`}
          />
          <span className="w-full truncate text-center text-[9px] text-muted sm:text-[10px]">{d.label}</span>
        </div>
      ))
      }
    </div>
  );
}

export function LineChart({ data, height = 140, color = 'var(--color-forest-600)', money = false }: {
  data: { label: string; value: number }[]; height?: number; color?: string; money?: boolean;
}) {
  if (!data.length) return <p className="py-6 text-center text-sm text-muted">Aucune donnée</p>;
  const w = 100, h = 100;
  const max = Math.max(1, ...data.map((d) => d.value));
  const step = data.length > 1 ? w / (data.length - 1) : w;
  const pts = data.map((d, i) => `${i * step},${h - (d.value / max) * (h - 8) - 4}`);
  const area = `0,${h} ${pts.join(' ')} ${w},${h}`;
  return (
    <div>
      <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" style={{ height, width: '100%' }}>
        <polygon points={area} fill={color} opacity={0.1} />
        <polyline points={pts.join(' ')} fill="none" stroke={color} strokeWidth={2} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
      </svg>
      <div className="mt-1 flex justify-between text-[10px] text-muted">
        <span>{data[0]?.label}</span>
        <span className="font-semibold text-ink">max : {money ? formatXOF(max) : max}</span>
        <span>{data[data.length - 1]?.label}</span>
      </div>
    </div>
  );
}

export function Donut({ data, size = 130 }: { data: { label: string; value: number; color: string }[]; size?: number }) {
  const total = data.reduce((s, d) => s + d.value, 0);
  const r = 42, c = 2 * Math.PI * r;
  let offset = 0;
  return (
    <div className="flex flex-wrap items-center gap-5">
      <svg width={size} height={size} viewBox="0 0 100 100" className="-rotate-90">
        <circle cx="50" cy="50" r={r} fill="none" stroke="#EDF2EE" strokeWidth="14" />
        {total > 0 && data.map((d, i) => {
          const len = (d.value / total) * c;
          const el = (
            <circle key={i} cx="50" cy="50" r={r} fill="none" stroke={d.color} strokeWidth="14"
              strokeDasharray={`${len} ${c - len}`} strokeDashoffset={-offset} strokeLinecap="butt" />
          );
          offset += len;
          return el;
        })}
      </svg>
      <ul className="space-y-1.5 text-sm">
        {data.map((d, i) => (
          <li key={i} className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: d.color }} />
            <span className="text-muted">{d.label}</span>
            <span className="font-semibold">{d.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function KpiCard({ label, value, sub, icon, tone = 'green' }: {
  label: string; value: string | number; sub?: string; icon?: React.ReactNode; tone?: 'green' | 'orange' | 'dark';
}) {
  const tones = {
    green: 'bg-forest-50 text-forest-700',
    orange: 'bg-flame-50 text-flame-600',
    dark: 'bg-forest-950 text-leaf-200',
  };
  const accents = {
    green: 'bg-forest-500',
    orange: 'bg-flame-500',
    dark: 'bg-leaf-400',
  };
  return (
    <div className="card group relative overflow-hidden p-4 shadow-[0_2px_8px_rgba(13,31,20,.035)] transition duration-200 hover:-translate-y-0.5 hover:shadow-[0_12px_28px_rgba(13,31,20,.08)] sm:p-5">
      <span aria-hidden="true" className={`absolute inset-y-0 left-0 w-1 ${accents[tone]}`} />
      <div className="flex items-start justify-between gap-3 pl-1">
        <p className="text-xs font-semibold leading-5 text-muted sm:text-[13px]">{label}</p>
        {icon && <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${tones[tone]}`}>{icon}</span>}
      </div>
      <p className="mt-2 break-words pl-1 font-display text-[clamp(1.35rem,2.1vw,1.8rem)] font-extrabold leading-tight tracking-tight tabular-nums text-ink">{value}</p>
      {sub && <p className="mt-1 pl-1 text-xs leading-5 text-muted">{sub}</p>}
    </div>
  );
}
