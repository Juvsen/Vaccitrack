import React, {useCallback, useEffect, useState} from 'react';
import {Delete, Lock, ShieldCheck} from 'lucide-react';
import {hasConfiguredPin, savePin, verifyPin} from '../utils/crypto';

interface PinLockScreenProps {
  onUnlock: () => void;
}

export const PinLockScreen: React.FC<PinLockScreenProps> = ({onUnlock}) => {
  const [isSetupMode, setIsSetupMode] = useState<boolean>(() => !hasConfiguredPin());
  const [setupStep, setSetupStep] = useState<'create' | 'confirm'>('create');
  const [firstPin, setFirstPin] = useState('');
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const PIN_LENGTH = 4;

  const submitPin = useCallback(
    async (entered: string) => {
      if (entered.length !== PIN_LENGTH || busy) return;
      setBusy(true);
      setError('');

      try {
        if (isSetupMode) {
          if (setupStep === 'create') {
            setFirstPin(entered);
            setPin('');
            setSetupStep('confirm');
            setBusy(false);
            return;
          }
          if (entered !== firstPin) {
            setError('Les deux codes PIN ne correspondent pas. Recommencez.');
            setPin('');
            setFirstPin('');
            setSetupStep('create');
            setBusy(false);
            return;
          }
          await savePin(entered);
          setIsSetupMode(false);
          onUnlock();
        } else {
          const valid = await verifyPin(entered);
          if (valid) {
            setPin('');
            onUnlock();
          } else {
            setError('Code PIN incorrect. Veuillez réessayer.');
            setPin('');
          }
        }
      } finally {
        setBusy(false);
      }
    },
    [busy, firstPin, isSetupMode, onUnlock, setupStep]
  );

  const handleDigit = useCallback(
    (digit: string) => {
      if (busy) return;
      setError('');
      setPin((prev) => {
        if (prev.length >= PIN_LENGTH) return prev;
        const next = prev + digit;
        if (next.length === PIN_LENGTH) {
          void submitPin(next);
        }
        return next;
      });
    },
    [busy, submitPin]
  );

  const handleBackspace = useCallback(() => {
    if (busy) return;
    setError('');
    setPin((prev) => prev.slice(0, -1));
  }, [busy]);

  const handleUseDemoPin = async () => {
    setBusy(true);
    try {
      await savePin('1234');
      onUnlock();
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key >= '0' && e.key <= '9') {
        handleDigit(e.key);
      } else if (e.key === 'Backspace') {
        handleBackspace();
      } else if (e.key === 'Enter' && pin.length === PIN_LENGTH) {
        void submitPin(pin);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleBackspace, handleDigit, pin, submitPin]);

  const title = isSetupMode
    ? setupStep === 'create'
      ? 'Créer votre code PIN médical'
      : 'Confirmer le code PIN'
    : 'Session médicale verrouillée';

  const subtitle = isSetupMode
    ? setupStep === 'create'
      ? 'Protégez les dossiers de santé des enfants par un code à 4 chiffres.'
      : 'Saisissez une seconde fois votre code PIN pour le confirmer.'
    : 'Saisissez votre code PIN à 4 chiffres pour accéder aux dossiers vaccinaux.';

  return (
    <div className="min-h-screen bg-[#F5F8FA] flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-8">
        <div className="flex items-center gap-3 mb-6">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#0D9488] text-white">
            {isSetupMode ? (
              <ShieldCheck className="h-6 w-6" />
            ) : (
              <Lock className="h-5 w-5" />
            )}
          </div>
          <div>
            <div className="font-display text-lg font-bold text-[#0F766E]">
              VacciTrack
            </div>
            <div className="text-xs text-[#64748B]">
              Carnet de vaccination numérique
            </div>
          </div>
        </div>

        <h1 className="font-display text-xl font-bold text-[#1E293B]">
          {title}
        </h1>
        <p className="mt-1.5 text-sm leading-relaxed text-[#64748B]">
          {subtitle}
        </p>

        {/* PIN Indicators */}
        <div
          className="my-7 flex items-center justify-center gap-4"
          aria-label="Indicateur de saisie du code PIN"
        >
          {[0, 1, 2, 3].map((idx) => {
            const filled = idx < pin.length;
            return (
              <div
                key={idx}
                className={`flex h-12 w-12 items-center justify-center rounded-xl border text-lg font-mono-num transition-colors ${
                  filled
                    ? 'border-[#0D9488] bg-[#CCFBF1] text-[#0F766E]'
                    : 'border-[#E2E8F0] bg-[#F5F8FA] text-[#64748B]'
                }`}
              >
                {filled ? '•' : ''}
              </div>
            );
          })}
        </div>

        {error && (
          <div
            role="alert"
            className="mb-5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-center text-xs font-medium text-[#DC2626]"
          >
            {error}
          </div>
        )}

        {/* Numeric Keypad */}
        <div className="grid grid-cols-3 gap-2.5">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
            <button
              key={digit}
              type="button"
              disabled={busy}
              onClick={() => handleDigit(digit)}
              className="h-12 rounded-xl border border-[#E2E8F0] bg-white font-mono-num text-lg font-semibold text-[#1E293B] transition-colors hover:border-[#0D9488] hover:bg-[#F0FDFA] focus-visible:outline-2 focus-visible:outline-[#0D9488] active:bg-[#CCFBF1]"
            >
              {digit}
            </button>
          ))}
          <div />
          <button
            type="button"
            disabled={busy}
            onClick={() => handleDigit('0')}
            className="h-12 rounded-xl border border-[#E2E8F0] bg-white font-mono-num text-lg font-semibold text-[#1E293B] transition-colors hover:border-[#0D9488] hover:bg-[#F0FDFA] focus-visible:outline-2 focus-visible:outline-[#0D9488] active:bg-[#CCFBF1]"
          >
            0
          </button>
          <button
            type="button"
            disabled={busy || pin.length === 0}
            onClick={handleBackspace}
            aria-label="Effacer le dernier chiffre"
            className="flex h-12 items-center justify-center rounded-xl border border-[#E2E8F0] bg-[#F5F8FA] text-[#64748B] transition-colors hover:bg-slate-200/70 disabled:opacity-40"
          >
            <Delete className="h-5 w-5" />
          </button>
        </div>

        {isSetupMode && (
          <div className="mt-6 border-t border-[#E2E8F0] pt-4 text-center">
            <button
              type="button"
              disabled={busy}
              onClick={handleUseDemoPin}
              className="text-xs font-medium text-[#0D9488] hover:text-[#0F766E] hover:underline"
            >
              Configuration rapide : définir le code PIN initial « 1234 »
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
