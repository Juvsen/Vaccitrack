import React, {useEffect, useMemo, useState} from 'react';
import {AlertCircle, CheckCircle2, Info, Syringe, X} from 'lucide-react';
import type {Administration, Enfant, Vaccin} from '../types/vaccitrack';
import {evaluateVaccinEligibility} from '../services/vaccineLogic';
import {diffDays, formatAgeFromDays, formatDateFR} from '../utils/dates';
import {ConfirmDialog} from './ConfirmDialog';

interface VaccinationModalProps {
  enfants: Enfant[];
  vaccins: Vaccin[];
  administrations: Administration[];
  referenceDateISO: string;
  initialEnfantId?: number;
  initialCodeVaccin?: string;
  onClose: () => void;
  onSave: (payload: Omit<Administration, 'id'>) => Promise<void>;
}

export const VaccinationModal: React.FC<VaccinationModalProps> = ({
  enfants,
  vaccins,
  administrations,
  referenceDateISO,
  initialEnfantId,
  initialCodeVaccin,
  onClose,
  onSave,
}) => {
  const [enfantId, setEnfantId] = useState<number>(
    initialEnfantId || (enfants[0]?.id ?? 0)
  );
  const [date, setDate] = useState<string>(referenceDateISO);
  const [lot, setLot] = useState<string>('');
  const [agent, setAgent] = useState<string>('Inf. Konan A.');
  const [error, setError] = useState<string>('');
  const [saving, setSaving] = useState<boolean>(false);
  const [confirmSaveOpen, setConfirmSaveOpen] = useState(false);

  const selectedEnfant = useMemo(
    () => enfants.find((e) => e.id === enfantId) || null,
    [enfantId, enfants]
  );

  const administrationsForChild = useMemo(
    () => administrations.filter((a) => a.enfantId === enfantId),
    [administrations, enfantId]
  );

  const administeredCodes = useMemo(
    () => new Set(administrationsForChild.map((a) => a.codeVaccin)),
    [administrationsForChild]
  );

  // Exclude already-administered vaccines completely from dropdown options
  const availableEvaluations = useMemo(() => {
    if (!selectedEnfant) return [];
    return vaccins
      .slice()
      .sort((a, b) => a.ageRecommandeJours - b.ageRecommandeJours)
      .filter((v) => !administeredCodes.has(v.code))
      .map((v) =>
        evaluateVaccinEligibility(
          selectedEnfant,
          v,
          vaccins,
          administrationsForChild,
          date || referenceDateISO
        )
      );
  }, [
    administeredCodes,
    administrationsForChild,
    date,
    referenceDateISO,
    selectedEnfant,
    vaccins,
  ]);

  const recommendedNext = useMemo(() => {
    const eligibleOnes = availableEvaluations.filter((ev) => ev.eligible);
    if (eligibleOnes.length === 0) return '';
    // Prioritize overdue vaccines first, then earliest due
    const overdue = eligibleOnes.find((ev) => ev.estEnRetard);
    return (overdue || eligibleOnes[0]).vaccin.code;
  }, [availableEvaluations]);

  const [codeVaccin, setCodeVaccin] = useState<string>(() => {
    if (initialCodeVaccin && !administeredCodes.has(initialCodeVaccin)) {
      return initialCodeVaccin;
    }
    return '';
  });

  // Sync automatic selection when child, date, or available list changes
  useEffect(() => {
    if (
      initialCodeVaccin &&
      enfantId === initialEnfantId &&
      availableEvaluations.some((ev) => ev.vaccin.code === initialCodeVaccin)
    ) {
      setCodeVaccin(initialCodeVaccin);
      return;
    }
    if (
      codeVaccin &&
      availableEvaluations.some((ev) => ev.vaccin.code === codeVaccin)
    ) {
      return;
    }
    setCodeVaccin(
      recommendedNext || availableEvaluations[0]?.vaccin.code || ''
    );
  }, [
    availableEvaluations,
    codeVaccin,
    enfantId,
    initialCodeVaccin,
    initialEnfantId,
    recommendedNext,
  ]);

  const selectedEvaluation = useMemo(
    () =>
      availableEvaluations.find((ev) => ev.vaccin.code === codeVaccin) || null,
    [availableEvaluations, codeVaccin]
  );

  const childAgeDays = selectedEnfant
    ? diffDays(date || referenceDateISO, selectedEnfant.dateNaissance)
    : 0;

  const executeSave = async () => {
    setSaving(true);
    try {
      await onSave({
        enfantId,
        codeVaccin,
        date,
        lot: lot.trim().toUpperCase(),
        agent: agent.trim(),
      });
      setConfirmSaveOpen(false);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Erreur lors de la saisie de la vaccination.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setError('');

    if (!enfantId || !codeVaccin) {
      setError('Veuillez sélectionner un enfant et un vaccin disponible.');
      return;
    }

    if (administeredCodes.has(codeVaccin)) {
      setError(
        `Le vaccin ${codeVaccin} a déjà été administré à cet enfant.`
      );
      return;
    }

    if (selectedEvaluation && !selectedEvaluation.eligible) {
      setError(
        selectedEvaluation.raisonBlocage ||
          'Ce vaccin ne peut pas être administré selon les règles du calendrier.'
      );
      return;
    }

    if (!date || !lot.trim() || !agent.trim()) {
      setError(
        'Veuillez renseigner la date, le numéro de lot et le nom de l’agent.'
      );
      return;
    }

    setConfirmSaveOpen(true);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="vaccin-modal-title"
    >
      <div className="relative max-h-[calc(100dvh-2rem)] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#E2E8F0] bg-white">
        <button
          type="button"
          onClick={onClose}
          aria-label="Fermer"
          className="absolute right-4 top-4 rounded-lg p-1.5 text-[#64748B] transition-colors hover:bg-slate-100 hover:text-[#1E293B]"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-3 border-b border-[#E2E8F0] px-6 py-4 pr-14">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#CCFBF1] text-[#0F766E]">
            <Syringe className="h-4 w-4" />
          </div>
          <div>
            <h2
              id="vaccin-modal-title"
              className="font-display text-base font-bold text-[#1E293B]"
            >
              Saisir une vaccination
            </h2>
            <p className="text-xs text-[#64748B]">
              Une dose par opération, selon l’âge et l’ordre du calendrier PEV.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-4 sm:p-6">
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-[#DC2626]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#1E293B]">
              Enfant *
            </label>
            <select
              value={enfantId}
              onChange={(e) => {
                setEnfantId(Number(e.target.value));
                setCodeVaccin('');
                setError('');
              }}
              className="w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#1E293B] focus:border-[#0D9488] focus:outline-none"
            >
              {enfants.length === 0 && (
                <option value={0}>Aucun enfant enregistré</option>
              )}
              {enfants.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.nom} {e.prenom} — Né(e) le {formatDateFR(e.dateNaissance)} (
                  {e.quartier})
                </option>
              ))}
            </select>

            {selectedEnfant && (
              <div className="mt-1.5 flex flex-wrap items-center gap-x-2 text-xs text-[#64748B]">
                <span>
                  Âge à la date choisie :{' '}
                  <strong className="text-[#1E293B]">
                    {formatAgeFromDays(childAgeDays)} ({childAgeDays} j)
                  </strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Doses déjà reçues :{' '}
                  <strong className="text-[#16A34A]">
                    {administrationsForChild.length}
                  </strong>
                </span>
              </div>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#1E293B]">
              Vaccin à administrer *
            </label>

            {availableEvaluations.length === 0 ? (
              <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-[#16A34A]">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>
                  Tous les vaccins du calendrier officiel ont déjà été
                  administrés à cet enfant.
                </span>
              </div>
            ) : (
              <>
                <select
                  value={codeVaccin}
                  onChange={(e) => {
                    setCodeVaccin(e.target.value);
                    setError('');
                  }}
                  className="w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#1E293B] focus:border-[#0D9488] focus:outline-none"
                >
                  {availableEvaluations.map((ev) => (
                    <option key={ev.vaccin.code} value={ev.vaccin.code}>
                      {ev.vaccin.code} — {ev.vaccin.nom}
                      {ev.eligible
                        ? ev.estEnRetard
                          ? ` (En retard de ${ev.joursRetard} j)`
                          : ' (Éligible)'
                        : ' (Non autorisé)'}
                    </option>
                  ))}
                </select>

                {selectedEvaluation && !selectedEvaluation.eligible && (
                  <div
                    role="status"
                    className="mt-2 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-900"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                    <span>{selectedEvaluation.raisonBlocage}</span>
                  </div>
                )}

                {selectedEvaluation && selectedEvaluation.eligible && (
                  <div className="mt-2 flex items-start gap-2 rounded-lg border border-teal-200 bg-[#F0FDFA] px-3.5 py-2 text-xs text-[#0F766E]">
                    <Info className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>
                      {selectedEvaluation.estEnRetard
                        ? `Rattrapage autorisé : dose prévue le ${formatDateFR(
                            selectedEvaluation.datePrevue
                          )} (${selectedEvaluation.joursRetard} j de retard).`
                        : `Dose conforme au calendrier (prévue le ${formatDateFR(
                            selectedEvaluation.datePrevue
                          )}).`}
                    </span>
                  </div>
                )}
              </>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#1E293B]">
                Date d’administration *
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => {
                  setDate(e.target.value);
                  setError('');
                }}
                className="w-full rounded-lg border border-[#E2E8F0] px-3 py-2 font-mono-num text-sm text-[#1E293B] focus:border-[#0D9488] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#1E293B]">
                Numéro de lot *
              </label>
              <input
                type="text"
                required
                value={lot}
                onChange={(e) => setLot(e.target.value)}
                placeholder="Ex. PNT-8942-B"
                className="w-full rounded-lg border border-[#E2E8F0] px-3 py-2 font-mono-num text-sm uppercase text-[#1E293B] focus:border-[#0D9488] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#1E293B]">
              Agent vaccinateur *
            </label>
            <input
              type="text"
              required
              value={agent}
              onChange={(e) => setAgent(e.target.value)}
              placeholder="Ex. Inf. Konan A."
              className="w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm text-[#1E293B] focus:border-[#0D9488] focus:outline-none"
            />
          </div>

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
              disabled={
                saving ||
                availableEvaluations.length === 0 ||
                !selectedEvaluation?.eligible ||
                enfants.length === 0
              }
              className="w-full rounded-lg bg-[#0D9488] px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#0F766E] disabled:opacity-50 sm:w-auto"
            >
              {saving ? 'Enregistrement...' : 'Valider la vaccination'}
            </button>
          </div>
        </form>
      </div>
      <ConfirmDialog
        open={confirmSaveOpen}
        title="Confirmer la vaccination"
        message={`Confirmer l’administration de ${codeVaccin} pour ${
          selectedEnfant
            ? `${selectedEnfant.nom} ${selectedEnfant.prenom}`
            : 'cet enfant'
        } le ${formatDateFR(date)} ?`}
        confirmLabel="Confirmer la vaccination"
        variant="primary"
        busy={saving}
        onConfirm={executeSave}
        onCancel={() => setConfirmSaveOpen(false)}
      />
    </div>
  );
};
