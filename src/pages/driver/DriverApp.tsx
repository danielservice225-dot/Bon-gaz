import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { MapPin, Truck, PackageCheck, Crosshair, LogOut, ChevronRight, SignalHigh, WifiOff, RefreshCw, ShieldCheck } from 'lucide-react';
import { api } from '../../lib/api';
import type { Delivery } from '../../lib/types';
import { timeAgo, DELIVERY_STATUS_META, cx } from '../../lib/utils';
import StatusBadge from '../../components/StatusBadge';
import { FullLoader, ErrorBox, EmptyState } from '../../components/Feedback';
import { useAuth } from '../../contexts/AuthContext';
import RoleAvatar from '../../components/RoleAvatar';
import { BrandLogo } from '../../components/SeasonalBrand';

type RefillMission = {
  id: number;
  ref: string;
  capacity_kg: number;
  cylinder_color: string;
  status: string;
  pickup_mode: string | null;
  depots?: { name: string; address: string | null; city: string; phone?: string | null };
  client?: { full_name: string; phone: string | null };
};

export default function DriverApp() {
  const [deliveries, setDeliveries] = useState<Delivery[] | null>(null);
  const [refills, setRefills] = useState<RefillMission[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const { profile, signOut } = useAuth();
  const navigate = useNavigate();

  const load = useCallback(async () => {
    try {
      const [deliveryRows, refillRows] = await Promise.all([
        api<Delivery[]>('/deliveries'),
        api<RefillMission[]>('/refills'),
      ]);
      setDeliveries(deliveryRows || []);
      setRefills(refillRows || []);
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  const acceptRefill = async (id: number) => {
    try {
      await api('/refills', { method: 'PATCH', body: { id, action: 'accept_delivery' } });
      await load();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const progressRefill = async (row: RefillMission, action: 'pickup' | 'deliver') => {
    const code = window.prompt(action === 'pickup'
      ? 'Code de retrait communiqué par le dépôt'
      : 'Code de réception communiqué par le client');
    if (!code) return;
    try {
      await api('/refills', { method: 'PATCH', body: { id: row.id, action, code } });
      await load();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const refresh = async () => {
    setRefreshing(true);
    try { await load(); }
    finally { setRefreshing(false); }
  };

  useEffect(() => {
    const initialLoad = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(initialLoad);
  }, [load]);

  useEffect(() => {
    const interval = window.setInterval(() => { void load(); }, 20000);
    return () => window.clearInterval(interval);
  }, [load]);

  const active = (deliveries || []).filter((d) => d.status !== 'reception_confirmee');
  const done = (deliveries || []).filter((d) => d.status === 'reception_confirmee');
  const logout = async () => { await signOut(); navigate('/', { replace: true }); };

  return (
    <div className="mx-auto min-h-screen max-w-xl bg-mist pb-16">
      <header className="sticky top-0 z-40 border-b border-white/10 bg-forest-950 px-4 py-3.5 text-white shadow-lg shadow-forest-950/10">
        <div className="flex min-w-0 items-center justify-between gap-2">
          <Link to="/chauffeur" className="flex min-w-0 items-center gap-2">
            <BrandLogo to="/chauffeur" imageClassName="h-10 w-36 max-w-[38vw] shrink-0 rounded-md bg-white object-contain px-2 py-1" />
            <span className="min-w-0">
              <span className="block truncate font-display text-sm font-extrabold">BON GAZ Chauffeur</span>
              <span className="block truncate text-[10px] text-leaf-300">{profile?.full_name}</span>
            </span>
          </Link>
          <div className="flex items-center gap-3">
            <RoleAvatar role={profile?.role} name={profile?.full_name} size="sm" className="ring-offset-[#102b50]" />
            <button onClick={logout} className="rounded-lg p-2 hover:bg-white/10" aria-label="Déconnexion"><LogOut size={18} /></button>
          </div>
        </div>
      </header>

      <main className="px-4 py-5">
        <div className="mb-5 flex items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-forest-600">Espace livreur</p>
            <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-forest-950">Mes missions</h1>
            <p className="mt-1 text-sm text-muted">Livraisons classiques et missions de recharge indépendantes.</p>
            <Link to="/chauffeur/verification" className="btn btn-ghost btn-sm mt-2"><ShieldCheck size={15} /> Vérifier mon identité</Link>
          </div>
          <button type="button" onClick={refresh} disabled={refreshing} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-line bg-white text-forest-800 shadow-sm transition hover:border-forest-300 hover:bg-forest-50 disabled:opacity-60" aria-label="Actualiser les missions">
            <RefreshCw size={17} className={refreshing ? 'animate-spin' : ''} />
          </button>
        </div>

        <section aria-label="Résumé des missions" className="mb-5 grid grid-cols-2 gap-3">
          <div className="card flex items-center gap-3 p-3.5"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-forest-50 text-forest-700"><Truck size={19} /></span><span><span className="block font-display text-xl font-extrabold leading-tight">{active.length + refills.filter(r => ['driver_assigned','picked_up'].includes(r.status)).length}</span><span className="text-xs text-muted">En cours</span></span></div>
          <div className="card flex items-center gap-3 p-3.5"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-leaf-50 text-forest-700"><PackageCheck size={19} /></span><span><span className="block font-display text-xl font-extrabold leading-tight">{done.length}</span><span className="text-xs text-muted">Terminées</span></span></div>
        </section>

        <div className="rounded-2xl border border-forest-700/15 bg-gradient-to-br from-forest-900 to-forest-800 p-4 text-white shadow-sm">
          <p className="flex items-center gap-2 text-sm font-bold"><Crosshair size={16} className="text-leaf-300" /> Partage GPS, à votre initiative</p>
          <p className="mt-1 text-xs leading-relaxed text-leaf-100/85">Le partage de position s'active mission par mission, uniquement avec votre accord. Aucune position n'est simulée.</p>
        </div>

        {error && <div className="mt-4"><ErrorBox message={error} onRetry={load} /></div>}

        <h2 className="mb-3 mt-6 flex items-center gap-2 font-display text-lg font-bold"><Truck size={18} className="text-forest-700" /> Missions de recharge disponibles</h2>
        <div className="mb-6 space-y-3">
          {refills.map((r) => (
            <article key={r.id} className="card p-4">
              <div className="flex items-center justify-between gap-2"><p className="font-bold">{r.ref} · {r.capacity_kg} kg</p><span className="badge badge-green">{r.status}</span></div>
              <p className="mt-1 text-sm text-muted">{r.depots?.name || 'Dépôt'} · {r.depots?.address || r.depots?.city} · {r.cylinder_color}</p>
              {r.status !== 'ready' && r.client && <p className="mt-1 text-xs text-muted">Client : {r.client.full_name} {r.client.phone ? '· '+r.client.phone : ''}</p>}
              {r.status === 'ready' && <button onClick={() => acceptRefill(r.id)} className="btn btn-primary btn-sm mt-3">Accepter cette livraison</button>}
              {r.status === 'driver_assigned' && <button onClick={() => progressRefill(r, 'pickup')} className="btn btn-primary btn-sm mt-3">Confirmer le retrait au dépôt</button>}
              {r.status === 'picked_up' && <button onClick={() => progressRefill(r, 'deliver')} className="btn btn-primary btn-sm mt-3">Confirmer la remise au client</button>}
            </article>
          ))}
          {refills.length === 0 && <p className="card p-4 text-sm text-muted">Aucune mission de recharge disponible pour le moment.</p>}
        </div>

        <h2 className="mb-3 mt-6 flex items-center gap-2 font-display text-lg font-bold"><Truck size={18} className="text-forest-700" /> Livraisons classiques en cours</h2>
        {!deliveries && !error ? <FullLoader label="Chargement des missions…" /> : !deliveries ? null : active.length === 0 ? (
          <EmptyState icon={<PackageCheck size={30} />} title="Aucune livraison active" hint="Vous serez notifié dès qu'un transport vous sera affecté." />
        ) : (
          <div className="space-y-3">
            {active.map((d) => (
              <Link key={d.id} to={`/chauffeur/mission/${d.id}`} className="card card-hover block p-4">
                <div className="flex items-center justify-between gap-2"><p className="font-display font-bold">{d.ref}</p><StatusBadge status={d.status} kind="delivery" /></div>
                <p className="mt-1.5 flex items-start gap-1.5 text-sm text-muted"><MapPin size={15} className="mt-0.5 shrink-0 text-forest-600" /> {d.origin_name} → {d.dest_name}</p>
                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                  <span className={cx('flex items-center gap-1 font-semibold', 'text-forest-700')}>{d.current_lat != null ? <SignalHigh size={13} /> : <WifiOff size={13} />}{d.current_lat != null ? 'GPS partagé' : 'GPS non partagé'}</span>
                  <span>{DELIVERY_STATUS_META[d.status]?.label}</span><span>maj {timeAgo(d.updated_at)}</span>
                  {d.type === 'approvisionnement' && <span className="badge badge-orange">Approvisionnement</span>}
                  {d.type === 'commande_client' && <span className="badge badge-green">Client</span>}
                </div>
                <div className="mt-2 flex items-center justify-between"><span className="text-xs text-muted">{d.cargo || ''}</span><span className="flex items-center gap-0.5 text-xs font-bold text-flame-600">Ouvrir <ChevronRight size={14} /></span></div>
              </Link>
            ))}
          </div>
        )}

        {done.length > 0 && <><h2 className="mb-3 mt-7 font-display text-lg font-bold">Missions terminées ({done.length})</h2><div className="space-y-2">{done.slice(0, 8).map((d) => <Link key={d.id} to={`/chauffeur/mission/${d.id}`} className="card flex items-center justify-between p-3.5"><div><p className="text-sm font-semibold">{d.ref}</p><p className="text-xs text-muted">{d.origin_name} → {d.dest_name} · terminée {timeAgo(d.updated_at)}</p></div><StatusBadge status={d.status} kind="delivery" /></Link>)}</div></>}
      </main>
    </div>
  );
}
