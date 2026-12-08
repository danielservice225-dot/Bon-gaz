import { Link } from 'react-router-dom';
import { MapPin, Clock, BadgeCheck, ChevronRight } from 'lucide-react';
import type { Depot } from '../lib/types';
import { cx } from '../lib/utils';
import Stars from './Stars';

export default function DepotCard({ depot, distKm }: { depot: Depot; distKm?: number | null }) {
  return (
    <Link to={`/depot/${depot.id}`} className="card card-hover flex items-center gap-3 p-3 sm:gap-4 sm:p-4">
      <img
        src={depot.photo_url || `${import.meta.env.BASE_URL}images/image2.png`}
        alt={depot.name}
        loading="lazy"
        className="h-16 w-16 shrink-0 rounded-xl bg-forest-50 object-cover sm:h-20 sm:w-20"
      />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <p className="truncate font-display text-sm font-bold">{depot.name}</p>
          {depot.is_verified && <BadgeCheck size={15} className="shrink-0 text-forest-600" />}
          {depot.is_demo && <span className="badge badge-gray shrink-0">DEMO</span>}
        </div>
        <p className="mt-0.5 flex items-start gap-1 text-xs text-muted">
          <MapPin size={13} className="mt-0.5 shrink-0" />
          <span className="min-w-0">
            {[depot.commune, depot.quartier, depot.city].filter(Boolean).join(', ')}
            {distKm != null && <span className="ml-1 whitespace-nowrap font-semibold text-forest-700">· {distKm < 1 ? `${Math.round(distKm * 1000)} m` : `${distKm.toFixed(1).replace('.', ',')} km`}</span>}
          </span>
        </p>
        {depot.opening_hours && (
          <p className="mt-0.5 flex items-start gap-1 text-xs text-muted"><Clock size={13} className="mt-0.5 shrink-0" /> <span className="min-w-0">{depot.opening_hours}</span></p>
        )}
        <Stars value={depot.rating ? Number(depot.rating) : 0} count={depot.rating_count} className="mt-1" />
      </div>
      <ChevronRight size={18} className={cx('shrink-0 text-muted')} />
    </Link>
  );
}
