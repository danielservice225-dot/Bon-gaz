import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ChevronLeft, MapPin, Truck, Clock, ShoppingBag, SearchX } from 'lucide-react';
import { api } from '../lib/api';
import type { Depot, Offer, Product } from '../lib/types';
import { useUserPosition, haversineKm, photoFor, timeAgo, formatXOF } from '../lib/utils';
import MapView from '../components/MapView';
import Stars from '../components/Stars';
import { FullLoader, ErrorBox, EmptyState } from '../components/Feedback';
import { useCart } from '../contexts/CartContext';
import { useToast } from '../contexts/ToastContext';

export default function ProductDetail() {
  const { id } = useParams();
  const [offers, setOffers] = useState<Offer[]>([]);
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { pos } = useUserPosition();
  const { add } = useCart();
  const { toast } = useToast();

  const load = async () => {
    setLoading(true);
    try {
      const res = await api<{ offers: Offer[] }>(`/offers?product_id=${id}`);
      const list = res.offers || [];
      setOffers(list);
      if (list[0]?.product) setProduct(list[0].product);
      else {
        const cat = await api<Product[]>('/catalog');
        setProduct(cat.find((p) => String(p.id) === id) || null);
      }
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  const sorted = useMemo(() => {
    const list = offers.map((o) => ({ ...o, _dist: o.depot && pos && o.depot.location_source === 'device_geolocation' && o.depot.lat != null && o.depot.lng != null ? haversineKm(pos, { lat: o.depot.lat, lng: o.depot.lng }) : null }));
    if (pos) list.sort((a, b) => (a._dist ?? 1e9) - (b._dist ?? 1e9));
    else list.sort((a, b) => a.price - b.price);
    return list;
  }, [offers, pos]);

  const prices = offers.filter((o) => o.stock > 0).map((o) => o.price);
  const minPrice = prices.length ? Math.min(...prices) : null;
  const maxPrice = prices.length ? Math.max(...prices) : null;

  const onAdd = (o: Offer) => {
    add({
      offer_id: o.id,
      depot_id: o.depot_id,
      depot_name: o.depot?.name || 'Dépôt',
      product_id: o.product_id,
      name: `${o.product?.brand} ${o.product?.capacity_kg} kg ${o.product?.color}`,
      price: o.price,
      image: o.product?.image_url || null,
      stock: o.stock,
    });
    toast('Ajouté au panier', 'success');
  };

  if (loading) return <FullLoader label="Chargement du produit…" />;
  if (error) return <div className="mx-auto max-w-3xl px-4 py-10"><ErrorBox message={error} onRetry={load} /></div>;

  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      <Link to="/recherche" className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-forest-700"><ChevronLeft size={16} /> Retour aux offres</Link>

      <section className="grid min-w-0 gap-5 overflow-hidden rounded-[1.75rem] border border-white/80 bg-white/75 p-4 shadow-[0_12px_40px_rgba(7,58,37,0.08)] backdrop-blur-xl sm:gap-7 sm:p-7 md:grid-cols-[minmax(250px,340px)_minmax(0,1fr)]">
        <div className="relative flex min-h-64 min-w-0 items-center justify-center overflow-hidden rounded-[1.35rem] bg-gradient-to-br from-[#eff8f1] via-white to-[#e5f2e9] p-6 sm:min-h-80">
          <img src={product?.image_url || photoFor(Number(product?.capacity_kg || 0), product?.color || '')} alt={product?.brand} className="relative max-h-64 max-w-full object-contain drop-shadow-[0_14px_18px_rgba(7,58,37,0.13)] transition-transform duration-500 hover:scale-105 sm:max-h-72" />
        </div>
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-2xl font-extrabold">{product?.brand}</h1>
          </div>
          <p className="mt-1 text-lg text-muted">{product?.capacity_kg} kg · couleur {product?.color}</p>
          {product?.description && <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted">{product.description}</p>}
          <div className="mt-4 rounded-2xl border border-leaf-100 bg-leaf-50/75 px-4 py-3.5">
            {minPrice != null ? (
              <p className="text-sm">Prix constatés : <strong className="font-display text-lg text-forest-700">{formatXOF(minPrice)}{minPrice !== maxPrice ? ` – ${formatXOF(maxPrice)}` : ''}</strong> selon le dépôt.</p>
            ) : (
              <p className="text-sm text-flame-700">Aucune offre en stock actuellement pour ce produit.</p>
            )}
          </div>
        </div>
      </section>

      <h2 className="mb-4 mt-8 font-display text-xl font-bold tracking-tight sm:text-2xl">Offres dans les dépôts ({sorted.length})</h2>
      {sorted.length === 0 ? (
        <EmptyState icon={<SearchX size={32} />} title="Aucune offre" hint="Ce produit n'est proposé par aucun dépôt pour le moment." />
      ) : (
        <div className="grid min-w-0 gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(300px,380px)]">
          <div className="space-y-3">
            {sorted.map((o) => {
              const out = o.stock <= 0;
              return (
                <div key={o.id} className="flex min-w-0 flex-col gap-3 rounded-2xl border border-white/80 bg-white/75 p-4 shadow-[0_6px_24px_rgba(7,58,37,0.06)] backdrop-blur-xl transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg sm:flex-row sm:items-center">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link to={`/depot/${o.depot_id}`} className="font-display font-bold hover:text-forest-700">{o.depot?.name}</Link>
                      {o.depot?.is_verified && <span className="badge badge-green">Vérifié</span>}
                      <Stars value={o.depot?.rating ? Number(o.depot.rating) : 0} count={o.depot?.rating_count} />
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
                      <span className="flex items-center gap-1"><MapPin size={12} /> {[o.depot?.commune, o.depot?.quartier, o.depot?.city].filter(Boolean).join(', ')}{o._dist != null && <strong className="text-forest-700"> · {o._dist < 1 ? `${Math.round(o._dist * 1000)} m` : `${o._dist.toFixed(1).replace('.', ',')} km`}</strong>}</span>
                      {o.delivery_available && <span className="flex items-center gap-1 text-forest-600"><Truck size={12} /> Livraison</span>}
                      <span className="flex items-center gap-1"><Clock size={12} /> maj {timeAgo(o.updated_at)}</span>
                      <span className={out ? 'font-semibold text-[#B42318]' : 'font-semibold text-forest-700'}>{out ? 'Rupture de stock' : `${o.stock} en stock`}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <p className="font-display text-xl font-extrabold text-forest-700">{formatXOF(o.price)}</p>
                    <button onClick={() => onAdd(o)} disabled={out} className={out ? 'btn btn-ghost btn-sm' : 'btn btn-primary btn-sm'}>
                      <ShoppingBag size={15} /> {out ? 'Indisponible' : 'Ajouter'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
          <div>
            <MapView
              height={380}
              markers={sorted.filter((o) => o.depot?.location_source === 'device_geolocation' && o.depot.lat != null && o.depot.lng != null && o.depot.location_accuracy_m != null).map((o) => ({ lat: o.depot!.lat!, lng: o.depot!.lng!, color: o.stock > 0 ? '#0B5D3B' : '#B42318', label: `${o.depot!.name} · GPS ±${Math.round(o.depot!.location_accuracy_m!)} m — ${formatXOF(o.price)}` }))}
              center={pos ? [pos.lat, pos.lng] : undefined}
            />
            <p className="mt-2 text-xs text-muted">Carte © Contributeurs OpenStreetMap (MapLibre).</p>
          </div>
        </div>
      )}
    </main>
  );
}
