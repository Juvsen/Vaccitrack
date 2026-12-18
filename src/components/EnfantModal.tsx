import React, {useMemo, useState} from 'react';
import {AlertCircle, CalendarCheck2, X} from 'lucide-react';
import type {Enfant, SexeEnfant, Vaccin} from '../types/vaccitrack';
import {addDaysToDateString, formatDateFR} from '../utils/dates';
import {ConfirmDialog} from './ConfirmDialog';

interface EnfantModalProps {
  initialEnfant?: Enfant | null;
  vaccins: Vaccin[];
  referenceDateISO: string;
  onClose: () => void;
  onSave: (
    data: Omit<Enfant, 'id' | 'createdAt'>,
    existingId?: number
  ) => Promise<void>;
}

export const EnfantModal: React.FC<EnfantModalProps> = ({
  initialEnfant,
  vaccins,
  referenceDateISO,
  onClose,
  onSave,
}) => {
  const [nom, setNom] = useState(initialEnfant?.nom || '');
  const [prenom, setPrenom] = useState(initialEnfant?.prenom || '');
  const [sexe, setSexe] = useState<SexeEnfant>(initialEnfant?.sexe || 'F');
  const [dateNaissance, setDateNaissance] = useState(
    initialEnfant?.dateNaissance || referenceDateISO
  );
  const [nomParent, setNomParent] = useState(initialEnfant?.nomParent || '');
  const [telephone, setTelephone] = useState(initialEnfant?.telephone || '');
  const [quartier, setQuartier] = useState(initialEnfant?.quartier || '');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmSaveOpen, setConfirmSaveOpen] = useState(false);

  const calendrierVaccinal = useMemo(() => {
    if (!dateNaissance) return [];
    return vaccins
      .slice()
      .sort((a, b) => a.ageRecommandeJours - b.ageRecommandeJours)
      .map((v) => ({
        code: v.code,
        nom: v.nom,
        datePrevue: addDaysToDateString(dateNaissance, v.ageRecommandeJours),
      }));
  }, [dateNaissance, vaccins]);

  const executeSave = async () => {
    setSaving(true);
    try {
      await onSave(
        {
          nom: nom.trim(),
          prenom: prenom.trim(),
          sexe,
          dateNaissance,
          nomParent: nomParent.trim(),
          telephone: telephone.trim(),
          quartier: quartier.trim(),
        },
        initialEnfant?.id
      );
      setConfirmSaveOpen(false);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Erreur lors de l’enregistrement du dossier.'
      );
      setConfirmSaveOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (
      !nom.trim() ||
      !prenom.trim() ||
      !dateNaissance ||
      !nomParent.trim() ||
      !telephone.trim() ||
      !quartier.trim()
    ) {
      setError('Veuillez renseigner tous les champs obligatoires.');
      return;
    }

    setConfirmSaveOpen(true);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="enfant-modal-title"
    >
      <div className="relative max-h-[calc(100dvh-2rem)] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#E2E8F0] bg-white">
        <button
          type="button"
          onClick={onClose}
          aria-label="Fermer"
          className="absolute right-4 top-4 rounded-lg p-1.5 text-[#64748B] transition-colors hover:bg-slate-100 hover:text-[#1E293B]"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="border-b border-[#E2E8F0] px-6 py-4 pr-14">
          <h2
            id="enfant-modal-title"
            className="font-display text-lg font-bold text-[#1E293B]"
          >
            {initialEnfant
              ? 'Modifier le dossier de l’enfant'
              : 'Enregistrer un nouvel enfant'}
          </h2>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 p-4 sm:p-6">
          {error && (
            <div role="alert" className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-[#DC2626]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#1E293B]">
                Nom *
              </label>
              <input
                type="text"
                required
                value={nom}
                onChange={(e) => setNom(e.target.value)}
                placeholder="Ex. Kouassi"
                className="w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm text-[#1E293B] focus:border-[#0D9488] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#1E293B]">
                Prénom *
              </label>
              <input
                type="text"
                required
                value={prenom}
                onChange={(e) => setPrenom(e.target.value)}
                placeholder="Ex. Aya"
                className="w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm text-[#1E293B] focus:border-[#0D9488] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#1E293B]">
                Sexe *
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setSexe('F')}
                  className={`rounded-lg border py-2 text-sm font-medium transition-colors ${
                    sexe === 'F'
                      ? 'border-[#0D9488] bg-[#CCFBF1] text-[#0F766E]'
                      : 'border-[#E2E8F0] bg-white text-[#64748B] hover:bg-slate-50'
                  }`}
                >
                  Fille (F)
                </button>
                <button
                  type="button"
                  onClick={() => setSexe('M')}
                  className={`rounded-lg border py-2 text-sm font-medium transition-colors ${
                    sexe === 'M'
                      ? 'border-[#0D9488] bg-[#CCFBF1] text-[#0F766E]'
                      : 'border-[#E2E8F0] bg-white text-[#64748B] hover:bg-slate-50'
                  }`}
                >
                  Garçon (M)
                </button>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#1E293B]">
                Date de naissance *
              </label>
              <input
                type="date"
                required
                value={dateNaissance}
                onChange={(e) => setDateNaissance(e.target.value)}
                className="w-full rounded-lg border border-[#E2E8F0] px-3 py-2 font-mono-num text-sm text-[#1E293B] focus:border-[#0D9488] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#1E293B]">
                Nom du parent / tuteur *
              </label>
              <input
                type="text"
                required
                value={nomParent}
                onChange={(e) => setNomParent(e.target.value)}
                placeholder="Ex. Kouassi Marc"
                className="w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm text-[#1E293B] focus:border-[#0D9488] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#1E293B]">
                Téléphone du parent *
              </label>
              <input
                type="tel"
                required
                value={telephone}
                onChange={(e) => setTelephone(e.target.value)}
                placeholder="Ex. 07 12 34 56 78"
                className="w-full rounded-lg border border-[#E2E8F0] px-3 py-2 font-mono-num text-sm text-[#1E293B] focus:border-[#0D9488] focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-semibold text-[#1E293B]">
                Quartier / Village *
              </label>
              <input
                type="text"
                required
                value={quartier}
                onChange={(e) => setQuartier(e.target.value)}
                placeholder="Ex. Plateau"
                className="w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm text-[#1E293B] focus:border-[#0D9488] focus:outline-none"
              />
            </div>
          </div>

          {calendrierVaccinal.length > 0 && (
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F5F8FA] p-4">
              <div className="flex items-center gap-2 text-xs font-bold text-[#0F766E]">
                <CalendarCheck2 className="h-4 w-4" />
                <span>Calendrier vaccinal</span>
              </div>
              <div className="mt-3 flex flex-col divide-y divide-[#E2E8F0]">
                {calendrierVaccinal.map((item) => (
                  <div
                    key={item.code}
                    className="flex items-center justify-between gap-3 py-2 first:pt-0 last:pb-0 text-xs"
                  >
                    <span className="font-semibold text-[#1E293B]">
                      {item.code}{' '}
                      <span className="font-normal text-[#64748B]">
                        — {item.nom}
                      </span>
                    </span>
                    <span className="font-mono-num font-semibold text-[#1E293B] shrink-0">
                      {formatDateFR(item.datePrevue)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-col-reverse gap-2 border-t border-[#E2E8F0] pt-4 sm:flex-row sm:items-center sm:justify-end sm:gap-3">
            <button
              type="button"
              onClick={onClose}
              className="w-full rounded-lg border border-[#E2E8F0] bg-white px-4 py-2 text-sm font-medium text-[#64748B] hover:bg-slate-50 sm:w-auto"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={saving}
              className="w-full rounded-lg bg-[#0D9488] px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#0F766E] disabled:opacity-50 sm:w-auto"
            >
              {saving
                ? 'Enregistrement...'
                : initialEnfant
                ? 'Mettre à jour'
                : 'Enregistrer l’enfant'}
            </button>
          </div>
        </form>
      </div>

      <ConfirmDialog
        open={confirmSaveOpen}
        title={
          initialEnfant
            ? 'Confirmer la modification'
            : 'Confirmer l’ajout de l’enfant'
        }
        message={
          initialEnfant
            ? `Voulez-vous vraiment modifier le dossier de ${nom} ${prenom} ? Si la date de naissance a changé, le calendrier vaccinal associé sera recalculé.`
            : `Confirmer l’enregistrement de ${nom} ${prenom} ? Le calendrier vaccinal sera généré automatiquement.`
        }
        confirmLabel={
          initialEnfant ? 'Confirmer la modification' : 'Confirmer l’ajout'
        }
        variant="primary"
        busy={saving}
        onConfirm={executeSave}
        onCancel={() => setConfirmSaveOpen(false)}
      />
    </div>
  );
};
