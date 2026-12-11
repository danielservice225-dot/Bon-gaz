import { useEffect, useState } from 'react';
import { Camera, ClipboardList, RefreshCw, ShieldAlert, Check, X } from 'lucide-react';
import { api } from '../../lib/api';
import { dateFr, timeAgo } from '../../lib/utils';
import { ErrorBox, EmptyState, FullLoader } from '../../components/Feedback';
import { useToast } from '../../contexts/ToastContext';

type Photo = {
  id: string; user_id: string; photo_kind: string; description: string | null;
  status: string; moderation_note: string | null; created_at: string; signed_url: string | null;
  user: { full_name: string; email: string; phone: string | null; role: string; city: string | null } | null;
};
type Activity = {
  id: number; actor_id: string | null; actor_role: string | null; action: string;
  entity_table: string; entity_id: string | null; changed_fields: string[]; created_at: string;
  actor: { full_name: string; email: string } | null;
};
const statusLabel: Record<string, string> = { pending: 'À examiner', approved: 'Approuvée', rejected: 'Refusée', flagged: 'Signalée' };

export default function AdminSafetyCenter() {
  const [tab, setTab] = useState<'photos' | 'activities'>('photos');
  const [photos, setPhotos] = useState<Photo[] | null>(null);
  const [activities, setActivities] = useState<Activity[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [filter, setFilter] = useState('pending');
  const { toast } = useToast();

  const load = async () => {
    setError(null);
    try {
      const [p, a] = await Promise.all([api<{items: Photo[]}>('/photos'), api<Activity[]>('/admin?view=activity')]);
      setPhotos(p.items || []);
      setActivities(a || []);
    } catch (e) { setError((e as Error).message); }
  };
  useEffect(() => { const timer = window.setTimeout(() => { void load(); }, 0); return () => window.clearTimeout(timer); }, []);

  const moderate = async (photo: Photo, status: 'approved' | 'rejected' | 'flagged') => {
    setBusy(photo.id);
    try {
      await api('/photos', { method: 'PATCH', body: { id: photo.id, status } });
      toast(status === 'approved' ? 'Photo approuvée' : status === 'rejected' ? 'Photo refusée' : 'Photo signalée', 'success');
      await load();
    } catch (e) { toast((e as Error).message, 'error'); }
    finally { setBusy(null); }
  };

  const visiblePhotos = (photos || []).filter(p => filter === 'all' || p.status === filter);
  if (!photos && !error) return <FullLoader label="Chargement du centre de contrôle…" />;

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3 border-b border-line pb-5">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-forest-700">Sécurité & modération</p>
          <h1 className="mt-1 font-display text-2xl font-extrabold">Centre de contrôle</h1>
          <p className="mt-1 text-sm text-muted">Photos envoyées, comptes associés et journal des modifications enregistrées.</p>
        </div>
        <button className="btn btn-ghost btn-sm" onClick={() => void load()}><RefreshCw size={15}/> Actualiser</button>
      </header>
      {error && <ErrorBox message={error} onRetry={load}/>}
      <div className="flex flex-wrap gap-2">
        <button onClick={() => setTab('photos')} className={`btn btn-sm ${tab === 'photos' ? 'btn-primary' : 'btn-ghost'}`}><Camera size={15}/> Photos ({photos?.length || 0})</button>
        <button onClick={() => setTab('activities')} className={`btn btn-sm ${tab === 'activities' ? 'btn-primary' : 'btn-ghost'}`}><ClipboardList size={15}/> Activités ({activities?.length || 0})</button>
      </div>
      {tab === 'photos' ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted">Les nouvelles photos restent privées jusqu'à leur examen.</p>
            <select className="input w-auto" value={filter} onChange={e => setFilter(e.target.value)}>
              <option value="pending">À examiner</option><option value="approved">Approuvées</option>
              <option value="rejected">Refusées</option><option value="flagged">Signalées</option><option value="all">Toutes</option>
            </select>
          </div>
          {!visiblePhotos.length ? <div className="card p-8"><EmptyState title="Aucune photo dans cette catégorie" hint="Les photos envoyées par les clients apparaîtront ici."/></div> :
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {visiblePhotos.map(photo => (
                <article key={photo.id} className="card overflow-hidden">
                  {photo.signed_url ? <a href={photo.signed_url} target="_blank" rel="noreferrer"><img src={photo.signed_url} alt="Photo envoyée par un utilisateur" className="h-56 w-full object-cover"/></a> :
                    <div className="flex h-56 items-center justify-center bg-mist text-muted">Image indisponible</div>}
                  <div className="space-y-2 p-4">
                    <div className="flex items-center justify-between gap-2"><span className="badge badge-green">{statusLabel[photo.status] || photo.status}</span><span className="text-xs text-muted">{dateFr(photo.created_at)}</span></div>
                    <p className="font-semibold">{photo.user?.full_name || 'Compte inconnu'}</p>
                    <p className="break-all text-xs text-muted">{photo.user?.email || photo.user_id}</p>
                    {photo.user?.phone && <p className="text-xs text-muted">{photo.user.phone}</p>}
                    <p className="text-sm">{photo.description || 'Aucune description fournie.'}</p>
                    <p className="text-xs text-muted">Type : {photo.photo_kind}</p>
                    {photo.moderation_note && <p className="rounded-lg bg-mist p-2 text-xs">{photo.moderation_note}</p>}
                    {photo.status === 'pending' && <div className="grid grid-cols-3 gap-2 pt-2">
                      <button disabled={busy === photo.id} onClick={() => moderate(photo, 'approved')} className="btn btn-primary btn-sm"><Check size={14}/> Valider</button>
                      <button disabled={busy === photo.id} onClick={() => moderate(photo, 'rejected')} className="btn btn-danger btn-sm"><X size={14}/> Refuser</button>
                      <button disabled={busy === photo.id} onClick={() => moderate(photo, 'flagged')} className="btn btn-ghost btn-sm"><ShieldAlert size={14}/> Signaler</button>
                    </div>}
                  </div>
                </article>
              ))}
            </div>}
        </>
      ) : (
        <section className="card overflow-hidden">
          <div className="border-b border-line p-4"><h2 className="font-display font-bold">Journal des activités enregistrées</h2><p className="mt-1 text-xs text-muted">Historique des insertions, modifications et suppressions sur les principales données métier.</p></div>
          {!activities?.length ? <div className="p-8"><EmptyState title="Aucune activité enregistrée"/></div> :
            <div className="divide-y divide-line">
              {activities.map(item => <article key={item.id} className="grid gap-2 p-4 sm:grid-cols-[1fr_auto]">
                <div>
                  <p className="font-semibold">{item.action.toUpperCase()} · {item.entity_table} {item.entity_id ? `#${item.entity_id}` : ''}</p>
                  <p className="text-sm text-muted">{item.actor?.full_name || 'Action système / compte supprimé'} {item.actor?.email ? `· ${item.actor.email}` : ''} · {item.actor_role || 'rôle inconnu'}</p>
                  <p className="mt-1 text-xs text-muted">Champs concernés : {item.changed_fields?.join(', ') || 'non précisés'}</p>
                </div>
                <time className="text-xs text-muted">{timeAgo(item.created_at)}</time>
              </article>)}
            </div>}
        </section>
      )}
    </div>
  );
}