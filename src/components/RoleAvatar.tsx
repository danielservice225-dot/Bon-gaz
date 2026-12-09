import { Building2, ShieldCheck, Store, Truck, UserRound } from 'lucide-react';
import type { Role } from '../lib/types';

const ROLE_META: Record<Role, { label: string; Icon: typeof UserRound; palette: string; ring: string }> = {
  client: { label: 'Client', Icon: UserRound, palette: 'from-[#176b59] via-[#21866d] to-[#0d493d]', ring: 'ring-[#79c9ad]' },
  depot: { label: 'Dépôt', Icon: Store, palette: 'from-[#b66b22] via-[#d18a38] to-[#814514]', ring: 'ring-[#e7bd82]' },
  fournisseur: { label: 'Fournisseur', Icon: Building2, palette: 'from-[#285a91] via-[#3979b5] to-[#173b66]', ring: 'ring-[#9bc5e9]' },
  chauffeur: { label: 'Livreur', Icon: Truck, palette: 'from-[#5c4c9d] via-[#7967bd] to-[#392d70]', ring: 'ring-[#c1b5f0]' },
  admin: { label: 'Administrateur', Icon: ShieldCheck, palette: 'from-[#102b50] via-[#1c4778] to-[#071a33]', ring: 'ring-[#d7bd79]' },
};

const SIZES = {
  sm: { outer: 'h-9 w-9', icon: 17, badge: 'h-2.5 w-2.5' },
  md: { outer: 'h-11 w-11', icon: 20, badge: 'h-3 w-3' },
  lg: { outer: 'h-16 w-16', icon: 29, badge: 'h-3.5 w-3.5' },
};

export function roleLabel(role: Role | null | undefined): string {
  return ROLE_META[role || 'client']?.label || 'Client';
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

  return (
    <span
      role="img"
      aria-label={name ? `Avatar de ${name} — ${meta.label}` : `Avatar ${meta.label}`}
      title={meta.label}
      className={`relative inline-flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br ${meta.palette} ${dimensions.outer} ring-[2.5px] ${meta.ring} ring-offset-2 ring-offset-white shadow-[0_4px_12px_rgba(15,35,55,.18)] ${className}`}
    >
      <span className="absolute inset-[2px] rounded-full border border-white/25" />
      <Icon size={dimensions.icon} strokeWidth={1.9} className="relative text-white drop-shadow-sm" />
      <span className={`absolute bottom-0 right-0 rounded-full border-2 border-white bg-[#f4d58a] ${dimensions.badge}`} />
    </span>
  );
}
