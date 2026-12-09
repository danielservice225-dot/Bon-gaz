import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Crosshair, SlidersHorizontal, Map as MapIcon, List, Store, SearchX, ChevronDown } from 'lucide-react';
import { api } from '../lib/api';
import type { Depot, Offer } from '../lib/types';
import { useUserPosition, haversineKm, cx } from '../lib/utils';
import OfferCard from '../components/OfferCard';
import DepotCard from '../components/DepotCard';
import MapView from '../components/MapView';
import { CardsSkeleton, ErrorBox, EmptyState } from '../components/Feedback';
import { useCart } from '../contexts/CartContext';
import { useToast } from '../contexts/ToastContext';

interface Meta { brands: string[]; capacities: number[]; colors: string[]; cities: string[]; communes: string[]; }

export default function Search({ defaultTab = 'offres' }: { defaultTab?: 'offres' | 'depots' }) {
  const [params, setParams] = useSearchParams();
  const [tab, setTab] = useState<'offres' | 'depots'>(params.get('mode') === 'depots' || defaultTab === 'depots' ? 'depots' : 'offres');
  const [view, setView] = useState<'liste' | 'carte'>('liste');
  const [offers, setOffers] = useState<Offer[]>([]);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [depots, setDepots] = useState<Depot[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sort, setSort] = useState(params.get('tri') || 'prix_asc');
  const { pos, request, loading: geoLoading, error: geoError } = useUserPosition();
  const { add } = useCart();
  const { toast } = useToast();
  const [addingId, setAddingId] = useState<number | null>(null);
  const [showFilters, setShowFilters] = useState(false);

  const f = {
    q: params.get('q') || '',
    ville: params.get('ville') || '',
    commune: params.get('commune') || '',
    marque: params.get('marque') || '',
    capacite: params.get('capacite') || '',
    couleur: params.get('couleur') || '',
    prixMax: params.get('prixMax') || '',
    livraison: params.get('livraison') === '1',
    dispo: params.get('dispo') === '1',
  };

  const setFilter = (key: string, value: string | boolean) => {
    const next = new URLSearchParams(params);
    if (value === '' || value === false) next.delete(key);
    else next.set(key, value === true ? '1' : String(value));
    setParams(next, { replace: true });
  };

  useEffect(() => {
    if (params.get('mode')) setTab('depots');
  }, [params.get('mode')]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const qs = new URLSearchParams();
        if (f.q) qs.set('q', f.q);
        if (f.ville) qs.set('city', f.ville);
        if (f.marque) qs.set('brand', f.marque);
        if (f.capacite) qs.set('capacity', f.capacite);
        if (f.couleur) qs.set('color', f.couleur);
        if (f.prixMax) qs.set('max_price', f.prixMax);
        if (f.livraison) qs.set('delivery', '1');
        if (f.dispo) qs.set('in_stock', '1');
        const res = await api<{ offers: Offer[]; meta: Meta }>(`/offers?${qs.toString()}`);
        if (cancelled) return;
        setOffers(res.offers || []);
        setMeta(res.meta || null);
        const d = await api<Depot[]>('/depots');
        if (cancelled) return;
        setDepots(d || []);
      } catch (e) {
        if (!cancelled) setError((e as Error).message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => { cancelled = true; };
  }, [params.toString()]); // eslint-disable-line react-hooks/exhaustive-deps

  const dist = (lat: number | null, lng: number | null) => (pos && lat != null && lng != null ? haversineKm(pos, { lat, lng }) : null);

  const sortedOffers = useMemo(() => {
    const list = offers.map((o) => ({
      ...o,
      _dist: o.depot?.location_source === 'device_geolocation' && o.depot.location_accuracy_m != null ? dist(o.depot.lat, o.depot.lng) : null,
    }));
    if (sort === 'prix_asc') list.sort((a, b) => a.price - b.price);
    if (sort === 'prix_desc') list.sort((a, b) => b.price - a.price);
    if (sort === 'distance') list.sort((a, b) => (a._dist ?? 1e9) - (b._dist ?? 1e9));
    return list;
  }, [offers, sort, pos]); // eslint-disable-line react-hooks/exhaustive-deps

  const filteredDepots = useMemo(() => {
    let list = [...depots];
    if (f.ville) list = list.filter((d) => d.city === f.ville);
    if (f.q) {
      const s = f.q.toLowerCase();
      list = list.filter((d) => [d.name, d.commune, d.quartier, d.city].filter(Boolean).join(' ').toLowerCase().includes(s));
    }
    list.forEach((d) => { (d as Depot & { _dist?: number })._dist = d.location_source === 'device_geolocation' && d.location_accuracy_m != null ? dist(d.lat, d.lng) ?? undefined : undefined; });
    if (pos) list.sort((a, b) => ((a as Depot & { _dist?: number })._dist ?? 1e9) - ((b as Depot & { _dist?: number })._dist ?? 1e9));
    return list;
  }, [depots, f.ville, f.q, pos]); // eslint-disable-line react-hooks/exhaustive-deps

  const onAdd = async (offer: Offer) => {
    setAddingId(offer.id);
    add({
      offer_id: offer.id,
      depot_id: offer.depot_id,
      depot_name: offer.depot?.name || 'Dépôt',
      product_id: offer.product_id,
      name: `${offer.product?.brand} ${offer.product?.capacity_kg} kg ${offer.product?.color}`,
      price: offer.price,
      image: offer.product?.image_url || null,
      stock: offer.stock,
    });
    setTimeout(() => { setAddingId(null); toast('Ajouté au panier', 'success'); }, 250);
  };

  const activeFilters = Object.entries({ q: f.q, ville: f.ville, marque: f.marque, capacite: f.capacite, couleur: f.couleur, prixMax: f.prixMax, livraison: f.livraison ? '1' : '', dispo: f.dispo ? '1' : '' }).filter(([, v]) => v).length;

  return (
    <div className="page py-5 sm:py-8">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-extrabold sm:text-3xl">Rechercher du gaz</h1>
          <p className="mt-1 text-sm text-muted">Comparez prix, distance, disponibilité et livraison.</p>
        </div>
        <button onClick={request} className="btn btn-ghost btn-sm" disabled={geoLoading}>
          <Crosshair size={15} className={geoLoading ? 'animate-pulse' : ''} /> {pos ? 'Position détectée' : 'Me localiser'}
        </button>
      </div>

      <div className="seg mb-4 w-full sm:w-auto" role="group" aria-label="Type de résultats">
        <button className="flex-1 sm:flex-none" aria-pressed={tab === 'offres'} onClick={() => setTab('offres')}>Offres de gaz</button>
        <button className="flex-1 sm:flex-none" aria-pressed={tab === 'depots'} onClick={() => setTab('depots')}>Dépôts</button>
      </div>

      {geoError && <p className="mb-3 rounded-xl bg-flame-50 px-4 py-2 text-sm text-flame-700">{geoError}</p>}

      {/* Filtres : repliés sur mobile, toujours visibles sur grand écran */}
      <div className="card mb-5 p-3 sm:p-4">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setShowFilters((v) => !v)}
            aria-expanded={showFilters}
            aria-controls="search-filters"
            className="flex min-h-10 flex-1 items-center gap-2 text-left text-sm font-bold lg:pointer-events-none"
          >
            <SlidersHorizontal size={16} className="text-forest-600" />
            Filtres {activeFilters > 0 && <span className="badge badge-green">{activeFilters}</span>}
            <ChevronDown size={16} className={cx('ml-auto text-muted transition-transform lg:hidden', showFilters && 'rotate-180')} />
          </button>
          {activeFilters > 0 && <button onClick={() => setParams(new URLSearchParams(), { replace: true })} className="shrink-0 text-sm font-semibold text-flame-600 hover:underline">Réinitialiser</button>}
        </div>
        <div id="search-filters" className={cx('mt-3 gap-3 sm:grid-cols-2 lg:grid lg:grid-cols-4', showFilters ? 'grid' : 'hidden')}>
          <input className="input" aria-label="Mot-clé" placeholder="Marque, quartier, dépôt…" value={f.q} onChange={(e) => setFilter('q', e.target.value)} />
          <select className="input" aria-label="Ville" value={f.ville} onChange={(e) => setFilter('ville', e.target.value)}>
            <option value="">Toutes les villes</option>
            {(meta?.cities || []).map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          {tab === 'offres' ? (
            <>
              <select className="input" aria-label="Marque" value={f.marque} onChange={(e) => setFilter('marque', e.target.value)}>
                <option value="">Toutes les marques</option>
                {(meta?.brands || []).map((b) => <option key={b} value={b}>{b}</option>)}
              </select>
              <select className="input" aria-label="Capacité" value={f.capacite} onChange={(e) => setFilter('capacite', e.target.value)}>
                <option value="">Toutes les capacités</option>
                {(meta?.capacities || []).map((c) => <option key={c} value={c}>{c} kg</option>)}
              </select>
              <select className="input" aria-label="Couleur" value={f.couleur} onChange={(e) => setFilter('couleur', e.target.value)}>
                <option value="">Toutes les couleurs</option>
                {(meta?.colors || []).map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              <input className="input" aria-label="Prix maximum en FCFA" type="number" inputMode="numeric" min={0} placeholder="Prix max (FCFA)" value={f.prixMax} onChange={(e) => setFilter('prixMax', e.target.value)} />
              <label className="flex min-h-11 items-center gap-2.5 text-sm font-medium"><input type="checkbox" className="h-5 w-5 accent-[#0B5D3B]" checked={f.livraison} onChange={(e) => setFilter('livraison', e.target.checked)} /> Livraison possible</label>
              <label className="flex min-h-11 items-center gap-2.5 text-sm font-medium"><input type="checkbox" className="h-5 w-5 accent-[#0B5D3B]" checked={f.dispo} onChange={(e) => setFilter('dispo', e.target.checked)} /> En stock seulement</label>
            </>
          ) : (
            <select className="input" aria-label="Commune" value={f.commune} onChange={(e) => setFilter('commune', e.target.value)}>
              <option value="">Toutes les communes</option>
              {(meta?.communes || []).map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          )}
        </div>
      </div>

      {error && <ErrorBox message={error} onRetry={() => setParams(new URLSearchParams(params), { replace: true })} />}

      {/* Résultats offres */}
      {tab === 'offres' && (
        <>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
            <p className="text-sm text-muted"><strong className="text-ink">{sortedOffers.length}</strong> {sortedOffers.length > 1 ? 'offres trouvées' : 'offre trouvée'}</p>
            <div className="flex items-center gap-2">
              <select className="input w-auto max-w-[170px] py-2 text-sm" aria-label="Trier par" value={sort} onChange={(e) => setSort(e.target.value)}>
                <option value="prix_asc">Prix croissant</option>
                <option value="prix_desc">Prix décroissant</option>
                <option value="distance">Plus proche</option>
              </select>
              <div className="seg" role="group" aria-label="Affichage">
                <button aria-pressed={view === 'liste'} onClick={() => setView('liste')} className="inline-flex items-center gap-1.5"><List size={16} /> Liste</button>
                <button aria-pressed={view === 'carte'} onClick={() => setView('carte')} className="inline-flex items-center gap-1.5"><MapIcon size={16} /> Carte</button>
              </div>
            </div>
          </div>

          {loading ? <CardsSkeleton n={8} /> : sortedOffers.length === 0 ? (
            <EmptyState icon={<SearchX size={34} />} title="Aucune offre ne correspond" hint="Essayez d'élargir vos critères : changez de ville, retirez un filtre ou augmentez le prix maximum." />
          ) : view === 'carte' ? (
            <MapView
              height={460}
              markers={sortedOffers.filter((o) => o.depot?.location_source === 'device_geolocation' && o.depot.location_accuracy_m != null && o.depot.lat != null && o.depot.lng != null).map((o) => ({
                lat: o.depot!.lat!, lng: o.depot!.lng!,
                color: o.stock > 0 ? '#0B5D3B' : '#B42318',
                label: `${o.depot!.name} — ${o.product?.brand} ${o.product?.capacity_kg} kg : ${o.price} FCFA`,
              }))}
              center={pos ? [pos.lat, pos.lng] : undefined}
            />
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4">
              {sortedOffers.map((o) => (
                <OfferCard key={o.id} offer={o} distKm={o._dist ?? null} onAdd={onAdd} adding={addingId === o.id} />
              ))}
            </div>
          )}
        </>
      )}

      {/* Résultats dépôts */}
      {tab === 'depots' && (
        <>
          <div className="mb-4 flex items-center justify-between">
            <p className="text-sm text-muted"><strong className="text-ink">{filteredDepots.length}</strong> {filteredDepots.length > 1 ? 'dépôts trouvés' : 'dépôt trouvé'}</p>
            <div className="seg" role="group" aria-label="Affichage">
                <button aria-pressed={view === 'liste'} onClick={() => setView('liste')} className="inline-flex items-center gap-1.5"><List size={16} /> Liste</button>
                <button aria-pressed={view === 'carte'} onClick={() => setView('carte')} className="inline-flex items-center gap-1.5"><MapIcon size={16} /> Carte</button>
              </div>
          </div>
          {loading ? <CardsSkeleton n={4} /> : filteredDepots.length === 0 ? (
            <EmptyState icon={<Store size={34} />} title="Aucun dépôt trouvé" hint="Aucun dépôt ne correspond à votre recherche dans cette zone." />
          ) : view === 'carte' ? (
            <MapView
              height={460}
              markers={filteredDepots.filter((d) => d.is_verified && !d.is_demo && d.location_source === 'device_geolocation' && d.location_accuracy_m != null && d.lat != null && d.lng != null).map((d) => ({ lat: d.lat!, lng: d.lng!, color: d.is_verified ? '#0B5D3B' : '#E9720F', label: `${d.name} · GPS ±${Math.round(d.location_accuracy_m!)} m` }))}
              center={pos ? [pos.lat, pos.lng] : undefined}
            />
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {filteredDepots.map((d) => <DepotCard key={d.id} depot={d} distKm={(d as Depot & { _dist?: number })._dist ?? null} />)}
            </div>
          )}
        </>
      )}
    </div>
  );
}
