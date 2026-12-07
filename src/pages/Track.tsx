import { useEffect, useState, useCallback } from 'react';
import { useParams, useSearchParams, Link } from 'react-router-dom';
import { Search as SearchIcon, MapPin, Clock, RefreshCw, PackageCheck, Warehouse, Truck } from 'lucide-react';
import { api } from '../lib/api';
import type { DeliveryEvent } from '../lib/types';
import { ORDER_FLOW, ORDER_STATUS_META, DELIVERY_STEPS, DELIVERY_STATUS_META, formatXOF, dateFr, timeAgo, cx } from '../lib/utils';
import MapView from '../components/MapView';
import StatusBadge from '../components/StatusBadge';
import { Spinner, ErrorBox, EmptyState } from '../components/Feedback';

interface TrackData {
  order: { ref: string; status: string; created_at: string; updated_at: string; total: number; subtotal: number; delivery_fee: number; delivery_type: string; city: string; commune: string | null; payment_status: string };
  items: { name: string; quantity: number; unit_price: number }[];
  depot: { name: string; city: string; commune: string | null; phone: string | null; lat: number; lng: number; opening_hours: string | null } | null;
  delivery: { ref: string; status: string; origin_name: string; origin_lat: number | null; origin_lng: number | null; dest_name: string; dest_lat: number | null; dest_lng: number | null; current_lat: number | null; current_lng: number | null; eta_minutes: number | null; events: DeliveryEvent[]; updated_at: string } | null;
  last_gps: { lat: number; lng: number; recorded_at: string; speed: number | null } | null;
}

export default function Track() {
  const { ref: refParam } = useParams();
  const [params] = useSearchParams();
  const [ref, setRef] = useState(refParam || params.get('ref') || '');
  const [data, setData] = useState<TrackData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (r: string) => {
    if (!r.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api<TrackData>(`/track?ref=${encodeURIComponent(r.trim().toUpperCase())}`, { auth: false });
      setData(res);
    } catch (e) {
      setData(null);
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (refParam) load(refParam);
  }, [refParam, load]);

  useEffect(() => {
    if (!refParam) return;
    const t = setInterval(() => load(refParam), 8000);
    return () => clearInterval(t);
  }, [refParam, load]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    load(ref);
  };

  if (!refParam && !data) {
    return (
      <div className="mx-auto max-w-lg px-4 py-12">
        <div className="card p-6">
          <span className="mb-3 inline-flex rounded-xl bg-forest-50 p-3 text-forest-700"><PackageCheck size={26} /></span>
          <h1 className="font-display text-2xl font-extrabold">Suivre ma commande</h1>
          <p className="mt-1 text-sm text-muted">Entrez la référence reçue à la commande (ex : CMD-DEMO-7D41).</p>
          <form onSubmit={submit} className="mt-4 flex gap-2">
            <input className="input flex-1" placeholder="CMD-…" value={ref} onChange={(e) => setRef(e.target.value)} />
            <button className="btn btn-primary" disabled={loading}><SearchIcon size={17} /> Suivre</button>
          </form>
          {error && <p className="mt-3 rounded-xl bg-danger-soft px-4 py-2.5 text-sm text-[#B42318]">{error}</p>}
          <p className="mt-4 text-xs text-muted">Astuce de démonstration : essayez la référence <button onClick={() => { setRef('CMD-DEMO-7D41'); load('CMD-DEMO-7D41'); }} className="font-bold text-forest-700 underline">CMD-DEMO-7D41</button> (commande en livraison, données DEMO).</p>
        </div>
      </div>
    );
  }

  if (loading && !data) return <div className="flex justify-center py-20"><Spinner size={32} /></div>;
  if (error && !data) return <div className="mx-auto max-w-lg px-4 py-12"><ErrorBox message={error} onRetry={() => load(ref)} /></div>;
  if (!data) return null;

  const { order, delivery, depot, last_gps, items } = data;
  const orderIdx = ORDER_FLOW.indexOf(order.status as (typeof ORDER_FLOW)[number]);
  const delivIdx = delivery ? DELIVERY_STEPS.indexOf(delivery.status as (typeof DELIVERY_STEPS)[number]) : -1;

  return (
    <div className="mx-auto max-w-5xl px-4 py-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold">Suivi {order.ref}</h1>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
            <span><StatusBadge status={order.status} kind="order" /></span>
            <span className="flex items-center gap-1"><Clock size={13} /> maj {timeAgo(order.updated_at)}</span>
            <span>{order.delivery_type === 'domicile' ? 'Livraison à domicile' : 'Retrait au dépôt'}</span>
            <span className="font-semibold text-ink">{formatXOF(order.total)}</span>
          </p>
        </div>
        <Link to="/suivi" className="btn btn-ghost btn-sm">Autre référence</Link>
      </div>

      {/* Étapes commande */}
      <div className="card mt-5 p-5">
        <p className="mb-4 text-sm font-bold">Progression de la commande</p>
        <div className="flex flex-col gap-0 sm:flex-row">
          {ORDER_FLOW.map((s, i) => (
            <div key={s} className="flex flex-1 items-start gap-2 pb-2 sm:flex-col sm:items-center sm:pb-0">
              <span className={cx('flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold',
                i < orderIdx ? 'bg-leaf-500 text-white' : i === orderIdx ? 'bg-forest-700 text-white ring-4 ring-leaf-100' : order.status === 'annulee' ? 'bg-line text-muted' : 'bg-line text-muted')}>
                {i + 1}
              </span>
              <span className={cx('text-xs font-semibold', i <= orderIdx ? 'text-forest-800' : 'text-muted')}>{ORDER_STATUS_META[s].label}</span>
              {i < ORDER_FLOW.length - 1 && <span className={cx('hidden h-0.5 flex-1 sm:block', i < orderIdx ? 'bg-leaf-500' : 'bg-line')} />}
            </div>
          ))}
        </div>
        {order.status === 'annulee' && <p className="mt-3 rounded-xl bg-danger-soft px-4 py-2.5 text-sm text-[#B42318]">Cette commande a été annulée. Le stock a été restitué au dépôt.</p>}
      </div>

      {delivery && (
        <div className="mt-5 grid gap-5 lg:grid-cols-[1fr_1fr]">
          <div className="card p-5">
            <p className="mb-4 text-sm font-bold">Transport — {delivery.ref} <StatusBadge status={delivery.status} kind="delivery" className="ml-2" /></p>
            <div className="space-y-3">
              {DELIVERY_STEPS.map((s, i) => {
                const ev = delivery.events?.find((e) => e.status === s);
                const reached = delivIdx >= i;
                return (
                  <div key={s} className="flex items-start gap-3">
                    <span className={cx('mt-1 h-2.5 w-2.5 shrink-0 rounded-full', ev ? 'bg-leaf-500' : reached ? 'bg-forest-400' : 'bg-line')} />
                    <div className="flex-1 border-b border-line/70 pb-2">
                      <p className={cx('text-sm font-semibold', !reached && 'text-muted')}>{DELIVERY_STATUS_META[s].label}</p>
                      {ev && <p className="text-xs text-muted">{dateFr(ev.at, true)}{ev.note ? ` — ${ev.note}` : ''}</p>}
                    </div>
                  </div>
                );
              })}
            </div>
            {delivery.eta_minutes != null && !['reception_confirmee'].includes(delivery.status) && (
              <p className="mt-3 rounded-xl bg-leaf-50 px-4 py-2.5 text-sm text-forest-800">Arrivée estimée : ~{delivery.eta_minutes} min (estimation indicative).</p>
            )}
          </div>
          <div>
            <MapView
              height={340}
              markers={[
                ...(delivery.origin_lat && delivery.origin_lng ? [{ lat: delivery.origin_lat, lng: delivery.origin_lng, color: '#0B5D3B', label: `Départ : ${delivery.origin_name}` }] : []),
                ...(delivery.dest_lat && delivery.dest_lng ? [{ lat: delivery.dest_lat, lng: delivery.dest_lng, color: '#E9720F', label: `Destination : ${delivery.dest_name}` }] : []),
                ...(last_gps ? [{ lat: last_gps.lat, lng: last_gps.lng, color: '#2C6FB5', label: `Position du camion (${timeAgo(last_gps.recorded_at)})` }] : delivery.current_lat != null && delivery.current_lng != null ? [{ lat: delivery.current_lat, lng: delivery.current_lng, color: '#2C6FB5', label: 'Dernière position transmise' }] : []),
              ]}
              center={last_gps ? [last_gps.lat, last_gps.lng] : delivery.current_lat != null && delivery.current_lng != null ? [delivery.current_lat, delivery.current_lng] : undefined}
              zoom={13}
            />
            <p className="mt-2 flex items-start gap-1.5 text-xs text-muted">
              <Truck size={13} className="mt-0.5 shrink-0" />
              {last_gps
                ? `Position GPS réelle transmise par l'appareil du chauffeur autorisé, ${timeAgo(last_gps.recorded_at)}${last_gps.speed != null ? ` · vitesse ${Math.round(last_gps.speed * 3.6)} km/h` : ''}.`
                : 'Aucune position GPS transmise pour le moment par le chauffeur. Aucune position simulée n\'est affichée.'}
              · Carte © OpenStreetMap (MapLibre).
            </p>
          </div>
        </div>
      )}

      <div className="mt-5 grid gap-5 md:grid-cols-2">
        <div className="card p-5">
          <p className="mb-3 text-sm font-bold"><Warehouse size={15} className="mr-1.5 inline text-forest-600" /> Dépôt</p>
          {depot ? (
            <div className="space-y-1.5 text-sm text-muted">
              <p className="font-semibold text-ink">{depot.name}</p>
              <p className="flex items-center gap-1.5"><MapPin size={14} /> {[depot.commune, depot.city].filter(Boolean).join(', ')}</p>
              {depot.opening_hours && <p>{depot.opening_hours}</p>}
              {depot.phone && <p><a className="font-semibold text-forest-700" href={`tel:${depot.phone}`}>{depot.phone}</a></p>}
            </div>
          ) : <p className="text-sm text-muted">—</p>}
        </div>
        <div className="card p-5">
          <p className="mb-3 text-sm font-bold">Contenu</p>
          <ul className="space-y-1.5 text-sm">
            {items.map((i, idx) => (
              <li key={idx} className="flex justify-between"><span className="text-muted">{i.quantity} × {i.name}</span><span className="font-semibold">{formatXOF(i.quantity * i.unit_price)}</span></li>
            ))}
            <li className="flex justify-between border-t border-line pt-1.5"><span className="text-muted">Frais de livraison</span><span className="font-semibold">{order.delivery_fee ? formatXOF(order.delivery_fee) : 'Gratuit'}</span></li>
            <li className="flex justify-between text-base"><span className="font-bold">Total</span><span className="font-display font-extrabold text-forest-700">{formatXOF(order.total)}</span></li>
          </ul>
        </div>
      </div>

      <p className="mt-4 flex items-center gap-1.5 text-xs text-muted"><RefreshCw size={12} /> Actualisation automatique toutes les 8 secondes · Commande créée le {dateFr(order.created_at, true)}.</p>
    </div>
  );
}
