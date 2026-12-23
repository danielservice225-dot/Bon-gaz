import { useEffect, useRef, useState, useCallback } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import {
  ChevronLeft, MapPin, Package, Truck, Camera, Send, SignalHigh, WifiOff, Phone, CheckCircle2, Info, Navigation,
} from 'lucide-react';
import { api } from '../../lib/api';
import type { Delivery, GpsPoint } from '../../lib/types';
import { DELIVERY_STEPS, DELIVERY_STATUS_META, dateFr, timeAgo, cx } from '../../lib/utils';
import MapView from '../../components/MapView';
import StatusBadge from '../../components/StatusBadge';
import Modal from '../../components/Modal';
import { TextInput } from '../../components/Field';
import { FullLoader, ErrorBox } from '../../components/Feedback';
import { useToast } from '../../contexts/ToastContext';

function isValidDeviceFix(lat: number, lng: number, accuracy: number, timestamp: number): boolean {
  const age = Date.now() - timestamp;
  return Number.isFinite(lat) && Number.isFinite(lng) &&
    lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180 &&
    !(lat === 0 && lng === 0) && Number.isFinite(accuracy) &&
    accuracy > 0 && accuracy <= 100000 &&
    Number.isFinite(age) && age >= 0 && age <= 60000;
}

const NEXT_LABEL: Record<string, string> = {
  planifiee: 'Accepter la mission',
  acceptee: 'Confirmer le chargement',
  chargement: 'Départ du dépôt',
  depart: 'Démarrer le transport',
  transport: "Confirmer l'arrivée",
  arrivee: 'Commencer le déchargement',
  dechargement: 'Confirmer la réception (preuve)',
};

export default function DriverMission() {
  const { id } = useParams();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [delivery, setDelivery] = useState<Delivery | null>(null);
  const [gps, setGps] = useState<GpsPoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sharing, setSharing] = useState(false);
  const [lastSent, setLastSent] = useState<string | null>(null);
  const [currentPos, setCurrentPos] = useState<{ lat: number; lng: number; accuracy: number; at: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [proofOpen, setProofOpen] = useState(false);
  const [recipient, setRecipient] = useState('');
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [proofUploading, setProofUploading] = useState(false);
  const watchId = useRef<number | null>(null);
  const lastPosRef = useRef<{ lat: number; lng: number; accuracy: number; at: number } | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const load = useCallback(async () => {
    try {
      const all = await api<Delivery[]>('/deliveries');
      const d = (all || []).find((x) => String(x.id) === String(id));
      if (!d) { setError('Mission introuvable ou non autorisée.'); setDelivery(null); }
      else { setDelivery(d); setError(null); }
      if (d) {
        try { setGps(await api<GpsPoint[]>(`/gps?delivery_id=${d.id}`)); } catch { setGps([]); }
      }
    } catch (e) { setError((e as Error).message); } finally { setLoading(false); }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  const sendPosition = useCallback(async (lat: number, lng: number, speed: number | null, accuracy: number | null) => {
    if (!id || !Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180 || (lat === 0 && lng === 0) || (accuracy != null && (!Number.isFinite(accuracy) || accuracy <= 0))) return;
    try {
      await api('/gps', { method: 'POST', body: { delivery_id: Number(id), lat, lng, speed, accuracy } });
      setLastSent(new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    } catch { /* le prochain cycle réessaiera */ }
  }, [id]);

  const stopSharing = useCallback(() => {
    if (watchId.current != null) { navigator.geolocation.clearWatch(watchId.current); watchId.current = null; }
    if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
    setSharing(false);
    lastPosRef.current = null;
    setCurrentPos(null);
  }, []);

  const startSharing = useCallback(() => {
    if (!('geolocation' in navigator)) { toast('Géolocalisation non disponible sur cet appareil', 'error'); return; }
    setSharing(true);
    toast('Partage GPS activé — vos positions réelles sont transmises', 'success');
    watchId.current = navigator.geolocation.watchPosition(
      (p) => {
        const fix = { lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy, at: p.timestamp };
        if (!isValidDeviceFix(fix.lat, fix.lng, fix.accuracy, fix.at)) {
          stopSharing();
          toast('Le GPS a fourni une position invalide ou trop ancienne. Partage arrêté.', 'error');
          return;
        }
        lastPosRef.current = fix;
        setCurrentPos(fix);
      },
      (e) => { stopSharing(); toast(e.code === 1 ? 'Autorisation GPS refusée' : 'Signal GPS indisponible : partage arrêté', 'error'); },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 }
    );
    timerRef.current = setInterval(() => {
      const pos = lastPosRef.current;
      if (pos && Date.now() - pos.at <= 30000) sendPosition(pos.lat, pos.lng, null, pos.accuracy);
    }, 10000);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        const fix = { lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy, at: p.timestamp };
        if (!isValidDeviceFix(fix.lat, fix.lng, fix.accuracy, fix.at)) {
          stopSharing();
          toast('Le GPS a fourni une position invalide ou trop ancienne. Partage arrêté.', 'error');
          return;
        }
        lastPosRef.current = fix;
        setCurrentPos(fix);
        sendPosition(fix.lat, fix.lng, p.coords.speed, fix.accuracy);
      },
      () => {},
      { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 }
    );
  }, [sendPosition, stopSharing, toast]);

  useEffect(() => () => stopSharing(), [stopSharing]);

  const advance = async (extra?: { recipient_name?: string; proof_url?: string }) => {
    if (!delivery) return;
    setBusy(true);
    try {
      const idx = DELIVERY_STEPS.indexOf(delivery.status as (typeof DELIVERY_STEPS)[number]);
      const next = DELIVERY_STEPS[Math.min(idx + 1, DELIVERY_STEPS.length - 1)];
      const pos = lastPosRef.current;
      await api('/deliveries', {
        method: 'PATCH',
        body: {
          id: delivery.id,
          status: next,
          ...(pos ? { lat: pos.lat, lng: pos.lng } : {}),
          ...extra,
        },
      });
      toast(`Étape « ${DELIVERY_STATUS_META[next]?.label} » confirmée`, 'success');
      setProofOpen(false);
      setRecipient('');
      setProofFile(null);
      load();
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const submitProof = async () => {
    if (!recipient.trim()) { toast('Nom du réceptionnaire requis', 'error'); return; }
    let proofUrl: string | undefined;
    if (proofFile) {
      setProofUploading(true);
      try {
        const base64 = await new Promise<string>((res, rej) => {
          const fr = new FileReader();
          fr.onload = () => res(String(fr.result).split(',')[1]);
          fr.onerror = () => rej(new Error('Lecture impossible'));
          fr.readAsDataURL(proofFile);
        });
        const up = await api<{ url: string }>('/upload', { method: 'POST', body: { fileName: proofFile.name, fileBase64: base64, contentType: proofFile.type } });
        proofUrl = up.url;
      } catch (e) { toast((e as Error).message, 'error'); return; } finally { setProofUploading(false); }
    }
    await advance({ recipient_name: recipient, proof_url: proofUrl });
  };

  if (loading) return <FullLoader label="Chargement de la mission…" />;
  if (error || !delivery) {
    return (
      <div className="mx-auto max-w-lg px-4 py-10">
        <ErrorBox message={error || 'Mission introuvable.'} />
        <Link to="/chauffeur" className="btn btn-primary mt-4">Retour aux missions</Link>
      </div>
    );
  }

  const stepIdx = DELIVERY_STEPS.indexOf(delivery.status as (typeof DELIVERY_STEPS)[number]);
  const isFinal = delivery.status === 'reception_confirmee';
  const contactPhone = delivery.supply?.depots?.phone || delivery.order?.depot?.phone || null;

  return (
    <div className="mx-auto min-h-screen max-w-xl bg-mist pb-24">
      <header className="sticky top-0 z-40 bg-forest-950 px-4 py-3 text-white">
        <div className="flex min-w-0 items-center justify-between gap-2">
          <Link to="/chauffeur" className="flex shrink-0 items-center gap-1 text-sm font-semibold text-leaf-200"><ChevronLeft size={18} /> Missions</Link>
          <p className="min-w-0 truncate text-center font-display text-sm font-extrabold">{delivery.ref}</p>
          <span className="shrink-0"><StatusBadge status={delivery.status} kind="delivery" /></span>
        </div>
      </header>

      <main className="px-4 py-4">
        {/* Carte + GPS */}
        <div className="card overflow-hidden">
          <MapView
            height={260}
            fitOnLoad={false}
            markers={[
              ...(delivery.origin_lat != null && delivery.origin_lng != null ? [{ lat: delivery.origin_lat, lng: delivery.origin_lng, color: '#0B5D3B', label: `Départ : ${delivery.origin_name}` }] : []),
              ...(delivery.dest_lat != null && delivery.dest_lng != null ? [{ lat: delivery.dest_lat, lng: delivery.dest_lng, color: '#E9720F', label: `Arrivée : ${delivery.dest_name}` }] : []),
              ...(currentPos ? [{ lat: currentPos.lat, lng: currentPos.lng, color: '#2C6FB5', label: `Ma position GPS · ±${Math.round(currentPos.accuracy)} m` }] : []),
            ]}
            route={gps.map((g) => ({ lat: g.lat, lng: g.lng }))}
          />
          <div className="flex items-center justify-between gap-2 px-4 py-3">
            <div>
              <p className={cx('flex items-center gap-1.5 text-sm font-bold', sharing ? 'text-forest-700' : 'text-muted')}>
                {sharing ? <SignalHigh size={16} /> : <WifiOff size={16} />} {sharing ? 'GPS partagé' : 'GPS arrêté'}
              </p>
              <p className="mt-0.5 text-[11px] text-muted">
                {sharing ? `Envoi toutes les 10 s${lastSent ? ` · dernier envoi ${lastSent}` : ''} · précision GPS ±${Math.round(currentPos?.accuracy || 0)} m · ${gps.length} position(s) transmise(s)` : 'Activez uniquement pendant votre mission'}
              </p>
            </div>
            <button
              onClick={() => (sharing ? stopSharing() : startSharing())}
              disabled={isFinal}
              className={cx('btn btn-sm', sharing ? 'btn-danger' : 'btn-primary')}
            >
              <Navigation size={15} /> {sharing ? 'Arrêter le partage' : 'Partager ma position'}
            </button>
          </div>
        </div>

        {delivery.type === 'commande_client' && (
          <div className="mt-3">
            <a
              className="btn btn-primary w-full"
              href={delivery.dest_lat != null && delivery.dest_lng != null
                ? `https://www.google.com/maps/dir/?api=1&destination=${delivery.dest_lat},${delivery.dest_lng}`
                : `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent([delivery.order?.delivery_address, delivery.order?.quartier, delivery.order?.commune, delivery.order?.city].filter(Boolean).join(', ') || delivery.dest_name)}`}
              target="_blank"
              rel="noreferrer"
            >
              <Navigation size={16} /> Lancer l’itinéraire vers le client
            </a>
            <p className="mt-1 text-center text-xs text-muted">{delivery.dest_lat != null && delivery.dest_lng != null ? 'Navigation vers les coordonnées GPS exactes du client.' : 'Navigation basée sur l’adresse fournie par le client.'}</p>
          </div>
        )}

        {/* Infos mission */}
        <div className="card mt-4 p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="flex items-center gap-1.5 text-sm font-bold"><MapPin size={15} className="text-forest-600" /> {delivery.origin_name} → {delivery.dest_name}</p>
              <p className="mt-1 flex items-center gap-1.5 text-sm text-muted"><Package size={14} /> {delivery.cargo || '—'}</p>
              {delivery.truck && <p className="mt-1 flex items-center gap-1.5 text-sm text-muted"><Truck size={14} /> {delivery.truck.plate} · {delivery.truck.model || ''}</p>}
              {delivery.type === 'commande_client' && delivery.order && (
                <p className="mt-1 text-sm text-muted">Adresse client : {[delivery.order.delivery_address, delivery.order.quartier, delivery.order.commune, delivery.order.city].filter(Boolean).join(', ')}</p>
              )}
              {delivery.type === 'commande_client' && delivery.order?.note && <p className="mt-1 text-xs text-flame-700">Note : {delivery.order.note}</p>}
              {contactPhone && (
                <p className="mt-1 flex items-center gap-1.5 text-sm"><Phone size={14} className="text-forest-600" /> <a href={`tel:${contactPhone}`} className="font-semibold text-forest-700">{contactPhone}</a></p>
              )}
            </div>
            <div className="text-right">
              <p className="text-[11px] text-muted">ETA</p>
              <p className="font-display font-bold">{delivery.eta_minutes ? `~${delivery.eta_minutes} min` : '—'}</p>
            </div>
          </div>
        </div>

        {/* Étapes */}
        <div className="card mt-4 p-4">
          <p className="font-display font-bold">Étapes de la mission</p>
          <div className="mt-3 space-y-0">
            {DELIVERY_STEPS.map((s, i) => {
              const ev = (delivery.events || []).find((e) => e.status === s);
              const reached = i <= stepIdx;
              return (
                <div key={s} className="flex items-start gap-3">
                  <div className="flex flex-col items-center">
                    <span className={cx('flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold', ev ? 'bg-leaf-500 text-white' : reached ? 'bg-forest-400 text-white' : 'bg-line text-muted')}>
                      {ev ? <CheckCircle2 size={14} /> : i + 1}
                    </span>
                    {i < DELIVERY_STEPS.length - 1 && <span className={cx('h-7 w-0.5', i < stepIdx ? 'bg-leaf-400' : 'bg-line')} />}
                  </div>
                  <div className="pb-2">
                    <p className={cx('text-sm font-semibold', !reached && 'text-muted')}>{DELIVERY_STATUS_META[s]?.label}</p>
                    {ev && <p className="text-xs text-muted">{dateFr(ev.at, true)}{ev.note ? ` — ${ev.note}` : ''}</p>}
                  </div>
                </div>
              );
            })}
          </div>

          {!isFinal && (
            <button
              onClick={() => (delivery.status === 'dechargement' ? setProofOpen(true) : advance())}
              disabled={busy}
              className="btn btn-accent mt-3 w-full btn-lg"
            >
              <Send size={17} /> {busy ? 'Envoi…' : NEXT_LABEL[delivery.status]}
            </button>
          )}
          {isFinal && (
            <div className="mt-3 rounded-xl bg-leaf-50 px-4 py-3 text-sm text-forest-800">
              <p className="font-bold">Mission terminée</p>
              <p>Réceptionné par : {delivery.recipient_name || '—'} · preuve : {delivery.proof_url ? 'photo enregistrée' : 'non fournie'}</p>
            </div>
          )}
        </div>

        <p className="mt-4 flex items-start gap-2 rounded-xl border border-dashed border-forest-300 bg-leaf-50/50 p-3.5 text-xs text-muted">
          <Info size={14} className="mt-0.5 shrink-0 text-forest-600" />
          Toutes les étapes sont horodatées côté serveur. Les positions GPS proviennent uniquement de votre appareil, avec votre autorisation explicite.
        </p>
      </main>

      <Modal open={proofOpen} onClose={() => setProofOpen(false)} title="Preuve de livraison">
        <div className="space-y-4">
          <p className="text-sm text-muted">Mission : {delivery.origin_name} → {delivery.dest_name} · {delivery.cargo}</p>
          <TextInput label="Nom du réceptionnaire" required value={recipient} onChange={(e) => setRecipient(e.target.value)} placeholder="Nom du réceptionnaire" />
          <div>
            <span className="label">Photo de preuve (optionnel)</span>
            <label className="btn btn-ghost btn-sm cursor-pointer">
              <Camera size={15} /> {proofFile ? proofFile.name : 'Prendre / choisir une photo'}
              <input type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => setProofFile(e.target.files?.[0] || null)} />
            </label>
          </div>
          <div className="flex justify-end gap-2">
            <button className="btn btn-ghost" onClick={() => setProofOpen(false)}>Annuler</button>
            <button className="btn btn-primary" onClick={submitProof} disabled={busy || proofUploading}>{proofUploading ? 'Envoi de la photo…' : 'Confirmer la réception'}</button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
