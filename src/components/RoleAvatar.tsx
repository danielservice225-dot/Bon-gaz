import { UserRound } from 'lucide-react';
import type { Role } from '../lib/types';

const ROLE_LABELS: Record<Role, string> = {
  client: 'Client',
  depot: 'Dépôt',
  fournisseur: 'Fournisseur',
  chauffeur: 'Livreur',
  admin: 'Administrateur',
};

const SIZES = {
  sm: { outer: 'h-9 w-9', text: 'text-xs', icon: 17 },
  md: { outer: 'h-11 w-11', text: 'text-sm', icon: 20 },
  lg: { outer: 'h-16 w-16', text: 'text-lg', icon: 27 },
};

export function roleLabel(role: Role | null | undefined): string {
  return ROLE_LABELS[role || 'client'] || 'Client';
}

function initials(name?: string | null): string {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '';
  return parts.slice(0, 2).map((part) => Array.from(part)[0]).join('').toLocaleUpperCase();
}

export default function RoleAvatar({ role, name, size = 'md', className = '' }: {
  role: Role | null | undefined;
  name?: string | null;
  size?: keyof typeof SIZES;
  className?: string;
}) {
  const dimensions = SIZES[size];
  const letters = initials(name);

  return (
    <span
      role="img"
      aria-label={name ? `Avatar de ${name} — ${roleLabel(role)}` : `Avatar ${roleLabel(role)}`}
      title={roleLabel(role)}
      className={`inline-flex shrink-0 items-center justify-center rounded-full border border-[#d9e2dd] bg-[#edf2ef] font-semibold tracking-wide text-[#285344] ${dimensions.outer} ${dimensions.text} ${className}`}
    >
      {letters || <UserRound size={dimensions.icon} strokeWidth={1.8} aria-hidden="true" />}
    </span>
  );
}
