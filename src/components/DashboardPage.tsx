import React, {useMemo} from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Clock,
  Phone,
  Plus,
  Syringe,
  Users,
} from 'lucide-react';
import type {
  Administration,
  Enfant,
  PageId,
  RendezVous,
  Vaccin,
} from '../types/vaccitrack';
import {buildDailyAndOverdueList} from '../services/vaccineLogic';
import {formatDateFR} from '../utils/dates';

interface DashboardPageProps {
  enfants: Enfant[];
  vaccins: Vaccin[];
  administrations: Administration[];
  rendezVous: RendezVous[];
  referenceDateISO: string;
  onNavigate: (page: PageId) => void;
  onAddEnfant: () => void;
  onNewVaccination: () => void;
  onSelectEnfant: (enfant: Enfant) => void;
  onAdminister: (enfantId: number, codeVaccin: string) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  enfants,
  vaccins,
  administrations,
  rendezVous,
  referenceDateISO,
  onNavigate,
  onAddEnfant,
  onNewVaccination,
  onSelectEnfant,
  onAdminister,
}) => {
  const {attendusAujourdhui, enRetard, aVenir} = useMemo(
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

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="flex flex-wrap items-center justify-between gap-6 rounded-2xl bg-gradient-to-br from-[#0D9488] to-[#0F766E] p-7 text-white">
        <div className="max-w-xl">
          <div className="text-[11px] font-semibold tracking-wider text-teal-100">
            ESPACE DE GESTION PEV
          </div>
          <h2 className="mt-2 font-display text-2xl font-bold text-balance">
            Bienvenue sur VacciTrack
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-teal-50/90">
            Suivez les vaccinations des enfants hors connexion, enregistrez les
            doses administrées et surveillez les rendez-vous en retard.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onAddEnfant}
            className="flex items-center gap-2 rounded-lg bg-white px-4 py-2.5 text-xs font-semibold text-[#0F766E] transition-colors hover:bg-teal-50 whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            Ajouter un enfant
          </button>
          <button
            type="button"
            onClick={onNewVaccination}
            className="flex items-center gap-2 rounded-lg border border-white/30 bg-white/10 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-white/20 whitespace-nowrap shrink-0"
          >
            <Syringe className="h-4 w-4" />
            Saisir une vaccination
          </button>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <button
          type="button"
          onClick={() => onNavigate('enfants')}
          className="rounded-xl border border-[#E2E8F0] bg-white p-5 text-left transition-colors hover:border-[#0D9488]"
        >
          <div className="mb-3.5 flex h-10 w-10 items-center justify-center rounded-lg bg-[#DBEAFE] text-[#2563EB]">
            <Users className="h-5 w-5" />
          </div>
          <div className="text-xs font-medium text-[#64748B]">
            Enfants enregistrés
          </div>
          <div className="mt-1.5 font-display text-3xl font-bold text-[#1E293B] tabular-nums">
            {enfants.length}
          </div>
          <div className="mt-1 text-[11px] text-[#64748B]">
            Dossiers actifs en base locale
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('vaccinations')}
          className="rounded-xl border border-[#E2E8F0] bg-white p-5 text-left transition-colors hover:border-[#0D9488]"
        >
          <div className="mb-3.5 flex h-10 w-10 items-center justify-center rounded-lg bg-[#DCFCE7] text-[#16A34A]">
            <CheckCircle2 className="h-5 w-5" />
          </div>
          <div className="text-xs font-medium text-[#64748B]">
            Vaccinations effectuées
          </div>
          <div className="mt-1.5 font-display text-3xl font-bold text-[#1E293B] tabular-nums">
            {administrations.length}
          </div>
          <div className="mt-1 text-[11px] text-[#64748B]">
            Doses administrées cumulées
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('rendezvous')}
          className="rounded-xl border border-[#E2E8F0] bg-white p-5 text-left transition-colors hover:border-[#0D9488]"
        >
          <div className="mb-3.5 flex h-10 w-10 items-center justify-center rounded-lg bg-[#FFEDD5] text-[#EA580C]">
            <CalendarClock className="h-5 w-5" />
          </div>
          <div className="text-xs font-medium text-[#64748B]">
            Rendez-vous à venir
          </div>
          <div className="mt-1.5 font-display text-3xl font-bold text-[#1E293B] tabular-nums">
            {attendusAujourdhui.length + aVenir.length}
          </div>
          <div className="mt-1 text-[11px] text-[#64748B] tabular-nums">
            Dont {attendusAujourdhui.length} aujourd’hui
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('rendezvous')}
          className="rounded-xl border border-[#E2E8F0] bg-white p-5 text-left transition-colors hover:border-[#DC2626]"
        >
          <div className="mb-3.5 flex h-10 w-10 items-center justify-center rounded-lg bg-[#FEE2E2] text-[#DC2626]">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div className="text-xs font-medium text-[#64748B]">
            Vaccinations en retard
          </div>
          <div className="mt-1.5 font-display text-3xl font-bold text-[#DC2626] tabular-nums">
            {enRetard.length}
          </div>
          <div className="mt-1 text-[11px] text-[#64748B]">
            Rattrapage prioritaire requis
          </div>
        </button>
      </div>

      {/* 2-Column Content Grid */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left: Rendez-vous d'aujourd'hui (exclusivement aujourd'hui) */}
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-6 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-base font-bold text-[#1E293B]">
                Rendez-vous d’aujourd’hui
              </h3>
              <p className="text-xs text-[#64748B]">
                Journée du {formatDateFR(referenceDateISO)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('rendezvous')}
              className="text-xs font-semibold text-[#0D9488] hover:text-[#0F766E] whitespace-nowrap"
            >
              Voir la liste du jour
            </button>
          </div>

          {attendusAujourdhui.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#64748B]">
              <Clock className="mx-auto mb-2 h-7 w-7 text-[#0D9488]/60" />
              Aucun rendez-vous prévu pour aujourd’hui.
            </div>
          ) : (
            <div className="divide-y divide-[#E2E8F0]">
              {attendusAujourdhui.map((item) => (
                <div
                  key={`${item.enfant.id}-${item.vaccin.code}`}
                  className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-1 last:pb-1"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onSelectEnfant(item.enfant)}
                        className="text-sm font-semibold text-[#1E293B] hover:text-[#0D9488] hover:underline"
                      >
                        {item.enfant.nom} {item.enfant.prenom}
                      </button>
                      <span className="text-xs text-[#64748B]" aria-hidden="true">
                        ·
                      </span>
                      <span className="font-mono-num text-xs font-semibold text-[#0F766E]">
                        {item.heurePrevue}
                      </span>
                    </div>

                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-[#64748B]">
                      <span>Parent : {item.enfant.nomParent}</span>
                      <span aria-hidden="true">·</span>
                      <a
                        href={`tel:${item.enfant.telephone.replace(/\s+/g, '')}`}
                        className="inline-flex items-center gap-1 font-mono-num text-[#0D9488] hover:underline"
                      >
                        <Phone className="h-3 w-3" />
                        {item.enfant.telephone}
                      </a>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-[#EA580C]">
                        {item.vaccin.code} · Attendu aujourd’hui
                      </span>
                    </div>
                  </div>

                  {item.enfant.id && (
                    <button
                      type="button"
                      onClick={() =>
                        onAdminister(item.enfant.id!, item.vaccin.code)
                      }
                      className="rounded-lg border border-[#0D9488] bg-[#F0FDFA] px-3 py-1.5 text-xs font-semibold text-[#0F766E] transition-colors hover:bg-[#CCFBF1] whitespace-nowrap"
                    >
                      Vacciner
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right: Alertes de retard */}
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-6 lg:col-span-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-base font-bold text-[#1E293B]">
                Alertes de retard
              </h3>
              <p className="text-xs text-[#64748B]">
                Enfants à rappeler par téléphone
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('rendezvous')}
              className="text-xs font-semibold text-[#DC2626] hover:underline whitespace-nowrap"
            >
              Tout voir
            </button>
          </div>

          {enRetard.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#64748B]">
              <CheckCircle2 className="mx-auto mb-2 h-7 w-7 text-[#16A34A]/70" />
              Aucun retard à signaler.
            </div>
          ) : (
            <div className="divide-y divide-[#E2E8F0]">
              {enRetard.slice(0, 5).map((item) => (
                <div
                  key={`${item.enfant.id}-${item.vaccin.code}`}
                  className="flex items-start justify-between gap-3 py-3 first:pt-1 last:pb-1"
                >
                  <div>
                    <button
                      type="button"
                      onClick={() => onSelectEnfant(item.enfant)}
                      className="text-sm font-semibold text-[#1E293B] hover:text-[#DC2626] hover:underline"
                    >
                      {item.enfant.nom} {item.enfant.prenom}
                    </button>
                    <div className="mt-0.5 text-xs font-semibold text-[#DC2626] tabular-nums">
                      {item.vaccin.code} · EN RETARD de {item.joursRetard} jour
                      {item.joursRetard > 1 ? 's' : ''}
                    </div>
                    <div className="mt-0.5 text-xs text-[#64748B]">
                      {item.enfant.nomParent} ·{' '}
                      <a
                        href={`tel:${item.enfant.telephone.replace(/\s+/g, '')}`}
                        className="font-mono-num font-semibold text-[#0D9488] hover:underline"
                      >
                        {item.enfant.telephone}
                      </a>
                    </div>
                  </div>

                  {item.enfant.id && (
                    <button
                      type="button"
                      onClick={() =>
                        onAdminister(item.enfant.id!, item.vaccin.code)
                      }
                      className="rounded-lg bg-[#DC2626] px-2.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-red-700 whitespace-nowrap shrink-0"
                    >
                      Rattraper
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
