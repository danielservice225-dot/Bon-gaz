import { useEffect, useState } from 'react';
import { Plus, Truck as TruckIcon, Link2, Trash2, Pencil } from 'lucide-react';
import { api } from '../../lib/api';
import type { Truck } from '../../lib/types';
import Modal from '../../components/Modal';
import { TextInput, SelectInput } from '../../components/Field';
import { FullLoader, ErrorBox, EmptyState } from '../../components/Feedback';
import { useToast } from '../../contexts/ToastContext';
import { cx } from '../../lib/utils';

interface Driver { id: string; full_name: string; email: string; phone: string | null; supplier_id: number | null; is_active: boolean; }

export default function SupplierFleet() {
  const [trucks, setTrucks] = useState<Truck[] | null>(null);
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [editTruck, setEditTruck] = useState<Truck | null>(null);
  const [form, setForm] = useState({ plate: '', model: '', capacity_kg: '' });
  const [linkEmail, setLinkEmail] = useState('');
  const { toast } = useToast();

  const load = async () => {
    try {
      const res = await api<{ trucks: Truck[]; drivers: Driver[] }>('/fleet');
      setTrucks(res.trucks);
      setDrivers(res.drivers || []);
      setError(null);
    } catch (e) { setError((e as Error).message); }
  };
  useEffect(() => { load(); }, []);

  const addTruck = async () => {
    if (!form.plate.trim()) { toast('Immatriculation requise', 'error'); return; }
    try {
      await api('/fleet', { method: 'POST', body: { plate: form.plate, model: form.model, capacity_kg: form.capacity_kg ? Number(form.capacity_kg) : null } });
      toast('Camion ajouté', 'success');
      setAddOpen(false);
      setForm({ plate: '', model: '', capacity_kg: '' });
      load();
    } catch (e) { toast((e as Error).message, 'error'); }
  };

  const patchTruck = async (id: number, body: Record<string, unknown>) => {
    try {
      await api('/fleet', { method: 'PATCH', body: { id, ...body } });
      load();
    } catch (e) { toast((e as Error).message, 'error'); }
  };

  const removeTruck = async (t: Truck) => {
    if (!window.confirm(`Supprimer le camion ${t.plate} ?`)) return;
    try {
      await api('/fleet', { method: 'DELETE', body: { id: t.id } });
      toast('Camion supprimé', 'success');
      load();
    } catch (e) { toast((e as Error).message, 'error'); }
  };

  const linkDriver = async () => {
    if (!linkEmail.trim()) { toast('Email requis', 'error'); return; }
    try {
      await api('/fleet', { method: 'PATCH', body: { action: 'link_driver', email: linkEmail } });
      toast('Chauffeur lié à votre entreprise', 'success');
      setLinkEmail('');
      load();
    } catch (e) { toast((e as Error).message, 'error'); }
  };

  const unlinkDriver = async (d: Driver) => {
    try {
      await api('/fleet', { method: 'PATCH', body: { action: 'unlink_driver', profile_id: d.id } });
      toast('Chauffeur délié', 'info');
      load();
    } catch (e) { toast((e as Error).message, 'error'); }
  };

  if (error) return <ErrorBox message={error} onRetry={load} />;
  if (!trucks) return <FullLoader />;

  const linked = drivers.filter((d) => d.supplier_id != null);
  const available = drivers.filter((d) => d.supplier_id == null);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold">Flotte & chauffeurs</h1>
          <p className="mt-1 text-sm text-muted">Camions, affectations et conducteurs autorisés.</p>
        </div>
        <button onClick={() => setAddOpen(true)} className="btn btn-primary btn-sm"><Plus size={15} /> Ajouter un camion</button>
      </div>

      <div className="card mt-5 overflow-hidden">
        {trucks.length === 0 ? (
          <div className="p-6"><EmptyState icon={<TruckIcon size={32} />} title="Aucun camion" hint="Ajoutez votre premier camion pour planifier des transports." /></div>
        ) : (
          <div className="overflow-x-auto scroll-thin">
            <table className="table-bon">
              <thead><tr><th>Immatriculation</th><th>Modèle</th><th>Capacité</th><th>Statut</th><th>Chauffeur attitré</th><th className="text-right">Actions</th></tr></thead>
              <tbody>
                {trucks.map((t) => (
                  <tr key={t.id}>
                    <td className="font-semibold">{t.plate}</td>
                    <td className="text-muted">{t.model || '—'}</td>
                    <td>{t.capacity_kg ? `${t.capacity_kg} kg` : '—'}</td>
                    <td>
                      <select className="input max-w-[170px] py-1.5 text-sm" value={t.status} onChange={(e) => patchTruck(t.id, { status: e.target.value })}>
                        <option value="disponible">Disponible</option>
                        <option value="en_mission">En mission</option>
                        <option value="maintenance">Maintenance</option>
                      </select>
                    </td>
                    <td>
                      <select className="input max-w-[190px] py-1.5 text-sm" value={t.driver_id || ''} onChange={(e) => patchTruck(t.id, { driver_id: e.target.value || null })}>
                        <option value="">Non affecté</option>
                        {linked.map((d) => <option key={d.id} value={d.id}>{d.full_name}</option>)}
                      </select>
                    </td>
                    <td>
                      <div className="flex justify-end gap-1.5">
                        <button onClick={() => setEditTruck(t)} className="btn btn-ghost btn-sm" aria-label="Modifier"><Pencil size={14} /></button>
                        <button onClick={() => removeTruck(t)} className="btn btn-danger btn-sm" aria-label="Supprimer"><Trash2 size={14} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        <div className="card p-5">
          <p className="font-display font-bold">Chauffeurs liés ({linked.length})</p>
          <ul className="mt-3 space-y-2">
            {linked.map((d) => (
              <li key={d.id} className="flex items-center justify-between rounded-xl border border-line px-3.5 py-2.5">
                <div>
                  <p className="text-sm font-semibold">{d.full_name}</p>
                  <p className="text-xs text-muted">{d.email}{d.phone ? ` · ${d.phone}` : ''}</p>
                </div>
                <button onClick={() => unlinkDriver(d)} className="btn btn-ghost btn-sm">Délier</button>
              </li>
            ))}
            {linked.length === 0 && <p className="py-4 text-center text-sm text-muted">Aucun chauffeur lié.</p>}
          </ul>
        </div>
        <div className="card p-5">
          <p className="flex items-center gap-2 font-display font-bold"><Link2 size={17} className="text-forest-600" /> Lier un chauffeur</p>
          <p className="mt-1 text-xs text-muted">Le chauffeur doit d'abord créer un compte BON GAZ avec le rôle « Chauffeur ».</p>
          <div className="mt-3 flex gap-2">
            <input className="input flex-1" type="email" placeholder="Adresse e-mail du chauffeur" value={linkEmail} onChange={(e) => setLinkEmail(e.target.value)} />
            <button onClick={linkDriver} className="btn btn-primary btn-sm">Lier</button>
          </div>
          {available.length > 0 && (
            <div className="mt-4">
              <p className="text-xs font-bold uppercase text-muted">Comptes chauffeurs disponibles</p>
              <ul className="mt-2 space-y-1.5">
                {available.map((d) => (
                  <li key={d.id} className="flex items-center justify-between text-sm">
                    <span>{d.full_name} <span className="text-xs text-muted">({d.email})</span></span>
                    <button onClick={async () => { await api('/fleet', { method: 'PATCH', body: { action: 'link_driver', email: d.email } }); toast('Chauffeur lié', 'success'); load(); }} className="btn btn-ghost btn-sm">Lier</button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Ajouter un camion">
        <div className="space-y-4">
          <TextInput label="Immatriculation" required value={form.plate} onChange={(e) => setForm((f) => ({ ...f, plate: e.target.value }))} placeholder="Immatriculation du véhicule" />
          <TextInput label="Modèle" value={form.model} onChange={(e) => setForm((f) => ({ ...f, model: e.target.value }))} placeholder="Marque et modèle du véhicule" />
          <TextInput label="Capacité totale (kg)" type="number" value={form.capacity_kg} onChange={(e) => setForm((f) => ({ ...f, capacity_kg: e.target.value }))} placeholder="Capacité en kilogrammes" />
          <div className="flex justify-end gap-2">
            <button className="btn btn-ghost" onClick={() => setAddOpen(false)}>Annuler</button>
            <button className="btn btn-primary" onClick={addTruck}>Ajouter</button>
          </div>
        </div>
      </Modal>

      <Modal open={!!editTruck} onClose={() => setEditTruck(null)} title={`Modifier ${editTruck?.plate || ''}`}>
        {editTruck && (
          <div className="space-y-4">
            <TextInput label="Immatriculation" value={editTruck.plate} onChange={(e) => setEditTruck({ ...editTruck, plate: e.target.value })} />
            <TextInput label="Modèle" value={editTruck.model || ''} onChange={(e) => setEditTruck({ ...editTruck, model: e.target.value })} />
            <SelectInput label="Statut" value={editTruck.status} onChange={(e) => setEditTruck({ ...editTruck, status: e.target.value })}>
              <option value="disponible">Disponible</option>
              <option value="en_mission">En mission</option>
              <option value="maintenance">Maintenance</option>
            </SelectInput>
            <div className="flex justify-end gap-2">
              <button className="btn btn-ghost" onClick={() => setEditTruck(null)}>Annuler</button>
              <button className="btn btn-primary" onClick={async () => { await patchTruck(editTruck.id, { plate: editTruck.plate, model: editTruck.model, status: editTruck.status }); setEditTruck(null); toast('Camion mis à jour', 'success'); }}>Enregistrer</button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
