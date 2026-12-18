import React, {useState} from 'react';
import {Download, MoreHorizontal, Share, WifiOff, X} from 'lucide-react';
import {useOnlineStatus, usePWAInstall} from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [installError, setInstallError] = useState('');

  if (isInstalled) {
    return null;
  }

  const handleInstall = async () => {
    try {
      const accepted = await install();
      if (!accepted) setShowIOSGuide(true);
    } catch {
      setInstallError(
        'Le navigateur n’a pas pu lancer l’installation. Vérifiez que VacciTrack est ouvert en HTTPS, puis réessayez depuis le menu du navigateur.'
      );
      setShowIOSGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={isInstallable ? handleInstall : () => setShowIOSGuide(true)}
        className="flex w-full items-center gap-2 rounded-lg border border-[#0D9488] bg-[#F0FDFA] px-3 py-2 text-xs font-semibold text-[#0F766E] transition-colors hover:bg-[#CCFBF1]"
      >
        <Download className="h-3.5 w-3.5 shrink-0" />
        {isIOS ? 'Installer sur iPhone / iPad' : 'Installer VacciTrack'}
      </button>

      {showIOSGuide && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/55 p-3 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-title"
        >
          <div className="relative max-h-[calc(100dvh-1.5rem)] w-full max-w-sm overflow-y-auto rounded-2xl border border-[#E2E8F0] bg-white p-5 sm:p-6">
            <button
              type="button"
              onClick={() => {
                setShowIOSGuide(false);
                setInstallError('');
              }}
              aria-label="Fermer"
              className="absolute right-4 top-4 rounded-lg p-1.5 text-[#64748B] transition-colors hover:bg-slate-100 hover:text-[#1E293B]"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="flex items-start gap-3 pr-7">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#CCFBF1] text-[#0F766E]">
                <Download className="h-5 w-5" />
              </div>
              <div>
                <h3
                  id="pwa-install-title"
                  className="font-display text-base font-bold text-[#1E293B]"
                >
                  Installer VacciTrack
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#64748B]">
                  {isIOS
                    ? 'Dans Safari, touchez Partager, puis « Sur l’écran d’accueil ». Ouvrez ensuite VacciTrack depuis la nouvelle icône.'
                    : 'Ouvrez le menu de votre navigateur et choisissez « Installer l’application » ou « Ajouter à l’écran d’accueil », puis lancez VacciTrack depuis son icône.'}
                </p>
              </div>
            </div>

            <div className="mt-4 flex items-start gap-2 rounded-lg border border-[#E2E8F0] bg-[#F5F8FA] p-3 text-xs leading-relaxed text-[#64748B]">
              {isIOS ? (
                <Share className="mt-0.5 h-4 w-4 shrink-0 text-[#0D9488]" />
              ) : (
                <MoreHorizontal className="mt-0.5 h-4 w-4 shrink-0 text-[#0D9488]" />
              )}
              <span>
                Utilisez un navigateur compatible et une connexion HTTPS pour
                l’installation. Si l’application est déjà installée, ouvrez-la
                depuis son icône plutôt que depuis le navigateur.
              </span>
            </div>

            {installError && (
              <p role="alert" className="mt-3 text-xs font-medium text-[#DC2626]">
                {installError}
              </p>
            )}

            <button
              type="button"
              onClick={() => {
                setShowIOSGuide(false);
                setInstallError('');
              }}
              className="mt-5 w-full rounded-lg bg-[#0D9488] py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0F766E]"
            >
              Compris
            </button>
          </div>
        </div>
      )}
    </>
  );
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
