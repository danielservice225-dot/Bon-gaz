import { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, Check, RotateCcw } from 'lucide-react';
import Modal from './Modal';

interface ProductCameraProps {
  open: boolean;
  onClose: () => void;
  onCapture: (file: File) => void;
}

export default function ProductCamera({ open, onClose, onCapture }: ProductCameraProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const previewUrlRef = useRef<string | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [capturedFile, setCapturedFile] = useState<File | null>(null);
  const [capturedUrl, setCapturedUrl] = useState('');

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setReady(false);
  }, []);

  const clearCapture = useCallback(() => {
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    previewUrlRef.current = null;
    setCapturedUrl('');
    setCapturedFile(null);
  }, []);

  const startCamera = useCallback(async () => {
    setError('');
    setReady(false);
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('La caméra directe nécessite un navigateur récent et une connexion sécurisée (HTTPS).');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } },
        audio: false,
      });
      streamRef.current = stream;
      const video = videoRef.current;
      if (!video) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      video.srcObject = stream;
      await video.play();
      setReady(true);
    } catch (cause) {
      const name = cause instanceof DOMException ? cause.name : '';
      if (name === 'NotAllowedError' || name === 'SecurityError') {
        setError('Autorisation refusée. Autorisez la caméra dans les paramètres du navigateur, puis réessayez.');
      } else if (name === 'NotFoundError' || name === 'OverconstrainedError') {
        setError('Aucune caméra compatible n’a été détectée sur cet appareil.');
      } else if (name === 'NotReadableError') {
        setError('La caméra est déjà utilisée par une autre application. Fermez-la puis réessayez.');
      } else {
        setError('Impossible d’ouvrir la caméra. Vérifiez les autorisations de votre appareil.');
      }
      stopCamera();
    }
  }, [stopCamera]);

  useEffect(() => {
    if (!open) {
      stopCamera();
      clearCapture();
      setError('');
      return;
    }
    void startCamera();
    return () => {
      stopCamera();
      clearCapture();
    };
  }, [open, startCamera, stopCamera, clearCapture]);

  const takePhoto = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) {
      setError('La caméra n’est pas encore prête. Patientez un instant.');
      return;
    }
    const scale = Math.min(1, 1600 / Math.max(video.videoWidth, video.videoHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    const context = canvas.getContext('2d');
    if (!context) {
      setError('La photo n’a pas pu être préparée. Réessayez.');
      return;
    }
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob((blob) => {
      if (!blob) {
        setError('La photo n’a pas pu être enregistrée. Réessayez.');
        return;
      }
      const file = new File([blob], `bon-gaz-${Date.now()}.jpg`, { type: 'image/jpeg' });
      const url = URL.createObjectURL(blob);
      clearCapture();
      previewUrlRef.current = url;
      setCapturedFile(file);
      setCapturedUrl(url);
      stopCamera();
      setError('');
    }, 'image/jpeg', 0.86);
  };

  const retake = () => {
    clearCapture();
    void startCamera();
  };

  return (
    <Modal open={open} onClose={onClose} title="Prendre une photo" wide>
      <div className="space-y-4">
        <p className="text-sm text-muted">Cadrez la bouteille avec la caméra de votre appareil, puis prenez la photo.</p>
        <div className="relative overflow-hidden rounded-xl bg-ink">
          <video ref={videoRef} autoPlay muted playsInline className={capturedUrl ? 'hidden' : 'aspect-video max-h-[55vh] w-full object-contain'} />
          {capturedUrl ? (
            <img src={capturedUrl} alt="Aperçu de la photo prise" className="max-h-[55vh] w-full rounded-xl object-contain" />
          ) : (
            !ready && !error && <div className="absolute inset-0 flex items-center justify-center text-sm text-white">Ouverture de la caméra…</div>
          )}
        </div>
        {error && <p role="alert" className="rounded-lg bg-flame-50 p-3 text-sm text-flame-800">{error}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          {capturedUrl ? (
            <>
              <button type="button" className="btn btn-ghost" onClick={retake}><RotateCcw size={16} /> Reprendre</button>
              <button type="button" className="btn btn-primary" onClick={() => capturedFile && onCapture(capturedFile)} disabled={!capturedFile}><Check size={16} /> Utiliser cette photo</button>
            </>
          ) : (
            <button type="button" className="btn btn-primary" onClick={takePhoto} disabled={!ready}><Camera size={16} /> Prendre la photo</button>
          )}
        </div>
      </div>
    </Modal>
  );
}
