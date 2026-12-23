import { useEffect, useRef, useState } from 'react';
import { Plus, Pencil, Trash2, Camera, UploadCloud, X } from 'lucide-react';
import { api } from '../../lib/api';
import type { Product, Supplier } from '../../lib/types';
import { photoFor, cx } from '../../lib/utils';
import Modal from '../../components/Modal';
import { TextInput, SelectInput, TextArea } from '../../components/Field';
import { FullLoader, ErrorBox, TableSkeleton, EmptyState } from '../../components/Feedback';
import { useToast } from '../../contexts/ToastContext';

const COLORS = ['rouge', 'bleu', 'vert', 'gris', 'orange', 'blanc'];

export default function SupplierProducts() {
  const [products, setProducts] = useState<Product[] | null>(null);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [mineId, setMineId] = useState<number | null>(null);
  const [supplierVerified, setSupplierVerified] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [modal, setModal] = useState<{ open: boolean; edit?: Product }>({ open: false });
  const [form, setForm] = useState({ brand: '', capacity_kg: '', color: 'rouge', description: '', image_url: '' });
  const [saving, setSaving] = useState(false);
  const [photoUploading, setPhotoUploading] = useState(false);
  const importPhotoRef = useRef<HTMLInputElement>(null);
  const cameraPhotoRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const load = async () => {
    try {
      const [p, s, me] = await Promise.all([api<Product[]>('/catalog?mine=1'), api<Supplier[]>('/suppliers'), api<{ supplier: Supplier | null }>('/suppliers?me=1')]);
      setProducts(p);
      setSuppliers(s || []);
      setMineId(me.supplier?.id ?? null);
      setSupplierVerified(me.supplier?.is_verified ?? null);
      setError(null);
    } catch (e) { setError((e as Error).message); }
  };
  useEffect(() => { load(); }, []);

  const openCreate = () => { setForm({ brand: '', capacity_kg: '', color: 'rouge', description: '', image_url: '' }); setModal({ open: true }); };
  const openEdit = (p: Product) => { setForm({ brand: p.brand, capacity_kg: String(p.capacity_kg), color: p.color, description: p.description || '', image_url: p.image_url || '' }); setModal({ open: true, edit: p }); };

  const uploadImage = async (file?: File) => {
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      toast('Format non autorisé. Utilisez JPG, PNG ou WEBP.', 'error');
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      toast('La photo ne doit pas dépasser 4 Mo.', 'error');
      return;
    }
    setPhotoUploading(true);
    try {
      const base64 = await new Promise<string>((res, rej) => {
        const fr = new FileReader();
        fr.onload = () => res(String(fr.result).split(',')[1] || '');
        fr.onerror = () => rej(new Error('Lecture de la photo impossible.'));
        fr.readAsDataURL(file);
      });
      const result = await api<{ url: string }>('/upload', { method: 'POST', body: { fileName: file.name || 'photo-produit.jpg', fileBase64: base64, contentType: file.type } });
      setForm((f) => ({ ...f, image_url: result.url }));
      toast('Photo du produit enregistrée', 'success');
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setPhotoUploading(false);
    }
  };

  const save = async () => {
    if (form.brand.trim().length < 2) { toast('Marque requise', 'error'); return; }
    const cap = Number(form.capacity_kg);
    if (!Number.isInteger(cap) || cap <= 0 || cap > 100) { toast('La capacité doit être un nombre entier de 1 à 100 kg', 'error'); return; }
    setSaving(true);
    try {
      if (modal.edit) {
        await api('/catalog', { method: 'PATCH', body: { id: modal.edit.id, ...form, capacity_kg: cap } });
        toast('Produit mis à jour', 'success');
      } else {
        await api('/catalog', { method: 'POST', body: { ...form, capacity_kg: cap } });
        toast('Produit créé', 'success');
      }
      setModal({ open: false });
      load();
    } catch (e) { toast((e as Error).message, 'error'); } finally { setSaving(false); }
  };

  const remove = async (p: Product) => {
    if (!window.confirm(`Supprimer le produit ${p.brand} ${p.capacity_kg} kg ?`)) return;
    try {
      await api('/catalog', { method: 'DELETE', body: { id: p.id } });
      toast('Produit supprimé', 'success');
      load();
    } catch (e) { toast((e as Error).message, 'error'); }
  };

  if (error) return <ErrorBox message={error} onRetry={load} />;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold">Produits</h1>
          <p className="mt-1 text-sm text-muted">Ajoutez les références de bouteilles que votre entreprise fournit aux dépôts BON GAZ.</p>
        </div>
        <button onClick={openCreate} className="btn btn-primary btn-sm"><Plus size={15} /> Ajouter une référence</button>
      </div>

      <div className="mt-5 rounded-xl border border-forest-200 bg-forest-50 p-4 text-sm text-forest-950">
        <p className="font-bold">Votre rôle : créer les références de gaz.</p>
        <p className="mt-1">Renseignez la marque, la capacité, la couleur et la photo. Après vérification de votre entreprise par BON GAZ, ces références seront proposées aux dépôts. Chaque dépôt fixe ensuite son prix de vente au client et gère son propre stock : vous ne modifiez pas les prix de vente des dépôts.</p>
        {supplierVerified === false && <p className="mt-2 font-semibold text-amber-800">Votre entreprise est en attente de vérification. Vos références ne seront pas visibles dans la recherche publique avant validation.</p>}
      </div>

      <div className="card mt-5 overflow-hidden">
        {!products ? <TableSkeleton rows={8} /> : products.length === 0 ? (
          <div className="p-6"><EmptyState title="Catalogue vide" /></div>
        ) : (
          <div className="overflow-x-auto scroll-thin">
            <table className="table-bon">
              <thead><tr><th>Produit</th><th>Marque</th><th>Capacité</th><th>Couleur</th><th>Fournisseur</th><th className="text-right">Actions</th></tr></thead>
              <tbody>
                {products.map((p) => {
                  const mine = mineId != null && p.supplier_id === mineId;
                  return (
                    <tr key={p.id} className={cx(mine && 'bg-leaf-50/50')}>
                      <td>
                        <div className="flex items-center gap-2.5">
                          <img src={p.image_url || photoFor(Number(p.capacity_kg), p.color)} alt="" className="h-11 w-11 rounded-lg bg-forest-50 object-contain p-1" />
                          <div>
                            <p className="font-semibold">{p.brand}</p>
                            {p.description && <p className="max-w-[220px] truncate text-xs text-muted">{p.description}</p>}
                          </div>
                        </div>
                      </td>
                      <td className="text-muted">{p.brand}</td>
                      <td className="font-semibold">{p.capacity_kg} kg</td>
                      <td><span className="badge badge-gray capitalize">{p.color}</span></td>
                      <td className="text-muted">{mine ? <span className="badge badge-green">Mon entreprise</span> : suppliers.find((s) => s.id === p.supplier_id)?.name || 'BON GAZ'}</td>
                      <td>
                        <div className="flex justify-end gap-1.5">
                          {mine && (
                            <>
                              <button onClick={() => openEdit(p)} className="btn btn-ghost btn-sm" aria-label="Modifier"><Pencil size={14} /></button>
                              <button onClick={() => remove(p)} className="btn btn-danger btn-sm" aria-label="Supprimer"><Trash2 size={14} /></button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal open={modal.open} onClose={() => setModal({ open: false })} title={modal.edit ? 'Modifier le produit' : 'Nouveau produit'}>
        <div className="space-y-4">
          <TextInput label="Marque" required value={form.brand} onChange={(e) => setForm((f) => ({ ...f, brand: e.target.value }))} placeholder="Marque du produit" />
          <div className="grid grid-cols-2 gap-3">
            <TextInput label="Capacité (kg)" required type="number" step="1" min="1" max="100" value={form.capacity_kg} onChange={(e) => setForm((f) => ({ ...f, capacity_kg: e.target.value }))} placeholder="Ex : 12.5" />
            <SelectInput label="Couleur" value={form.color} onChange={(e) => setForm((f) => ({ ...f, color: e.target.value }))}>
              {COLORS.map((c) => <option key={c} value={c}>{c}</option>)}
            </SelectInput>
          </div>
          <TextArea label="Description" value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} placeholder="Usage, particularités…" />
          <div>
            <span className="label">Photo du produit (facultatif)</span>
            <div className="rounded-xl border border-dashed border-forest-200 bg-forest-50/40 p-3">
              <div className="flex flex-wrap items-center gap-3">
                {form.image_url ? (
                  <div className="relative">
                    <img src={form.image_url} alt="Aperçu du produit" className="h-20 w-20 rounded-lg border border-forest-200 bg-white object-contain p-1" />
                    <button type="button" onClick={() => setForm((f) => ({ ...f, image_url: '' }))} className="absolute -right-2 -top-2 rounded-full bg-white p-1 text-muted shadow" aria-label="Supprimer la photo"><X size={14} /></button>
                  </div>
                ) : (
                  <div className="flex h-20 w-20 items-center justify-center rounded-lg bg-white text-forest-700"><Camera size={25} /></div>
                )}
                <div className="flex flex-1 flex-wrap gap-2">
                  <button type="button" className="btn btn-primary btn-sm" disabled={photoUploading} onClick={() => importPhotoRef.current?.click()}><UploadCloud size={15} /> Importer</button>
                  <button type="button" className="btn btn-ghost btn-sm" disabled={photoUploading} onClick={() => cameraPhotoRef.current?.click()}><Camera size={15} /> Appareil photo</button>
                </div>
              </div>
              <input ref={importPhotoRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => { void uploadImage(e.target.files?.[0]); e.currentTarget.value = ''; }} />
              <input ref={cameraPhotoRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { void uploadImage(e.target.files?.[0]); e.currentTarget.value = ''; }} />
              <p className="mt-2 text-center text-xs text-muted">{photoUploading ? 'Envoi de la photo…' : 'Importez une photo ou prenez-la en temps réel · JPG, PNG ou WEBP · 4 Mo max.'}</p>
            </div>
            {!form.image_url && <p className="mt-1 text-xs text-muted">Par défaut : visuel selon capacité/couleur.</p>}
          </div>
          <div className="flex justify-end gap-2">
            <button className="btn btn-ghost" onClick={() => setModal({ open: false })}>Annuler</button>
            <button className="btn btn-primary" onClick={save} disabled={saving}>{saving ? 'Enregistrement…' : 'Enregistrer'}</button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
