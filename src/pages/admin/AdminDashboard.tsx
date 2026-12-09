import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Users, Store, Building2, ShoppingBag, Truck, MessageSquareWarning, Wallet, PieChart, ArrowUpRight, MapPinned, Send } from 'lucide-react';
import { api } from '../../lib/api';
import { formatXOF, dateFr } from '../../lib/utils';
import { Bars, Donut, KpiCard } from '../../components/Charts';
import StatusBadge from '../../components/StatusBadge';
import { FullLoader, ErrorBox } from '../../components/Feedback';

interface AdminStats {
  counts: { users: number; depots: number; suppliers: number; orders: number; deliveries: number; complaints_open: number };
  ca_total: number;
  commissions: number;
  mrr: number;
  orders_by_day: { label: string; value: number }[];
  orders_by_status: Record<string, number>;
  top_cities: { label: string; value: number }[];
}

const STATUS_COLORS: Record<string, string> = {
  en_attente: '#E9720F', confirmee: '#34BC63', en_preparation: '#358A5C', prete: '#8ADFAC',
  en_livraison: '#0B5D3B', livree: '#1F8040', annulee: '#B42318',
};
const STATUS_LABELS: Record<string, string> = {
  en_attente: 'En attente', confirmee: 'Confirmée', en_preparation: 'Préparation', prete: 'Prête',
  en_livraison: 'En livraison', livree: 'Livrée', annulee: 'Annulée',
};

export default function AdminDashboard() {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = async () => {
    try { setStats(await api<AdminStats>('/admin?view=stats')); setError(null); } catch (e) { setError((e as Error).message); }
  };
  useEffect(() => { load(); }, []);

  if (error) return <ErrorBox message={error} onRetry={load} />;
  if (!stats) return <FullLoader label="Compilation des statistiques nationales…" />;

  const donut = Object.entries(stats.orders_by_status).map(([k, v]) => ({ label: STATUS_LABELS[k] || k, value: v, color: STATUS_COLORS[k] || '#999' }));

  return (
    <div>
      <h1 className="font-display text-2xl font-extrabold">Tableau de bord national</h1>
      <p className="mt-1 text-sm text-muted">Supervision de l'ensemble de la plateforme BON GAZ.</p>

      <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Utilisateurs" value={stats.counts.users} icon={<Users size={17} />} />
        <KpiCard label="Dépôts" value={stats.counts.depots} icon={<Store size={17} />} tone="dark" />
        <KpiCard label="Fournisseurs" value={stats.counts.suppliers} icon={<Building2 size={17} />} />
        <KpiCard label="Réclamations ouvertes" value={stats.counts.complaints_open} icon={<MessageSquareWarning size={17} />} tone="orange" />
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Commandes enregistrées" value={stats.counts.orders} icon={<ShoppingBag size={17} />} />
        <KpiCard label="Livraisons" value={stats.counts.deliveries} icon={<Truck size={17} />} tone="dark" />
        <KpiCard label="CA commandes" value={formatXOF(stats.ca_total)} icon={<Wallet size={17} />} sub="Hors annulations" />
        <KpiCard label="MRR abonnements" value={formatXOF(stats.mrr)} icon={<PieChart size={17} />} tone="orange" sub={`Commissions : ${formatXOF(stats.commissions)}`} />
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        <div className="card p-5">
          <p className="font-display font-bold">Volume de commandes quotidien (14 jours)</p>
          <div className="mt-4"><Bars data={stats.orders_by_day} money height={170} /></div>
        </div>
        <div className="card p-5">
          <p className="font-display font-bold">Commandes par statut</p>
          <div className="mt-4 flex justify-center">{donut.length ? <Donut data={donut} /> : <p className="py-8 text-sm text-muted">Aucune commande.</p>}</div>
        </div>
        <div className="card p-5">
          <p className="font-display font-bold">Top villes (commandes)</p>
          <div className="mt-4">{stats.top_cities.length ? <Bars data={stats.top_cities} height={150} /> : <p className="py-8 text-sm text-muted">Aucune donnée.</p>}</div>
        </div>
        <div className="card p-5">
          <p className="font-display font-bold">Actions rapides</p>
          <div className="mt-3 grid gap-2">
            <Link to="/admin/depots" className="btn btn-ghost w-full justify-start gap-3 text-left"><Store size={17} className="shrink-0 text-forest-600" /><span className="min-w-0 flex-1">Vérifier les dépôts</span><ArrowUpRight size={15} className="shrink-0 text-muted" /></Link>
            <Link to="/admin/logistique" className="btn btn-ghost w-full justify-start gap-3 text-left"><MapPinned size={17} className="shrink-0 text-forest-600" /><span className="min-w-0 flex-1">Carte logistique nationale</span><ArrowUpRight size={15} className="shrink-0 text-muted" /></Link>
            <Link to="/admin/reclamations" className="btn btn-ghost w-full justify-start gap-3 text-left"><MessageSquareWarning size={17} className="shrink-0 text-forest-600" /><span className="min-w-0 flex-1">Traiter les réclamations</span><ArrowUpRight size={15} className="shrink-0 text-muted" /></Link>
            <Link to="/admin/transactions" className="btn btn-ghost w-full justify-start gap-3 text-left"><Wallet size={17} className="shrink-0 text-forest-600" /><span className="min-w-0 flex-1">Transactions & commissions</span><ArrowUpRight size={15} className="shrink-0 text-muted" /></Link>
          </div>
          <p className="mt-3 text-xs text-muted">Données consolidées le {dateFr(new Date().toISOString(), true)}.</p>
        </div>
      </div>
    </div>
  );
}
