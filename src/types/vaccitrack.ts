export type SexeEnfant = 'F' | 'M';

export type StatutRendezVous = 'prévu' | 'fait' | 'manqué';

export interface Enfant {
  id?: number;
  nom: string;
  prenom: string;
  sexe: SexeEnfant;
  dateNaissance: string; // YYYY-MM-DD
  nomParent: string;
  telephone: string;
  quartier: string;
  createdAt?: string;
}

export interface Vaccin {
  code: string;
  nom: string;
  ageRecommandeJours: number;
  ageLibelle?: string;
  dose: string;
  maladiesVisees: string;
  ordre?: number;
  prerequisCode?: string;
  intervalleMinJours?: number;
  disponible?: boolean;
}

export interface Administration {
  id?: number;
  enfantId: number;
  codeVaccin: string;
  date: string; // YYYY-MM-DD
  lot: string;
  agent: string;
}

export interface RendezVous {
  id?: number;
  enfantId: number;
  codeVaccin: string;
  datePrevue: string; // YYYY-MM-DD
  heurePrevue?: string; // HH:mm
  statut: StatutRendezVous;
}

export interface DonneesExport {
  calendrierOfficiel: {
    source: string;
    version: string;
    vaccins: Vaccin[];
  };
  enfants: Enfant[];
  administrations: Omit<Administration, 'id'>[];
  rendezvous?: Omit<RendezVous, 'id'>[];
}

export interface EnfantVaccinView {
  vaccin: Vaccin;
  rendezVous?: RendezVous;
  administration?: Administration;
  datePrevue: string;
  heurePrevue: string;
  statutEffectif: StatutRendezVous;
  joursRetard: number;
  estAujourdhui: boolean;
}

export interface VaccinEligibilite {
  vaccin: Vaccin;
  eligible: boolean;
  raisonBlocage?: string;
  datePrevue: string;
  joursRetard: number;
  estEnRetard: boolean;
}

export type PageId =
  | 'dashboard'
  | 'enfants'
  | 'vaccinations'
  | 'rendezvous'
  | 'statistiques'
  | 'calendrier'
  | 'parametres';
