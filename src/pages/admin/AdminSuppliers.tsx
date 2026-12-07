import { useEffect, useState } from 'react';
import { BadgeCheck } from 'lucide-react';
import { api } from '../../lib/api';
import type { Supplier } from '../../lib/types';
import { dateFr } from '../../lib/utils';
import { FullLoader, ErrorBox, TableSkeleton, EmptyState } from '../../components/Feedback';
import { useToast } from '../../contexts/ToastContext';

export default function AdminSuppliers() {
  const [suppliers, setSuppliers] = useState<Supplier[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { toast } = useToast();

  const load = async () => {
    try { setSuppliers(await api<Supplier[]>('/admin?view=suppliers')); setError(null); } catch (e) { setError((e as Error).message); }
  };
  useEffect(() => { load(); }, []);

  const verify = async (s: Supplier, value: boolean) => {
    try {
      await api('/admin', { method: 'PATCH', body: { action: 'verify_supplier', id: s.id, value } });
      toast(value ? `${s.name} vérifié` : 'Vérification retirée', 'success');
      load();
    } catch (e) { toast((e as Error).message, 'error'); }
  };

  if (error) return <ErrorBox message={error} onRetry={load} />;

  return (
    <div>
      <h1 className="font-display text-2xl font-extrabold">Fournisseurs</h1>
      <p className="mt-1 text-sm text-muted">Entreprises d'approvisionnement et de transport.</p>

      <div className="card mt-5 overflow-hidden">
        {!suppliers ? <TableSkeleton rows={4} /> : suppliers.length === 0 ? (
          <div className="p-6"><EmptyState title="Aucun fournisseur" /></div>
        ) : (
          <div className="overflow-x-auto scroll-thin">
            <table className="table-bon">
              <thead><tr><th>Entreprise</th><th>Ville</th><th>Contact</th><th>Inscription</th><th>Statut</th><th className="text-right">Action</th></tr></thead>
              <tbody>
                {suppliers.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <p className="font-semibold">{s.name}</p>
                      {s.address && <p className="text-xs text-muted">{s.address}</p>}
                    </td>
                    <td className="text-muted">{s.city}</td>
                    <td className="text-muted">{s.phone || '—'}<br />{s.owner_email || s.contact_email || ''}</td>
                    <td className="text-muted">{dateFr(s.created_at)}</td>
                    <td>
                      <span className={s.is_verified ? 'badge badge-green' : 'badge badge-orange'}>
                        {s.is_verified ? <><BadgeCheck size={12} /> Vérifié</> : 'À vérifier'}
                      </span>
                      {s.is_demo && <span className="badge badge-gray ml-1.5">DEMO</span>}
                    </td>
                    <td>
                      <div className="flex justify-end">
                        <button onClick={() => verify(s, !s.is_verified)} className={s.is_verified ? 'btn btn-danger btn-sm' : 'btn btn-primary btn-sm'}>
                          {s.is_verified ? 'Retirer' : 'Vérifier'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
