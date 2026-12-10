import { useEffect, useState } from 'react';
import { api } from '../../lib/api';
import type { Profile } from '../../lib/types';
import { dateFr, cx } from '../../lib/utils';
import { FullLoader, ErrorBox, TableSkeleton, EmptyState } from '../../components/Feedback';
import { useToast } from '../../contexts/ToastContext';

export default function AdminUsers() {
  const [users, setUsers] = useState<Profile[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const { toast } = useToast();

  const load = async () => {
    try { setUsers(await api<Profile[]>('/admin?view=users')); setError(null); } catch (e) { setError((e as Error).message); }
  };
  useEffect(() => { load(); }, []);

  const toggle = async (u: Profile) => {
    try {
      await api('/admin', { method: 'PATCH', body: { action: 'toggle_user', id: u.id } });
      toast(u.is_active ? 'Utilisateur désactivé' : 'Utilisateur réactivé', 'info');
      load();
    } catch (e) { toast((e as Error).message, 'error'); }
  };

  const filtered = (users || []).filter((u) => {
    if (!q) return true;
    const s = q.toLowerCase();
    return [u.full_name, u.email, u.role, u.city].filter(Boolean).join(' ').toLowerCase().includes(s);
  });

  if (error) return <ErrorBox message={error} onRetry={load} />;

  return (
    <div>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-extrabold">Utilisateurs</h1>
          <p className="mt-1 text-sm text-muted">{(users || []).length} compte(s) inscrit(s).</p>
        </div>
        <input className="input w-full sm:w-80 sm:max-w-xs" placeholder="Rechercher nom, email, rôle, ville…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>

      <div className="mt-5 space-y-3 sm:hidden">
        {!users ? <div className="card p-4"><TableSkeleton rows={3} /></div> : filtered.length === 0 ? (
          <div className="card p-6"><EmptyState title="Aucun utilisateur" /></div>
        ) : filtered.map((u) => (
          <article key={u.id} className="card min-w-0 p-4">
            <div className="flex min-w-0 items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="break-words font-bold text-ink">{u.full_name}</p>
                <p className="mt-1 break-all text-xs text-muted">{u.email}</p>
                {u.phone && <p className="mt-1 text-xs text-muted">{u.phone}</p>}
              </div>
              <span className={cx('badge shrink-0', u.is_active !== false ? 'badge-green' : 'badge-red')}>
                {u.is_active !== false ? 'Actif' : 'Désactivé'}
              </span>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-x-3 gap-y-3 border-t border-line pt-3 text-sm">
              <div className="min-w-0"><p className="text-xs text-muted">Rôle</p><span className="badge badge-green mt-1 capitalize">{u.role}</span></div>
              <div className="min-w-0"><p className="text-xs text-muted">Ville</p><p className="mt-1 break-words font-medium">{u.city || '—'}</p></div>
              <div className="col-span-2 min-w-0"><p className="text-xs text-muted">Inscription</p><p className="mt-1 font-medium">{dateFr(u.created_at)}</p></div>
            </div>
            <button onClick={() => toggle(u)} className={cx('btn mt-4 w-full', u.is_active !== false ? 'btn-danger' : 'btn-primary')}>
              {u.is_active !== false ? 'Désactiver le compte' : 'Réactiver le compte'}
            </button>
          </article>
        ))}
      </div>

      <div className="card mt-5 hidden min-w-0 overflow-hidden sm:block">
        {!users ? <TableSkeleton rows={6} /> : filtered.length === 0 ? (
          <div className="p-6"><EmptyState title="Aucun utilisateur" /></div>
        ) : (
          <div className="w-full min-w-0 overflow-x-auto scroll-thin">
            <table className="table-bon w-full min-w-[900px]">
              <thead><tr><th>Utilisateur</th><th>Rôle</th><th>Ville</th><th>Inscription</th><th>Statut</th><th className="text-right">Action</th></tr></thead>
              <tbody>
                {filtered.map((u) => (
                  <tr key={u.id}>
                    <td className="min-w-[260px] align-middle">
                      <p className="font-semibold">{u.full_name}</p>
                      <p className="text-xs text-muted">{u.email}{u.phone ? ` · ${u.phone}` : ''}</p>
                    </td>
                    <td><span className="badge badge-green whitespace-nowrap capitalize">{u.role}</span></td>
                    <td className="text-muted">{u.city || '—'}</td>
                    <td className="text-muted">{dateFr(u.created_at)}</td>
                    <td><span className={cx('badge', u.is_active !== false ? 'badge-green' : 'badge-red')}>{u.is_active !== false ? 'Actif' : 'Désactivé'}</span></td>
                    <td><div className="flex justify-end"><button onClick={() => toggle(u)} className={cx('btn btn-sm whitespace-nowrap', u.is_active !== false ? 'btn-danger' : 'btn-ghost')}>{u.is_active !== false ? 'Désactiver' : 'Réactiver'}</button></div></td>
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
