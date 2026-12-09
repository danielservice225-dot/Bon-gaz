import { useEffect, useState } from 'react';
import { initials, cx } from '../lib/utils';
import type { Role } from '../lib/types';

type UserAvatarProps = {
  name?: string | null;
  role?: Role | string | null;
  src?: string | null;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
};

const roleStyles: Record<string, string> = {
  client: 'from-emerald-500 via-teal-600 to-cyan-700',
  depot: 'from-amber-400 via-orange-500 to-rose-600',
  fournisseur: 'from-blue-500 via-indigo-600 to-violet-700',
  chauffeur: 'from-sky-500 via-cyan-600 to-teal-700',
  admin: 'from-slate-700 via-slate-800 to-emerald-800',
};

const sizes = {
  sm: 'h-8 w-8 text-[11px] rounded-xl',
  md: 'h-11 w-11 text-sm rounded-2xl',
  lg: 'h-16 w-16 text-xl rounded-[1.35rem]',
};

export default function UserAvatar({ name, role = 'client', src, size = 'md', className }: UserAvatarProps) {
  const [imageFailed, setImageFailed] = useState(false);
  const safeSrc = src && /^https:\/\//i.test(src) ? src : null;

  useEffect(() => { setImageFailed(false); }, [safeSrc]);

  return (
    <span
      className={cx(
        'relative inline-flex shrink-0 items-center justify-center overflow-hidden border-2 border-white bg-gradient-to-br font-extrabold tracking-wide text-white shadow-md ring-1 ring-black/5',
        roleStyles[role || 'client'] || roleStyles.client,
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
        <>
          <span className="absolute -right-2 -top-3 h-8 w-8 rounded-full bg-white/20 blur-md" />
          <span className="absolute -bottom-3 -left-2 h-8 w-8 rounded-full bg-black/10 blur-md" />
          <span className="relative drop-shadow-sm">{initials(name)}</span>
        </>
      )}
      <span className="pointer-events-none absolute inset-0 rounded-[inherit] ring-1 ring-inset ring-white/20" />
    </span>
  );
}
