import { useEffect, useState } from 'react';
import { Plus, PackagePlus, CheckCircle2, Clock, Truck } from 'lucide-react';
import { api } from '../../lib/api';
import type { Depot, Product, Supply, Supplier, Delivery } from '../../lib/types';
import { formatXOF, dateFr, SUPPLY_STEPS, SUPPLY_STATUS_META, DELIVERY_STATUS_META, cx } from '../../lib/utils';
import StatusBadge from '../../components/StatusBadge';
import Modal from '../../components/Modal';
import { SelectInput, TextInput, TextArea } from '../../components/Field';
import { FullLoader, ErrorBox, EmptyState } from '../../components/Feedback';
import { useToast } from '../../contexts/ToastContext';

export default function DepotSupplies() {
  const [supplies, setSupplies] = useState<Supply[] | null>(null);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({ supplier_id: '', product_id: '', quantity: '', unit_price: '', notes: '' });
  const { toast } = useToast();

  const load = async () => {
    setLoading(true);
    try {
      const [s, sup, pro] = await Promise.all([api<Supply[]>('/supplies'), api<Supplier[]>('/suppliers'), api<Product[]>('/catalog')]);
      setSupplies(s);
      setSuppliers(sup || []);
      setProducts(pro || []);
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { load(); }, []);

  const submit = async () => {
    setSubmitting(true);
    try {
      if (!form.supplier_id || !form.product_id) throw new Error('Fournisseur et produit requis.');
      const qty = Number(form.quantity);
      if (!Number.isInteger(qty) || qty < 1) throw new Error('Quantité invalide.');
      await api('/supplies', {
        method: 'POST',
        body: {
          supplier_id: Number(form.supplier_id),
          product_id: Number(form.product_id),
          quantity: qty,
          unit_price: form.unit_price ? Number(form.unit_price) : undefined,
          notes: form.notes || undefined,
        },
      });
      toast('Demande envoyée au fournisseur', 'success');
      setOpen(false);
      setForm({ supplier_id: '', product_id: '', quantity: '', unit_price: '', notes: '' });
      load();
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const receive = async (s: Supply) => {
    try {
      await api('/supplies', { method: 'PATCH', body: { id: s.id, action: 'reception' } });
      toast(`Réception confirmée : +${s.quantity} bouteilles ajoutées au stock`, 'success');
      load();
    } catch (e) {
      toast((e as Error).message, 'error');
    }
  };

  if (loading) return <FullLoader label="Chargement des approvisionnements…" />;
  if (error) return <ErrorBox message={error} onRetry={load} />;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold">Approvisionnements</h1>
          <p className="mt-1 text-sm text-muted">Demandez du stock aux fournisseurs et suivez le transport jusqu'à la réception.</p>
        </div>
        <button onClick={() => setOpen(true)} className="btn btn-primary btn-sm"><Plus size={15} /> Nouvelle demande</button>
      </div>

      {!supplies || supplies.length === 0 ? (
        <div className="mt-6"><EmptyState icon={<PackagePlus size={32} />} title="Aucun approvisionnement" hint="Créez une demande pour réapprovisionner votre stock." action={<button className="btn btn-primary btn-sm" onClick={() => setOpen(true)}><Plus size={15} /> Nouvelle demande</button>} /></div>
      ) : (
        <div className="mt-5 space-y-3">
          {supplies.map((s) => {
            const idx = SUPPLY_STEPS.indexOf(s.status as (typeof SUPPLY_STEPS)[number]);
            const d: Delivery | null = s.delivery || null;
            return (
              <div key={s.id} className="card p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-display font-bold">{s.ref} <span className="ml-2 text-sm font-normal text-muted">{s.product?.brand} {s.product?.capacity_kg} kg × {s.quantity}</span></p>
                    <p className="mt-0.5 text-xs text-muted">
                      {s.supplier?.name || 'Fournisseur'} · créée le {dateFr(s.created_at)}
                      {s.unit_price ? ` · prix proposé ${formatXOF(s.unit_price)}/bouteille` : ' · prix à convenir'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {d && <span className="badge badge-dark"><Truck size={12} /> {DELIVERY_STATUS_META[d.status]?.label || d.status}</span>}
                    <StatusBadge status={s.status} kind="supply" />
                    {s.status === 'livree' && (
                      <button onClick={() => receive(s)} className="btn btn-primary btn-sm"><CheckCircle2 size={14} /> Confirmer la réception</button>
                    )}
                  </div>
                </div>
                <div className="mt-3 flex items-center gap-1.5">
                  {SUPPLY_STEPS.map((st, i) => (
                    <div key={st} className="flex flex-1 items-center gap-1.5">
                      <span className={cx('h-2 flex-1 rounded-full', i <= idx ? 'bg-leaf-500' : 'bg-line')} title={SUPPLY_STATUS_META[st]?.label} />
                    </div>
                  ))}
                </div>
                <div className="mt-1.5 flex justify-between text-[10px] text-muted">
                  {SUPPLY_STEPS.map((st) => <span key={st}>{SUPPLY_STATUS_META[st]?.label}</span>)}
                </div>
                {d && [
                  'planifiee', 'chargement', 'depart', 'transport', 'arrivee', 'dechargement'
                ].includes(d.status) && (
                  <p className="mt-2 flex items-center gap-1.5 text-xs text-forest-700"><Clock size={12} /> Transport en cours ({DELIVERY_STATUS_META[d.status]?.label}) — dernière mise à jour {dateFr(d.updated_at, true)}</p>
                )}
              </div>
            );
          })}
        </div>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title="Nouvelle demande d'approvisionnement">
        <div className="space-y-4">
          <SelectInput label="Fournisseur" required value={form.supplier_id} onChange={(e) => setForm((f) => ({ ...f, supplier_id: e.target.value }))}>
            <option value="">Choisir…</option>
            {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.city}) {s.is_verified ? '· vérifié' : ''}</option>)}
          </SelectInput>
          <SelectInput label="Produit" required value={form.product_id} onChange={(e) => setForm((f) => ({ ...f, product_id: e.target.value }))}>
            <option value="">Choisir…</option>
            {products.map((p) => <option key={p.id} value={p.id}>{p.brand} — {p.capacity_kg} kg — {p.color}</option>)}
          </SelectInput>
          <div className="grid grid-cols-2 gap-3">
            <TextInput label="Quantité (bouteilles)" required type="number" min={1} value={form.quantity} onChange={(e) => setForm((f) => ({ ...f, quantity: e.target.value }))} placeholder="Ex : 60" />
            <TextInput label="Prix unitaire proposé (FCFA)" type="number" value={form.unit_price} onChange={(e) => setForm((f) => ({ ...f, unit_price: e.target.value }))} placeholder="Optionnel" />
          </div>
          <TextArea label="Notes" value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} placeholder="Contraintes de livraison, accès, horaires…" />
          <div className="flex justify-end gap-2">
            <button className="btn btn-ghost" onClick={() => setOpen(false)}>Annuler</button>
            <button className="btn btn-primary" onClick={submit} disabled={submitting}>{submitting ? 'Envoi…' : 'Envoyer la demande'}</button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
