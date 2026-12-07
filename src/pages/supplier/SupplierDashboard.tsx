import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Clock, PackageCheck, Boxes, Truck, ArrowRight } from 'lucide-react';
import { api } from '../../lib/api';
import type { Supply } from '../../lib/types';
import { SUPPLY_STATUS_META, dateFr } from '../../lib/utils';
import { Bars, Donut, KpiCard } from '../../components/Charts';
import StatusBadge from '../../components/StatusBadge';
import { FullLoader, ErrorBox } from '../../components/Feedback';

interface Stats {
  supplies_count: number;
  supplies_by_status: Record<string, number>;
  bottles_delivered: number;
  qty_by_day: { label: string; value: number }[];
  top_depots: { label: string; value: number }[];
  trucks_by_status: Record<string, number>;
  deliveries_done: number;
}

const COLORS: Record<string, string> = {
  envoyee: '#8A8F8C', acceptee: '#34BC63', refusee: '#B42318', planifiee: '#E9720F',
  en_transport: '#0B5D3B', livree: '#1F8040', recue: '#259E4E',
};
const LABELS: Record<string, string> = {
  envoyee: 'Envoyées', acceptee: 'Acceptées', refusee: 'Refusées', planifiee: 'Planifiées',
  en_transport: 'En transport', livree: 'Livrées', recue: 'Réceptionnées',
};

export default function SupplierDashboard() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [supplies, setSupplies] = useState<Supply[]>([]);
  const [error, setError] = useState<string | null>(null);
  const load = async () => {
    try {
      const [s, sup] = await Promise.all([api<Stats>('/stats?scope=fournisseur'), api<Supply[]>('/supplies')]);
      setStats(s);
      setSupplies((sup || []).slice(0, 6));
      setError(null);
    } catch (e) { setError((e as Error).message); }
  };
  useEffect(() => { load(); }, []);

  if (error) return <ErrorBox message={error} onRetry={load} />;
  if (!stats) return <FullLoader label="Chargement…" />;

  const pending = (stats.supplies_by_status.envoyee || 0) + (stats.supplies_by_status.acceptee || 0);
  const active = (stats.supplies_by_status.planifiee || 0) + (stats.supplies_by_status.en_transport || 0);
  const donut = Object.entries(stats.supplies_by_status).map(([k, v]) => ({ label: LABELS[k] || k, value: v, color: COLORS[k] || '#999' }));

  return (
    <div>
      <h1 className="font-display text-2xl font-extrabold">Tableau de bord fournisseur</h1>
      <p className="mt-1 text-sm text-muted">Activité commerciale et logistique sur 14 jours.</p>

      <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Demandes à traiter" value={pending} icon={<Clock size={17} />} tone="orange" sub="Envoyées / acceptées" />
        <KpiCard label="Transports actifs" value={active} icon={<Truck size={17} />} tone="dark" sub="Planifiés / en transport" />
        <KpiCard label="Bouteilles livrées" value={stats.bottles_delivered} icon={<PackageCheck size={17} />} sub="Depuis le début" />
        <KpiCard label="Camions disponibles" value={stats.trucks_by_status.disponible || 0} icon={<Boxes size={17} />} sub={`${stats.deliveries_done} livraisons terminées`} />
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        <div className="card p-5">
          <p className="font-display font-bold">Bouteilles livrées par jour</p>
          <div className="mt-4"><Bars data={stats.qty_by_day} height={170} /></div>
        </div>
        <div className="card p-5">
          <p className="font-display font-bold">Approvisionnements par statut</p>
          <div className="mt-4 flex justify-center">{donut.length ? <Donut data={donut} /> : <p className="py-8 text-sm text-muted">Aucune demande.</p>}</div>
        </div>
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-[1fr_340px]">
        <div className="card p-5">
          <div className="mb-3 flex items-center justify-between">
            <p className="font-display font-bold">Dernières demandes des dépôts</p>
            <Link to="/fournisseur/commandes" className="btn btn-ghost btn-sm">Toutes <ArrowRight size={14} /></Link>
          </div>
          <div className="overflow-x-auto scroll-thin">
            <table className="table-bon">
              <thead><tr><th>Réf.</th><th>Dépôt</th><th>Produit</th><th>Qté</th><th>Statut</th></tr></thead>
              <tbody>
                {supplies.map((s) => (
                  <tr key={s.id}>
                    <td className="font-semibold">{s.ref}</td>
                    <td className="text-muted">{s.depot?.name || '—'}<br /><span className="text-xs">{dateFr(s.created_at)}</span></td>
                    <td className="text-muted">{s.product?.brand} {s.product?.capacity_kg} kg</td>
                    <td className="font-semibold">{s.quantity}</td>
                    <td><StatusBadge status={s.status} kind="supply" /></td>
                  </tr>
                ))}
                {supplies.length === 0 && <tr><td colSpan={5} className="py-6 text-center text-muted">Aucune demande reçue.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
        <div className="card p-5">
          <p className="font-display font-bold">Top dépôts clients</p>
          <div className="mt-4">{stats.top_depots.length ? <Bars data={stats.top_depots} height={150} /> : <p className="py-6 text-center text-sm text-muted">Aucune livraison enregistrée.</p>}</div>
        </div>
      </div>
    </div>
  );
}
