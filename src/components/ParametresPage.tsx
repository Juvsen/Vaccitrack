import React, {useState} from 'react';
import {AlertCircle, KeyRound, Lock, ShieldCheck} from 'lucide-react';
import {savePin} from '../utils/crypto';
import {ConfirmDialog} from './ConfirmDialog';

interface ParametresPageProps {
  onLockApp: () => void;
  onNotify: (message: string) => void;
}

export const ParametresPage: React.FC<ParametresPageProps> = ({
  onLockApp,
  onNotify,
}) => {
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [pinError, setPinError] = useState('');
  const [saveError, setSaveError] = useState('');
  const [confirmSaveOpen, setConfirmSaveOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const handleRequestPinSave = (e: React.FormEvent) => {
    e.preventDefault();
    setPinError('');
    setSaveError('');
    if (!/^\d{4}$/.test(newPin)) {
      setPinError('Le code PIN doit comporter exactement 4 chiffres.');
      return;
    }
    if (newPin !== confirmPin) {
      setPinError('Les deux codes PIN ne correspondent pas.');
      return;
    }
    setConfirmSaveOpen(true);
  };

  const handleConfirmPinSave = async () => {
    setSaving(true);
    setSaveError('');
    try {
      await savePin(newPin);
      setNewPin('');
      setConfirmPin('');
      setConfirmSaveOpen(false);
      onNotify('Le code PIN médical a été mis à jour.');
    } catch (err) {
      setSaveError(
        err instanceof Error ? err.message : 'Mise à jour du code PIN impossible.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-bold text-[#1E293B]">
          Paramètres
        </h2>
      </div>

      {/* Section Hiérarchique : Sécurité */}
      <section className="rounded-xl border border-[#E2E8F0] bg-white p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E2E8F0] pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#CCFBF1] text-[#0F766E]">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-base font-bold text-[#1E293B]">
                Sécurité
              </h3>
              <p className="text-xs text-[#64748B]">
                Protection locale des données médicales et verrouillage d’accès
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onLockApp}
            className="flex items-center gap-2 rounded-lg border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-semibold text-[#1E293B] transition-colors hover:border-[#0D9488] hover:bg-[#F0FDFA] hover:text-[#0F766E]"
          >
            <Lock className="h-3.5 w-3.5" />
            Verrouiller l’application
          </button>
        </div>

        {/* Sous-section : Code PIN */}
        <form onSubmit={handleRequestPinSave} className="max-w-lg space-y-4">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-[#0D9488]" />
            <h4 className="font-display text-sm font-bold text-[#1E293B]">
              Code PIN
            </h4>
          </div>

          <p className="text-xs leading-relaxed text-[#64748B]">
            Définissez un code à 4 chiffres requis à chaque ouverture ou
            déverrouillage de VacciTrack sur ce poste de santé.
          </p>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#1E293B]">
                Nouveau code PIN (4 chiffres)
              </label>
              <input
                type="password"
                inputMode="numeric"
                maxLength={4}
                value={newPin}
                onChange={(e) => {
                  setNewPin(e.target.value.replace(/\D/g, ''));
                  setPinError('');
                }}
                placeholder="••••"
                className="w-full rounded-lg border border-[#E2E8F0] px-3 py-2 font-mono-num text-sm focus:border-[#0D9488] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#1E293B]">
                Confirmer le code PIN
              </label>
              <input
                type="password"
                inputMode="numeric"
                maxLength={4}
                value={confirmPin}
                onChange={(e) => {
                  setConfirmPin(e.target.value.replace(/\D/g, ''));
                  setPinError('');
                }}
                placeholder="••••"
                className="w-full rounded-lg border border-[#E2E8F0] px-3 py-2 font-mono-num text-sm focus:border-[#0D9488] focus:outline-none"
              />
            </div>
          </div>

          {pinError && (
            <p role="alert" className="flex items-center gap-2 text-xs font-medium text-[#DC2626]">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {pinError}
            </p>
          )}

          <button
            type="submit"
            className="rounded-lg bg-[#0D9488] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0F766E]"
          >
            Mettre à jour le code PIN
          </button>
        </form>
      </section>

      <ConfirmDialog
        open={confirmSaveOpen}
        title="Confirmer la modification du code PIN"
        message="Voulez-vous vraiment remplacer le code PIN actuel ? Ce nouveau code sera exigé au prochain verrouillage de l’application."
        confirmLabel="Confirmer la modification"
        variant="primary"
        busy={saving}
        error={saveError}
        onConfirm={handleConfirmPinSave}
        onCancel={() => {
          setConfirmSaveOpen(false);
          setSaveError('');
        }}
      />
    </div>
  );
};
