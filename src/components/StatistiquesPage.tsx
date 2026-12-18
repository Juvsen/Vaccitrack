import React, {useEffect, useMemo, useState} from 'react';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Clock,
  Download,
  User,
} from 'lucide-react';
import type {
  Administration,
  Enfant,
  RendezVous,
  Vaccin,
} from '../types/vaccitrack';
import {
  computeIndividualChildStats,
  computeMonthlyStats,
} from '../services/vaccineLogic';
import {
  diffDays,
  formatAgeFromDays,
  formatDateFR,
  formatMonthFR,
  getCurrentMonthISO,
} from '../utils/dates';

interface StatistiquesPageProps {
  enfants: Enfant[];
  vaccins: Vaccin[];
  administrations: Administration[];
  rendezVous: RendezVous[];
  referenceDateISO: string;
  onSelectEnfant: (enfant: Enfant) => void;
}

type StatsTab = 'individuelles' | 'globales';

export const StatistiquesPage: React.FC<StatistiquesPageProps> = ({
  enfants,
  vaccins,
  administrations,
  rendezVous,
  referenceDateISO,
  onSelectEnfant,
}) => {
  const [activeTab, setActiveTab] = useState<StatsTab>('globales');
  const [selectedMonth, setSelectedMonth] = useState<string>(() =>
    getCurrentMonthISO(referenceDateISO)
  );
  const [selectedEnfantId, setSelectedEnfantId] = useState<number>(
    () => enfants[0]?.id ?? 0
  );

  useEffect(() => {
    if (
      enfants.length > 0 &&
      !enfants.some((e) => e.id === selectedEnfantId)
    ) {
      setSelectedEnfantId(enfants[0].id ?? 0);
    }
  }, [enfants, selectedEnfantId]);

  const selectedEnfant = useMemo(
    () => enfants.find((e) => e.id === selectedEnfantId) || null,
    [enfants, selectedEnfantId]
  );

  const individualStats = useMemo(() => {
    if (!selectedEnfant) return null;
    return computeIndividualChildStats(
      selectedEnfant,
      vaccins,
      administrations,
      rendezVous,
      referenceDateISO
    );
  }, [administrations, referenceDateISO, rendezVous, selectedEnfant, vaccins]);

  const globalStats = useMemo(
    () =>
      computeMonthlyStats(
        selectedMonth,
        enfants,
        vaccins,
        administrations,
        rendezVous,
        referenceDateISO
      ),
    [
      administrations,
      enfants,
      referenceDateISO,
      rendezVous,
      selectedMonth,
      vaccins,
    ]
  );

  const maxDosesMois = Math.max(
    1,
    ...globalStats.parVaccin.map((v) => v.dosesMois)
  );
  const maxDosesTotal = Math.max(
    1,
    ...globalStats.parVaccin.map((v) => v.dosesTotal)
  );
  const maxTrendDoses = Math.max(
    1,
    ...globalStats.tendanceMensuelle.map((t) => t.doses)
  );

  const handleExportCSV = () => {
    const header = [
      'Code Vaccin',
      'Vaccin',
      `Doses (${selectedMonth})`,
      'Doses Cumulées',
      'Enfants Éligibles',
      'Enfants Couverts',
      'Taux de Couverture (%)',
      'Retards en cours',
    ];
    const rows = globalStats.parVaccin.map((row) => [
      row.vaccin.code,
      `"${row.vaccin.nom.replace(/"/g, '""')}"`,
      row.dosesMois,
      row.dosesTotal,
      row.enfantsEligibles,
      row.enfantsCouvert,
      row.tauxCouverture,
      row.retardsActuels,
    ]);
    const csv = [header.join(';'), ...rows.map((r) => r.join(';'))].join('\n');
    const blob = new Blob(['\uFEFF' + csv], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vaccitrack-statistiques-${selectedMonth}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-[#1E293B]">
            Statistiques vaccinales
          </h2>
          <p className="text-xs text-[#64748B]">
            Analyse détaillée par dossier individuel et vue globale de la
            cohorte suivie.
          </p>
        </div>

        {/* Segmented Tab Switcher */}
        <div
          className="flex items-center gap-1 rounded-lg bg-white border border-[#E2E8F0] p-1"
          role="tablist"
          aria-label="Type de statistiques"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'individuelles'}
            onClick={() => setActiveTab('individuelles')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              activeTab === 'individuelles'
                ? 'bg-[#CCFBF1] text-[#0F766E]'
                : 'text-[#64748B] hover:text-[#1E293B]'
            }`}
          >
            Statistiques individuelles
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'globales'}
            onClick={() => setActiveTab('globales')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              activeTab === 'globales'
                ? 'bg-[#CCFBF1] text-[#0F766E]'
                : 'text-[#64748B] hover:text-[#1E293B]'
            }`}
          >
            Statistiques globales
          </button>
        </div>
      </div>

      {/* ONGLET 1 : STATISTIQUES INDIVIDUELLES */}
      {activeTab === 'individuelles' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#E2E8F0] bg-white p-4">
            <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[260px]">
              <User className="h-4 w-4 text-[#0D9488] shrink-0" />
              <label
                htmlFor="stats-enfant-select"
                className="text-xs font-semibold text-[#1E293B] whitespace-nowrap"
              >
                Enfant suivi :
              </label>
              <select
                id="stats-enfant-select"
                value={selectedEnfantId}
                onChange={(e) => setSelectedEnfantId(Number(e.target.value))}
                className="min-w-[240px] flex-1 max-w-md rounded-lg border border-[#E2E8F0] bg-[#F5F8FA] px-3 py-2 text-sm text-[#1E293B] focus:border-[#0D9488] focus:bg-white focus:outline-none"
              >
                {enfants.length === 0 && (
                  <option value={0}>Aucun enfant enregistré</option>
                )}
                {enfants.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.nom} {e.prenom} — Né(e) le{' '}
                    {formatDateFR(e.dateNaissance)} ({e.quartier})
                  </option>
                ))}
              </select>
            </div>

            {selectedEnfant && (
              <button
                type="button"
                onClick={() => onSelectEnfant(selectedEnfant)}
                className="text-xs font-semibold text-[#0D9488] hover:text-[#0F766E] hover:underline whitespace-nowrap"
              >
                Ouvrir le carnet complet
              </button>
            )}
          </div>

          {!selectedEnfant || !individualStats ? (
            <div className="rounded-xl border border-[#E2E8F0] bg-white py-14 px-6 text-center text-sm text-[#64748B]">
              Sélectionnez un enfant pour consulter ses statistiques
              individuelles.
            </div>
          ) : (
            <>
              {/* Child KPI Summary */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
                  <div className="text-xs font-medium text-[#64748B]">
                    Vaccins administrés
                  </div>
                  <div className="mt-2 font-display text-3xl font-bold text-[#16A34A] tabular-nums">
                    {individualStats.nbAdministres}
                  </div>
                  <div className="mt-1 text-[11px] text-[#64748B]">
                    Sur {individualStats.views.length} prévus au calendrier
                  </div>
                </div>

                <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
                  <div className="text-xs font-medium text-[#64748B]">
                    Vaccins en attente
                  </div>
                  <div className="mt-2 font-display text-3xl font-bold text-[#EA580C] tabular-nums">
                    {individualStats.nbEnAttente}
                  </div>
                  <div className="mt-1 text-[11px] text-[#64748B]">
                    Prochaines doses planifiées
                  </div>
                </div>

                <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
                  <div className="text-xs font-medium text-[#64748B]">
                    Vaccins en retard
                  </div>
                  <div className="mt-2 font-display text-3xl font-bold text-[#DC2626] tabular-nums">
                    {individualStats.nbEnRetard}
                  </div>
                  <div className="mt-1 text-[11px] text-[#64748B]">
                    Rattrapage requis
                  </div>
                </div>

                <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
                  <div className="text-xs font-medium text-[#64748B]">
                    Couverture individuelle
                  </div>
                  <div className="mt-2 font-display text-3xl font-bold text-[#0F766E] tabular-nums">
                    {individualStats.tauxCouvertureIndividuel}%
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#F5F8FA]">
                    <div
                      className="h-full rounded-full bg-[#0D9488] transition-all duration-300"
                      style={{
                        width: `${individualStats.tauxCouvertureIndividuel}%`,
                      }}
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                {/* Evolution du suivi vaccinal */}
                <div className="rounded-xl border border-[#E2E8F0] bg-white p-6 lg:col-span-7">
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="font-display text-base font-bold text-[#1E293B]">
                        Évolution du suivi vaccinal
                      </h3>
                      <p className="text-xs text-[#64748B]">
                        {selectedEnfant.nom} {selectedEnfant.prenom} ·{' '}
                        {formatAgeFromDays(
                          diffDays(
                            referenceDateISO,
                            selectedEnfant.dateNaissance
                          )
                        )}
                      </p>
                    </div>
                    <span className="font-mono-num text-xs font-semibold text-[#0F766E]">
                      {individualStats.nbAdministres} /{' '}
                      {individualStats.views.length} doses
                    </span>
                  </div>

                  <div className="divide-y divide-[#E2E8F0]">
                    {individualStats.views.map((view) => (
                      <div
                        key={view.vaccin.code}
                        className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-1 last:pb-1"
                      >
                        <div className="flex items-center gap-3">
                          {view.statutEffectif === 'fait' ? (
                            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#16A34A]" />
                          ) : view.statutEffectif === 'manqué' ? (
                            <AlertTriangle className="h-4 w-4 shrink-0 text-[#DC2626]" />
                          ) : (
                            <Clock className="h-4 w-4 shrink-0 text-[#EA580C]" />
                          )}
                          <div>
                            <div className="text-xs font-bold text-[#1E293B]">
                              {view.vaccin.code}{' '}
                              <span className="font-normal text-[#64748B]">
                                — {view.vaccin.nom}
                              </span>
                            </div>
                            <div className="text-[11px] text-[#64748B] font-mono-num">
                              Prévu le {formatDateFR(view.datePrevue)}
                              {view.administration
                                ? ` · Administré le ${formatDateFR(
                                    view.administration.date
                                  )}`
                                : ''}
                            </div>
                          </div>
                        </div>

                        <div className="text-xs font-semibold">
                          {view.statutEffectif === 'fait' ? (
                            <span className="text-[#16A34A]">Administré</span>
                          ) : view.statutEffectif === 'manqué' ? (
                            <span className="text-[#DC2626]">
                              En retard ({view.joursRetard} j)
                            </span>
                          ) : (
                            <span className="text-[#EA580C]">En attente</span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Prochaines échéances vaccinales */}
                <div className="rounded-xl border border-[#E2E8F0] bg-white p-6 lg:col-span-5">
                  <h3 className="font-display text-base font-bold text-[#1E293B]">
                    Prochaines échéances vaccinales
                  </h3>
                  <p className="mt-0.5 text-xs text-[#64748B]">
                    Doses à planifier ou à rattraper pour cet enfant
                  </p>

                  {individualStats.retards.length === 0 &&
                  individualStats.prochainesEcheances.length === 0 ? (
                    <div className="py-10 text-center text-xs text-[#16A34A] font-medium">
                      Calendrier vaccinal complet pour cet enfant.
                    </div>
                  ) : (
                    <div className="mt-4 divide-y divide-[#E2E8F0]">
                      {individualStats.retards.map((item) => (
                        <div
                          key={item.vaccin.code}
                          className="py-3 first:pt-1"
                        >
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-bold text-[#DC2626]">
                              {item.vaccin.code}
                            </span>
                            <span className="font-mono-num font-semibold text-[#DC2626]">
                              Retard de {item.joursRetard} j
                            </span>
                          </div>
                          <div className="mt-0.5 text-xs text-[#1E293B]">
                            {item.vaccin.nom}
                          </div>
                        </div>
                      ))}

                      {individualStats.prochainesEcheances.map((item) => {
                        const joursRestants = diffDays(
                          item.datePrevue,
                          referenceDateISO
                        );
                        return (
                          <div
                            key={item.vaccin.code}
                            className="py-3 last:pb-1"
                          >
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-bold text-[#0F766E]">
                                {item.vaccin.code}
                              </span>
                              <span className="font-mono-num font-semibold text-[#64748B]">
                                {formatDateFR(item.datePrevue)} (
                                {joursRestants === 0
                                  ? 'Aujourd’hui'
                                  : `dans ${joursRestants} j`}
                                )
                              </span>
                            </div>
                            <div className="mt-0.5 text-xs text-[#1E293B]">
                              {item.vaccin.nom}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* ONGLET 2 : STATISTIQUES GLOBALES */}
      {activeTab === 'globales' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-white p-4">
            <label className="flex items-center gap-2 text-xs font-semibold text-[#64748B]">
              <span>Période mensuelle :</span>
              <input
                type="month"
                value={selectedMonth}
                onChange={(e) =>
                  e.target.value && setSelectedMonth(e.target.value)
                }
                className="rounded-lg border border-[#E2E8F0] bg-[#F5F8FA] px-3 py-1.5 font-mono-num text-xs font-semibold text-[#1E293B] focus:border-[#0D9488] focus:bg-white focus:outline-none"
              />
            </label>

            <button
              type="button"
              onClick={handleExportCSV}
              className="flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3.5 py-2 text-xs font-semibold text-[#1E293B] hover:bg-slate-50 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5 text-[#0D9488]" />
              Exporter CSV
            </button>
          </div>

          {/* 5 Global KPIs */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
              <div className="text-xs font-medium text-[#64748B]">
                Enfants suivis
              </div>
              <div className="mt-2 font-display text-3xl font-bold text-[#1E293B] tabular-nums">
                {enfants.length}
              </div>
              <div className="mt-1 text-[11px] text-[#64748B]">
                Dossiers actifs
              </div>
            </div>

            <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
              <div className="text-xs font-medium text-[#64748B]">
                Vaccinations administrées
              </div>
              <div className="mt-2 font-display text-3xl font-bold text-[#0F766E] tabular-nums">
                {globalStats.totalDosesCumul}
              </div>
              <div className="mt-1 text-[11px] text-[#64748B] tabular-nums">
                Dont {globalStats.totalDosesMois} en{' '}
                {formatMonthFR(selectedMonth)}
              </div>
            </div>

            <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
              <div className="text-xs font-medium text-[#64748B]">
                Vaccins en attente
              </div>
              <div className="mt-2 font-display text-3xl font-bold text-[#EA580C] tabular-nums">
                {globalStats.totalEnAttente}
              </div>
              <div className="mt-1 text-[11px] text-[#64748B]">
                Échéances à venir
              </div>
            </div>

            <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
              <div className="text-xs font-medium text-[#64748B]">
                Vaccins en retard
              </div>
              <div className="mt-2 font-display text-3xl font-bold text-[#DC2626] tabular-nums">
                {globalStats.totalRetards}
              </div>
              <div className="mt-1 text-[11px] text-[#64748B]">
                Doses échues non faites
              </div>
            </div>

            <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
              <div className="text-xs font-medium text-[#64748B]">
                Taux global de couverture
              </div>
              <div className="mt-2 font-display text-3xl font-bold text-[#16A34A] tabular-nums">
                {globalStats.tauxCouvertureGlobal}%
              </div>
              <div className="mt-1 text-[11px] text-[#64748B]">
                Doses faites / éligibles
              </div>
            </div>
          </div>

          {enfants.length === 0 ? (
            <div className="rounded-xl border border-[#E2E8F0] bg-white py-14 px-6 text-center">
              <BarChart3 className="mx-auto h-9 w-9 text-[#0D9488]/60" />
              <p className="mt-3 text-sm text-[#64748B]">
                Les statistiques seront disponibles après les premiers
                enregistrements.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              {/* Répartition par type de vaccin */}
              <div className="rounded-xl border border-[#E2E8F0] bg-white p-6">
                <h3 className="font-display text-base font-bold text-[#1E293B]">
                  Répartition par type de vaccin
                </h3>
                <p className="mt-0.5 text-xs text-[#64748B]">
                  Doses administrées au total et sur {formatMonthFR(selectedMonth)}
                </p>

                <div className="mt-5 space-y-4">
                  {globalStats.parVaccin.map((row) => {
                    const widthTotal = Math.round(
                      (row.dosesTotal / maxDosesTotal) * 100
                    );
                    const widthMois = Math.round(
                      (row.dosesMois / maxDosesMois) * 100
                    );
                    return (
                      <div key={row.vaccin.code} className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-[#1E293B]">
                            {row.vaccin.code}{' '}
                            <span className="font-normal text-[#64748B]">
                              · {row.vaccin.dose}
                            </span>
                          </span>
                          <span className="font-mono-num text-[#64748B]">
                            <strong className="text-[#0F766E]">
                              {row.dosesMois} ce mois
                            </strong>{' '}
                            / {row.dosesTotal} total
                          </span>
                        </div>
                        <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#F5F8FA]">
                          <div
                            className="h-full rounded-full bg-[#0D9488] transition-all duration-300"
                            style={{
                              width: `${
                                row.dosesTotal > 0 ? Math.max(6, widthTotal) : 0
                              }%`,
                            }}
                          />
                        </div>
                        {row.dosesMois > 0 && (
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#F5F8FA]">
                            <div
                              className="h-full rounded-full bg-[#2563EB] transition-all duration-300"
                              style={{width: `${Math.max(6, widthMois)}%`}}
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Tendances et évolutions mensuelles */}
              <div className="rounded-xl border border-[#E2E8F0] bg-white p-6">
                <h3 className="font-display text-base font-bold text-[#1E293B]">
                  Tendances mensuelles du suivi vaccinal
                </h3>
                <p className="mt-0.5 text-xs text-[#64748B]">
                  Nombre réel de doses enregistrées par mois
                </p>

                <div className="mt-6 flex h-52 items-end justify-between gap-3 border-b border-[#E2E8F0] pb-3">
                  {globalStats.tendanceMensuelle.map((point) => {
                    const heightPct = Math.round(
                      (point.doses / maxTrendDoses) * 100
                    );
                    const isSelected = point.mois === selectedMonth;
                    return (
                      <button
                        key={point.mois}
                        type="button"
                        onClick={() => setSelectedMonth(point.mois)}
                        className="group flex flex-1 flex-col items-center justify-end gap-2 h-full"
                      >
                        <span className="font-mono-num text-xs font-bold text-[#1E293B]">
                          {point.doses}
                        </span>
                        <div className="flex w-full max-w-[44px] flex-1 items-end">
                          <div
                            className={`w-full rounded-t-lg transition-all duration-300 ${
                              isSelected
                                ? 'bg-[#0D9488]'
                                : 'bg-[#CCFBF1] group-hover:bg-[#5EEAD4]'
                            }`}
                            style={{
                              height: `${
                                point.doses > 0 ? Math.max(12, heightPct) : 4
                              }%`,
                            }}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="mt-2 flex items-center justify-between gap-3">
                  {globalStats.tendanceMensuelle.map((point) => (
                    <div
                      key={point.mois}
                      className={`flex-1 text-center font-mono-num text-[11px] ${
                        point.mois === selectedMonth
                          ? 'font-bold text-[#0F766E]'
                          : 'text-[#64748B]'
                      }`}
                    >
                      {point.mois}
                    </div>
                  ))}
                </div>
              </div>

              {/* Coverage Rate Table */}
              <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white lg:col-span-2">
                <div className="border-b border-[#E2E8F0] px-6 py-4">
                  <h3 className="font-display text-base font-bold text-[#1E293B]">
                    Couverture vaccinale détaillée par vaccin
                  </h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-[#E2E8F0] bg-[#F5F8FA] text-xs font-semibold text-[#64748B]">
                      <tr>
                        <th className="px-5 py-3">Vaccin</th>
                        <th className="px-4 py-3 text-right">
                          Doses ({selectedMonth})
                        </th>
                        <th className="px-4 py-3 text-right">Doses cumulées</th>
                        <th className="px-4 py-3 text-right">Éligibles</th>
                        <th className="px-4 py-3 text-right">Couverture</th>
                        <th className="px-5 py-3 text-right">En retard</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E8F0]">
                      {globalStats.parVaccin.map((row) => (
                        <tr
                          key={row.vaccin.code}
                          className="hover:bg-slate-50/70"
                        >
                          <td className="px-5 py-3">
                            <div className="text-xs font-bold text-[#1E293B]">
                              {row.vaccin.code}
                            </div>
                            <div className="text-[11px] text-[#64748B]">
                              {row.vaccin.nom}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-right font-mono-num text-xs font-semibold text-[#0F766E]">
                            {row.dosesMois}
                          </td>
                          <td className="px-4 py-3 text-right font-mono-num text-xs text-[#1E293B]">
                            {row.dosesTotal}
                          </td>
                          <td className="px-4 py-3 text-right font-mono-num text-xs text-[#64748B]">
                            {row.enfantsCouvert} / {row.enfantsEligibles}
                          </td>
                          <td className="px-4 py-3 text-right font-mono-num text-xs font-bold text-[#1E293B]">
                            {row.tauxCouverture}%
                          </td>
                          <td className="px-5 py-3 text-right font-mono-num text-xs font-semibold text-[#DC2626]">
                            {row.retardsActuels}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
