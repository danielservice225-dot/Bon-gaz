import { useRef, useState } from 'react';
import { Camera, Upload, Search as SearchIcon, ScanSearch, AlertTriangle, RotateCcw } from 'lucide-react';
import { api } from '../lib/api';
import type { Offer } from '../lib/types';
import OfferCard from '../components/OfferCard';
import { ErrorBox, EmptyState } from '../components/Feedback';
import { useCart } from '../contexts/CartContext';
import { useToast } from '../contexts/ToastContext';

const COLOR_MAP: Record<string, string> = {
  rouge: '#C03A2B', orange: '#E9720F', jaune: '#E3B71A', vert: '#2F8A4C',
  bleu: '#2C6FB5', violet: '#6A4C9C', gris: '#7A8580', blanc: '#E8E8E3', noir: '#2B2B28',
};

interface Detection { color: string; capacity: number | null; confidence: number; aspect: number | null; }

function rgbToHsv(r: number, g: number, b: number): [number, number, number] {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  if (d) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return [h, max ? d / max : 0, max];
}

function classify(h: number, s: number, v: number): string {
  if (v < 0.18) return 'noir';
  if (s < 0.14) return v > 0.82 ? 'blanc' : 'gris';
  if (h < 15 || h >= 340) return 'rouge';
  if (h < 45) return 'orange';
  if (h < 70) return 'jaune';
  if (h < 170) return 'vert';
  if (h < 265) return 'bleu';
  return 'violet';
}

async function analyzeImage(file: File): Promise<{ detection: Detection; dataUrl: string }> {
  const dataUrl = await new Promise<string>((res, rej) => {
    const fr = new FileReader();
    fr.onload = () => res(String(fr.result));
    fr.onerror = () => rej(new Error('Lecture du fichier impossible.'));
    fr.readAsDataURL(file);
  });
  const img = await new Promise<HTMLImageElement>((res, rej) => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = () => rej(new Error('Image illisible.'));
    im.src = dataUrl;
  });
  const size = 96;
  const canvas = document.createElement('canvas');
  canvas.width = size; canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(img, 0, 0, size, size);
  const { data } = ctx.getImageData(0, 0, size, size);

  const counts: Record<string, number> = {};
  let opaque = 0;
  let minX = size, maxX = 0, minY = size, maxY = 0;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const a = data[i + 3];
      if (a < 60) continue;
      opaque++;
      if (a > 200) { if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y; }
      const [h, s, v] = rgbToHsv(data[i], data[i + 1], data[i + 2]);
      if (v < 0.15) continue;
      counts[classify(h, s, v)] = (counts[classify(h, s, v)] || 0) + 1;
    }
  }
  const total = Object.values(counts).reduce((s, c) => s + c, 0) || 1;
  const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  const [color, cCount] = sorted[0] || ['gris', 1];
  const confidence = Math.round((cCount / total) * 100);

  let capacity: number | null = null;
  let aspect: number | null = null;
  if (opaque > 500 && maxX > minX && maxY > minY) {
    const w = maxX - minX + 1, h2 = maxY - minY + 1;
    aspect = h2 / w;
    if (aspect > 1.75) capacity = 35;
    else if (aspect > 1.35) capacity = 12.5;
    else capacity = 6;
  }
  return { detection: { color, capacity, confidence, aspect }, dataUrl };
}

export default function PhotoSearch() {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [detection, setDetection] = useState<Detection | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<Offer[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [color, setColor] = useState('');
  const [capacity, setCapacity] = useState('');
  const [brand, setBrand] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const { add } = useCart();
  const { toast } = useToast();

  const pick = async (f: File) => {
    if (!f.type.startsWith('image/')) { setError('Veuillez choisir une image (JPEG ou PNG).'); return; }
    if (f.size > 8 * 1024 * 1024) { setError('Image trop volumineuse (8 Mo maximum).'); return; }
    setError(null);
    setResults(null);
    setDetection(null);
    setFile(f);
    setAnalyzing(true);
    try {
      const { detection: d, dataUrl } = await analyzeImage(f);
      setPreview(dataUrl);
      setDetection(d);
      setColor(d.color);
      setCapacity(d.capacity != null ? String(d.capacity) : '');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setAnalyzing(false);
    }
  };

  const runSearch = async () => {
    setSearching(true);
    setError(null);
    try {
      const qs = new URLSearchParams();
      if (color) qs.set('color', color);
      if (capacity) qs.set('capacity', capacity);
      if (brand) qs.set('brand', brand);
      const res = await api<{ offers: Offer[] }>(`/offers?${qs.toString()}&in_stock=1`);
      setResults(res.offers || []);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSearching(false);
    }
  };

  const reset = () => {
    setFile(null); setPreview(null); setDetection(null); setResults(null); setColor(''); setCapacity(''); setBrand(''); setError(null);
    if (inputRef.current) inputRef.current.value = '';
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-6">
      <h1 className="font-display text-2xl font-extrabold sm:text-3xl">Trouver mon gaz par photo</h1>
      <p className="mt-2 max-w-2xl text-sm text-muted">
        Prenez une photo de votre bouteille ou importez une image. BON GAZ analyse les couleurs et les
        proportions pour proposer des caractéristiques <strong>indicatives</strong>. Vous pouvez corriger
        chaque détection avant de lancer la recherche.
      </p>

      <div className="mt-6 grid gap-6 md:grid-cols-2">
        {/* Zone de dépôt */}
        <div
          className="card flex flex-col items-center justify-center gap-3 border-2 border-dashed p-8 text-center"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => { e.preventDefault(); if (e.dataTransfer.files?.[0]) pick(e.dataTransfer.files[0]); }}
        >
          {preview ? (
            <img src={preview} alt="Aperçu de la bouteille" className="max-h-56 w-auto rounded-xl" />
          ) : (
            <span className="rounded-2xl bg-forest-50 p-4 text-forest-600"><Camera size={34} /></span>
          )}
          <p className="text-sm text-muted">{file ? file.name : 'Déposez une image ou utilisez l\'appareil photo'}</p>
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            id="photo-input"
            onChange={(e) => e.target.files?.[0] && pick(e.target.files[0])}
          />
          <div className="flex gap-2">
            <button className="btn btn-ghost btn-sm" onClick={() => inputRef.current?.click()}>
              <Upload size={15} /> {preview ? 'Changer' : 'Importer'}
            </button>
            {preview && <button className="btn btn-ghost btn-sm" onClick={reset}><RotateCcw size={15} /> Recommencer</button>}
          </div>
        </div>

        {/* Détection */}
        <div className="card p-5">
          <p className="flex items-center gap-2 font-display font-bold"><ScanSearch size={18} className="text-forest-600" /> Détection indicative</p>
          {analyzing && <p className="mt-4 animate-pulse text-sm text-muted">Analyse de l'image en cours…</p>}
          {!analyzing && !detection && (
            <p className="mt-4 text-sm text-muted">Importez une photo pour lancer l'analyse. La reconnaissance est expérimentale : elle ne constitue pas un résultat contractuel.</p>
          )}
          {detection && (
            <div className="mt-4 space-y-3">
              <div className="flex items-center gap-3 rounded-xl bg-leaf-50 px-4 py-3">
                <span className="h-8 w-8 rounded-lg border border-line" style={{ background: COLOR_MAP[detection.color] || '#999' }} />
                <div className="text-sm">
                  <p className="font-semibold">Couleur dominante : {detection.color}</p>
                  <p className="text-xs text-muted">Confiance {detection.confidence}%{detection.aspect != null ? ` · ratio hauteur/largeur ${detection.aspect.toFixed(2)}` : ''}</p>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <label className="block">
                  <span className="label">Couleur</span>
                  <select className="input py-2 text-sm" value={color} onChange={(e) => setColor(e.target.value)}>
                    {Object.keys(COLOR_MAP).map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </label>
                <label className="block">
                  <span className="label">Capacité</span>
                  <select className="input py-2 text-sm" value={capacity} onChange={(e) => setCapacity(e.target.value)}>
                    <option value="">—</option>
                    <option value="6">6 kg</option>
                    <option value="12.5">12,5 kg</option>
                    <option value="35">35 kg</option>
                  </select>
                </label>
                <label className="block">
                  <span className="label">Marque</span>
                  <input className="input py-2 text-sm" placeholder="Optionnel" value={brand} onChange={(e) => setBrand(e.target.value)} />
                </label>
              </div>
              <p className="text-xs text-muted">Caractéristiques détectées modifiables — corrigez avant de rechercher.</p>
              <button onClick={runSearch} disabled={searching} className="btn btn-primary w-full">
                <SearchIcon size={17} /> {searching ? 'Recherche…' : 'Rechercher des produits similaires'}
              </button>
            </div>
          )}
        </div>
      </div>

      {error && <div className="mt-5"><ErrorBox message={error} /></div>}

      {results !== null && (
        <div className="mt-8">
          <h2 className="mb-1 font-display text-xl font-bold">Produits similaires disponibles</h2>
          <p className="mb-4 text-sm text-muted">Offres réellement en stock correspondant aux caractéristiques sélectionnées.</p>
          {results.length === 0 ? (
            <EmptyState title="Aucun produit similaire trouvé" hint="Essayez sans la marque ou avec une autre capacité." />
          ) : (
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              {results.slice(0, 12).map((o) => (
                <OfferCard
                  key={o.id}
                  offer={o}
                  onAdd={(offer) => {
                    add({
                      offer_id: offer.id,
                      depot_id: offer.depot_id,
                      depot_name: offer.depot?.name || 'Dépôt',
                      product_id: offer.product_id,
                      name: `${offer.product?.brand} ${offer.product?.capacity_kg} kg ${offer.product?.color}`,
                      price: offer.price,
                      image: offer.product?.image_url || null,
                      stock: offer.stock,
                    });
                    toast('Ajouté au panier', 'success');
                  }}
                />
              ))}
            </div>
          )}
        </div>
      )}

      <div className="mt-8 flex items-start gap-2 rounded-xl border border-dashed border-flame-300 bg-flame-50/60 p-4 text-sm text-muted">
        <AlertTriangle size={17} className="mt-0.5 shrink-0 text-flame-600" />
        <p>
          La reconnaissance photo de BON GAZ est une aide indicative (démo) basée sur l'analyse des couleurs et des
          proportions de l'image. Elle n'identifie pas une marque officielle et ne remplace pas la vérification de la
          bouteille par un professionnel. Aucune image n'est envoyée à un service de reconnaissance externe.
        </p>
      </div>
    </div>
  );
}
