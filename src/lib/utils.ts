import { useState, useCallback } from 'react';

export const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(' ');

export function formatXOF(n: number | null | undefined): string {
  if (n == null || isNaN(n as number)) return '—';
  return new Intl.NumberFormat('fr-FR').format(Math.round(n)) + ' FCFA';
}

export function fmtCompact(n: number): string {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1).replace('.', ',') + ' M';
  if (n >= 1000) return (n / 1000).toFixed(1).replace('.', ',') + ' k';
  return String(Math.round(n));
}

export function haversineKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

export function distLabel(km: number): string {
  if (km < 1) return `${Math.round(km * 1000)} m`;
  if (km < 10) return `${km.toFixed(1).replace('.', ',')} km`;
  return `${Math.round(km)} km`;
}

export function timeAgo(iso: string | null | undefined): string {
  if (!iso) return '—';
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return "à l'instant";
  if (m < 60) return `il y a ${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `il y a ${h} h`;
  const d = Math.floor(h / 24);
  if (d < 30) return `il y a ${d} j`;
  return dateFr(iso);
}

export function dateFr(iso: string | null | undefined, withTime = false): string {
  if (!iso) return '—';
  const d = new Date(iso);
  return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }) +
    (withTime ? ' à ' + d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : '');
}

export function initials(name: string | null | undefined): string {
  if (!name) return '?';
  return name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? '').join('') || '?';
}

/* ---------- Statuts ---------- */

export const ORDER_FLOW = ['en_attente', 'confirmee', 'en_preparation', 'prete', 'en_livraison', 'livree'] as const;
export const DELIVERY_STEPS = ['planifiee', 'acceptee', 'chargement', 'depart', 'transport', 'arrivee', 'dechargement', 'reception_confirmee'] as const;
export const SUPPLY_STEPS = ['envoyee', 'acceptee', 'planifiee', 'en_transport', 'livree', 'recue'] as const;

export const ORDER_STATUS_META: Record<string, { label: string; badge: string }> = {
  en_attente: { label: 'En attente', badge: 'badge-orange' },
  confirmee: { label: 'Confirmée', badge: 'badge-green' },
  en_preparation: { label: 'En préparation', badge: 'badge-green' },
  prete: { label: 'Prête', badge: 'badge-green' },
  en_livraison: { label: 'En livraison', badge: 'badge-dark' },
  livree: { label: 'Livrée', badge: 'badge-green' },
  annulee: { label: 'Annulée', badge: 'badge-red' },
};

export const DELIVERY_STATUS_META: Record<string, { label: string; badge: string }> = {
  planifiee: { label: 'En attente d’acceptation', badge: 'badge-gray' },
  acceptee: { label: 'Acceptée', badge: 'badge-green' },
  chargement: { label: 'Chargement', badge: 'badge-orange' },
  depart: { label: 'Départ', badge: 'badge-orange' },
  transport: { label: 'En transport', badge: 'badge-dark' },
  arrivee: { label: 'Arrivée', badge: 'badge-orange' },
  dechargement: { label: 'Déchargement', badge: 'badge-orange' },
  reception_confirmee: { label: 'Réception confirmée', badge: 'badge-green' },
};

export const SUPPLY_STATUS_META: Record<string, { label: string; badge: string }> = {
  envoyee: { label: 'Envoyée', badge: 'badge-gray' },
  acceptee: { label: 'Acceptée', badge: 'badge-green' },
  refusee: { label: 'Refusée', badge: 'badge-red' },
  planifiee: { label: 'Planifiée', badge: 'badge-orange' },
  en_transport: { label: 'En transport', badge: 'badge-dark' },
  livree: { label: 'Livrée', badge: 'badge-green' },
  recue: { label: 'Réceptionnée', badge: 'badge-green' },
  annulee: { label: 'Annulée', badge: 'badge-red' },
};

export const COMPLAINT_STATUS_META: Record<string, { label: string; badge: string }> = {
  ouverte: { label: 'Ouverte', badge: 'badge-orange' },
  en_cours: { label: 'En cours', badge: 'badge-dark' },
  resolue: { label: 'Résolue', badge: 'badge-green' },
};

export const TX_STATUS_META: Record<string, { label: string; badge: string }> = {
  en_attente: { label: 'En attente', badge: 'badge-orange' },
  paye: { label: 'Payé', badge: 'badge-green' },
  echec: { label: 'Échec', badge: 'badge-red' },
  annule: { label: 'Annulé', badge: 'badge-gray' },
};

export const PAYMENT_METHODS = [
  { id: 'orange_money', label: 'Orange Money' },
  { id: 'mtn_momo', label: 'MTN MoMo' },
  { id: 'moov_money', label: 'Moov Money' },
  { id: 'wave', label: 'Wave' },
  { id: 'livraison', label: 'Paiement à la livraison' },
];

export const PAYMENT_METHOD_LABEL: Record<string, string> = Object.fromEntries(
  PAYMENT_METHODS.map((m) => [m.id, m.label])
);

/* ---------- Visuel produit ---------- */
export function photoFor(_capacity: number, _color: string): string {
  // Les visuels individuels par couleur/capacité ne sont pas présents dans public/.
  // Utilise la photo réelle fournie au projet, avec le BASE_URL de GitHub Pages.
  return `${import.meta.env.BASE_URL}images/image.png`;
}

export function productName(p: { brand: string; capacity_kg: number; color: string }): string {
  return `${p.brand} · ${p.capacity_kg} kg · ${p.color}`;
}

/* ---------- Validation ---------- */
export function validPhoneCI(v: string): boolean {
  return /^0(1|5|7|25|27)[0-9]{8}$/.test(v.replace(/\s/g, ''));
}

export function validEmail(v: string): boolean {
  const email = v.trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

/* ---------- Position GPS réelle de l'utilisateur ---------- */
const POS_KEY = 'bongaz_pos';
export interface UserPos { lat: number; lng: number; accuracy: number; capturedAt: string; }
export function readStoredPos(): UserPos | null {
  try {
    const raw = sessionStorage.getItem(POS_KEY);
    if (!raw) return null;
    const pos = JSON.parse(raw) as UserPos;
    const age = Date.now() - new Date(pos.capturedAt).getTime();
    if (!Number.isFinite(pos.lat) || !Number.isFinite(pos.lng) ||
        !Number.isFinite(pos.accuracy) || pos.lat < -90 || pos.lat > 90 ||
        pos.lng < -180 || pos.lng > 180 || (pos.lat === 0 && pos.lng === 0) ||
        !Number.isFinite(age) || age < 0 || age > 5 * 60 * 1000) {
      sessionStorage.removeItem(POS_KEY);
      return null;
    }
    return pos;
  } catch { return null; }
}
export function storePos(pos: UserPos) {
  try { sessionStorage.setItem(POS_KEY, JSON.stringify(pos)); } catch { /* ignore */ }
}

export function useUserPosition() {
  const [pos, setPos] = useState<UserPos | null>(() => readStoredPos());
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const request = useCallback(() => {
    if (!('geolocation' in navigator)) { setError('Géolocalisation non disponible sur cet appareil.'); return; }
    setLoading(true);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        const np: UserPos = { lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy, capturedAt: new Date(p.timestamp).toISOString() };
        if (!Number.isFinite(np.lat) || !Number.isFinite(np.lng) || np.lat < -90 || np.lat > 90 || np.lng < -180 || np.lng > 180 || (np.lat === 0 && np.lng === 0)) {
          setError('Le GPS a renvoyé des coordonnées invalides. Réessayez dehors ou vérifiez les réglages GPS.');
          setPos(null); setLoading(false); return;
        }
        storePos(np); setPos(np); setError(null); setLoading(false);
      },
      (e) => { setPos(null); try { sessionStorage.removeItem(POS_KEY); } catch { /* ignore */ } setError(e.code === 1 ? 'Autorisation GPS refusée. Vous pouvez saisir votre adresse sans coordonnées GPS.' : 'Position GPS indisponible. Réessayez ou saisissez votre adresse.'); setLoading(false); },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 }
    );
  }, []);
  return { pos, request, error, loading };
}
