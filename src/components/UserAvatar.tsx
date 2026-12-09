import { useEffect, useState } from 'react';
import { cx } from '../lib/utils';
import type { Role } from '../lib/types';

type UserAvatarProps = {
  name?: string | null;
  role?: Role | string | null;
  src?: string | null;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
};

const roleStyles: Record<string, string> = {
  client: 'from-emerald-400 via-teal-500 to-cyan-700',
  depot: 'from-amber-300 via-orange-500 to-rose-600',
  fournisseur: 'from-blue-400 via-indigo-600 to-violet-700',
  chauffeur: 'from-sky-400 via-cyan-500 to-teal-700',
  admin: 'from-slate-600 via-slate-800 to-emerald-800',
};

const sizes = {
  sm: 'h-8 w-8 rounded-full',
  md: 'h-11 w-11 rounded-full',
  lg: 'h-16 w-16 rounded-full',
};

function IllustratedPerson({ role }: { role: string }) {
  const hair = role === 'chauffeur' ? '#263746' : role === 'depot' ? '#49342B' : '#263B3B';
  const shirt = role === 'fournisseur' ? '#E8F1FF' : role === 'admin' ? '#E8ECEF' : '#F1FAF7';

  return (
    <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
      <defs>
        <linearGradient id="avatar-glow" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FFFFFF" stopOpacity=".34" />
          <stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="32" fill="url(#avatar-glow)" />
      <path d="M9 64c1.8-12.2 10.7-19 23-19s21.2 6.8 23 19" fill={shirt} />
      <path d="M23 43.5c1.8 4.3 5 6.5 9 6.5s7.2-2.2 9-6.5l-4-4H27z" fill="#D99B78" />
      <path d="M19.5 26.5c0-11.2 5.4-17 12.5-17s12.5 5.8 12.5 17v7.2c0 9.3-5.6 15.3-12.5 15.3s-12.5-6-12.5-15.3z" fill="#E8B18D" />
      <path d="M18.8 28.5C16.7 14.6 24.3 7 33 7c9.5 0 15.1 7.2 12.4 21.5-1.3-2.4-2.5-5.3-3-8.1-5.3 3.5-12.4 4.7-20.2 3.6-.8 1.7-2 3.3-3.4 4.5z" fill={hair} />
      <path d="M26 33.5h.2M38 33.5h.2" stroke="#49352E" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M28.5 40c2.2 1.8 4.8 1.8 7 0" fill="none" stroke="#A85F58" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M22 47c2.8 2.8 6.1 4.2 10 4.2s7.2-1.4 10-4.2l4.5 3.3L53 64H11l6.5-13.7z" fill={shirt} />
      <path d="M25 47.5l7 5 7-5" fill="none" stroke="#D3E5E1" strokeWidth="1.5" />
    </svg>
  );
}

export default function UserAvatar({ name, role = 'client', src, size = 'md', className }: UserAvatarProps) {
  const [imageFailed, setImageFailed] = useState(false);
  const safeSrc = src && /^https:\/\//i.test(src) ? src : null;
  const roleKey = role || 'client';

  useEffect(() => { setImageFailed(false); }, [safeSrc]);

  return (
    <span
      className={cx(
        'relative inline-flex shrink-0 items-center justify-center overflow-hidden border-2 border-white bg-gradient-to-br shadow-lg ring-1 ring-black/10',
        roleStyles[roleKey] || roleStyles.client,
        sizes[size],
        className,
      )}
      aria-label={name ? `Avatar de ${name}` : 'Avatar utilisateur'}
      role="img"
    >
      {safeSrc && !imageFailed ? (
        <img
          src={safeSrc}
          alt=""
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-cover"
          onError={() => setImageFailed(true)}
        />
      ) : (
        <IllustratedPerson role={roleKey} />
      )}
      <span className="pointer-events-none absolute inset-0 rounded-[inherit] ring-1 ring-inset ring-white/30" />
    </span>
  );
}
