import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { MapPin, Clock, Phone, BadgeCheck, AlertTriangle, ShoppingBag, ChevronLeft } from 'lucide-react';
import { api } from '../lib/api';
import type { Depot, Offer } from '../lib/types';
import { useUserPosition, haversineKm, distLabel } from '../lib/utils';
import OfferCard from '../components/OfferCard';
import MapView from '../components/MapView';
import Stars from '../components/Stars';
import { FullLoader, ErrorBox, EmptyState } from '../components/Feedback';
import { useCart } from '../contexts/CartContext';
import { useToast } from '../contexts/ToastContext';

export default function DepotDetail() {
  const { id } = useParams();
  const [depot, setDepot] = useState<Depot | null>(null);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { pos } = useUserPosition();
  const { add } = useCart();
  const { toast } = useToast();

  const load = async () => {
    setLoading(true);
    try {
      const res = await api<{ depot: Depot; offers: Offer[] }>(`/depots?id=${id}`);
      setDepot(res.depot);
      setOffers(res.offers || []);
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { if (id) load(); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  const onAdd = (offer: Offer) => {
    add({
      offer_id: offer.id,
      depot_id: offer.depot_id,
      depot_name: depot?.name || 'Dépôt',
      product_id: offer.product_id,
      name: `${offer.product?.brand} ${offer.product?.capacity_kg} kg ${offer.product?.color}`,
      price: offer.price,
      image: offer.product?.image_url || null,
      stock: offer.stock,
    });
    toast('Ajouté au panier', 'success');
  };

  if (loading) return <FullLoader label="Chargement du dépôt…" />;
  if (error || !depot) return <div className="mx-auto max-w-3xl px-4 py-10"><ErrorBox message={error || 'Dépôt introuvable.'} onRetry={load} /></div>;

  const dist = pos && depot.location_source === 'device_geolocation' && depot.lat != null && depot.lng != null ? haversineKm(pos, { lat: depot.lat, lng: depot.lng }) : null;
  const inStock = offers.filter((o) => o.stock > 0).length;

  return (
    <div className="mx-auto max-w-7xl px-4 py-6">
      <Link to="/depots" className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-forest-700"><ChevronLeft size={16} /> Tous les dépôts</Link>

      <div className="card overflow-hidden">
        <div className="grid md:grid-cols-2">
          <img src={depot.photo_url || `${import.meta.env.BASE_URL}images/image2.png`} alt={depot.name} className="h-56 w-full object-cover md:h-full" />
          <div className="p-5 sm:p-6">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-2xl font-extrabold">{depot.name}</h1>
              {depot.is_verified && <span className="badge badge-green"><BadgeCheck size={12} /> Vérifié</span>}
            </div>
            <Stars value={depot.rating ? Number(depot.rating) : 0} count={depot.rating_count} className="mt-2" />
            <div className="mt-4 space-y-2 text-sm text-muted">
              <p className="flex items-start gap-2"><MapPin size={16} className="mt-0.5 shrink-0 text-forest-600" /> {[depot.address, depot.quartier, depot.commune, depot.city].filter(Boolean).join(', ')}{dist != null && <strong className="text-forest-700"> · {distLabel(dist)}</strong>}</p>
              {depot.opening_hours && <p className="flex items-center gap-2"><Clock size={16} className="shrink-0 text-forest-600" /> {depot.opening_hours}</p>}
              {depot.phone && <p className="flex items-center gap-2"><Phone size={16} className="shrink-0 text-forest-600" /> <a className="font-semibold text-ink hover:text-forest-700" href={`tel:${depot.phone}`}>{depot.phone}</a></p>}
            </div>
            {depot.description && <p className="mt-4 text-sm leading-relaxed text-muted">{depot.description}</p>}
            {!depot.is_verified && (
              <p className="mt-4 flex items-start gap-2 rounded-xl bg-flame-50 px-3.5 py-2.5 text-sm text-flame-700"><AlertTriangle size={16} className="mt-0.5 shrink-0" /> Dépôt en cours de vérification par l'équipe BON GAZ.</p>
            )}
            <p className="mt-4 text-xs text-muted">{inStock} produit(s) disponible(s) sur {offers.length} référencé(s).</p>
          </div>
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_400px]">
        <div>
          <h2 className="mb-4 font-display text-xl font-bold">Catalogue du dépôt</h2>
          {offers.length === 0 ? (
            <EmptyState title="Catalogue vide" hint="Ce dépôt n'a pas encore publié ses produits." />
          ) : (
            <div className="grid grid-cols-2 gap-4 xl:grid-cols-3">
              {offers.map((o) => (
                <OfferCard key={o.id} offer={o} distKm={null} onAdd={onAdd} />
              ))}
            </div>
          )}
        </div>
        <div>
          <h2 className="mb-4 font-display text-xl font-bold">Localisation</h2>
          {depot.is_verified && !depot.is_demo && depot.lat != null && depot.lng != null && depot.location_source === 'device_geolocation' && depot.location_accuracy_m != null ? (
            <>
              <MapView
                height={340}
                markers={[
                  { lat: depot.lat, lng: depot.lng, color: '#0B5D3B', label: `${depot.name} · GPS ±${Math.round(depot.location_accuracy_m)} m` },
                  ...(pos ? [{ lat: pos.lat, lng: pos.lng, color: '#E9720F', label: 'Votre position GPS' }] : []),
                ]}
                center={[depot.lat, depot.lng]}
                zoom={14}
              />
              <p className="mt-2 text-xs text-muted">Position fournie par l’appareil du dépôt · précision annoncée ±{Math.round(depot.location_accuracy_m)} m · relevée le {depot.location_captured_at ? new Date(depot.location_captured_at).toLocaleDateString('fr-FR') : 'date inconnue'}.</p>
            </>
          ) : (
            <div className="rounded-xl border border-dashed border-line bg-mist p-5 text-sm text-muted">
              Aucune position GPS réelle n’a encore été enregistrée pour ce dépôt. Son adresse reste disponible, mais aucune épingle n’est affichée.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
