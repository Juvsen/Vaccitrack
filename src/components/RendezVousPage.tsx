import React, {useMemo, useState} from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Clock,
  Phone,
  Search,
  Syringe,
  Trash2,
  User,
} from 'lucide-react';
import type {
  Administration,
  Enfant,
  RendezVous,
  Vaccin,
} from '../types/vaccitrack';
import {
  buildDailyAndOverdueList,
  type DailyAlertItem,
} from '../services/vaccineLogic';
import {formatDateFR} from '../utils/dates';
import {ConfirmDialog} from './ConfirmDialog';

interface RendezVousPageProps {
  enfants: Enfant[];
  vaccins: Vaccin[];
  administrations: Administration[];
  rendezVous: RendezVous[];
  referenceDateISO: string;
  onSelectEnfant: (enfant: Enfant) => void;
  onAdminister: (enfantId: number, codeVaccin: string) => void;
  onDeleteRendezVous: (rdvId: number) => Promise<void>;
}

type RdvTab = 'liste_du_jour' | 'retard' | 'avenir' | 'faits' | 'tous';

interface GroupedChildRdv {
  enfant: Enfant;
  items: DailyAlertItem[];
}

export const RendezVousPage: React.FC<RendezVousPageProps> = ({
  enfants,
  vaccins,
  administrations,
  rendezVous,
  referenceDateISO,
  onSelectEnfant,
  onAdminister,
  onDeleteRendezVous,
}) => {
  const [tab, setTab] = useState<RdvTab>('liste_du_jour');
  const [query, setQuery] = useState('');
  const [pendingDelete, setPendingDelete] = useState<DailyAlertItem | null>(
    null
  );
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const grouped = useMemo(
    () =>
      buildDailyAndOverdueList(
        enfants,
        vaccins,
        administrations,
        rendezVous,
        referenceDateISO
      ),
    [administrations, enfants, referenceDateISO, rendezVous, vaccins]
  );

  const visibleGroups = useMemo<GroupedChildRdv[]>(() => {
    let base: DailyAlertItem[] = [];
    if (tab === 'liste_du_jour') {
      base = [...grouped.attendusAujourdhui, ...grouped.enRetard];
    } else if (tab === 'retard') {
      base = grouped.enRetard;
    } else if (tab === 'avenir') {
      base = [...grouped.attendusAujourdhui, ...grouped.aVenir];
    } else if (tab === 'faits') {
      base = grouped.effectues;
    } else {
      base = [
        ...grouped.enRetard,
        ...grouped.attendusAujourdhui,
        ...grouped.aVenir,
        ...grouped.effectues,
      ];
    }

    const q = query.trim().toLowerCase();
    const filtered = q
      ? base.filter((item) => {
          const text = `${item.enfant.nom} ${item.enfant.prenom} ${item.enfant.nomParent} ${item.enfant.quartier} ${item.enfant.telephone} ${item.vaccin.code} ${item.vaccin.nom}`.toLowerCase();
          return text.includes(q);
        })
      : base;

    const map = new Map<number, GroupedChildRdv>();
    for (const item of filtered) {
      const id = item.enfant.id ?? 0;
      const existing = map.get(id);
      if (existing) {
        existing.items.push(item);
      } else {
        map.set(id, {enfant: item.enfant, items: [item]});
      }
    }

    return Array.from(map.values());
  }, [grouped, query, tab]);

  const confirmDelete = async () => {
    if (!pendingDelete?.rendezVousId) return;
    setDeleting(true);
    try {
      await onDeleteRendezVous(pendingDelete.rendezVousId);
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
      <div>
        <h2 className="font-display text-xl font-bold text-[#1E293B]">
          Liste du jour &amp; Rendez-vous
        </h2>
        <p className="text-xs text-[#64748B]">
          Suivi regroupé par enfant au {formatDateFR(referenceDateISO)} avec
          coordonnées du parent ou tuteur.
        </p>
      </div>

      {/* Tabs & Search */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-white p-4">
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#F5F8FA] p-1">
          {(
            [
              {
                id: 'liste_du_jour',
                label: `Liste du jour (${
                  grouped.attendusAujourdhui.length + grouped.enRetard.length
                })`,
              },
              {id: 'retard', label: `En retard (${grouped.enRetard.length})`},
              {
                id: 'avenir',
                label: `À venir (${
                  grouped.attendusAujourdhui.length + grouped.aVenir.length
                })`,
              },
              {id: 'faits', label: `Faits (${grouped.effectues.length})`},
              {id: 'tous', label: 'Tous'},
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                tab === item.id
                  ? 'bg-white text-[#0F766E] shadow-xs'
                  : 'text-[#64748B] hover:text-[#1E293B]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="relative min-w-[230px] flex-1 max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filtrer par enfant, parent, quartier..."
            className="w-full rounded-lg border border-[#E2E8F0] bg-[#F5F8FA] py-2 pl-9 pr-3 text-sm text-[#1E293B] focus:border-[#0D9488] focus:bg-white focus:outline-none"
          />
        </div>
      </div>

      {/* Grouped Child Appointment List */}
      {visibleGroups.length === 0 ? (
        <div className="rounded-xl border border-[#E2E8F0] bg-white py-14 px-6 text-center">
          <CalendarClock className="mx-auto h-9 w-9 text-[#0D9488]/60" />
          <p className="mt-3 text-sm font-medium text-[#1E293B]">
            Aucun rendez-vous dans cette catégorie.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {visibleGroups.map(({enfant, items}) => (
            <div
              key={enfant.id}
              className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white"
            >
              {/* Single Child + Parent Header (no repetition across multiple appointments) */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] bg-[#F5F8FA] px-5 py-3.5">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <button
                    type="button"
                    onClick={() => onSelectEnfant(enfant)}
                    className="font-display text-sm font-bold text-[#0F766E] hover:text-[#0D9488] hover:underline"
                  >
                    {enfant.nom} {enfant.prenom}
                  </button>
                  <span className="text-xs text-[#64748B]" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-xs text-[#64748B]">
                    Quartier : {enfant.quartier}
                  </span>
                  <span className="text-xs text-[#64748B]" aria-hidden="true">
                    ·
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-[#1E293B]">
                    <User className="h-3.5 w-3.5 text-[#64748B]" />
                    Parent : {enfant.nomParent}
                  </span>
                  <span className="text-xs text-[#64748B]" aria-hidden="true">
                    ·
                  </span>
                  <a
                    href={`tel:${enfant.telephone.replace(/\s+/g, '')}`}
                    className="inline-flex items-center gap-1 font-mono-num text-xs font-semibold text-[#0D9488] hover:underline"
                  >
                    <Phone className="h-3.5 w-3.5" />
                    {enfant.telephone}
                  </a>
                </div>

                <button
                  type="button"
                  onClick={() => onSelectEnfant(enfant)}
                  className="text-xs font-semibold text-[#0D9488] hover:text-[#0F766E] hover:underline whitespace-nowrap"
                >
                  Consulter le dossier ({items.length})
                </button>
              </div>

              {/* Appointments for this child */}
              <div className="divide-y divide-[#E2E8F0]">
                {items.map((item) => (
                  <div
                    key={`${enfant.id}-${item.vaccin.code}`}
                    className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 hover:bg-slate-50/70"
                  >
                    <div className="min-w-[220px] flex-1">
                      <div className="text-xs font-bold text-[#1E293B]">
                        {item.vaccin.code}{' '}
                        <span className="font-normal text-[#64748B]">
                          — {item.vaccin.nom}
                        </span>
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-[#64748B] font-mono-num">
                        <span>
                          {formatDateFR(item.datePrevue)} à {item.heurePrevue}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      {item.statutEffectif === 'fait' ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#16A34A]">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Fait
                        </span>
                      ) : item.statutEffectif === 'manqué' ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#DC2626] tabular-nums">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          En retard ({item.joursRetard} j)
                        </span>
                      ) : item.estAujourdhui ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#EA580C]">
                          <Clock className="h-3.5 w-3.5" />
                          Attendu aujourd’hui
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-xs text-[#64748B]">
                          <Clock className="h-3.5 w-3.5 text-[#0D9488]" />
                          Prévu
                        </span>
                      )}

                      {item.statutEffectif !== 'fait' && enfant.id && (
                        <button
                          type="button"
                          onClick={() =>
                            onAdminister(enfant.id!, item.vaccin.code)
                          }
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#0D9488] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#0F766E] whitespace-nowrap"
                        >
                          <Syringe className="h-3.5 w-3.5" />
                          Vacciner
                        </button>
                      )}

                      {item.rendezVousId && item.statutEffectif !== 'fait' && (
                        <button
                          type="button"
                          onClick={() => {
                            setDeleteError('');
                            setPendingDelete(item);
                          }}
                          aria-label={`Supprimer le rendez-vous ${item.vaccin.code}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-transparent px-2 py-1.5 text-xs font-medium text-[#64748B] transition-colors hover:border-red-200 hover:bg-red-50 hover:text-[#DC2626]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Confirmer la suppression"
        message={
          pendingDelete
            ? `Voulez-vous vraiment supprimer le rendez-vous ${pendingDelete.vaccin.code} prévu le ${formatDateFR(
                pendingDelete.datePrevue
              )} pour ${pendingDelete.enfant.nom} ${
                pendingDelete.enfant.prenom
              } ?`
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
