import React, {useMemo, useState} from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Edit3,
  Phone,
  Printer,
  Syringe,
  Trash2,
  X,
} from 'lucide-react';
import type {
  Administration,
  Enfant,
  RendezVous,
  Vaccin,
} from '../types/vaccitrack';
import {buildEnfantVaccinViews} from '../services/vaccineLogic';
import {formatDateFR, formatDateProseFR} from '../utils/dates';
import {ConfirmDialog} from './ConfirmDialog';

interface FicheEnfantModalProps {
  enfant: Enfant;
  vaccins: Vaccin[];
  administrations: Administration[];
  rendezVous: RendezVous[];
  referenceDateISO: string;
  onClose: () => void;
  onEdit: (enfant: Enfant) => void;
  onDelete: (enfant: Enfant) => Promise<void>;
  onAdminister: (enfantId: number, codeVaccin: string) => void;
}

export const FicheEnfantModal: React.FC<FicheEnfantModalProps> = ({
  enfant,
  vaccins,
  administrations,
  rendezVous,
  referenceDateISO,
  onClose,
  onEdit,
  onDelete,
  onAdminister,
}) => {
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const views = useMemo(
    () =>
      buildEnfantVaccinViews(
        enfant,
        vaccins,
        administrations,
        rendezVous,
        referenceDateISO
      ),
    [administrations, enfant, referenceDateISO, rendezVous, vaccins]
  );

  const enRetard = views.filter((v) => v.statutEffectif === 'manqué');
  const aVenir = views.filter((v) => v.statutEffectif === 'prévu');
  const recus = views.filter((v) => v.statutEffectif === 'fait');

  const birthSubtitle =
    enfant.sexe === 'F'
      ? `Fille, née le ${formatDateProseFR(enfant.dateNaissance)}`
      : `Garçon, né le ${formatDateProseFR(enfant.dateNaissance)}`;

  const handleConfirmDelete = async () => {
    setDeleting(true);
    try {
      await onDelete(enfant);
      setConfirmDeleteOpen(false);
      setDeleteError('');
    } catch (err) {
      setDeleteError(
        err instanceof Error ? err.message : 'Suppression impossible.'
      );
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="fiche-enfant-title"
    >
      <div className="relative max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-[#E2E8F0] bg-white">
        <button
          type="button"
          onClick={onClose}
          aria-label="Fermer la fiche"
          className="no-print absolute right-4 top-4 z-10 rounded-lg p-1.5 text-[#64748B] transition-colors hover:bg-slate-100 hover:text-[#1E293B]"
        >
          <X className="h-5 w-5" />
        </button>

        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E2E8F0] px-6 py-5 pr-14">
          <div>
            <div className="text-xs font-semibold text-[#0F766E]">
              Carnet de vaccination numérique
            </div>
            <h2
              id="fiche-enfant-title"
              className="mt-1 font-display text-xl font-bold text-[#1E293B]"
            >
              {enfant.nom} {enfant.prenom}
            </h2>
            <p className="mt-1 text-sm font-medium text-[#1E293B]">
              {birthSubtitle}
            </p>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#64748B]">
              <span>Quartier : {enfant.quartier}</span>
              <span aria-hidden="true">·</span>
              <span>Parent : {enfant.nomParent}</span>
              <span aria-hidden="true">·</span>
              <a
                href={`tel:${enfant.telephone.replace(/\s+/g, '')}`}
                className="inline-flex items-center gap-1 font-mono-num font-semibold text-[#0D9488] hover:underline"
              >
                <Phone className="h-3 w-3" />
                {enfant.telephone}
              </a>
            </div>
          </div>

          <div className="no-print flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-medium text-[#1E293B] hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <Printer className="h-3.5 w-3.5" />
              Imprimer
            </button>
            <button
              type="button"
              onClick={() => onEdit(enfant)}
              className="flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-medium text-[#1E293B] hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <Edit3 className="h-3.5 w-3.5" />
              Modifier
            </button>
            <button
              type="button"
              onClick={() => {
                setDeleteError('');
                setConfirmDeleteOpen(true);
              }}
              className="flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-2 text-xs font-medium text-[#DC2626] hover:bg-red-50 whitespace-nowrap shrink-0"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Supprimer
            </button>
          </div>
        </div>

        <div className="p-6 space-y-6">
          {/* Chronological Vertical Synthesis (Black Text) */}
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F5F8FA] p-5">
            <div className="text-xs font-bold text-black">
              Synthèse du calendrier vaccinal (au {formatDateFR(referenceDateISO)})
            </div>
            <div className="mt-3 flex flex-col space-y-2.5 text-sm text-black tabular-nums">
              {views.map((v) => (
                <div
                  key={v.vaccin.code}
                  className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0]/80 pb-2 last:border-b-0 last:pb-0 text-black"
                >
                  <span className="font-semibold text-black">
                    {v.vaccin.code} — {v.vaccin.nom}
                  </span>
                  <span className="font-mono-num text-xs text-black">
                    Prévu le {formatDateFR(v.datePrevue)} à {v.heurePrevue}{' '}
                    {v.statutEffectif === 'fait'
                      ? `(fait le ${formatDateFR(
                          v.administration?.date || ''
                        )})`
                      : v.statutEffectif === 'manqué'
                      ? `— En retard de ${v.joursRetard} jour${
                          v.joursRetard > 1 ? 's' : ''
                        }`
                      : v.estAujourdhui
                      ? '— Attendu aujourd’hui'
                      : '— À venir'}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* 1. Vaccins en retard (uniquement le nom du vaccin) */}
          <section>
            <h3 className="mb-3 flex items-center gap-2 font-display text-sm font-bold text-[#DC2626]">
              <AlertTriangle className="h-4 w-4" />
              Vaccins en retard ({enRetard.length})
            </h3>

            {enRetard.length === 0 ? (
              <p className="rounded-xl border border-[#E2E8F0] px-4 py-3 text-xs text-[#64748B]">
                Aucun vaccin en retard pour cet enfant.
              </p>
            ) : (
              <div className="divide-y divide-red-200 rounded-xl border border-red-200 bg-red-50/70">
                {enRetard.map((item) => (
                  <div
                    key={item.vaccin.code}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                  >
                    <div className="text-sm font-semibold text-[#DC2626]">
                      {item.vaccin.nom}
                    </div>

                    {enfant.id && (
                      <button
                        type="button"
                        onClick={() =>
                          onAdminister(enfant.id!, item.vaccin.code)
                        }
                        className="no-print flex items-center gap-1.5 rounded-lg bg-[#DC2626] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-red-700 whitespace-nowrap shrink-0"
                      >
                        <Syringe className="h-3.5 w-3.5" />
                        Saisir vaccination
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 2. Vaccins à venir (uniquement le nom du vaccin) */}
          <section>
            <h3 className="mb-3 flex items-center gap-2 font-display text-sm font-bold text-[#1E293B]">
              <Clock className="h-4 w-4 text-[#EA580C]" />
              Vaccins à venir ({aVenir.length})
            </h3>

            {aVenir.length === 0 ? (
              <p className="rounded-xl border border-[#E2E8F0] px-4 py-3 text-xs text-[#64748B]">
                Tous les vaccins du calendrier actuel ont été administrés ou
                sont en retard.
              </p>
            ) : (
              <div className="divide-y divide-[#E2E8F0] rounded-xl border border-[#E2E8F0] bg-white">
                {aVenir.map((item) => (
                  <div
                    key={item.vaccin.code}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                  >
                    <div className="text-sm font-semibold text-[#1E293B]">
                      {item.vaccin.nom}
                    </div>

                    {enfant.id && (
                      <button
                        type="button"
                        onClick={() =>
                          onAdminister(enfant.id!, item.vaccin.code)
                        }
                        className="no-print flex items-center gap-1.5 rounded-lg border border-[#0D9488] bg-[#F0FDFA] px-3 py-1.5 text-xs font-semibold text-[#0F766E] transition-colors hover:bg-[#CCFBF1] whitespace-nowrap shrink-0"
                      >
                        <Syringe className="h-3.5 w-3.5" />
                        Administrer
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 3. Vaccins reçus */}
          <section>
            <h3 className="mb-3 flex items-center gap-2 font-display text-sm font-bold text-[#16A34A]">
              <CheckCircle2 className="h-4 w-4" />
              Vaccins reçus ({recus.length})
            </h3>

            {recus.length === 0 ? (
              <p className="rounded-xl border border-[#E2E8F0] px-4 py-3 text-xs text-[#64748B]">
                Aucune dose administrée pour le moment.
              </p>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-[#E2E8F0]">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#E2E8F0] bg-[#F5F8FA] text-[#64748B]">
                    <tr>
                      <th className="px-4 py-2.5 font-semibold">Vaccin</th>
                      <th className="px-4 py-2.5 font-semibold">Date prévue</th>
                      <th className="px-4 py-2.5 font-semibold">
                        Date d’administration
                      </th>
                      <th className="px-4 py-2.5 font-semibold">N° de lot</th>
                      <th className="px-4 py-2.5 font-semibold">Agent</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {recus.map((item) => (
                      <tr
                        key={item.vaccin.code}
                        className="hover:bg-slate-50/70"
                      >
                        <td className="px-4 py-2.5">
                          <div className="font-semibold text-[#1E293B]">
                            {item.vaccin.code}
                          </div>
                          <div className="text-[11px] text-[#64748B]">
                            {item.vaccin.nom}
                          </div>
                        </td>
                        <td className="px-4 py-2.5 font-mono-num text-[#64748B]">
                          {formatDateFR(item.datePrevue)}
                        </td>
                        <td className="px-4 py-2.5 font-mono-num font-semibold text-[#16A34A]">
                          {formatDateFR(item.administration?.date || '')}
                        </td>
                        <td className="px-4 py-2.5 font-mono-num text-[#1E293B]">
                          {item.administration?.lot || '—'}
                        </td>
                        <td className="px-4 py-2.5 text-[#1E293B]">
                          {item.administration?.agent || '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      </div>

      <ConfirmDialog
        open={confirmDeleteOpen}
        title="Confirmer la suppression"
        message={`Voulez-vous vraiment supprimer le dossier de ${enfant.nom} ${enfant.prenom} ? Cette action entraînera la suppression définitive de toutes ses vaccinations et rendez-vous associés.`}
        confirmLabel="Confirmer la suppression"
        busy={deleting}
        error={deleteError}
        onConfirm={handleConfirmDelete}
        onCancel={() => {
          setConfirmDeleteOpen(false);
          setDeleteError('');
        }}
      />
    </div>
  );
};
