import React, {useMemo, useState} from 'react';
import {Plus, Search, Syringe, Trash2} from 'lucide-react';
import type {Administration, Enfant, Vaccin} from '../types/vaccitrack';
import {formatDateFR} from '../utils/dates';
import {ConfirmDialog} from './ConfirmDialog';

interface VaccinationsPageProps {
  enfants: Enfant[];
  vaccins: Vaccin[];
  administrations: Administration[];
  onNewVaccination: () => void;
  onSelectEnfant: (enfant: Enfant) => void;
  onDeleteAdministration: (administrationId: number) => Promise<void>;
}

export const VaccinationsPage: React.FC<VaccinationsPageProps> = ({
  enfants,
  vaccins,
  administrations,
  onNewVaccination,
  onSelectEnfant,
  onDeleteAdministration,
}) => {
  const [query, setQuery] = useState('');
  const [pendingDelete, setPendingDelete] = useState<{
    adm: Administration;
    enfantLabel: string;
  } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const enfantById = useMemo(
    () => new Map(enfants.map((e) => [e.id, e])),
    [enfants]
  );
  const vaccinByCode = useMemo(
    () => new Map(vaccins.map((v) => [v.code, v])),
    [vaccins]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return administrations.filter((adm) => {
      if (!q) return true;
      const enfant = enfantById.get(adm.enfantId);
      const vaccin = vaccinByCode.get(adm.codeVaccin);
      const text = `${enfant?.nom || ''} ${enfant?.prenom || ''} ${
        adm.codeVaccin
      } ${vaccin?.nom || ''} ${adm.lot} ${adm.agent}`.toLowerCase();
      return text.includes(q);
    });
  }, [administrations, enfantById, query, vaccinByCode]);

  const confirmDelete = async () => {
    if (!pendingDelete?.adm.id) return;
    setDeleting(true);
    try {
      await onDeleteAdministration(pendingDelete.adm.id);
      setPendingDelete(null);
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
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-[#1E293B]">
            Registre des vaccinations
          </h2>
          <p className="text-xs text-[#64748B]">
            Historique complet des doses administrées, numéros de lot et agents.
          </p>
        </div>

        <button
          type="button"
          onClick={onNewVaccination}
          className="flex items-center gap-2 rounded-lg bg-[#0D9488] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0F766E] whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          Nouvelle vaccination
        </button>
      </div>

      <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filtrer par enfant, vaccin, numéro de lot ou agent..."
            className="w-full rounded-lg border border-[#E2E8F0] bg-[#F5F8FA] py-2 pl-9 pr-3 text-sm text-[#1E293B] focus:border-[#0D9488] focus:bg-white focus:outline-none"
          />
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
        {filtered.length === 0 ? (
          <div className="py-14 px-6 text-center">
            <Syringe className="mx-auto h-9 w-9 text-[#0D9488]/60" />
            <p className="mt-3 text-sm font-medium text-[#1E293B]">
              Aucune vaccination enregistrée.
            </p>
            <button
              type="button"
              onClick={onNewVaccination}
              className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#0D9488] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F766E]"
            >
              <Plus className="h-4 w-4" />
              Saisir une dose
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E2E8F0] bg-[#F5F8FA] text-xs font-semibold text-[#64748B]">
                <tr>
                  <th className="px-5 py-3">Date</th>
                  <th className="px-4 py-3">Enfant</th>
                  <th className="px-4 py-3">Vaccin</th>
                  <th className="px-4 py-3">N° de lot</th>
                  <th className="px-4 py-3">Agent</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {filtered.map((adm) => {
                  const enfant = enfantById.get(adm.enfantId);
                  const vaccin = vaccinByCode.get(adm.codeVaccin);
                  const enfantLabel = enfant
                    ? `${enfant.nom} ${enfant.prenom}`
                    : `Enfant #${adm.enfantId}`;
                  return (
                    <tr
                      key={adm.id}
                      className="transition-colors hover:bg-[#F0FDFA]/50"
                    >
                      <td className="px-5 py-3.5 font-mono-num text-xs font-semibold text-[#16A34A]">
                        {formatDateFR(adm.date)}
                      </td>
                      <td className="px-4 py-3.5">
                        {enfant ? (
                          <button
                            type="button"
                            onClick={() => onSelectEnfant(enfant)}
                            className="text-left font-semibold text-[#1E293B] hover:text-[#0D9488] hover:underline"
                          >
                            {enfantLabel}
                          </button>
                        ) : (
                          <div className="font-semibold text-[#1E293B]">
                            {enfantLabel}
                          </div>
                        )}
                        {enfant && (
                          <div className="text-xs text-[#64748B]">
                            {enfant.quartier} · Parent : {enfant.nomParent}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="text-xs font-semibold text-[#1E293B]">
                          {adm.codeVaccin}
                        </div>
                        <div className="text-[11px] text-[#64748B]">
                          {vaccin?.nom || '—'}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 font-mono-num text-xs text-[#1E293B]">
                        {adm.lot}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-[#1E293B]">
                        {adm.agent}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setDeleteError('');
                            setPendingDelete({adm, enfantLabel});
                          }}
                          aria-label={`Supprimer la vaccination ${adm.codeVaccin} de ${enfantLabel}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-transparent px-2.5 py-1.5 text-xs font-medium text-[#64748B] transition-colors hover:border-red-200 hover:bg-red-50 hover:text-[#DC2626]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Supprimer
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Confirmer la suppression"
        message={
          pendingDelete
            ? `Voulez-vous vraiment supprimer l’administration du vaccin ${pendingDelete.adm.codeVaccin} pour ${pendingDelete.enfantLabel} ? Le rendez-vous correspondant repassera en attente ou en retard.`
            : ''
        }
        confirmLabel="Confirmer la suppression"
        busy={deleting}
        error={deleteError}
        onConfirm={confirmDelete}
        onCancel={() => {
          setPendingDelete(null);
          setDeleteError('');
        }}
      />
    </div>
  );
};
