import { useEffect, useMemo, useState } from 'react';
import type { LucideIcon } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { Camera, Search as SearchIcon, Crosshair, Truck, ShieldCheck, MapPin, BadgeCheck, Package, LineChart, Wallet, Route, Store, Building2, ArrowRight, ShoppingBag } from 'lucide-react';
import { api } from '../lib/api';
import type { Depot, Offer } from '../lib/types';
import { useUserPosition, haversineKm, distLabel } from '../lib/utils';
import OfferCard from '../components/OfferCard';
import DepotCard from '../components/DepotCard';
import { CardsSkeleton, ErrorBox } from '../components/Feedback';
import { useCart } from '../contexts/CartContext';
import { useToast } from '../contexts/ToastContext';

const HOW_STEPS: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: SearchIcon, title: 'Comparez', text: 'Cherchez par ville, quartier, marque, capacité ou prix, avec la carte des dépôts.' },
  { icon: ShoppingBag, title: 'Commandez', text: 'Ajoutez vos bouteilles au panier et validez : le dépôt confirme et prépare.' },
  { icon: Wallet, title: 'Payez', text: 'Orange Money, MTN MoMo, Moov Money, Wave ou à la livraison (paiements en cours de configuration).' },
  { icon: Route, title: 'Suivez', text: 'Suivez la livraison en direct grâce à la position GPS du chauffeur.' },
];

export default function Home() {
  const [offers, setOffers] = useState<Offer[]>([]);
  const [depots, setDepots] = useState<Depot[]>([]);
  const [cities, setCities] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [ville, setVille] = useState('');
  const [quartier, setQuartier] = useState('');
  const { pos, request, loading: geoLoading } = useUserPosition();
  const navigate = useNavigate();
  const { add } = useCart();
  const { toast } = useToast();

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [offersRes, depotsRes] = await Promise.all([api<{ offers: Offer[]; meta: { cities: string[] } }>('/offers'), api<Depot[]>('/depots')]);
      setOffers(offersRes.offers || []);
      setCities(offersRes.meta?.cities || []);
      setDepots(depotsRes || []);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const popular = useMemo(() => {
    const best = new Map<number, Offer>();
    offers.forEach((o) => {
      const cur = best.get(o.product_id);
      if (!cur || o.price < cur.price) best.set(o.product_id, o);
    });
    return [...best.values()].sort((a, b) => a.price - b.price).slice(0, 8);
  }, [offers]);

  const nearDepots = useMemo(() => {
    const list = [...depots];
    if (pos) list.sort((a, b) => haversineKm(pos, a) - haversineKm(pos, b));
    return list.slice(0, 4);
  }, [depots, pos]);

  const dist = (d: Depot) => (pos ? haversineKm(pos, d) : null);

  const search = () => {
    const params = new URLSearchParams();
    if (ville) params.set('ville', ville);
    if (quartier) params.set('q', quartier);
    navigate(`/recherche?${params.toString()}`);
  };

  const onAdd = (offer: Offer) => {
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
    toast('Ajouté au panier', 'success');
  };

  return (
    <div>
      {/* ===== HERO BON GAZ : composition publicitaire responsive ===== */}
      <section className="bon-hero relative isolate overflow-hidden bg-forest-950 text-white">
        <div className="bon-hero-photo absolute inset-0 -z-20">
          <img
            src="https://cdn.bestsuppliers.com/seo_products_img/bd19012098196jldy/708a55dded4736e89bfe3c927bd7d6f3.png%21/rotate/180"
            alt="Bouteilles de gaz butane bleues BON GAZ"
            className="h-full w-full object-cover object-[68%_center]"
            loading="eager"
            fetchPriority="high"
            referrerPolicy="no-referrer"
          />
        </div>
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#032619] via-[#032619]/90 to-[#032619]/25" />
        <div className="page relative py-8 sm:py-12 lg:py-16">
          <div className="bon-hero-copy max-w-xl">
            <span className="mb-4 inline-flex items-center rounded-full border border-orange-200/40 bg-orange-100 px-3 py-1.5 text-xs font-extrabold text-orange-900 shadow-sm sm:text-sm">
              🇨🇮 Marketplace nationale du gaz butane
            </span>
            <h1 className="max-w-[18ch] text-[2.15rem] font-extrabold leading-[1.04] tracking-tight text-white sm:text-5xl lg:text-6xl">
              Trouvez votre <span className="text-[#ff941f]">gaz</span> en quelques clics.
            </h1>
            <p className="mt-4 max-w-md text-base leading-relaxed text-white/90 sm:text-lg lg:text-xl">
              Comparez les prix, trouvez les dépôts près de chez vous et faites-vous livrer votre bouteille à domicile.
            </p>
            <div className="mt-6 flex w-full flex-col gap-2.5 sm:max-w-md sm:flex-row">
              <Link to="/recherche" className="btn btn-accent min-h-14 w-full justify-center rounded-2xl px-5 text-lg font-extrabold shadow-xl sm:flex-1">
                <ShoppingBag size={22} /> Commander
              </Link>
              <Link to="/connexion" className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border-2 border-white/80 bg-forest-950/55 px-5 text-base font-bold text-white shadow-lg transition hover:bg-white/10 sm:min-h-14 sm:w-auto sm:min-w-40">
                Connexion
              </Link>
            </div>
          </div>

          <form
            onSubmit={(e) => { e.preventDefault(); search(); }}
            className="bon-search mt-7 rounded-2xl bg-white p-4 text-ink shadow-2xl sm:mt-9 sm:p-6"
            aria-label="Rechercher du gaz"
          >
            <div className="grid gap-3 sm:grid-cols-2 sm:gap-4">
              <label className="block min-w-0">
                <span className="label">Ville</span>
                <select className="input" value={ville} onChange={(e) => setVille(e.target.value)}>
                  <option value="">Toutes les villes</option>
                  {cities.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </label>
              <label className="block min-w-0">
                <span className="label">Quartier ou commune</span>
                <input className="input" placeholder="Ex : Angré, Yopougon, Bouaké" value={quartier} onChange={(e) => setQuartier(e.target.value)} />
              </label>
            </div>
            <button type="submit" className="btn btn-accent btn-lg mt-4 w-full">
              <SearchIcon size={20} /> Trouver mon gaz
            </button>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
              <button type="button" onClick={request} disabled={geoLoading} className="inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-forest-700 hover:underline disabled:opacity-60">
                <Crosshair size={16} className={geoLoading ? 'animate-pulse' : ''} />
                {pos ? 'Position détectée' : geoLoading ? 'Localisation en cours…' : 'Utiliser ma position'}
              </button>
              {pos && <p className="text-xs text-muted">Distances à vol d'oiseau depuis vous.</p>}
            </div>
          </form>

          {!loading && !error && depots.length > 0 && (
            <dl className="mt-7 grid max-w-md grid-cols-3 gap-4 text-white">
              <div className="flex flex-col"><dt className="order-2 text-xs text-leaf-100/80">dépôts</dt><dd className="font-display text-2xl font-extrabold text-leaf-300">{depots.length}</dd></div>
              <div className="flex flex-col"><dt className="order-2 text-xs text-leaf-100/80">offres comparées</dt><dd className="font-display text-2xl font-extrabold text-leaf-300">{offers.length}</dd></div>
              <div className="flex flex-col"><dt className="order-2 text-xs text-leaf-100/80">produits</dt><dd className="font-display text-2xl font-extrabold text-leaf-300">{new Set(offers.map((o) => o.product_id)).size}</dd></div>
            </dl>
          )}
        </div>
      </section>

      <div className="page">
        {/* ===== PRODUITS POPULAIRES ===== */}
        <section className="py-10 sm:py-14">
          <div className="section-head">
            <div>
              <h2 className="section-title">Produits populaires</h2>
              <p className="section-sub">Prix réellement enregistrés chez nos dépôts partenaires.</p>
            </div>
            <Link to="/recherche" className="btn btn-ghost btn-sm">Tout le catalogue <ArrowRight size={15} /></Link>
          </div>
          {loading ? <CardsSkeleton n={8} /> : error ? <ErrorBox message={error} onRetry={load} /> : (
            <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
              {popular.map((o) => <OfferCard key={o.id} offer={o} distKm={o.depot ? dist(o.depot) : null} onAdd={onAdd} />)}
            </div>
          )}
        </section>

        {/* ===== DÉPÔTS PRÈS DE VOUS ===== */}
        <section className="pb-10 sm:pb-14">
          <div className="section-head">
            <div>
              <h2 className="section-title">Dépôts près de vous</h2>
              <p className="section-sub">{pos ? 'Triés par distance réelle depuis votre position.' : 'Activez la géolocalisation pour trier par distance.'}</p>
            </div>
            <Link to="/depots" className="btn btn-ghost btn-sm">Tous les dépôts <ArrowRight size={15} /></Link>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            {nearDepots.map((d) => <DepotCard key={d.id} depot={d} distKm={dist(d)} />)}
          </div>
        </section>

        {/* ===== COMMENT ÇA MARCHE ===== */}
        <section id="comment" className="scroll-mt-20 pb-10 sm:pb-14">
          <div className="card overflow-hidden">
            <div className="bg-forest-800 px-5 py-5 sm:px-8">
              <h2 className="font-display text-xl font-extrabold text-white sm:text-2xl">Comment fonctionne BON GAZ ?</h2>
              <p className="mt-1 text-sm text-leaf-100/85">Quatre étapes, du quartier jusqu'à votre cuisine.</p>
            </div>
            <ol className="grid gap-5 p-5 sm:grid-cols-2 sm:gap-6 sm:p-8 lg:grid-cols-4">
              {HOW_STEPS.map(({ icon: Icon, title, text }, i) => (
                <li key={title} className="flex gap-4 lg:block">
                  <span className="relative inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-leaf-100 text-forest-700 lg:mb-4">
                    <Icon size={22} />
                    <span className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-flame-500 text-[11px] font-bold text-white">{i + 1}</span>
                  </span>
                  <div className="min-w-0">
                    <h3 className="font-display text-base font-bold">{title}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-muted">{text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* ===== PHOTO ===== */}
        <section className="pb-10 sm:pb-14">
          <Link to="/photo" className="card card-hover flex flex-col items-start gap-4 bg-forest-50 p-5 sm:flex-row sm:items-center sm:p-6">
            <span className="shrink-0 rounded-2xl bg-forest-700 p-3 text-white"><Camera size={26} /></span>
            <div className="flex-1">
              <h3 className="font-display text-lg font-bold">Trouver mon gaz par photo</h3>
              <p className="mt-1 max-w-2xl text-sm text-muted">Photographiez votre bouteille : BON GAZ en déduit la marque et la capacité, puis propose les produits similaires près de vous. Vous pouvez corriger avant de lancer la recherche.</p>
            </div>
            <span className="btn btn-primary w-full sm:w-auto">Essayer <ArrowRight size={16} /></span>
          </Link>
        </section>

        {/* ===== ESPACES PRO ===== */}
        <section className="grid gap-4 pb-10 sm:gap-5 sm:pb-14 lg:grid-cols-2">
          <div className="card flex flex-col p-5 sm:p-6">
            <span className="mb-3 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-flame-100 text-flame-600"><Store size={22} /></span>
            <h3 className="font-display text-lg font-bold sm:text-xl">Vous avez un dépôt de gaz ? Rejoignez BON GAZ.</h3>
            <p className="mt-2 flex-1 text-sm text-muted">Publiez votre catalogue et vos prix, gérez vos stocks en temps réel, recevez des commandes de votre quartier et approvisionnez-vous auprès des fournisseurs référencés.</p>
            <ul className="mt-4 space-y-2 text-sm">
              <li className="flex items-start gap-2.5"><BadgeCheck size={16} className="mt-0.5 shrink-0 text-forest-600" /> Tableau de bord ventes & stock</li>
              <li className="flex items-start gap-2.5"><Package size={16} className="mt-0.5 shrink-0 text-forest-600" /> Approvisionnements suivis jusqu'à la réception</li>
              <li className="flex items-start gap-2.5"><LineChart size={16} className="mt-0.5 shrink-0 text-forest-600" /> Statistiques et historique complet</li>
            </ul>
            <Link to="/inscription?role=depot" className="btn btn-accent mt-6 w-full sm:w-auto sm:self-start">Créer mon espace dépôt</Link>
          </div>
          <div className="card flex flex-col border-forest-950 bg-forest-950 p-5 text-white sm:p-6">
            <span className="mb-3 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-leaf-500/20 text-leaf-300"><Building2 size={22} /></span>
            <h3 className="font-display text-lg font-bold sm:text-xl">Fournisseur ou transporteur ? Organisez votre distribution.</h3>
            <p className="mt-2 flex-1 text-sm text-leaf-100/85">Fournisseurs et transporteurs : gérez vos produits, vos camions et vos chauffeurs, planifiez les livraisons vers les dépôts et suivez chaque camion grâce aux positions GPS transmises par les appareils autorisés.</p>
            <ul className="mt-4 space-y-2 text-sm text-leaf-100/90">
              <li className="flex items-start gap-2.5"><Truck size={16} className="mt-0.5 shrink-0 text-leaf-300" /> Flotte, chauffeurs et planification</li>
              <li className="flex items-start gap-2.5"><MapPin size={16} className="mt-0.5 shrink-0 text-leaf-300" /> Suivi cartographique du transport</li>
              <li className="flex items-start gap-2.5"><ShieldCheck size={16} className="mt-0.5 shrink-0 text-leaf-300" /> Comptes vérifiés par l'administration</li>
            </ul>
            <Link to="/inscription?role=fournisseur" className="btn btn-accent mt-6 w-full sm:w-auto sm:self-start">Devenir fournisseur partenaire</Link>
          </div>
        </section>

        {/* ===== ÉTAT DE LA PLATEFORME (repliable) ===== */}
        <section className="pb-12">
          <details className="group rounded-2xl border border-line bg-white p-4 text-sm text-muted">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-semibold text-forest-800">
              État de la plateforme
              <span className="text-xs font-medium text-muted group-open:hidden">Afficher</span>
              <span className="hidden text-xs font-medium text-muted group-open:inline">Masquer</span>
            </summary>
            <ul className="mt-3 space-y-2 leading-relaxed">
              <li><strong className="text-ink">Disponible :</strong> recherche, panier, commandes, stocks, approvisionnements, suivi par étapes, compte de démonstration.</li>
              <li><strong className="text-ink">À configurer :</strong> paiements mobile money (Orange, MTN, Moov, Wave), notifications SMS, comptes professionnels vérifiés.</li>
              <li><strong className="text-ink">GPS :</strong> seules les positions réellement transmises par les chauffeurs autorisés sont affichées.</li>
              <li><strong className="text-ink">Démonstration :</strong> les dépôts, fournisseurs et prix marqués « DEMO » sont des exemples.</li>
            </ul>
          </details>
        </section>
      </div>
    </div>
  );
}
