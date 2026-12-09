import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { MapPin, Truck, PackageCheck, Crosshair, LogOut, ChevronRight, SignalHigh, WifiOff } from 'lucide-react';
import { api } from '../../lib/api';
import type { Delivery } from '../../lib/types';
import { timeAgo, DELIVERY_STATUS_META, cx } from '../../lib/utils';
import StatusBadge from '../../components/StatusBadge';
import { FullLoader, ErrorBox, EmptyState } from '../../components/Feedback';
import { useAuth } from '../../contexts/AuthContext';
import RoleAvatar from '../../components/RoleAvatar';

export default function DriverApp() {
  const [deliveries, setDeliveries] = useState<Delivery[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { profile, signOut } = useAuth();
  const navigate = useNavigate();

  const load = async () => {
    try {
      const res = await api<Delivery[]>('/deliveries');
      setDeliveries(res || []);
      setError(null);
    } catch (e) { setError((e as Error).message); }
  };
  useEffect(() => { load(); }, []);
  useEffect(() => {
    const t = setInterval(load, 20000);
    return () => clearInterval(t);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const active = (deliveries || []).filter((d) => d.status !== 'reception_confirmee');
  const done = (deliveries || []).filter((d) => d.status === 'reception_confirmee');

  const logout = async () => { await signOut(); navigate('/'); };

  return (
    <div className="mx-auto min-h-screen max-w-xl bg-mist pb-16">
      <header className="sticky top-0 z-40 bg-forest-950 px-4 py-3.5 text-white">
        <div className="flex items-center justify-between">
          <Link to="/chauffeur" className="flex items-center gap-2">
            <img src={`${import.meta.env.BASE_URL}images/logo1.jpeg`} alt="Logo BON GAZ" className="h-10 w-28 rounded-md bg-white object-contain p-1" />
            <span>
              <span className="block font-display text-sm font-extrabold">BON GAZ Chauffeur</span>
              <span className="block text-[10px] text-leaf-300">{profile?.full_name}</span>
            </span>
          </Link>
          <div className="flex items-center gap-3">
            <RoleAvatar role={profile?.role} name={profile?.full_name} size="sm" className="ring-offset-[#102b50]" />
            <button onClick={logout} className="rounded-lg p-2 hover:bg-white/10" aria-label="Déconnexion"><LogOut size={18} /></button>
          </div>
        </div>
      </header>

      <main className="px-4 py-5">
        <div className="rounded-2xl bg-forest-800 p-4 text-white">
          <p className="flex items-center gap-2 text-sm font-bold"><Crosshair size={16} className="text-leaf-300" /> Mode GPS</p>
          <p className="mt-1 text-xs leading-relaxed text-leaf-100/85">
            Le partage de position s'active mission par mission, uniquement avec votre accord.
            Les positions affichées aux superviseurs et clients sont les vôtres — aucune donnée simulée.
          </p>
        </div>

        {error && <div className="mt-4"><ErrorBox message={error} onRetry={load} /></div>}

        <h2 className="mb-3 mt-6 flex items-center gap-2 font-display text-lg font-bold"><Truck size={18} className="text-forest-700" /> Missions actives ({active.length})</h2>
        {!deliveries ? <FullLoader label="Chargement des missions…" /> : active.length === 0 ? (
          <EmptyState icon={<PackageCheck size={30} />} title="Aucune mission active" hint="Vous serez notifié dès qu'un transport vous sera affecté." />
        ) : (
          <div className="space-y-3">
            {active.map((d) => (
              <Link key={d.id} to={`/chauffeur/mission/${d.id}`} className="card card-hover block p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-display font-bold">{d.ref}</p>
                  <StatusBadge status={d.status} kind="delivery" />
                </div>
                <p className="mt-1.5 flex items-start gap-1.5 text-sm text-muted"><MapPin size={15} className="mt-0.5 shrink-0 text-forest-600" /> {d.origin_name} → {d.dest_name}</p>
                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                  <span className={cx('flex items-center gap-1 font-semibold', 'text-forest-700')}>
                    {d.current_lat != null ? <SignalHigh size={13} /> : <WifiOff size={13} />}
                    {d.current_lat != null ? 'GPS partagé' : 'GPS non partagé'}
                  </span>
                  <span>{DELIVERY_STATUS_META[d.status]?.label}</span>
                  <span>maj {timeAgo(d.updated_at)}</span>
                  {d.type === 'approvisionnement' && <span className="badge badge-orange">Approvisionnement</span>}
                  {d.type === 'commande_client' && <span className="badge badge-green">Client</span>}
                </div>
                <div className="mt-2 flex items-center justify-between">
                  <span className="text-xs text-muted">{d.cargo || ''}</span>
                  <span className="flex items-center gap-0.5 text-xs font-bold text-flame-600">Ouvrir <ChevronRight size={14} /></span>
                </div>
              </Link>
            ))}
          </div>
        )}

        {done.length > 0 && (
          <>
            <h2 className="mb-3 mt-7 font-display text-lg font-bold">Missions terminées ({done.length})</h2>
            <div className="space-y-2">
              {done.slice(0, 8).map((d) => (
                <Link key={d.id} to={`/chauffeur/mission/${d.id}`} className="card flex items-center justify-between p-3.5">
                  <div>
                    <p className="text-sm font-semibold">{d.ref}</p>
                    <p className="text-xs text-muted">{d.origin_name} → {d.dest_name} · terminée {timeAgo(d.updated_at)}</p>
                  </div>
                  <StatusBadge status={d.status} kind="delivery" />
                </Link>
              ))}
            </div>
          </>
        )}
      </main>
    </div>
  );
}
