import { Building2, ShieldCheck, Store, Truck, UserRound } from 'lucide-react';
import type { Role } from '../lib/types';

const ROLE_META: Record<Role, { label: string; Icon: typeof UserRound }> = {
  client: { label: 'Client', Icon: UserRound },
  depot: { label: 'Dépôt', Icon: Store },
  fournisseur: { label: 'Fournisseur', Icon: Building2 },
  chauffeur: { label: 'Livreur', Icon: Truck },
  admin: { label: 'Administrateur', Icon: ShieldCheck },
};

const SIZES = {
  sm: { outer: 'h-9 w-9', text: 'text-xs', icon: 17 },
  md: { outer: 'h-11 w-11', text: 'text-sm', icon: 20 },
  lg: { outer: 'h-16 w-16', text: 'text-lg', icon: 27 },
};

export function roleLabel(role: Role | null | undefined): string {
  return ROLE_META[role || 'client']?.label || 'Client';
}

function initials(name?: string | null): string {
  const parts = (name || '').trim().split(/\\s+/).filter(Boolean);
  if (!parts.length) return '';
  return parts.slice(0, 2).map((part) => Array.from(part)[0]).join('').toLocaleUpperCase();
}

export default function RoleAvatar({ role, name, size = 'md', className = '' }: {
  role: Role | null | undefined;
  name?: string | null;
  size?: keyof typeof SIZES;
  className?: string;
}) {
  const meta = ROLE_META[role || 'client'] || ROLE_META.client;
  const { Icon } = meta;
  const dimensions = SIZES[size];
  const letters = initials(name);

  return (
    <span
      role="img"
      aria-label={name ? `Avatar de ${name} — ${meta.label}` : `Avatar ${meta.label}`}
      title={meta.label}
      className={`inline-flex shrink-0 items-center justify-center rounded-full border border-[#d9e2dd] bg-[#edf2ef] font-semibold tracking-wide text-[#285344] ${dimensions.outer} ${dimensions.text} ${className}`}
    >
      {letters || <Icon size={dimensions.icon} strokeWidth={1.8} aria-hidden="true" />}
    </span>
  );
}
