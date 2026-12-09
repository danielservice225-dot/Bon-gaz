import { useEffect, useMemo, useState } from 'react';
import { Plus, Pencil, Trash2, Camera, Search, Package, Boxes } from 'lucide-react';
import { api } from '../../lib/api';
import type { Product, Supplier } from '../../lib/types';
import { photoFor, cx } from '../../lib/utils';
import Modal from '../../components/Modal';
import { TextInput, SelectInput, TextArea } from '../../components/Field';
import { FullLoader, ErrorBox, EmptyState } from '../../components/Feedback';
import { useToast } from '../../contexts/ToastContext';

const COLORS = ['rouge', 'bleu', 'vert', 'gris', 'orange', 'blanc', 'noir', 'jaune'];

type ProductForm = {
  brand: string;
  capacity_kg: string;
  color: string;
  description: string;
  image_url: string;
  supplier_id: string;
};

const EMPTY_FORM: ProductForm = {
  brand: '',
  capacity_kg: '',
  color: 'rouge',
  description: '',
  image_url: '',
  supplier_id: '',
};

export default function AdminProducts() {
  const [products, setProducts] = useState<Product[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [supplierFilter, setSupplierFilter] = useState('all');
  const [modal, setModal] = useState<{ open: boolean; edit?: Product }>({ open: false });
  const [form, setForm] = useState<ProductForm>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const { toast } = useToast();

  const load = async () => {
    setLoading(true);
    try {
      const [catalog, companies] = await Promise.all([
        api<Product[]>('/catalog'),
        api<Supplier[]>('/suppliers'),
      ]);
      setProducts(catalog || []);
      setSuppliers(companies || []);
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const filtered = useMemo(() => products.filter((p) => {
    const text = `${p.brand} ${p.capacity_kg} ${p.color} ${p.description || ''}`.toLowerCase();
    const matchesText = text.includes(query.toLowerCase().trim());
    const matchesSupplier = supplierFilter === 'all'
      || (supplierFilter === 'none' ? p.supplier_id == null && p.created_by_depot_id == null : p.supplier_id === Number(supplierFilter));
    return matchesText && matchesSupplier;
  }), [products, query, supplierFilter]);

  const openCreate = () => {
    setForm(EMPTY_FORM);
    setModal({ open: true });
  };

  const openEdit = (product: Product) => {
    setForm({
      brand: product.brand,
      capacity_kg: String(product.capacity_kg),
      color: product.color,
      description: product.description || '',
      image_url: product.image_url || '',
      supplier_id: product.supplier_id == null ? '' : String(product.supplier_id),
    });
    setModal({ open: true, edit: product });
  };

  const uploadImage = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      toast('Choisissez un fichier image.', 'error');
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      toast('La photo doit peser 4 Mo maximum.', 'error');
      return;
    }
    setUploading(true);
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result).split(',')[1]);
        reader.onerror = () => reject(new Error('Lecture de la photo impossible.'));
        reader.readAsDataURL(file);
      });
      const result = await api<{ url: string }>('/upload', {
        method: 'POST',
        body: { fileName: file.name, fileBase64: base64, contentType: file.type },
      });
      setForm((current) => ({ ...current, image_url: result.url }));
      toast('Photo enregistrée.', 'success');
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setUploading(false);
    }
  };

  const save = async () => {
    const capacity = Number(form.capacity_kg);
    if (form.brand.trim().length < 2) {
      toast('La marque est obligatoire.', 'error');
      return;
    }
    if (!Number.isInteger(capacity) || capacity < 1 || capacity > 100) {
      toast('La capacité doit être un nombre entier de 1 à 100 kg.', 'error');
      return;
    }
    if (!form.color) {
      toast('Choisissez la couleur de la bouteille.', 'error');
      return;
    }

    setSaving(true);
    try {
      const body = {
        brand: form.brand.trim(),
        capacity_kg: capacity,
        color: form.color,
        description: form.description.trim(),
        image_url: form.image_url || null,
        supplier_id: form.supplier_id ? Number(form.supplier_id) : null,
      };
      if (modal.edit) {
        await api('/catalog', { method: 'PATCH', body: { id: modal.edit.id, ...body } });
        toast('Référence de gaz mise à jour.', 'success');
      } else {
        await api('/catalog', { method: 'POST', body });
        toast('Référence de gaz ajoutée au catalogue.', 'success');
      }
      setModal({ open: false });
      await load();
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const remove = async (product: Product) => {
    if (!window.confirm(`Supprimer ${product.brand} ${product.capacity_kg} kg du catalogue ? Cette action est impossible si un dépôt utilise déjà cette référence.`)) return;
    try {
      await api('/catalog', { method: 'DELETE', body: { id: product.id } });
      toast('Référence supprimée.', 'success');
      await load();
    } catch (e) {
      toast((e as Error).message, 'error');
    }
  };

  if (loading) return <FullLoader label="Chargement du catalogue national…" />;
  if (error) return <ErrorBox message={error} onRetry={load} />;

  const assignedCount = products.filter((p) => p.supplier_id != null).length;
  const unassignedCount = products.length - assignedCount;

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-forest-600">Gestion commerciale</p>
          <h1 className="mt-1 font-display text-2xl font-extrabold">Catalogue des bouteilles de gaz</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted">Créez les références officielles, associez-les aux fournisseurs et rendez-les disponibles aux dépôts.</p>
        </div>
        <button onClick={openCreate} className="btn btn-primary btn-sm"><Plus size={15} /> Ajouter une référence</button>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        <div className="card flex items-center gap-3 p-4">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-forest-50 text-forest-700"><Package size={19} /></span>
          <div><p className="text-xs text-muted">Références de gaz</p><p className="text-xl font-extrabold tabular-nums">{products.length}</p></div>
        </div>
        <div className="card flex items-center gap-3 p-4">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-leaf-50 text-leaf-700"><Boxes size={19} /></span>
          <div><p className="text-xs text-muted">Liées à un fournisseur</p><p className="text-xl font-extrabold tabular-nums">{assignedCount}</p></div>
        </div>
        <div className="card flex items-center gap-3 p-4">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-mist text-muted"><Package size={19} /></span>
          <div><p className="text-xs text-muted">Sans fournisseur associé</p><p className="text-xl font-extrabold tabular-nums">{unassignedCount}</p></div>
        </div>
      </div>

      <div className="card mt-5 p-3">
        <div className="grid gap-3 sm:grid-cols-[1fr_240px]">
          <div className="relative">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input className="input w-full pl-9" placeholder="Rechercher une marque, capacité, couleur…" value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
          <select className="input w-full" value={supplierFilter} onChange={(e) => setSupplierFilter(e.target.value)}>
            <option value="all">Tous les fournisseurs</option>
            <option value="none">Sans fournisseur associé</option>
            {suppliers.map((supplier) => <option key={supplier.id} value={supplier.id}>{supplier.name}</option>)}
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="mt-5"><EmptyState icon={<Package size={30} />} title="Aucune référence trouvée" hint="Ajoutez une référence de gaz ou modifiez les filtres de recherche." action={<button className="btn btn-primary btn-sm" onClick={openCreate}><Plus size={14} /> Ajouter une référence</button>} /></div>
      ) : (
        <div className="card mt-5 overflow-hidden">
          <div className="overflow-x-auto scroll-thin">
            <table className="table-bon">
              <thead><tr><th>Article</th><th>Capacité</th><th>Couleur</th><th>Fournisseur</th><th>Statut</th><th className="text-right">Actions</th></tr></thead>
              <tbody>
                {filtered.map((product) => {
                  const supplier = suppliers.find((item) => item.id === product.supplier_id);
                  const depotOrigin = product.created_by_depot_id != null;
                  return (
                    <tr key={product.id}>
                      <td>
                        <div className="flex items-center gap-3">
                          <img src={product.image_url || photoFor(product.capacity_kg, product.color)} alt="" className="h-12 w-12 rounded-lg bg-forest-50 object-contain p-1" />
                          <div><p className="font-semibold">{product.brand}</p><p className="max-w-[240px] truncate text-xs text-muted">{product.description || 'Aucune description'}</p></div>
                        </div>
                      </td>
                      <td className="font-semibold">{product.capacity_kg} kg</td>
                      <td><span className="badge badge-gray capitalize">{product.color}</span></td>
                      <td>{supplier?.name || (depotOrigin ? <span className="text-muted">Dépôt #{product.created_by_depot_id}</span> : <span className="text-muted">Catalogue BON GAZ</span>)}</td>
                      <td>{supplier ? <span className="badge badge-green">Fournisseur associé</span> : depotOrigin ? <span className="badge badge-gray">Proposé par un dépôt</span> : <span className="badge badge-gray">À attribuer</span>}</td>
                      <td><div className="flex justify-end gap-1.5">
                        <button onClick={() => openEdit(product)} className="btn btn-ghost btn-sm" aria-label="Modifier"><Pencil size={14} /></button>
                        <button onClick={() => remove(product)} className="btn btn-danger btn-sm" aria-label="Supprimer"><Trash2 size={14} /></button>
                      </div></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal open={modal.open} onClose={() => setModal({ open: false })} title={modal.edit ? 'Modifier la référence' : 'Ajouter une référence de gaz'}>
        <div className="space-y-4">
          <TextInput label="Marque commerciale" required value={form.brand} onChange={(e) => setForm((f) => ({ ...f, brand: e.target.value }))} placeholder="Nom de la marque de gaz" />
          <div className="grid grid-cols-2 gap-3">
            <TextInput label="Capacité (kg)" required type="number" step="1" value={form.capacity_kg} onChange={(e) => setForm((f) => ({ ...f, capacity_kg: e.target.value }))} placeholder="Ex. 6, 12 ou 15" />
            <SelectInput label="Couleur de la bouteille" value={form.color} onChange={(e) => setForm((f) => ({ ...f, color: e.target.value }))}>
              {COLORS.map((color) => <option key={color} value={color}>{color}</option>)}
            </SelectInput>
          </div>
          <SelectInput label="Fournisseur qui propose cet article" value={form.supplier_id} onChange={(e) => setForm((f) => ({ ...f, supplier_id: e.target.value }))}>
            <option value="">Catalogue BON GAZ — non attribué</option>
            {suppliers.map((supplier) => <option key={supplier.id} value={supplier.id}>{supplier.name} · {supplier.city}</option>)}
          </SelectInput>
          <TextArea label="Description" value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} placeholder="Informations utiles sur cette bouteille…" />
          <div>
            <span className="label">Photo réelle de la bouteille</span>
            <div className="mt-2 flex items-center gap-3">
              {form.image_url ? <img src={form.image_url} alt="Aperçu de la bouteille" className="h-20 w-20 rounded-xl bg-forest-50 object-contain p-1" /> : <span className="flex h-20 w-20 items-center justify-center rounded-xl bg-mist text-muted"><Camera size={22} /></span>}
              <label className={cx('btn btn-ghost btn-sm cursor-pointer', uploading && 'pointer-events-none opacity-50')}>
                {uploading ? 'Envoi…' : 'Choisir une photo'}
                <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" disabled={uploading} onChange={(e) => e.target.files?.[0] && uploadImage(e.target.files[0])} />
              </label>
            </div>
          </div>
          <div className="flex justify-end gap-2 border-t border-line pt-3">
            <button className="btn btn-ghost btn-sm" onClick={() => setModal({ open: false })}>Annuler</button>
            <button className="btn btn-primary btn-sm" disabled={saving || uploading} onClick={save}>{saving ? 'Enregistrement…' : modal.edit ? 'Enregistrer' : 'Ajouter au catalogue'}</button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
