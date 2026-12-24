import { useEffect, useState } from 'react';
import { ShieldCheck, UploadCloud, FileCheck2 } from 'lucide-react';
import { api } from '../lib/api';
import { useToast } from '../contexts/ToastContext';

type Verification = {
  status: string;
  document_type: string;
  document_expires_on: string;
  transport_type: string;
  vehicle_registration: string;
  vehicle_model: string | null;
  review_note: string | null;
} | null;

export default function DriverVerification() {
  const { toast } = useToast();
  const [status, setStatus] = useState<Verification>(null);
  const [type, setType] = useState('cni');
  const [number, setNumber] = useState('');
  const [expiry, setExpiry] = useState('');
  const [transport, setTransport] = useState('moto');
  const [registration, setRegistration] = useState('');
  const [model, setModel] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);

  const load = async () => setStatus(await api<Verification>('/driver-verification'));
  useEffect(() => { load().catch(e => toast((e as Error).message, 'error')); }, []);

  const submit = async () => {
    const selectedFile = file;
    if (!selectedFile || !number.trim() || !expiry || !registration.trim()) {
      toast('Complétez les informations et joignez votre pièce d’identité.', 'error');
      return;
    }
    if (selectedFile.size > 3 * 1024 * 1024) {
      toast('Document limité à 3 Mo.', 'error');
      return;
    }
    setBusy(true);
    try {
      const data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = reject;
        reader.readAsDataURL(selectedFile);
      });
      await api('/driver-verification', {
        method: 'POST',
        body: {
          document_type: type,
          document_number: number,
          document_expires_on: expiry,
          transport_type: transport,
          vehicle_registration: registration,
          vehicle_model: model,
          content_type: selectedFile.type,
          file_base64: data,
        },
      });
      toast('Document transmis. Votre compte reste en attente de validation.', 'success');
      setFile(null);
      await load();
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="page py-7">
      <div className="mx-auto max-w-2xl">
        <div className="card p-5 sm:p-7">
          <ShieldCheck size={30} className="text-forest-700" />
          <h1 className="mt-3 font-display text-2xl font-extrabold">Vérification obligatoire du livreur</h1>
          <p className="mt-2 text-sm text-muted">Pour protéger les clients et les dépôts contre les arnaques, chaque livreur doit transmettre une pièce d’identité valide et les informations exactes de son moyen de transport. Les missions restent bloquées tant que l’administration n’a pas vérifié le dossier.</p>

          {status && (
            <div className="mt-4 rounded-xl bg-mist p-4 text-sm">
              <p className="font-bold">État du dossier : {status.status === 'approved' ? 'Identité vérifiée' : status.status === 'pending' ? 'En attente de vérification' : status.status === 'rejected' ? 'Dossier refusé' : 'Compte suspendu'}</p>
              <p className="mt-1 text-muted">Document : {status.document_type} · Expiration : {status.document_expires_on}</p>
              <p className="mt-1 text-muted">Transport : {status.transport_type} · Immatriculation : {status.vehicle_registration}</p>
              {status.review_note && <p className="mt-2 text-flame-700">{status.review_note}</p>}
            </div>
          )}

          <div className="mt-5 space-y-3">
            <label className="block text-sm"><span className="label">Type de pièce</span><select className="input" value={type} onChange={e => setType(e.target.value)}><option value="cni">Carte nationale d’identité (CNI)</option><option value="passport">Passeport</option><option value="residence_permit">Titre de séjour</option></select></label>
            <label className="block text-sm"><span className="label">Numéro du document</span><input className="input" value={number} onChange={e => setNumber(e.target.value)} autoComplete="off" /></label>
            <label className="block text-sm"><span className="label">Date d’expiration</span><input type="date" className="input" value={expiry} onChange={e => setExpiry(e.target.value)} /></label>
            <div className="border-t border-line pt-4">
              <h2 className="font-display font-bold">Informations sur le moyen de transport</h2>
              <label className="mt-3 block text-sm"><span className="label">Type de transport</span><select className="input" value={transport} onChange={e => setTransport(e.target.value)}><option value="moto">Moto</option><option value="tricycle">Tricycle</option><option value="voiture">Voiture</option><option value="camionnette">Camionnette</option><option value="camion">Camion</option></select></label>
              <label className="mt-3 block text-sm"><span className="label">Numéro d’immatriculation</span><input className="input" value={registration} onChange={e => setRegistration(e.target.value)} placeholder="Ex. AB 1234 CI" /></label>
              <label className="mt-3 block text-sm"><span className="label">Marque et modèle (facultatif)</span><input className="input" value={model} onChange={e => setModel(e.target.value)} placeholder="Ex. TVS, Yamaha..." /></label>
            </div>
            <label className="block text-sm"><span className="label">Photo ou PDF de la pièce d’identité</span><input className="input" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={e => setFile(e.target.files?.[0] || null)} /><span className="mt-1 block text-xs text-muted">JPEG, PNG, WebP ou PDF · 3 Mo maximum. Stockage privé, non accessible publiquement.</span></label>
            <button onClick={submit} disabled={busy} className="btn btn-primary w-full"><UploadCloud size={16} />{busy ? 'Transmission…' : 'Transmettre mon dossier pour vérification'}</button>
          </div>
          <p className="mt-4 flex gap-2 text-xs text-muted"><FileCheck2 size={15} /> Seuls les administrateurs habilités peuvent consulter le document. Ne transmettez jamais votre code de connexion.</p>
        </div>
      </div>
    </main>
  );
}
