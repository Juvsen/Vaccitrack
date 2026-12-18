import React, {useState} from 'react';
import {Download, WifiOff, X} from 'lucide-react';
import {useOnlineStatus, usePWAInstall} from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="flex items-center gap-2 rounded-lg border border-[#0D9488] bg-[#F0FDFA] px-3 py-2 text-xs font-semibold text-[#0F766E] transition-colors hover:bg-[#CCFBF1] whitespace-nowrap shrink-0"
      >
        <Download className="h-3.5 w-3.5" />
        Installer hors ligne
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="flex items-center gap-2 rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-medium text-[#1E293B] transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
        >
          <Download className="h-3.5 w-3.5 text-[#0D9488]" />
          Installer sur iOS
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
            <div className="relative w-full max-w-sm rounded-xl border border-[#E2E8F0] bg-white p-6">
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                aria-label="Fermer"
                className="absolute right-4 top-4 rounded-lg p-1.5 text-[#64748B] transition-colors hover:bg-slate-100 hover:text-[#1E293B]"
              >
                <X className="h-5 w-5" />
              </button>

              <h3 className="pr-8 font-display text-base font-semibold text-[#1E293B]">
                Installer VacciTrack sur iPhone / iPad
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#64748B]">
                1. Touchez le bouton <strong>Partager</strong> dans Safari.
                <br />
                2. Sélectionnez <strong>Sur l’écran d’accueil</strong> pour
                utiliser l’application sans connexion.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full rounded-lg bg-[#0D9488] py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#0F766E]"
              >
                Fermer
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineBanner: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-800 whitespace-nowrap shrink-0"
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0" />
      <span>Hors connexion — Base locale active</span>
    </div>
  );
};
