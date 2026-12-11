import { useRef, useState } from 'react';
import { Camera, Upload, Search as SearchIcon, ScanSearch, AlertTriangle, RotateCcw } from 'lucide-react';
import { api } from '../lib/api';
import type { Offer } from '../lib/types';
import OfferCard from '../components/OfferCard';
import { ErrorBox, EmptyState } from '../components/Feedback';
import { useCart } from '../contexts/CartContext';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';

const COLOR_MAP: Record<string, string> = {
  rouge: '#C03A2B', orange: '#E9720F', jaune: '#E3B71A', vert: '#2F8A4C',
  bleu: '#2C6FB5', violet: '#6A4C9C', gris: '#7A8580', blanc: '#E8E8E3', noir: '#2B2B28',
};

interface Detection { color: string; coverage: number; }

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
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Lecture de l'image impossible."));
    reader.readAsDataURL(file);
  });
  const image = await new Promise<HTMLImageElement>((resolve, reject) => {
    const element = new Image();
    element.onload = () => resolve(element);
    element.onerror = () => reject(new Error("Image illisible."));
    element.src = dataUrl;
  });
  const canvas = document.createElement('canvas');
  canvas.width = 120; canvas.height = 160;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error("L'analyse d'image n'est pas disponible sur cet appareil.");
  const cropWidth = image.width * 0.62, cropHeight = image.height * 0.82;
  const sx = (image.width - cropWidth) / 2, sy = (image.height - cropHeight) / 2;
  context.drawImage(image, sx, sy, cropWidth, cropHeight, 0, 0, canvas.width, canvas.height);
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
  const counts: Record<string, number> = {};
  let sampled = 0;
  for (let y = 0; y < canvas.height; y += 2) {
    for (let x = 0; x < canvas.width; x += 2) {
      const index = (y * canvas.width + x) * 4;
      if (pixels[index + 3] < 180) continue;
      const [h, s, v] = rgbToHsv(pixels[index], pixels[index + 1], pixels[index + 2]);
      if (v < 0.12) continue;
      const detectedColor = classify(h, s, v);
      counts[detectedColor] = (counts[detectedColor] || 0) + 1;
      sampled++;
    }
  }
  if (sampled < 100) throw new Error('Photo trop sombre ou inexploitable. Reprenez la bouteille en pleine lumière.');
  const [color, count] = Object.entries(counts).sort((left, right) => right[1] - left[1])[0] || ['gris', 0];
  return { detection: { color, coverage: Math.round((count / sampled) * 100) }, dataUrl };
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
  const [sendingPhoto, setSendingPhoto] = useState(false);
  const [photoDescription, setPhotoDescription] = useState('');
  const { profile } = useAuth();
  const inputRef = useRef<HTMLInputElement>(null);
  const { add } = useCart();
  const { toast } = useToast();

  const pick = async (f: File) => {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(f.type)) { setError('Veuillez choisir une image JPEG, PNG ou WebP.'); return; }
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
      setCapacity('');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setAnalyzing(false);
    }
  };

  const submitPhoto = async () => {
    if (!file) return;
    if (!profile) { setError('Connectez-vous pour envoyer cette photo à BON GAZ.'); return; }
    if (file.size > 3 * 1024 * 1024) { setError('Pour la modération, la photo doit faire 3 Mo maximum.'); return; }
    setSendingPhoto(true); setError(null);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Lecture de la photo impossible.'));
        reader.readAsDataURL(file);
      });
      const fileBase64 = dataUrl.split(',')[1] || '';
      await api('/photos', { method: 'POST', body: { fileBase64, contentType: file.type, photo_kind: 'bottle', description: photoDescription } });
      toast('Photo envoyée. Elle est maintenant en attente de vérification.', 'success');
      setPhotoDescription('');
    } catch (e) { setError((e as Error).message); }
    finally { setSendingPhoto(false); }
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
    <main className="page py-5 sm:py-7 lg:py-9">
      <h1 className="font-display text-2xl font-extrabold sm:text-3xl">Trouver mon gaz par photo</h1>
      <p className="mt-2 max-w-2xl text-sm text-muted">
        Prenez une photo nette de votre bouteille ou importez une image. L’analyse traite les pixels de la zone centrale directement sur votre appareil pour estimer sa couleur dominante. Choisissez ensuite la capacité et lancez une recherche parmi les offres réellement disponibles.
      </p>

      <div className="mt-5 grid min-w-0 gap-4 sm:mt-6 sm:gap-5 lg:grid-cols-2">
        {/* Zone de dépôt */}
        <div
          className="card flex min-w-0 flex-col items-center justify-center gap-3 border-2 border-dashed p-5 text-center sm:p-8"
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
        <div className="card min-w-0 p-4 sm:p-5">
          <p className="flex items-center gap-2 font-display font-bold"><ScanSearch size={18} className="text-forest-600" /> Analyse de la photo</p>
          {analyzing && <p className="mt-4 animate-pulse text-sm text-muted">Analyse de l'image en cours…</p>}
          {!analyzing && !detection && (
            <p className="mt-4 text-sm text-muted">Importez une photo pour analyser la couleur dominante de la zone centrale. La capacité et la marque doivent être confirmées manuellement.</p>
          )}
          {detection && (
            <div className="mt-4 space-y-3">
              <div className="flex items-center gap-3 rounded-xl bg-leaf-50 px-4 py-3">
                <span className="h-8 w-8 rounded-lg border border-line" style={{ background: COLOR_MAP[detection.color] || '#999' }} />
                <div className="text-sm">
                  <p className="font-semibold">Couleur dominante estimée : {detection.color}</p>
                  <p className="text-xs text-muted">{detection.coverage}% des pixels analysés dans la zone centrale appartiennent à cette famille de couleur.</p>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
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
              <p className="text-xs text-muted">La couleur est une estimation visuelle. Sélectionnez vous-même la capacité et la marque si elles sont connues.</p>
              <button onClick={runSearch} disabled={searching} className="btn btn-primary w-full">
                <SearchIcon size={17} /> {searching ? 'Recherche…' : 'Rechercher des produits similaires'}
              </button>
              <div className="rounded-xl border border-line bg-mist/60 p-3">
                <label className="label" htmlFor="photo-description">Envoyer cette photo à BON GAZ (facultatif)</label>
                <textarea id="photo-description" className="input mt-1 min-h-20 w-full" maxLength={500} placeholder="Ex. bouteille orange de 12,5 kg, produit introuvable dans mon quartier…" value={photoDescription} onChange={e => setPhotoDescription(e.target.value)} />
                <button onClick={submitPhoto} disabled={sendingPhoto || !file || !profile} className="btn btn-ghost mt-2 w-full">
                  <Upload size={15}/> {sendingPhoto ? 'Envoi sécurisé…' : 'Envoyer la photo à BON GAZ'}
                </button>
                <p className="mt-1 text-xs text-muted">{profile ? 'Photo privée : seul votre compte et l’administration peuvent la consulter pendant la vérification.' : 'Connectez-vous pour envoyer une photo. Taille maximale : 3 Mo.'}</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {error && <div className="mt-5"><ErrorBox message={error} /></div>}

      {results !== null && (
        <div className="mt-8">
          <h2 className="mb-1 font-display text-xl font-bold">Offres disponibles correspondant à vos critères</h2>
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
          BON GAZ effectue une analyse locale des couleurs de l’image et interroge ensuite le catalogue des offres en stock. Cette analyse ne reconnaît pas automatiquement la marque, le modèle ni le poids de la bouteille : vérifiez ces informations avant de commander. La photo reste sur votre appareil et n’est pas envoyée à un service de reconnaissance externe.
        </p>
      </div>
    </main>
  );
}
