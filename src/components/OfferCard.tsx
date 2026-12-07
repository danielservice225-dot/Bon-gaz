import { Link } from 'react-router-dom';
import { Truck, MapPin, Clock, ShoppingBag, Eye } from 'lucide-react';
import type { Offer } from '../lib/types';
import { formatXOF, timeAgo, photoFor, cx } from '../lib/utils';

export default function OfferCard({ offer, distKm, onAdd, adding }: {
  offer: Offer;
  distKm?: number | null;
  onAdd?: (offer: Offer) => void;
  adding?: boolean;
}) {
  const p = offer.product;
  if (!p) return null;
  const out = offer.stock <= 0;
  return (
    <div className="card card-hover flex flex-col overflow-hidden">
      <Link to={`/produit/${p.id}`} className="relative block bg-forest-50/60 px-3 pb-3 pt-9" aria-label={`${p.brand} ${p.capacity_kg} kg : voir le produit`}>
        <img
          src={p.image_url || photoFor(Number(p.capacity_kg), p.color)}
          alt={`${p.brand} ${p.capacity_kg} kg`}
          loading="lazy"
          className="mx-auto h-32 w-auto object-contain sm:h-40"
        />
        {out && <span className="badge badge-red absolute left-3 top-3">Rupture</span>}
        {!out && offer.stock <= 5 && <span className="badge badge-orange absolute left-3 top-3">Stock faible</span>}
        {p.is_demo && <span className="badge badge-gray absolute right-3 top-3" title="Donnée de démonstration">DEMO</span>}
      </Link>
      <div className="flex flex-1 flex-col gap-2 p-3 sm:p-3.5">
        <div>
          <p className="font-display text-sm font-bold leading-tight sm:text-base">{p.brand}</p>
          <p className="mt-0.5 text-xs text-muted">{p.capacity_kg} kg · {p.color}</p>
          <p className="mt-1.5 font-display text-lg font-extrabold leading-none text-forest-700 sm:text-xl">{formatXOF(offer.price)}</p>
        </div>
        <Link to={`/depot/${offer.depot_id}`} className="group flex min-w-0 items-center gap-1.5 text-xs text-muted hover:text-forest-700">
          <MapPin size={13} className="shrink-0 text-forest-600" />
          <span className="truncate font-medium">{offer.depot?.name}</span>
        </Link>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
          {distKm != null && <span>{distKm < 1 ? `${Math.round(distKm * 1000)} m` : `${distKm.toFixed(1).replace('.', ',')} km`}</span>}
          {offer.delivery_available && <span className="inline-flex items-center gap-1 text-forest-600"><Truck size={12} /> Livraison</span>}
          <span className="inline-flex items-center gap-1"><Clock size={12} /> {timeAgo(offer.updated_at)}</span>
        </div>
        <div className="mt-auto flex gap-2 pt-1.5">
          <button
            onClick={() => onAdd?.(offer)}
            disabled={out || adding}
            className={cx('btn flex-1 !px-2', out ? 'btn-ghost' : 'btn-primary')}
          >
            <ShoppingBag size={15} /> {out ? 'Indisponible' : adding ? '…' : 'Ajouter'}
          </button>
          <Link to={`/depot/${offer.depot_id}`} className="btn btn-ghost !px-3" aria-label="Voir le dépôt">
            <Eye size={15} />
          </Link>
        </div>
      </div>
    </div>
  );
}
