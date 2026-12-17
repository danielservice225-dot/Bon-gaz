import { useEffect, useState } from 'react';
import { Download, X } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

declare global {
  interface Window {
    __bonGazInstallPrompt?: BeforeInstallPromptEvent;
  }
}

export default function InstallAppPrompt() {
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [visible, setVisible] = useState(false);
  const [iosHint, setIosHint] = useState(false);

  useEffect(() => {
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches
      || (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (isStandalone) return;

    const onBeforeInstall = (event: Event) => {
      event.preventDefault();
      const promptEvent = event as BeforeInstallPromptEvent;
      window.__bonGazInstallPrompt = promptEvent;
      setInstallPrompt(promptEvent);
      setVisible(true);
    };
    const onInstalled = () => {
      setVisible(false);
      setInstallPrompt(null);
      window.__bonGazInstallPrompt = undefined;
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);

    const isIos = /iphone|ipad|ipod/i.test(window.navigator.userAgent);
    if (isIos) {
      setIosHint(true);
      setVisible(true);
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  if (!visible) return null;

  const install = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice.outcome === 'accepted') setVisible(false);
    setInstallPrompt(null);
    window.__bonGazInstallPrompt = undefined;
  };

  return (
    <aside className="fixed bottom-4 left-4 right-4 z-[100] mx-auto flex max-w-md items-center gap-3 rounded-2xl border border-emerald-100 bg-white p-4 shadow-2xl" role="status">
      <img src={`${import.meta.env.BASE_URL}icone-noel.svg`} alt="" className="h-11 w-11 rounded-xl object-contain" />
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-slate-900">Installer BON GAZ</p>
        <p className="text-xs text-slate-600">
          {iosHint
            ? 'Sur iPhone : Partager, puis « Sur l’écran d’accueil ».'
            : 'Ajoutez BON GAZ à votre écran d’accueil pour y accéder rapidement.'}
        </p>
      </div>
      {installPrompt && (
        <button type="button" onClick={install} className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-emerald-700 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-800">
          <Download size={16} /> Installer
        </button>
      )}
      <button type="button" onClick={() => setVisible(false)} aria-label="Fermer" className="shrink-0 rounded-lg p-1 text-slate-500 hover:bg-slate-100">
        <X size={18} />
      </button>
    </aside>
  );
}
