import { Star } from 'lucide-react';

export default function Stars({ value, count, className = '' }: { value: number | null; count?: number | null; className?: string }) {
  const v = value ? Number(value) : 0;
  return (
    <span className={`inline-flex items-center gap-1 text-sm ${className}`}>
      <span className="flex">
        {[1, 2, 3, 4, 5].map((i) => (
          <Star
            key={i}
            size={14}
            className={i <= Math.round(v) ? 'text-flame-500' : 'text-line'}
            fill={i <= Math.round(v) ? 'currentColor' : 'none'}
          />
        ))}
      </span>
      <span className="font-semibold">{v > 0 ? v.toFixed(1).replace('.', ',') : '—'}</span>
      {count != null && count > 0 && <span className="text-xs text-muted">({count} avis)</span>}
    </span>
  );
}
