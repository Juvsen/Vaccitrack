import type {
  Administration,
  Enfant,
  EnfantVaccinView,
  RendezVous,
  StatutRendezVous,
  Vaccin,
  VaccinEligibilite,
} from '../types/vaccitrack';
import {addDaysToDateString, diffDays, formatDateFR} from '../utils/dates';

const CLINIC_SLOTS = ['08:30', '09:00', '09:30', '10:00', '10:30', '11:00'];

export function computeDefaultHeure(enfantId: number, ordre = 1): string {
  const idx = Math.abs((enfantId - 1) * 2 + (ordre - 1)) % CLINIC_SLOTS.length;
  return CLINIC_SLOTS[idx];
}

export function evaluateVaccinEligibility(
  enfant: Enfant,
  vaccin: Vaccin,
  allVaccins: Vaccin[],
  administrationsForChild: Administration[],
  administrationDateISO: string
): VaccinEligibilite {
  const datePrevue = addDaysToDateString(
    enfant.dateNaissance,
    vaccin.ageRecommandeJours
  );
  const childAgeDays = diffDays(administrationDateISO, enfant.dateNaissance);
  const adminByCode = new Map(
    administrationsForChild.map((a) => [a.codeVaccin, a])
  );

  const joursRetard =
    datePrevue < administrationDateISO
      ? diffDays(administrationDateISO, datePrevue)
      : 0;
  const estEnRetard = joursRetard > 0;

  // 1. Disponibilité officielle
  if (vaccin.disponible === false) {
    return {
      vaccin,
      eligible: false,
      raisonBlocage: `Le vaccin ${vaccin.code} est actuellement marqué indisponible dans le calendrier officiel.`,
      datePrevue,
      joursRetard,
      estEnRetard,
    };
  }

  // 2. Déjà administré
  if (adminByCode.has(vaccin.code)) {
    return {
      vaccin,
      eligible: false,
      raisonBlocage: `Le vaccin ${vaccin.code} a déjà été administré à cet enfant.`,
      datePrevue,
      joursRetard: 0,
      estEnRetard: false,
    };
  }

  // 3. Respect de l'ordre vaccinal (dépendance explicite ou série ordonnée)
  const sorted = allVaccins
    .slice()
    .sort((a, b) => a.ageRecommandeJours - b.ageRecommandeJours);

  const prerequisCode = vaccin.prerequisCode;
  if (prerequisCode) {
    const prerequisAdmin = adminByCode.get(prerequisCode);
    if (!prerequisAdmin) {
      const prereqVaccin = sorted.find((v) => v.code === prerequisCode);
      const label = prereqVaccin ? `${prereqVaccin.code} (${prereqVaccin.dose})` : prerequisCode;
      return {
        vaccin,
        eligible: false,
        raisonBlocage: `Ce vaccin ne peut pas être administré car la dose précédente (${label}) n’a pas encore été enregistrée.`,
        datePrevue,
        joursRetard,
        estEnRetard,
      };
    }

    if (vaccin.intervalleMinJours && vaccin.intervalleMinJours > 0) {
      const elapsed = diffDays(administrationDateISO, prerequisAdmin.date);
      if (elapsed < vaccin.intervalleMinJours) {
        const nextAllowedDate = addDaysToDateString(
          prerequisAdmin.date,
          vaccin.intervalleMinJours
        );
        return {
          vaccin,
          eligible: false,
          raisonBlocage: `Intervalle minimal non respecté : attendre au moins ${vaccin.intervalleMinJours} jours après ${prerequisCode} (possible à partir du ${formatDateFR(nextAllowedDate)}).`,
          datePrevue,
          joursRetard,
          estEnRetard,
        };
      }
    }
  }

  // 4. Âge recommandé atteint (les vaccins en retard restent éligibles)
  if (childAgeDays < vaccin.ageRecommandeJours) {
    return {
      vaccin,
      eligible: false,
      raisonBlocage: `Âge recommandé non atteint : cet enfant aura l’âge requis le ${formatDateFR(datePrevue)}.`,
      datePrevue,
      joursRetard: 0,
      estEnRetard: false,
    };
  }

  return {
    vaccin,
    eligible: true,
    datePrevue,
    joursRetard,
    estEnRetard,
  };
}

export function buildEnfantVaccinViews(
  enfant: Enfant,
  vaccins: Vaccin[],
  administrations: Administration[],
  rendezVous: RendezVous[],
  referenceDateISO: string
): EnfantVaccinView[] {
  const adminByCode = new Map(
    administrations
      .filter((a) => a.enfantId === enfant.id)
      .map((a) => [a.codeVaccin, a])
  );
  const rdvByCode = new Map(
    rendezVous
      .filter((r) => r.enfantId === enfant.id)
      .map((r) => [r.codeVaccin, r])
  );

  return vaccins
    .slice()
    .sort((a, b) => a.ageRecommandeJours - b.ageRecommandeJours)
    .map((vaccin, idx) => {
      const administration = adminByCode.get(vaccin.code);
      const rdv = rdvByCode.get(vaccin.code);
      const datePrevue =
        rdv?.datePrevue ||
        addDaysToDateString(enfant.dateNaissance, vaccin.ageRecommandeJours);
      const heurePrevue =
        rdv?.heurePrevue || computeDefaultHeure(enfant.id ?? 1, idx + 1);

      let statutEffectif: StatutRendezVous = 'prévu';
      let joursRetard = 0;

      if (administration) {
        statutEffectif = 'fait';
      } else if (datePrevue < referenceDateISO) {
        statutEffectif = 'manqué';
        joursRetard = diffDays(referenceDateISO, datePrevue);
      } else {
        statutEffectif = 'prévu';
      }

      return {
        vaccin,
        rendezVous: rdv,
        administration,
        datePrevue,
        heurePrevue,
        statutEffectif,
        joursRetard,
        estAujourdhui: !administration && datePrevue === referenceDateISO,
      };
    });
}

export interface DailyAlertItem {
  enfant: Enfant;
  vaccin: Vaccin;
  rendezVousId?: number;
  datePrevue: string;
  heurePrevue: string;
  statutEffectif: StatutRendezVous;
  joursRetard: number;
  estAujourdhui: boolean;
}

export function buildDailyAndOverdueList(
  enfants: Enfant[],
  vaccins: Vaccin[],
  administrations: Administration[],
  rendezVous: RendezVous[],
  referenceDateISO: string
): {
  attendusAujourdhui: DailyAlertItem[];
  enRetard: DailyAlertItem[];
  aVenir: DailyAlertItem[];
  effectues: DailyAlertItem[];
} {
  const attendusAujourdhui: DailyAlertItem[] = [];
  const enRetard: DailyAlertItem[] = [];
  const aVenir: DailyAlertItem[] = [];
  const effectues: DailyAlertItem[] = [];

  for (const enfant of enfants) {
    const childRdvMap = new Map(
      rendezVous
        .filter((r) => r.enfantId === enfant.id)
        .map((r) => [r.codeVaccin, r])
    );

    const views = buildEnfantVaccinViews(
      enfant,
      vaccins,
      administrations,
      rendezVous,
      referenceDateISO
    );

    for (const view of views) {
      const existingRdv = childRdvMap.get(view.vaccin.code);
      // If child has no RDV record because it was deleted and not yet administered, skip from RDV list
      // unless it was administered (then show in effectues).
      if (rendezVous.length > 0 && !existingRdv && view.statutEffectif !== 'fait') {
        continue;
      }

      const item: DailyAlertItem = {
        enfant,
        vaccin: view.vaccin,
        rendezVousId: existingRdv?.id,
        datePrevue: view.datePrevue,
        heurePrevue: view.heurePrevue,
        statutEffectif: view.statutEffectif,
        joursRetard: view.joursRetard,
        estAujourdhui: view.estAujourdhui,
      };

      if (view.statutEffectif === 'fait') {
        effectues.push(item);
      } else if (view.statutEffectif === 'manqué') {
        enRetard.push(item);
      } else if (view.estAujourdhui) {
        attendusAujourdhui.push(item);
      } else {
        aVenir.push(item);
      }
    }
  }

  enRetard.sort((a, b) => b.joursRetard - a.joursRetard);
  aVenir.sort((a, b) => a.datePrevue.localeCompare(b.datePrevue));
  attendusAujourdhui.sort(
    (a, b) =>
      a.heurePrevue.localeCompare(b.heurePrevue) ||
      a.enfant.nom.localeCompare(b.enfant.nom, 'fr')
  );

  return {attendusAujourdhui, enRetard, aVenir, effectues};
}

export interface VaccineMonthlyStat {
  vaccin: Vaccin;
  dosesMois: number;
  dosesTotal: number;
  enfantsEligibles: number;
  enfantsCouvert: number;
  tauxCouverture: number;
  retardsActuels: number;
}

export function computeMonthlyStats(
  monthISO: string,
  enfants: Enfant[],
  vaccins: Vaccin[],
  administrations: Administration[],
  rendezVous: RendezVous[],
  referenceDateISO: string
): {
  totalDosesMois: number;
  totalDosesCumul: number;
  totalEnAttente: number;
  tauxCouvertureGlobal: number;
  totalRetards: number;
  parVaccin: VaccineMonthlyStat[];
  tendanceMensuelle: {mois: string; doses: number}[];
} {
  let totalDosesMois = 0;
  const totalDosesCumul = administrations.length;
  let totalEligibles = 0;
  let totalCouverts = 0;
  let totalRetards = 0;
  let totalEnAttente = 0;

  const parVaccin: VaccineMonthlyStat[] = vaccins.map((vaccin) => {
    const adminsForVaccin = administrations.filter(
      (a) => a.codeVaccin === vaccin.code
    );
    const dosesMois = adminsForVaccin.filter((a) =>
      a.date.startsWith(monthISO)
    ).length;
    totalDosesMois += dosesMois;

    let enfantsEligibles = 0;
    let enfantsCouvert = 0;
    let retardsActuels = 0;

    for (const enfant of enfants) {
      const views = buildEnfantVaccinViews(
        enfant,
        [vaccin],
        administrations,
        rendezVous,
        referenceDateISO
      );
      const view = views[0];
      if (!view) continue;

      const isEligible = view.datePrevue <= referenceDateISO;
      if (isEligible) {
        enfantsEligibles += 1;
        if (view.statutEffectif === 'fait') {
          enfantsCouvert += 1;
        } else if (view.statutEffectif === 'manqué') {
          retardsActuels += 1;
        }
      } else if (view.statutEffectif === 'fait') {
        enfantsEligibles += 1;
        enfantsCouvert += 1;
      } else {
        totalEnAttente += 1;
      }
    }

    totalEligibles += enfantsEligibles;
    totalCouverts += enfantsCouvert;
    totalRetards += retardsActuels;

    const tauxCouverture =
      enfantsEligibles > 0
        ? Math.round((enfantsCouvert / enfantsEligibles) * 100)
        : 0;

    return {
      vaccin,
      dosesMois,
      dosesTotal: adminsForVaccin.length,
      enfantsEligibles,
      enfantsCouvert,
      tauxCouverture,
      retardsActuels,
    };
  });

  const tauxCouvertureGlobal =
    totalEligibles > 0 ? Math.round((totalCouverts / totalEligibles) * 100) : 0;

  // Real monthly trend across observed administration months
  const byMonth = new Map<string, number>();
  for (const adm of administrations) {
    const m = adm.date.slice(0, 7);
    byMonth.set(m, (byMonth.get(m) || 0) + 1);
  }
  if (!byMonth.has(monthISO)) {
    byMonth.set(monthISO, 0);
  }
  const tendanceMensuelle = Array.from(byMonth.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-6)
    .map(([mois, doses]) => ({mois, doses}));

  return {
    totalDosesMois,
    totalDosesCumul,
    totalEnAttente,
    tauxCouvertureGlobal,
    totalRetards,
    parVaccin,
    tendanceMensuelle,
  };
}

export function computeIndividualChildStats(
  enfant: Enfant,
  vaccins: Vaccin[],
  administrations: Administration[],
  rendezVous: RendezVous[],
  referenceDateISO: string
) {
  const views = buildEnfantVaccinViews(
    enfant,
    vaccins,
    administrations,
    rendezVous,
    referenceDateISO
  );

  const administres = views.filter((v) => v.statutEffectif === 'fait');
  const enRetard = views.filter((v) => v.statutEffectif === 'manqué');
  const enAttente = views.filter((v) => v.statutEffectif === 'prévu');

  const tauxCouvertureIndividuel =
    views.length > 0 ? Math.round((administres.length / views.length) * 100) : 0;

  return {
    views,
    nbAdministres: administres.length,
    nbEnAttente: enAttente.length,
    nbEnRetard: enRetard.length,
    tauxCouvertureIndividuel,
    prochainesEcheances: enAttente,
    retards: enRetard,
    historique: administres,
  };
}
