import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Wallet, Clock, Boxes, AlertTriangle, ArrowRight } from 'lucide-react';
import { api } from '../../lib/api';
import type { Order } from '../../lib/types';
import { formatXOF } from '../../lib/utils';
import { Bars, Donut, KpiCard } from '../../components/Charts';
import StatusBadge from '../../components/StatusBadge';
import { FullLoader, ErrorBox } from '../../components/Feedback';

interface Stats {
  ca_total: number; ca_day: number; orders_count: number; pending: number;
  revenue_by_day: { label: string; value: number }[];
  orders_by_status: Record<string, number>;
  top_products: { label: string; value: number }[];
  stock_alerts: { label: string; stock: number }[];
  supplies_by_status: Record<string, number>;
}

const STATUS_COLORS: Record<string, string> = {
  en_attente: '#E9720F', confirmee: '#34BC63', en_preparation: '#358A5C', prete: '#8ADFAC',
  en_livraison: '#0B5D3B', livree: '#1F8040', annulee: '#B42318',
};

export default function DepotDashboard() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const [s, o] = await Promise.all([api<Stats>('/stats?scope=depot'), api<Order[]>('/orders')]);
      setStats(s);
      setOrders((o || []).slice(0, 6));
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { load(); }, []);

  if (loading) return <FullLoader label="Chargement du tableau de bord…" />;
  if (error || !stats) return <ErrorBox message={error || 'Statistiques indisponibles.'} onRetry={load} />;

  const donutData = Object.entries(stats.orders_by_status).map(([k, v]) => ({ label: k, value: v, color: STATUS_COLORS[k] || '#999' }));

  return (
    <div>
      <h1 className="font-display text-2xl font-extrabold">Tableau de bord dépôt</h1>
      <p className="mt-1 text-sm text-muted">Vue d'ensemble de votre activité sur les 14 derniers jours.</p>

      <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="CA du jour" value={formatXOF(stats.ca_day)} icon={<Wallet size={17} />} sub="Commandes non annulées" />
        <KpiCard label="CA 14 jours" value={formatXOF(stats.ca_total)} icon={<Wallet size={17} />} tone="dark" />
        <KpiCard label="Commandes en attente" value={stats.pending} icon={<Clock size={17} />} tone="orange" sub="À confirmer" />
        <KpiCard label="Alertes stock" value={stats.stock_alerts.length} icon={<AlertTriangle size={17} />} tone="orange" sub="≤ 5 unités" />
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        <div className="card p-5">
          <p className="font-display font-bold">Chiffre d'affaires quotidien</p>
          <div className="mt-4"><Bars data={stats.revenue_by_day} money height={170} /></div>
        </div>
        <div className="card p-5">
          <p className="font-display font-bold">Commandes par statut</p>
          <div className="mt-4 flex justify-center"><Donut data={donutData} /></div>
        </div>
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-[1fr_340px]">
        <div className="card p-5">
          <div className="mb-3 flex items-center justify-between">
            <p className="font-display font-bold">Dernières commandes</p>
            <Link to="/depot/commandes" className="btn btn-ghost btn-sm">Toutes <ArrowRight size={14} /></Link>
          </div>
          <div className="overflow-x-auto scroll-thin">
            <table className="table-bon">
              <thead><tr><th>Réf.</th><th>Client</th><th>Total</th><th>Statut</th></tr></thead>
              <tbody>
                {orders.map((o) => (
                  <tr key={o.id}>
                    <td className="font-semibold">{o.ref}</td>
                    <td className="text-muted">{o.client?.full_name || '—'}</td>
                    <td className="font-semibold">{formatXOF(o.total)}</td>
                    <td><StatusBadge status={o.status} kind="order" /></td>
                  </tr>
                ))}
                {orders.length === 0 && <tr><td colSpan={4} className="py-6 text-center text-muted">Aucune commande pour le moment.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
        <div className="card p-5">
          <div className="mb-3 flex items-center justify-between">
            <p className="font-display font-bold">Produits en rupture / faible stock</p>
            <Link to="/depot/stocks" className="btn btn-ghost btn-sm"><Boxes size={14} /> Gérer</Link>
          </div>
          {stats.stock_alerts.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted">Tous les stocks sont sains.</p>
          ) : (
            <ul className="space-y-2">
              {stats.stock_alerts.map((a, i) => (
                <li key={i} className="flex items-center justify-between rounded-xl bg-flame-50 px-3.5 py-2.5 text-sm">
                  <span className="font-semibold text-flame-700">{a.label}</span>
                  <span className="badge badge-orange">{a.stock === 0 ? 'Rupture' : `${a.stock} restant(s)`}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
