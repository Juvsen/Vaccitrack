import React, {useMemo, useState} from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileText,
  Phone,
  Plus,
  Search,
  Users,
} from 'lucide-react';
import type {
  Administration,
  Enfant,
  RendezVous,
  Vaccin,
} from '../types/vaccitrack';
import {buildEnfantVaccinViews} from '../services/vaccineLogic';
import {diffDays, formatAgeFromDays, formatDateFR} from '../utils/dates';

interface EnfantsPageProps {
  enfants: Enfant[];
  vaccins: Vaccin[];
  administrations: Administration[];
  rendezVous: RendezVous[];
  referenceDateISO: string;
  onAddEnfant: () => void;
  onSelectEnfant: (enfant: Enfant) => void;
}

type EnfantFilter = 'tous' | 'retard' | 'aujourdhui' | 'ajour';

function normalizeSearch(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export const EnfantsPage: React.FC<EnfantsPageProps> = ({
  enfants,
  vaccins,
  administrations,
  rendezVous,
  referenceDateISO,
  onAddEnfant,
  onSelectEnfant,
}) => {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<EnfantFilter>('tous');

  const enriched = useMemo(() => {
    const q = normalizeSearch(query.trim());

    return enfants
      .map((enfant) => {
        const views = buildEnfantVaccinViews(
          enfant,
          vaccins,
          administrations,
          rendezVous,
          referenceDateISO
        );
        const faits = views.filter((v) => v.statutEffectif === 'fait').length;
        const retards = views.filter((v) => v.statutEffectif === 'manqué');
        const aujourdhui = views.filter((v) => v.estAujourdhui);
        const prochains = views.filter((v) => v.statutEffectif === 'prévu');
        const maxRetard = retards.reduce(
          (max, item) => Math.max(max, item.joursRetard),
          0
        );

        return {
          enfant,
          faits,
          total: views.length,
          retards,
          aujourdhui,
          prochain: prochains[0],
          maxRetard,
        };
      })
      .filter((row) => {
        if (filter === 'retard' && row.retards.length === 0) return false;
        if (filter === 'aujourdhui' && row.aujourdhui.length === 0)
          return false;
        if (
          filter === 'ajour' &&
          (row.retards.length > 0 || row.aujourdhui.length > 0)
        )
          return false;

        if (!q) return true;
        const haystack = normalizeSearch(
          `${row.enfant.nom} ${row.enfant.prenom} ${row.enfant.nomParent} ${row.enfant.quartier} ${row.enfant.telephone}`
        );
        return haystack.includes(q);
      });
  }, [administrations, enfants, filter, query, referenceDateISO, rendezVous, vaccins]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-[#1E293B]">
            Gestion des enfants
          </h2>
          <p className="text-xs text-[#64748B]">
            Recherchez par nom d’enfant, parent ou quartier et consultez les
            carnets vaccinaux.
          </p>
        </div>
        <button
          type="button"
          onClick={onAddEnfant}
          className="flex items-center gap-2 rounded-lg bg-[#0D9488] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0F766E] whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          Ajouter un enfant
        </button>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-white p-4">
        <div className="relative flex-1 min-w-[240px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher par nom, parent ou quartier..."
            aria-label="Rechercher un enfant par nom, parent ou quartier"
            className="w-full rounded-lg border border-[#E2E8F0] bg-[#F5F8FA] py-2 pl-9 pr-3 text-sm text-[#1E293B] focus:border-[#0D9488] focus:bg-white focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#F5F8FA] p-1">
          {(
            [
              {id: 'tous', label: 'Tous'},
              {id: 'retard', label: 'En retard'},
              {id: 'aujourdhui', label: 'Attendus aujourd’hui'},
              {id: 'ajour', label: 'À jour'},
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                filter === tab.id
                  ? 'bg-white text-[#0F766E] shadow-xs'
                  : 'text-[#64748B] hover:text-[#1E293B]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Children Table */}
      <div className="rounded-xl border border-[#E2E8F0] bg-white overflow-hidden">
        {enriched.length === 0 ? (
          <div className="py-14 px-6 text-center">
            <Users className="mx-auto h-9 w-9 text-[#0D9488]/60" />
            <p className="mt-3 text-sm font-medium text-[#1E293B]">
              {enfants.length === 0
                ? 'Aucun enfant enregistré pour le moment.'
                : 'Aucun dossier ne correspond à votre recherche.'}
            </p>
            {enfants.length === 0 && (
              <button
                type="button"
                onClick={onAddEnfant}
                className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#0D9488] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F766E]"
              >
                <Plus className="h-4 w-4" />
                Enregistrer le premier enfant
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E2E8F0] bg-[#F5F8FA] text-xs font-semibold text-[#64748B]">
                <tr>
                  <th className="px-5 py-3">Enfant</th>
                  <th className="px-4 py-3">Parent &amp; Téléphone</th>
                  <th className="px-4 py-3">Quartier</th>
                  <th className="px-4 py-3 text-right">Doses reçues</th>
                  <th className="px-4 py-3">Statut vaccinal</th>
                  <th className="px-5 py-3 text-right">Dossier</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {enriched.map(
                  ({
                    enfant,
                    faits,
                    total,
                    retards,
                    aujourdhui,
                    prochain,
                    maxRetard,
                  }) => {
                    const ageDays = diffDays(
                      referenceDateISO,
                      enfant.dateNaissance
                    );
                    return (
                      <tr
                        key={enfant.id}
                        onClick={() => onSelectEnfant(enfant)}
                        className="cursor-pointer transition-colors hover:bg-[#F0FDFA]/60"
                      >
                        <td className="px-5 py-3.5">
                          <div className="font-semibold text-[#1E293B]">
                            {enfant.nom} {enfant.prenom}
                          </div>
                          <div className="text-xs text-[#64748B] tabular-nums">
                            {enfant.sexe === 'F' ? 'Fille' : 'Garçon'} · Né(e) le{' '}
                            {formatDateFR(enfant.dateNaissance)} (
                            {formatAgeFromDays(ageDays)})
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="text-xs font-medium text-[#1E293B]">
                            {enfant.nomParent}
                          </div>
                          <div className="mt-0.5 flex items-center gap-1 font-mono-num text-xs text-[#64748B]">
                            <Phone className="h-3 w-3 text-[#0D9488]" />
                            {enfant.telephone}
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-xs font-medium text-[#1E293B]">
                          {enfant.quartier}
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono-num text-xs font-semibold text-[#1E293B]">
                          {faits} / {total}
                        </td>
                        <td className="px-4 py-3.5 text-xs">
                          {retards.length > 0 ? (
                            <span className="inline-flex items-center gap-1.5 font-semibold text-[#DC2626]">
                              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                              En retard ({retards.map((r) => r.vaccin.code).join(', ')}{' '}
                              · {maxRetard} j)
                            </span>
                          ) : aujourdhui.length > 0 ? (
                            <span className="inline-flex items-center gap-1.5 font-semibold text-[#EA580C]">
                              <Clock className="h-3.5 w-3.5 shrink-0" />
                              Attendu aujourd’hui (
                              {aujourdhui.map((a) => a.vaccin.code).join(', ')})
                            </span>
                          ) : prochain ? (
                            <span className="inline-flex items-center gap-1.5 text-[#64748B] tabular-nums">
                              <Clock className="h-3.5 w-3.5 shrink-0 text-[#0D9488]" />
                              Prochain : {prochain.vaccin.code} le{' '}
                              {formatDateFR(prochain.datePrevue)}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 font-semibold text-[#16A34A]">
                              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                              Calendrier complet
                            </span>
                          )}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectEnfant(enfant);
                            }}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#0D9488] hover:text-[#0F766E] whitespace-nowrap"
                          >
                            <FileText className="h-3.5 w-3.5" />
                            Ouvrir fiche
                          </button>
                        </td>
                      </tr>
                    );
                  }
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
