import { Link } from 'react-router-dom';
import { Truck, MapPin, Clock, ShoppingBag, Eye, Check } from 'lucide-react';
import type { Offer } from '../lib/types';
import { formatXOF, timeAgo, photoFor, cx } from '../lib/utils';

export default function OfferCard({ offer, distKm, onAdd, adding }: { offer: Offer; distKm?: number | null; onAdd?: (offer: Offer) => void; adding?: boolean }) {
  const p = offer.product;
  if (!p) return null;
  const out = offer.stock <= 0;
  return (
    <article className="group flex min-w-0 flex-col overflow-hidden rounded-[1.4rem] border border-white/80 bg-white/75 shadow-[0_8px_30px_rgba(7,58,37,0.07)] backdrop-blur-xl transition-all duration-300 hover:-translate-y-1 hover:border-leaf-200 hover:shadow-[0_18px_42px_rgba(7,58,37,0.14)] motion-safe:animate-[bon-card-in_.45s_ease-out_both]">
      <Link to={`/produit/${p.id}`} className="relative block overflow-hidden bg-gradient-to-br from-[#eff8f1] via-white to-[#e5f2e9] px-3 pb-3 pt-8" aria-label={`${p.brand} ${p.capacity_kg} kg : voir le produit`}>
        <span className="absolute -right-8 -top-10 h-28 w-28 rounded-full bg-white/70 blur-2xl transition-transform duration-500 group-hover:scale-150"/>
        <img src={p.image_url || photoFor(Number(p.capacity_kg), p.color)} alt={`${p.brand} ${p.capacity_kg} kg`} loading="lazy" className="relative mx-auto h-32 max-w-full object-contain drop-shadow-[0_12px_12px_rgba(7,58,37,0.12)] transition-transform duration-500 group-hover:scale-[1.06] sm:h-40"/>
        {out ? <span className="absolute left-3 top-3 rounded-full border border-red-200 bg-white/90 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-red-700">Rupture</span> : offer.stock <= 5 ? <span className="absolute left-3 top-3 rounded-full border border-orange-200 bg-white/90 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-orange-700">Stock limité</span> : <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full border border-leaf-200 bg-white/90 px-2.5 py-1 text-[10px] font-bold text-forest-700"><Check size={11}/> Disponible</span>}
      </Link>
      <div className="flex min-w-0 flex-1 flex-col gap-2.5 p-3.5 sm:p-4">
        <div className="min-w-0"><p className="break-words font-display text-sm font-bold leading-snug text-ink sm:text-base">{p.brand}</p><p className="mt-0.5 text-xs text-muted">{p.capacity_kg} kg <span className="px-1 text-line">·</span> {p.color}</p><p className="mt-2 font-display text-xl font-extrabold leading-none tracking-tight text-forest-700 sm:text-2xl">{formatXOF(offer.price)}</p></div>
        <Link to={`/depot/${offer.depot_id}`} className="flex min-w-0 items-center gap-1.5 text-xs text-muted transition-colors hover:text-forest-700"><MapPin size={13} className="shrink-0 text-forest-600"/><span className="truncate font-semibold">{offer.depot?.name || 'Dépôt partenaire'}</span></Link>
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted">{distKm != null && <span>{distKm < 1 ? `${Math.round(distKm * 1000)} m` : `${distKm.toFixed(1).replace('.', ',')} km`}</span>}{offer.delivery_available && <span className="inline-flex items-center gap-1 text-forest-600"><Truck size={12}/> Livraison</span>}<span className="inline-flex items-center gap-1"><Clock size={12}/> {timeAgo(offer.updated_at)}</span></div>
        <div className="mt-auto grid grid-cols-[minmax(0,1fr)_44px] gap-2 pt-1">
          <button onClick={() => onAdd?.(offer)} disabled={out || adding} className={cx('inline-flex min-h-11 min-w-0 items-center justify-center gap-2 rounded-xl px-2.5 text-xs font-bold transition-all duration-200 active:scale-[.97] disabled:cursor-not-allowed disabled:opacity-55 sm:text-sm', out ? 'bg-mist text-muted' : 'bg-forest-700 text-white shadow-md shadow-forest-900/10 hover:bg-forest-800 hover:shadow-lg')}><ShoppingBag size={15}/><span className="truncate">{out ? 'Indisponible' : adding ? 'Ajout…' : 'Ajouter au panier'}</span></button>
          <Link to={`/produit/${p.id}`} className="inline-flex min-h-11 items-center justify-center rounded-xl border border-forest-100 bg-white/80 text-forest-700 transition-all hover:border-forest-300 hover:bg-forest-50 active:scale-[.97]" aria-label="Voir le produit"><Eye size={17}/></Link>
        </div>
      </div>
    </article>
  );
}
