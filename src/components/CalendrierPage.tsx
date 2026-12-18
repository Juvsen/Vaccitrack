import React, {useRef, useState} from 'react';
import {
  CheckCircle2,
  Download,
  Edit3,
  Plus,
  Trash2,
  Upload,
  XCircle,
} from 'lucide-react';
import type {DonneesExport, Vaccin} from '../types/vaccitrack';
import type {ScheduleMeta} from '../db/vaccitrackDb';
import {formatRecommendedAge} from '../utils/dates';
import {ConfirmDialog} from './ConfirmDialog';

interface CalendrierPageProps {
  vaccins: Vaccin[];
  scheduleMeta: ScheduleMeta;
  referenceDateISO: string;
  onSaveVaccin: (vaccin: Vaccin) => Promise<void>;
  onDeleteVaccin: (code: string) => Promise<void>;
  onReplaceSchedule: (vaccins: Vaccin[], meta: ScheduleMeta) => Promise<void>;
  onImportDataset: (data: DonneesExport) => Promise<void>;
  onExportDataset: () => Promise<DonneesExport>;
}

export const CalendrierPage: React.FC<CalendrierPageProps> = ({
  vaccins,
  scheduleMeta,
  referenceDateISO,
  onSaveVaccin,
  onDeleteVaccin,
  onReplaceSchedule,
  onImportDataset,
  onExportDataset,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [editing, setEditing] = useState<Vaccin | null>(null);
  const [showVaccinForm, setShowVaccinForm] = useState(false);

  const [code, setCode] = useState('');
  const [nom, setNom] = useState('');
  const [ageJours, setAgeJours] = useState('0');
  const [dose, setDose] = useState('');
  const [maladiesVisees, setMaladiesVisees] = useState('');
  const [prerequisCode, setPrerequisCode] = useState('');
  const [intervalleMinJours, setIntervalleMinJours] = useState('');
  const [disponible, setDisponible] = useState(true);

  const [pendingDeleteCode, setPendingDeleteCode] = useState<string | null>(
    null
  );
  const [pendingSaveVaccin, setPendingSaveVaccin] = useState<Vaccin | null>(
    null
  );
  const [pendingImport, setPendingImport] = useState<{
    type: 'schedule' | 'dataset';
    vaccins?: Vaccin[];
    meta?: ScheduleMeta;
    dataset?: DonneesExport;
    label: string;
  } | null>(null);
  const [busy, setBusy] = useState(false);

  const [feedback, setFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  const openNewVaccin = () => {
    setEditing(null);
    setCode('');
    setNom('');
    setAgeJours('0');
    setDose('Dose 1');
    setMaladiesVisees('');
    setPrerequisCode('');
    setIntervalleMinJours('');
    setDisponible(true);
    setShowVaccinForm(true);
  };

  const openEditVaccin = (v: Vaccin) => {
    setEditing(v);
    setCode(v.code);
    setNom(v.nom);
    setAgeJours(String(v.ageRecommandeJours));
    setDose(v.dose);
    setMaladiesVisees(v.maladiesVisees);
    setPrerequisCode(v.prerequisCode || '');
    setIntervalleMinJours(
      v.intervalleMinJours ? String(v.intervalleMinJours) : ''
    );
    setDisponible(v.disponible ?? true);
    setShowVaccinForm(true);
  };

  const handleSaveVaccinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const parsedDays = Number(ageJours);
    const parsedInterval = intervalleMinJours
      ? Number(intervalleMinJours)
      : undefined;

    if (!code.trim() || !nom.trim() || isNaN(parsedDays) || parsedDays < 0) {
      setFeedback({
        type: 'err',
        text: 'Code, nom et âge recommandé en jours (≥ 0) sont requis.',
      });
      return;
    }

    setPendingSaveVaccin({
      code: code.trim().toUpperCase(),
      nom: nom.trim(),
      ageRecommandeJours: parsedDays,
      dose: dose.trim() || 'Dose',
      maladiesVisees: maladiesVisees.trim() || 'Selon protocole PEV',
      ordre: editing?.ordre ?? vaccins.length + 1,
      prerequisCode: prerequisCode.trim().toUpperCase() || undefined,
      intervalleMinJours:
        parsedInterval && !isNaN(parsedInterval) ? parsedInterval : undefined,
      disponible,
    });
  };

  const confirmSaveVaccin = async () => {
    if (!pendingSaveVaccin) return;
    setBusy(true);
    try {
      await onSaveVaccin(pendingSaveVaccin);
      setShowVaccinForm(false);
      setPendingSaveVaccin(null);
      setFeedback({
        type: 'ok',
        text: editing
          ? `Vaccin ${pendingSaveVaccin.code} modifié. Calendrier et rendez-vous recalculés.`
          : `Vaccin ${pendingSaveVaccin.code} ajouté au calendrier officiel.`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Erreur de mise à jour.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleExport = async () => {
    const data = await onExportDataset();
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vaccitrack-donnees-${referenceDateISO}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleFileImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFeedback(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (Array.isArray(parsed.vaccins)) {
        setPendingImport({
          type: 'schedule',
          vaccins: parsed.vaccins,
          meta: {
            source: parsed.source || file.name,
            version: parsed.version || 'Importé',
            updatedAt: referenceDateISO,
          },
          label: `remplacer le calendrier officiel par ${parsed.vaccins.length} vaccins issus de ${file.name}`,
        });
      } else if (
        parsed.calendrierOfficiel?.vaccins &&
        Array.isArray(parsed.enfants)
      ) {
        setPendingImport({
          type: 'dataset',
          dataset: parsed as DonneesExport,
          label: `importer la base complète depuis ${file.name} (ceci remplacera les dossiers locaux actuels)`,
        });
      } else if (parsed.calendrierOfficiel?.vaccins) {
        setPendingImport({
          type: 'schedule',
          vaccins: parsed.calendrierOfficiel.vaccins,
          meta: {
            source: parsed.calendrierOfficiel.source || file.name,
            version: parsed.calendrierOfficiel.version || 'Importé',
            updatedAt: referenceDateISO,
          },
          label: `charger le calendrier officiel (${parsed.calendrierOfficiel.vaccins.length} vaccins) depuis ${file.name}`,
        });
      } else {
        throw new Error(
          'Format JSON non reconnu. Attendu : donnees.json ou liste { vaccins: [...] }.'
        );
      }
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Erreur d’importation JSON.',
      });
    } finally {
      e.target.value = '';
    }
  };

  const confirmDeleteVaccin = async () => {
    if (!pendingDeleteCode) return;
    setBusy(true);
    setFeedback(null);
    try {
      await onDeleteVaccin(pendingDeleteCode);
      setFeedback({
        type: 'ok',
        text: `Vaccin ${pendingDeleteCode} supprimé du calendrier.`,
      });
      setPendingDeleteCode(null);
    } catch (err) {
      setFeedback({
        type: 'err',
        text:
          err instanceof Error ? err.message : 'Suppression impossible.',
      });
      setPendingDeleteCode(null);
    } finally {
      setBusy(false);
    }
  };

  const confirmImportAction = async () => {
    if (!pendingImport) return;
    setBusy(true);
    setFeedback(null);
    try {
      if (pendingImport.type === 'schedule' && pendingImport.vaccins && pendingImport.meta) {
        await onReplaceSchedule(pendingImport.vaccins, pendingImport.meta);
        setFeedback({
          type: 'ok',
          text: `Calendrier officiel importé (${pendingImport.vaccins.length} vaccins).`,
        });
      } else if (pendingImport.type === 'dataset' && pendingImport.dataset) {
        await onImportDataset(pendingImport.dataset);
        setFeedback({
          type: 'ok',
          text: 'Jeu de données complet importé avec succès.',
        });
      }
      setPendingImport(null);
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Erreur d’importation.',
      });
      setPendingImport(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="font-display text-xl font-bold text-[#1E293B]">
          Calendrier officiel
        </h2>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleFileImport}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3.5 py-2 text-xs font-semibold text-[#1E293B] hover:bg-slate-50 whitespace-nowrap"
          >
            <Upload className="h-3.5 w-3.5 text-[#0D9488]" />
            Importer JSON officiel
          </button>
          <button
            type="button"
            onClick={handleExport}
            className="flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3.5 py-2 text-xs font-semibold text-[#1E293B] hover:bg-slate-50 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5 text-[#0D9488]" />
            Exporter donnees.json
          </button>
          <button
            type="button"
            onClick={openNewVaccin}
            className="flex items-center gap-1.5 rounded-lg bg-[#0D9488] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F766E] whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            Ajouter un vaccin
          </button>
        </div>
      </div>

      {feedback && (
        <div
          role={feedback.type === 'err' ? 'alert' : 'status'}
          className={`rounded-xl border px-4 py-3 text-xs font-medium ${
            feedback.type === 'ok'
              ? 'flex items-center gap-2 border-emerald-200 bg-emerald-50 text-[#16A34A]'
              : 'flex items-center gap-2 border-red-200 bg-red-50 text-[#DC2626]'
          }`}
        >
          {feedback.type === 'ok' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <XCircle className="h-4 w-4 shrink-0" />
          )}
          {feedback.text}
        </div>
      )}

      {/* Editable Vaccine Table */}
      <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] bg-[#F5F8FA] px-5 py-3 text-xs text-[#64748B]">
          <span>
            Source : <strong className="text-[#1E293B]">{scheduleMeta.source}</strong>
          </span>
          <span className="font-mono-num">Version {scheduleMeta.version}</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#E2E8F0] bg-[#F5F8FA] text-xs font-semibold text-[#64748B]">
              <tr>
                <th className="px-5 py-3">Code</th>
                <th className="px-4 py-3">Vaccin</th>
                <th className="px-4 py-3">Âge recommandé</th>
                <th className="px-4 py-3">Dose</th>
                <th className="px-4 py-3">Prérequis</th>
                <th className="px-4 py-3">Maladie(s) visée(s)</th>
                <th className="px-4 py-3">Disponibilité</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {vaccins.map((v) => {
                const isAvailable = v.disponible !== false;
                return (
                  <tr key={v.code} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5 font-mono-num text-xs font-bold text-[#0F766E]">
                      {v.code}
                    </td>
                    <td className="px-4 py-3.5 text-xs font-medium text-[#1E293B]">
                      {v.nom}
                    </td>
                    <td className="px-4 py-3.5 text-xs font-medium text-[#1E293B] tabular-nums whitespace-nowrap">
                      {formatRecommendedAge(v.ageRecommandeJours)}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[#64748B] whitespace-nowrap">
                      {v.dose}
                    </td>
                    <td className="px-4 py-3.5 font-mono-num text-xs text-[#64748B]">
                      {v.prerequisCode || '—'}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[#64748B]">
                      {v.maladiesVisees}
                    </td>
                    <td className="px-4 py-3.5 text-xs whitespace-nowrap">
                      {isAvailable ? (
                        <span className="inline-flex items-center gap-1.5 font-semibold text-[#16A34A]">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Disponible
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 font-semibold text-[#DC2626]">
                          <XCircle className="h-3.5 w-3.5" />
                          Indisponible
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEditVaccin(v)}
                          aria-label={`Modifier ${v.code}`}
                          className="rounded-md p-1.5 text-[#64748B] hover:bg-slate-100 hover:text-[#0D9488]"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setPendingDeleteCode(v.code)}
                          aria-label={`Supprimer ${v.code}`}
                          className="rounded-md p-1.5 text-[#64748B] hover:bg-red-50 hover:text-[#DC2626]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add/Edit Vaccine Inline Card */}
      {showVaccinForm && (
        <form
          onSubmit={handleSaveVaccinSubmit}
          className="rounded-xl border border-[#0D9488] bg-white p-4 space-y-4 sm:p-6"
        >
          <h3 className="font-display text-base font-bold text-[#1E293B]">
            {editing
              ? `Modifier le vaccin ${editing.code}`
              : 'Ajouter un vaccin au calendrier officiel'}
          </h3>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#1E293B]">
                Code *
              </label>
              <input
                type="text"
                required
                disabled={Boolean(editing)}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="Ex. VAA"
                className="w-full rounded-lg border border-[#E2E8F0] px-3 py-2 font-mono-num text-sm uppercase disabled:bg-slate-100"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-[#1E293B]">
                Intitulé du vaccin *
              </label>
              <input
                type="text"
                required
                value={nom}
                onChange={(e) => setNom(e.target.value)}
                placeholder="Ex. Pentavalent 1 + polio 1"
                className="w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#1E293B]">
                Âge recommandé (en jours) *
              </label>
              <input
                type="number"
                min={0}
                required
                value={ageJours}
                onChange={(e) => setAgeJours(e.target.value)}
                className="w-full rounded-lg border border-[#E2E8F0] px-3 py-2 font-mono-num text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#1E293B]">
                Dose
              </label>
              <input
                type="text"
                value={dose}
                onChange={(e) => setDose(e.target.value)}
                placeholder="Ex. Dose 1"
                className="w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#1E293B]">
                Disponibilité
              </label>
              <select
                value={disponible ? 'true' : 'false'}
                onChange={(e) => setDisponible(e.target.value === 'true')}
                className="w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm"
              >
                <option value="true">Disponible</option>
                <option value="false">Indisponible</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#1E293B]">
                Vaccin prérequis (optionnel)
              </label>
              <select
                value={prerequisCode}
                onChange={(e) => setPrerequisCode(e.target.value)}
                className="w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 font-mono-num text-sm"
              >
                <option value="">Aucun prérequis</option>
                {vaccins
                  .filter((v) => v.code !== code.trim().toUpperCase())
                  .map((v) => (
                    <option key={v.code} value={v.code}>
                      {v.code} — {v.dose}
                    </option>
                  ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#1E293B]">
                Intervalle min. (jours)
              </label>
              <input
                type="number"
                min={0}
                value={intervalleMinJours}
                onChange={(e) => setIntervalleMinJours(e.target.value)}
                placeholder="Ex. 28"
                className="w-full rounded-lg border border-[#E2E8F0] px-3 py-2 font-mono-num text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#1E293B]">
                Maladie(s) visée(s)
              </label>
              <input
                type="text"
                value={maladiesVisees}
                onChange={(e) => setMaladiesVisees(e.target.value)}
                placeholder="Ex. Rougeole, Rubéole"
                className="w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setShowVaccinForm(false)}
              className="rounded-lg border border-[#E2E8F0] px-4 py-2 text-xs font-medium text-[#64748B]"
            >
              Annuler
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#0D9488] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F766E]"
            >
              Enregistrer dans le calendrier
            </button>
          </div>
        </form>
      )}

      <ConfirmDialog
        open={Boolean(pendingSaveVaccin)}
        title={editing ? 'Confirmer la modification' : 'Confirmer l’ajout'}
        message={
          pendingSaveVaccin
            ? `Confirmer ${editing ? 'la modification' : 'l’ajout'} du vaccin ${pendingSaveVaccin.code} (${pendingSaveVaccin.nom}) au calendrier officiel ? Les rendez-vous concernés seront recalculés.`
            : ''
        }
        confirmLabel={editing ? 'Confirmer la modification' : 'Confirmer l’ajout'}
        variant="primary"
        busy={busy}
        onConfirm={confirmSaveVaccin}
        onCancel={() => setPendingSaveVaccin(null)}
      />

      <ConfirmDialog
        open={Boolean(pendingDeleteCode)}
        title="Confirmer la suppression"
        message={
          pendingDeleteCode
            ? `Voulez-vous vraiment supprimer le vaccin ${pendingDeleteCode} du calendrier officiel ? Les rendez-vous non administrés associés seront également retirés.`
            : ''
        }
        confirmLabel="Confirmer la suppression"
        busy={busy}
        onConfirm={confirmDeleteVaccin}
        onCancel={() => setPendingDeleteCode(null)}
      />

      <ConfirmDialog
        open={Boolean(pendingImport)}
        title="Confirmer l’importation"
        message={
          pendingImport
            ? `Voulez-vous vraiment ${pendingImport.label} ?`
            : ''
        }
        confirmLabel="Confirmer l’importation"
        variant="primary"
        busy={busy}
        onConfirm={confirmImportAction}
        onCancel={() => setPendingImport(null)}
      />
    </div>
  );
};
