import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
  BarChart3,
  Bell,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  LayoutDashboard,
  Lock,
  Menu,
  Moon,
  Settings,
  Sun,
  Syringe,
  Users,
  X,
} from 'lucide-react';
import {CalendrierPage} from './components/CalendrierPage';
import {DashboardPage} from './components/DashboardPage';
import {EnfantModal} from './components/EnfantModal';
import {EnfantsPage} from './components/EnfantsPage';
import {FicheEnfantModal} from './components/FicheEnfantModal';
import {ParametresPage} from './components/ParametresPage';
import {PinLockScreen} from './components/PinLockScreen';
import {OfflineBanner, PWAInstallButton} from './components/PWAInstallButton';
import {RendezVousPage} from './components/RendezVousPage';
import {StatistiquesPage} from './components/StatistiquesPage';
import {VaccinationModal} from './components/VaccinationModal';
import {VaccinationsPage} from './components/VaccinationsPage';
import {
  createEnfantAndGenerateRendezVous,
  deleteAdministration,
  deleteEnfant,
  deleteRendezVous,
  deleteVaccin,
  exportFullDataset,
  getAllAdministrations,
  getAllEnfants,
  getAllRendezVous,
  getAllVaccins,
  getScheduleMeta,
  importFullDataset,
  initializeFromDonneesJson,
  recordAdministration,
  replaceOfficialSchedule,
  saveVaccin,
  updateEnfant,
  type ScheduleMeta,
} from './db/vaccitrackDb';
import {buildDailyAndOverdueList} from './services/vaccineLogic';
import type {
  Administration,
  DonneesExport,
  Enfant,
  PageId,
  RendezVous,
  Vaccin,
} from './types/vaccitrack';
import {formatLongDateFR, getTodayISO} from './utils/dates';

const NAV_ITEMS: {
  id: PageId;
  label: string;
  icon: React.ComponentType<{className?: string}>;
}[] = [
  {id: 'dashboard', label: 'Tableau de bord', icon: LayoutDashboard},
  {id: 'enfants', label: 'Enfants', icon: Users},
  {id: 'vaccinations', label: 'Vaccinations', icon: Syringe},
  {id: 'rendezvous', label: 'Rendez-vous', icon: CalendarClock},
  {id: 'statistiques', label: 'Statistiques', icon: BarChart3},
  {id: 'calendrier', label: 'Calendrier officiel', icon: CalendarDays},
  {id: 'parametres', label: 'Paramètres', icon: Settings},
];

export default function App() {
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [activePage, setActivePage] = useState<PageId>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isDarkTheme, setIsDarkTheme] = useState(
    () => localStorage.getItem('vaccitrack-theme') === 'dark'
  );

  const referenceDateISO = useMemo(() => getTodayISO(), []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDarkTheme);
    localStorage.setItem('vaccitrack-theme', isDarkTheme ? 'dark' : 'light');
  }, [isDarkTheme]);

  const [enfants, setEnfants] = useState<Enfant[]>([]);
  const [vaccins, setVaccins] = useState<Vaccin[]>([]);
  const [administrations, setAdministrations] = useState<Administration[]>([]);
  const [rendezVous, setRendezVous] = useState<RendezVous[]>([]);
  const [scheduleMeta, setScheduleMeta] = useState<ScheduleMeta>(() =>
    getScheduleMeta()
  );
  const [loading, setLoading] = useState(true);
  const [initError, setInitError] = useState('');

  // Modals state
  const [showEnfantModal, setShowEnfantModal] = useState(false);
  const [editingEnfant, setEditingEnfant] = useState<Enfant | null>(null);
  const [selectedEnfantId, setSelectedEnfantId] = useState<number | null>(null);

  const [vaccinationModalState, setVaccinationModalState] = useState<{
    open: boolean;
    enfantId?: number;
    codeVaccin?: string;
  }>({open: false});

  const notify = useCallback((message: string) => {
    setToastMessage(message);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const loadAllData = useCallback(async () => {
    const [e, v, a, r] = await Promise.all([
      getAllEnfants(),
      getAllVaccins(),
      getAllAdministrations(),
      getAllRendezVous(),
    ]);
    setEnfants(e);
    setVaccins(v);
    setAdministrations(a);
    setRendezVous(r);
    setScheduleMeta(getScheduleMeta());
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        await initializeFromDonneesJson(referenceDateISO, false);
        if (!active) return;
        await loadAllData();
      } catch (err) {
        if (!active) return;
        setInitError(
          err instanceof Error
            ? err.message
            : 'Erreur d’initialisation de la base locale.'
        );
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [loadAllData, referenceDateISO]);

  const selectedEnfant = useMemo(
    () => enfants.find((e) => e.id === selectedEnfantId) || null,
    [enfants, selectedEnfantId]
  );

  const dailySummary = useMemo(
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

  const alertCount =
    dailySummary.attendusAujourdhui.length + dailySummary.enRetard.length;

  const handleSaveEnfant = async (
    data: Omit<Enfant, 'id' | 'createdAt'>,
    existingId?: number
  ) => {
    if (existingId) {
      await updateEnfant({...data, id: existingId}, referenceDateISO);
      notify(`Dossier de ${data.nom} ${data.prenom} mis à jour.`);
    } else {
      await createEnfantAndGenerateRendezVous(data, referenceDateISO);
      notify(
        `Enfant ${data.nom} ${data.prenom} enregistré et calendrier vaccinal généré.`
      );
    }
    await loadAllData();
  };

  const handleDeleteEnfant = async (enfant: Enfant) => {
    if (!enfant.id) return;
    await deleteEnfant(enfant.id);
    setSelectedEnfantId(null);
    await loadAllData();
    notify(`Dossier de ${enfant.nom} ${enfant.prenom} supprimé.`);
  };

  const handleSaveVaccination = async (
    payload: Omit<Administration, 'id'>
  ) => {
    await recordAdministration(payload);
    await loadAllData();
    notify(`Vaccination ${payload.codeVaccin} enregistrée avec succès.`);
  };

  const handleDeleteAdministration = async (administrationId: number) => {
    await deleteAdministration(administrationId, referenceDateISO);
    await loadAllData();
    notify('Vaccination supprimée et rendez-vous mis à jour.');
  };

  const handleDeleteRendezVous = async (rdvId: number) => {
    await deleteRendezVous(rdvId);
    await loadAllData();
    notify('Rendez-vous supprimé.');
  };

  const handleSaveVaccin = async (vaccin: Vaccin) => {
    await saveVaccin(vaccin, referenceDateISO);
    await loadAllData();
    notify(`Calendrier officiel mis à jour (${vaccin.code}).`);
  };

  const handleDeleteVaccin = async (code: string) => {
    await deleteVaccin(code, referenceDateISO);
    await loadAllData();
    notify(`Vaccin ${code} retiré du calendrier officiel.`);
  };

  const handleReplaceSchedule = async (
    nextVaccins: Vaccin[],
    meta: ScheduleMeta
  ) => {
    await replaceOfficialSchedule(nextVaccins, meta, referenceDateISO);
    await loadAllData();
    notify('Nouveau calendrier officiel chargé.');
  };

  const handleImportDataset = async (data: DonneesExport) => {
    await importFullDataset(data, referenceDateISO, true);
    await loadAllData();
    notify('Base de données importée avec succès.');
  };

  if (!isUnlocked) {
    return <PinLockScreen onUnlock={() => setIsUnlocked(true)} />;
  }

  const currentNav =
    NAV_ITEMS.find((n) => n.id === activePage) || NAV_ITEMS[0];

  const hideTopbarSubtitle =
    activePage === 'calendrier' || activePage === 'parametres';

  return (
    <div className="flex min-h-screen min-w-0 bg-[#F5F8FA] text-[#1E293B]">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`no-print fixed inset-y-0 left-0 z-40 flex w-[260px] flex-col border-r border-[#E2E8F0] bg-white px-4 py-6 transition-transform duration-200 lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between px-2 pb-8">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0D9488] text-white font-display text-xl font-bold">
              +
            </div>
            <div>
              <div className="font-display text-lg font-bold leading-tight text-[#0F766E]">
                VacciTrack
              </div>
              <div className="text-[11px] text-[#64748B]">
                Carnet numérique PEV
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Fermer le menu"
            className="rounded-lg p-1.5 text-[#64748B] hover:bg-slate-100 lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="px-2.5 pb-3 text-[11px] font-bold tracking-wider text-[#64748B]">
          MENU PRINCIPAL
        </div>

        <nav className="flex flex-col gap-1.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActivePage(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`flex w-full items-center justify-between rounded-lg px-3.5 py-2.5 text-left text-sm transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#CCFBF1] font-semibold text-[#0F766E]'
                    : 'font-medium text-[#64748B] hover:bg-[#F0FDFA] hover:text-[#0F766E]'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {item.id === 'rendezvous' && alertCount > 0 && (
                  <span className="font-mono-num text-xs font-bold text-[#DC2626]">
                    {alertCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="mt-auto space-y-3 border-t border-[#E2E8F0] pt-4">
          <PWAInstallButton />

          <div className="flex items-center justify-between gap-2 px-1">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#DBEAFE] text-xs font-bold text-[#2563EB]">
                AS
              </div>
              <div>
                <div className="text-xs font-bold text-[#1E293B]">
                  Agent de santé
                </div>
                <div className="text-[11px] text-[#64748B]">
                  Personnel médical
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsUnlocked(false)}
              title="Verrouiller par code PIN"
              aria-label="Verrouiller l’application par code PIN"
              className="rounded-lg border border-[#E2E8F0] p-2 text-[#64748B] transition-colors hover:border-[#0D9488] hover:text-[#0F766E]"
            >
              <Lock className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-h-screen min-w-0 flex-1 flex-col lg:pl-[260px]">
        {/* Topbar */}
        <header className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] bg-white px-3 py-3 sm:px-5 sm:py-4 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Ouvrir le menu"
              className="rounded-lg border border-[#E2E8F0] p-2 text-[#1E293B] lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <h1 className="font-display text-xl font-bold text-[#1E293B]">
                {currentNav.label}
              </h1>
              {!hideTopbarSubtitle && (
                <p className="text-xs text-[#64748B]">
                  Suivi vaccinal hors connexion · {scheduleMeta.source}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <OfflineBanner />
            <div className="hidden text-xs font-medium text-[#64748B] sm:block">
              {formatLongDateFR(referenceDateISO)}
            </div>
            <button
              type="button"
              onClick={() => setIsDarkTheme((dark) => !dark)}
              title={isDarkTheme ? 'Activer le thème clair' : 'Activer le thème sombre'}
              aria-label={isDarkTheme ? 'Activer le thème clair' : 'Activer le thème sombre'}
              className="rounded-lg border border-[#E2E8F0] bg-white p-2 text-[#64748B] transition-colors hover:border-[#0D9488] hover:text-[#0F766E]"
            >
              {isDarkTheme ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setActivePage('rendezvous')}
              title="Voir la liste du jour et les retards"
              className="flex items-center gap-2 rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-semibold text-[#1E293B] hover:border-[#0D9488] whitespace-nowrap shrink-0"
            >
              <Bell className="h-4 w-4 text-[#0D9488]" />
              <span className="tabular-nums">
                {alertCount} alerte{alertCount > 1 ? 's' : ''}
              </span>
            </button>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="min-w-0 flex-1 p-3 sm:p-5 lg:p-8">
          {loading ? (
            <div className="rounded-xl border border-[#E2E8F0] bg-white p-10 text-center text-sm text-[#64748B]">
              Chargement du carnet de vaccination hors ligne...
            </div>
          ) : initError ? (
            <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-[#DC2626]">
              {initError}
            </div>
          ) : (
            <>
              {activePage === 'dashboard' && (
                <DashboardPage
                  enfants={enfants}
                  vaccins={vaccins}
                  administrations={administrations}
                  rendezVous={rendezVous}
                  referenceDateISO={referenceDateISO}
                  onNavigate={setActivePage}
                  onAddEnfant={() => {
                    setEditingEnfant(null);
                    setShowEnfantModal(true);
                  }}
                  onNewVaccination={() =>
                    setVaccinationModalState({open: true})
                  }
                  onSelectEnfant={(e) => setSelectedEnfantId(e.id ?? null)}
                  onAdminister={(enfantId, codeVaccin) =>
                    setVaccinationModalState({
                      open: true,
                      enfantId,
                      codeVaccin,
                    })
                  }
                />
              )}

              {activePage === 'enfants' && (
                <EnfantsPage
                  enfants={enfants}
                  vaccins={vaccins}
                  administrations={administrations}
                  rendezVous={rendezVous}
                  referenceDateISO={referenceDateISO}
                  onAddEnfant={() => {
                    setEditingEnfant(null);
                    setShowEnfantModal(true);
                  }}
                  onSelectEnfant={(e) => setSelectedEnfantId(e.id ?? null)}
                />
              )}

              {activePage === 'vaccinations' && (
                <VaccinationsPage
                  enfants={enfants}
                  vaccins={vaccins}
                  administrations={administrations}
                  onNewVaccination={() =>
                    setVaccinationModalState({open: true})
                  }
                  onSelectEnfant={(e) => setSelectedEnfantId(e.id ?? null)}
                  onDeleteAdministration={handleDeleteAdministration}
                />
              )}

              {activePage === 'rendezvous' && (
                <RendezVousPage
                  enfants={enfants}
                  vaccins={vaccins}
                  administrations={administrations}
                  rendezVous={rendezVous}
                  referenceDateISO={referenceDateISO}
                  onSelectEnfant={(e) => setSelectedEnfantId(e.id ?? null)}
                  onAdminister={(enfantId, codeVaccin) =>
                    setVaccinationModalState({
                      open: true,
                      enfantId,
                      codeVaccin,
                    })
                  }
                  onDeleteRendezVous={handleDeleteRendezVous}
                />
              )}

              {activePage === 'statistiques' && (
                <StatistiquesPage
                  enfants={enfants}
                  vaccins={vaccins}
                  administrations={administrations}
                  rendezVous={rendezVous}
                  referenceDateISO={referenceDateISO}
                  onSelectEnfant={(e) => setSelectedEnfantId(e.id ?? null)}
                />
              )}

              {activePage === 'calendrier' && (
                <CalendrierPage
                  vaccins={vaccins}
                  scheduleMeta={scheduleMeta}
                  referenceDateISO={referenceDateISO}
                  onSaveVaccin={handleSaveVaccin}
                  onDeleteVaccin={handleDeleteVaccin}
                  onReplaceSchedule={handleReplaceSchedule}
                  onImportDataset={handleImportDataset}
                  onExportDataset={exportFullDataset}
                />
              )}

              {activePage === 'parametres' && (
                <ParametresPage
                  onLockApp={() => setIsUnlocked(false)}
                  onNotify={notify}
                />
              )}
            </>
          )}
        </main>

        <footer className="no-print flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] px-5 py-4 text-xs text-[#64748B] lg:px-8">
          <span>© 2026 VacciTrack — Carnet de vaccination numérique</span>
          <span>
            Stockage local protégé par code PIN (fonctionne sans connexion)
          </span>
        </footer>
      </div>

      {/* Toast Feedback */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="no-print fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-3 right-3 z-50 flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-white px-4 py-3 text-sm font-semibold text-[#16A34A] shadow-xl sm:bottom-5 sm:left-auto sm:right-5 sm:max-w-md"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{toastMessage}</span>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            aria-label="Fermer la notification"
            className="ml-1 rounded p-0.5 text-[#64748B] hover:text-[#1E293B]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Modals */}
      {showEnfantModal && (
        <EnfantModal
          initialEnfant={editingEnfant}
          vaccins={vaccins}
          referenceDateISO={referenceDateISO}
          onClose={() => {
            setShowEnfantModal(false);
            setEditingEnfant(null);
          }}
          onSave={handleSaveEnfant}
        />
      )}

      {selectedEnfant && (
        <FicheEnfantModal
          enfant={selectedEnfant}
          vaccins={vaccins}
          administrations={administrations}
          rendezVous={rendezVous}
          referenceDateISO={referenceDateISO}
          onClose={() => setSelectedEnfantId(null)}
          onEdit={(e) => {
            setSelectedEnfantId(null);
            setEditingEnfant(e);
            setShowEnfantModal(true);
          }}
          onDelete={handleDeleteEnfant}
          onAdminister={(enfantId, codeVaccin) =>
            setVaccinationModalState({open: true, enfantId, codeVaccin})
          }
        />
      )}

      {vaccinationModalState.open && (
        <VaccinationModal
          enfants={enfants}
          vaccins={vaccins}
          administrations={administrations}
          referenceDateISO={referenceDateISO}
          initialEnfantId={vaccinationModalState.enfantId}
          initialCodeVaccin={vaccinationModalState.codeVaccin}
          onClose={() => setVaccinationModalState({open: false})}
          onSave={handleSaveVaccination}
        />
      )}
    </div>
  );
}
