import type {
  Administration,
  DonneesExport,
  Enfant,
  RendezVous,
  StatutRendezVous,
  Vaccin,
} from '../types/vaccitrack';
import {
  computeDefaultHeure,
  evaluateVaccinEligibility,
} from '../services/vaccineLogic';
import {addDaysToDateString} from '../utils/dates';

const DB_NAME = 'VacciTrackDB';
const DB_VERSION = 1;
const SEEDED_KEY = 'vaccitrack_seeded_v2';
const SCHEDULE_META_KEY = 'vaccitrack_schedule_meta_v1';

export interface ScheduleMeta {
  source: string;
  version: string;
  updatedAt: string;
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;

      if (!db.objectStoreNames.contains('enfants')) {
        const enfantsStore = db.createObjectStore('enfants', {
          keyPath: 'id',
          autoIncrement: true,
        });
        enfantsStore.createIndex('nom', 'nom', {unique: false});
        enfantsStore.createIndex('quartier', 'quartier', {unique: false});
      }

      if (!db.objectStoreNames.contains('vaccins')) {
        db.createObjectStore('vaccins', {keyPath: 'code'});
      }

      if (!db.objectStoreNames.contains('administrations')) {
        const adminStore = db.createObjectStore('administrations', {
          keyPath: 'id',
          autoIncrement: true,
        });
        adminStore.createIndex('par_enfant', 'enfantId', {unique: false});
      }

      if (!db.objectStoreNames.contains('rendezvous')) {
        const rdvStore = db.createObjectStore('rendezvous', {
          keyPath: 'id',
          autoIncrement: true,
        });
        rdvStore.createIndex('par_enfant', 'enfantId', {unique: false});
        rdvStore.createIndex('par_date', 'datePrevue', {unique: false});
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function reqToPromise<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

export function getScheduleMeta(): ScheduleMeta {
  const raw = localStorage.getItem(SCHEDULE_META_KEY);
  if (raw) {
    try {
      return JSON.parse(raw) as ScheduleMeta;
    } catch {
      // ignore invalid JSON
    }
  }
  return {
    source: 'Calendrier PEV local',
    version: '2026.2',
    updatedAt: new Date().toISOString().slice(0, 10),
  };
}

export function saveScheduleMeta(meta: ScheduleMeta): void {
  localStorage.setItem(SCHEDULE_META_KEY, JSON.stringify(meta));
}

export async function initializeFromDonneesJson(
  referenceDateISO: string,
  forceReset = false
): Promise<boolean> {
  const db = await openDB();
  const existingVaccins = await getAllVaccins();
  const alreadySeeded = localStorage.getItem(SEEDED_KEY) === 'true';

  if (!forceReset && alreadySeeded && existingVaccins.length > 0) {
    await syncRendezVousStatuses(referenceDateISO);
    db.close();
    return false;
  }

  db.close();

  const response = await fetch(`${import.meta.env.BASE_URL}donnees.json`);
  if (!response.ok) {
    throw new Error('Impossible de charger le fichier donnees.json.');
  }
  const data = (await response.json()) as DonneesExport;

  // If upgrading from v1 seed without prerequisCode, preserve user children/admins if any,
  // or seed fresh if empty.
  const existingEnfants = await getAllEnfants();
  if (!forceReset && existingEnfants.length > 0 && existingVaccins.length > 0) {
    const dbUpgrade = await openDB();
    const tx = dbUpgrade.transaction('vaccins', 'readwrite');
    const store = tx.objectStore('vaccins');
    for (const v of data.calendrierOfficiel?.vaccins || []) {
      const existing = existingVaccins.find((ev) => ev.code === v.code);
      store.put({
        ...v,
        ...(existing || {}),
        prerequisCode: existing?.prerequisCode ?? v.prerequisCode,
        intervalleMinJours: existing?.intervalleMinJours ?? v.intervalleMinJours,
        disponible: existing?.disponible ?? v.disponible ?? true,
      });
    }
    await txDone(tx);
    dbUpgrade.close();
    localStorage.setItem(SEEDED_KEY, 'true');
    await syncRendezVousStatuses(referenceDateISO);
    return false;
  }

  await importFullDataset(data, referenceDateISO, true);
  localStorage.setItem(SEEDED_KEY, 'true');
  return true;
}

export async function importFullDataset(
  data: DonneesExport,
  referenceDateISO: string,
  clearExisting = true
): Promise<void> {
  const db = await openDB();
  const tx = db.transaction(
    ['vaccins', 'enfants', 'administrations', 'rendezvous'],
    'readwrite'
  );

  const vaccinsStore = tx.objectStore('vaccins');
  const enfantsStore = tx.objectStore('enfants');
  const adminStore = tx.objectStore('administrations');
  const rdvStore = tx.objectStore('rendezvous');

  if (clearExisting) {
    vaccinsStore.clear();
    enfantsStore.clear();
    adminStore.clear();
    rdvStore.clear();
  }

  const vaccins = (data.calendrierOfficiel?.vaccins || [])
    .slice()
    .map((v) => ({
      ...v,
      disponible: v.disponible ?? true,
    }))
    .sort(
      (a, b) =>
        (a.ordre ?? a.ageRecommandeJours) - (b.ordre ?? b.ageRecommandeJours)
    );

  for (const v of vaccins) {
    vaccinsStore.put(v);
  }

  if (data.calendrierOfficiel) {
    saveScheduleMeta({
      source: data.calendrierOfficiel.source || 'Calendrier officiel importé',
      version: data.calendrierOfficiel.version || '1.0',
      updatedAt: referenceDateISO,
    });
  }

  const idMap = new Map<number, number>();
  for (const enfant of data.enfants || []) {
    const oldId = enfant.id;
    const record: Enfant = {
      nom: enfant.nom,
      prenom: enfant.prenom,
      sexe: enfant.sexe,
      dateNaissance: enfant.dateNaissance,
      nomParent: enfant.nomParent,
      telephone: enfant.telephone,
      quartier: enfant.quartier,
      createdAt: enfant.createdAt || referenceDateISO,
    };
    if (clearExisting && typeof oldId === 'number') {
      record.id = oldId;
    }
    const assignedId = (await reqToPromise(enfantsStore.put(record))) as number;
    if (typeof oldId === 'number') {
      idMap.set(oldId, assignedId);
    }
  }

  const adminSet = new Set<string>();
  for (const adm of data.administrations || []) {
    const mappedEnfantId = idMap.get(adm.enfantId) ?? adm.enfantId;
    const key = `${mappedEnfantId}:${adm.codeVaccin}`;
    if (adminSet.has(key)) continue;
    adminSet.add(key);
    adminStore.add({
      enfantId: mappedEnfantId,
      codeVaccin: adm.codeVaccin,
      date: adm.date,
      lot: adm.lot,
      agent: adm.agent,
    });
  }

  for (const enfant of data.enfants || []) {
    const mappedId =
      typeof enfant.id === 'number'
        ? idMap.get(enfant.id) ?? enfant.id
        : undefined;
    if (!mappedId) continue;

    vaccins.forEach((vaccin, idx) => {
      const datePrevue = addDaysToDateString(
        enfant.dateNaissance,
        vaccin.ageRecommandeJours
      );
      const key = `${mappedId}:${vaccin.code}`;
      let statut: StatutRendezVous = 'prévu';
      if (adminSet.has(key)) {
        statut = 'fait';
      } else if (datePrevue < referenceDateISO) {
        statut = 'manqué';
      }
      rdvStore.add({
        enfantId: mappedId,
        codeVaccin: vaccin.code,
        datePrevue,
        heurePrevue: computeDefaultHeure(mappedId, idx + 1),
        statut,
      });
    });
  }

  await txDone(tx);
  db.close();
}

export async function getAllEnfants(): Promise<Enfant[]> {
  const db = await openDB();
  const tx = db.transaction('enfants', 'readonly');
  const items = await reqToPromise(tx.objectStore('enfants').getAll());
  db.close();
  return (items as Enfant[]).sort((a, b) =>
    `${a.nom} ${a.prenom}`.localeCompare(`${b.nom} ${b.prenom}`, 'fr')
  );
}

export async function getAllVaccins(): Promise<Vaccin[]> {
  const db = await openDB();
  const tx = db.transaction('vaccins', 'readonly');
  const items = await reqToPromise(tx.objectStore('vaccins').getAll());
  db.close();
  return (items as Vaccin[]).sort(
    (a, b) =>
      a.ageRecommandeJours - b.ageRecommandeJours ||
      (a.ordre ?? 0) - (b.ordre ?? 0)
  );
}

export async function getAllAdministrations(): Promise<Administration[]> {
  const db = await openDB();
  const tx = db.transaction('administrations', 'readonly');
  const items = await reqToPromise(tx.objectStore('administrations').getAll());
  db.close();
  return (items as Administration[]).sort((a, b) =>
    b.date.localeCompare(a.date)
  );
}

export async function getAdministrationsParEnfant(
  enfantId: number
): Promise<Administration[]> {
  const db = await openDB();
  const tx = db.transaction('administrations', 'readonly');
  const index = tx.objectStore('administrations').index('par_enfant');
  const items = await reqToPromise(index.getAll(IDBKeyRange.only(enfantId)));
  db.close();
  return items as Administration[];
}

export async function getAllRendezVous(): Promise<RendezVous[]> {
  const db = await openDB();
  const tx = db.transaction('rendezvous', 'readonly');
  const items = await reqToPromise(tx.objectStore('rendezvous').getAll());
  db.close();
  return (items as RendezVous[]).sort((a, b) =>
    a.datePrevue.localeCompare(b.datePrevue)
  );
}

export async function createEnfantAndGenerateRendezVous(
  input: Omit<Enfant, 'id' | 'createdAt'>,
  referenceDateISO: string
): Promise<number> {
  const vaccins = await getAllVaccins();
  const db = await openDB();
  const tx = db.transaction(['enfants', 'rendezvous'], 'readwrite');
  const enfantsStore = tx.objectStore('enfants');
  const rdvStore = tx.objectStore('rendezvous');

  const newEnfant: Enfant = {
    ...input,
    nom: input.nom.trim(),
    prenom: input.prenom.trim(),
    nomParent: input.nomParent.trim(),
    telephone: input.telephone.trim(),
    quartier: input.quartier.trim(),
    createdAt: referenceDateISO,
  };

  const enfantId = (await reqToPromise(enfantsStore.add(newEnfant))) as number;

  vaccins.forEach((vaccin, idx) => {
    const datePrevue = addDaysToDateString(
      newEnfant.dateNaissance,
      vaccin.ageRecommandeJours
    );
    const statut: StatutRendezVous =
      datePrevue < referenceDateISO ? 'manqué' : 'prévu';
    rdvStore.add({
      enfantId,
      codeVaccin: vaccin.code,
      datePrevue,
      heurePrevue: computeDefaultHeure(enfantId, idx + 1),
      statut,
    });
  });

  await txDone(tx);
  db.close();
  return enfantId;
}

export async function updateEnfant(
  enfant: Enfant,
  referenceDateISO: string
): Promise<void> {
  if (!enfant.id) throw new Error('Identifiant enfant manquant.');
  const vaccins = await getAllVaccins();
  const admins = await getAdministrationsParEnfant(enfant.id);
  const adminCodes = new Set(admins.map((a) => a.codeVaccin));

  const db = await openDB();
  const tx = db.transaction(['enfants', 'rendezvous'], 'readwrite');
  tx.objectStore('enfants').put({
    ...enfant,
    nom: enfant.nom.trim(),
    prenom: enfant.prenom.trim(),
    nomParent: enfant.nomParent.trim(),
    telephone: enfant.telephone.trim(),
    quartier: enfant.quartier.trim(),
  });

  const rdvStore = tx.objectStore('rendezvous');
  const rdvIndex = rdvStore.index('par_enfant');
  const existingRdvs = (await reqToPromise(
    rdvIndex.getAll(IDBKeyRange.only(enfant.id))
  )) as RendezVous[];

  const byCode = new Map(existingRdvs.map((r) => [r.codeVaccin, r]));
  vaccins.forEach((v, idx) => {
    const datePrevue = addDaysToDateString(
      enfant.dateNaissance,
      v.ageRecommandeJours
    );
    const isDone = adminCodes.has(v.code);
    const statut: StatutRendezVous = isDone
      ? 'fait'
      : datePrevue < referenceDateISO
      ? 'manqué'
      : 'prévu';
    const existing = byCode.get(v.code);
    if (existing) {
      rdvStore.put({
        ...existing,
        datePrevue,
        heurePrevue:
          existing.heurePrevue || computeDefaultHeure(enfant.id!, idx + 1),
        statut,
      });
    } else {
      rdvStore.add({
        enfantId: enfant.id!,
        codeVaccin: v.code,
        datePrevue,
        heurePrevue: computeDefaultHeure(enfant.id!, idx + 1),
        statut,
      });
    }
  });

  await txDone(tx);
  db.close();
}

export async function deleteEnfant(enfantId: number): Promise<void> {
  const db = await openDB();
  const tx = db.transaction(
    ['enfants', 'administrations', 'rendezvous'],
    'readwrite'
  );
  tx.objectStore('enfants').delete(enfantId);

  const admStore = tx.objectStore('administrations');
  const admKeys = (await reqToPromise(
    admStore.index('par_enfant').getAllKeys(IDBKeyRange.only(enfantId))
  )) as IDBValidKey[];
  for (const key of admKeys) {
    admStore.delete(key);
  }

  const rdvStore = tx.objectStore('rendezvous');
  const rdvKeys = (await reqToPromise(
    rdvStore.index('par_enfant').getAllKeys(IDBKeyRange.only(enfantId))
  )) as IDBValidKey[];
  for (const key of rdvKeys) {
    rdvStore.delete(key);
  }

  await txDone(tx);
  db.close();
}

export async function recordAdministration(
  payload: Omit<Administration, 'id'>
): Promise<void> {
  const db = await openDB();
  const tx = db.transaction(
    ['enfants', 'vaccins', 'administrations', 'rendezvous'],
    'readwrite'
  );
  const enfantsStore = tx.objectStore('enfants');
  const vaccinsStore = tx.objectStore('vaccins');
  const admStore = tx.objectStore('administrations');
  const rdvStore = tx.objectStore('rendezvous');

  const enfant = (await reqToPromise(
    enfantsStore.get(payload.enfantId)
  )) as Enfant | undefined;
  const allVaccins = (await reqToPromise(vaccinsStore.getAll())) as Vaccin[];
  const vaccin = allVaccins.find((v) => v.code === payload.codeVaccin);

  if (!enfant) {
    tx.abort();
    db.close();
    throw new Error('Enfant introuvable dans la base locale.');
  }
  if (!vaccin) {
    tx.abort();
    db.close();
    throw new Error(
      `Vaccin ${payload.codeVaccin} introuvable dans le calendrier officiel.`
    );
  }

  const existingAdmins = (await reqToPromise(
    admStore.index('par_enfant').getAll(IDBKeyRange.only(payload.enfantId))
  )) as Administration[];

  const eligibility = evaluateVaccinEligibility(
    enfant,
    vaccin,
    allVaccins,
    existingAdmins,
    payload.date
  );

  if (!eligibility.eligible) {
    tx.abort();
    db.close();
    throw new Error(
      eligibility.raisonBlocage ||
        'Cette vaccination ne respecte pas les règles du calendrier officiel.'
    );
  }

  admStore.add({
    enfantId: payload.enfantId,
    codeVaccin: payload.codeVaccin,
    date: payload.date,
    lot: payload.lot.trim(),
    agent: payload.agent.trim(),
  });

  const rdvs = (await reqToPromise(
    rdvStore.index('par_enfant').getAll(IDBKeyRange.only(payload.enfantId))
  )) as RendezVous[];
  const matchingRdv = rdvs.find((r) => r.codeVaccin === payload.codeVaccin);

  if (matchingRdv) {
    rdvStore.put({
      ...matchingRdv,
      statut: 'fait',
    });
  } else {
    rdvStore.add({
      enfantId: payload.enfantId,
      codeVaccin: payload.codeVaccin,
      datePrevue: payload.date,
      heurePrevue: computeDefaultHeure(payload.enfantId, 1),
      statut: 'fait',
    });
  }

  await txDone(tx);
  db.close();
}

export async function deleteAdministration(
  administrationId: number,
  referenceDateISO: string
): Promise<void> {
  const db = await openDB();
  const tx = db.transaction(['administrations', 'rendezvous'], 'readwrite');
  const admStore = tx.objectStore('administrations');
  const rdvStore = tx.objectStore('rendezvous');

  const adm = (await reqToPromise(
    admStore.get(administrationId)
  )) as Administration | undefined;

  if (!adm) {
    tx.abort();
    db.close();
    throw new Error('Enregistrement de vaccination introuvable.');
  }

  admStore.delete(administrationId);

  const rdvs = (await reqToPromise(
    rdvStore.index('par_enfant').getAll(IDBKeyRange.only(adm.enfantId))
  )) as RendezVous[];
  const matchingRdv = rdvs.find((r) => r.codeVaccin === adm.codeVaccin);
  if (matchingRdv) {
    const newStatus: StatutRendezVous =
      matchingRdv.datePrevue < referenceDateISO ? 'manqué' : 'prévu';
    rdvStore.put({
      ...matchingRdv,
      statut: newStatus,
    });
  }

  await txDone(tx);
  db.close();
}

export async function deleteRendezVous(rdvId: number): Promise<void> {
  const db = await openDB();
  const tx = db.transaction('rendezvous', 'readwrite');
  tx.objectStore('rendezvous').delete(rdvId);
  await txDone(tx);
  db.close();
}

export async function syncRendezVousStatuses(
  referenceDateISO: string
): Promise<void> {
  const [enfants, vaccins, admins, rdvs] = await Promise.all([
    getAllEnfants(),
    getAllVaccins(),
    getAllAdministrations(),
    getAllRendezVous(),
  ]);

  const enfantById = new Map(enfants.map((e) => [e.id, e]));
  const vaccinByCode = new Map(vaccins.map((v) => [v.code, v]));
  const adminSet = new Set(admins.map((a) => `${a.enfantId}:${a.codeVaccin}`));

  const db = await openDB();
  const tx = db.transaction('rendezvous', 'readwrite');
  const rdvStore = tx.objectStore('rendezvous');

  for (const rdv of rdvs) {
    const enfant = enfantById.get(rdv.enfantId);
    const vaccin = vaccinByCode.get(rdv.codeVaccin);
    if (!enfant || !vaccin) continue;

    const key = `${rdv.enfantId}:${rdv.codeVaccin}`;
    const datePrevue = addDaysToDateString(
      enfant.dateNaissance,
      vaccin.ageRecommandeJours
    );
    const expectedStatus: StatutRendezVous = adminSet.has(key)
      ? 'fait'
      : datePrevue < referenceDateISO
      ? 'manqué'
      : 'prévu';
    const heurePrevue =
      rdv.heurePrevue ||
      computeDefaultHeure(rdv.enfantId, vaccin.ordre ?? 1);

    if (
      rdv.statut !== expectedStatus ||
      rdv.datePrevue !== datePrevue ||
      rdv.heurePrevue !== heurePrevue
    ) {
      rdvStore.put({
        ...rdv,
        datePrevue,
        heurePrevue,
        statut: expectedStatus,
      });
    }
  }

  await txDone(tx);
  db.close();
}

export async function saveVaccin(
  vaccin: Vaccin,
  referenceDateISO: string
): Promise<void> {
  const normalizedCode = vaccin.code.trim().toUpperCase();
  const [enfants, admins, rdvs] = await Promise.all([
    getAllEnfants(),
    getAllAdministrations(),
    getAllRendezVous(),
  ]);

  const adminSet = new Set(admins.map((a) => `${a.enfantId}:${a.codeVaccin}`));
  const rdvSet = new Set(rdvs.map((r) => `${r.enfantId}:${r.codeVaccin}`));

  const db = await openDB();
  const tx = db.transaction(['vaccins', 'rendezvous'], 'readwrite');
  tx.objectStore('vaccins').put({
    ...vaccin,
    code: normalizedCode,
    nom: vaccin.nom.trim(),
    dose: vaccin.dose.trim(),
    maladiesVisees: vaccin.maladiesVisees.trim(),
    prerequisCode: vaccin.prerequisCode?.trim().toUpperCase() || undefined,
    disponible: vaccin.disponible ?? true,
  });

  const rdvStore = tx.objectStore('rendezvous');
  for (const enfant of enfants) {
    if (!enfant.id) continue;
    const key = `${enfant.id}:${normalizedCode}`;
    if (!rdvSet.has(key)) {
      const datePrevue = addDaysToDateString(
        enfant.dateNaissance,
        vaccin.ageRecommandeJours
      );
      const statut: StatutRendezVous = adminSet.has(key)
        ? 'fait'
        : datePrevue < referenceDateISO
        ? 'manqué'
        : 'prévu';
      rdvStore.add({
        enfantId: enfant.id,
        codeVaccin: normalizedCode,
        datePrevue,
        heurePrevue: computeDefaultHeure(enfant.id, vaccin.ordre ?? 1),
        statut,
      });
    }
  }

  await txDone(tx);
  db.close();
  await syncRendezVousStatuses(referenceDateISO);
}

export async function deleteVaccin(
  code: string,
  referenceDateISO: string
): Promise<void> {
  const admins = await getAllAdministrations();
  const usedInAdmins = admins.some((a) => a.codeVaccin === code);
  if (usedInAdmins) {
    throw new Error(
      `Impossible de supprimer le vaccin ${code} car des doses ont déjà été administrées.`
    );
  }

  const db = await openDB();
  const tx = db.transaction(['vaccins', 'rendezvous'], 'readwrite');
  tx.objectStore('vaccins').delete(code);

  const rdvStore = tx.objectStore('rendezvous');
  const allRdvs = (await reqToPromise(rdvStore.getAll())) as RendezVous[];
  for (const r of allRdvs) {
    if (r.codeVaccin === code && r.id !== undefined) {
      rdvStore.delete(r.id);
    }
  }

  await txDone(tx);
  db.close();
  await syncRendezVousStatuses(referenceDateISO);
}

export async function replaceOfficialSchedule(
  vaccins: Vaccin[],
  meta: ScheduleMeta,
  referenceDateISO: string
): Promise<void> {
  const [enfants, admins, rdvs] = await Promise.all([
    getAllEnfants(),
    getAllAdministrations(),
    getAllRendezVous(),
  ]);
  const adminSet = new Set(admins.map((a) => `${a.enfantId}:${a.codeVaccin}`));
  const rdvSet = new Set(rdvs.map((r) => `${r.enfantId}:${r.codeVaccin}`));

  const db = await openDB();
  const tx = db.transaction(['vaccins', 'rendezvous'], 'readwrite');
  const store = tx.objectStore('vaccins');
  const rdvStore = tx.objectStore('rendezvous');
  store.clear();

  for (const v of vaccins) {
    const code = v.code.trim().toUpperCase();
    store.put({
      ...v,
      code,
      disponible: v.disponible ?? true,
    });
    for (const enfant of enfants) {
      if (!enfant.id) continue;
      const key = `${enfant.id}:${code}`;
      if (!rdvSet.has(key)) {
        const datePrevue = addDaysToDateString(
          enfant.dateNaissance,
          v.ageRecommandeJours
        );
        const statut: StatutRendezVous = adminSet.has(key)
          ? 'fait'
          : datePrevue < referenceDateISO
          ? 'manqué'
          : 'prévu';
        rdvStore.add({
          enfantId: enfant.id,
          codeVaccin: code,
          datePrevue,
          heurePrevue: computeDefaultHeure(enfant.id, v.ordre ?? 1),
          statut,
        });
      }
    }
  }
  await txDone(tx);
  db.close();
  saveScheduleMeta(meta);
  await syncRendezVousStatuses(referenceDateISO);
}

export async function exportFullDataset(): Promise<DonneesExport> {
  const [vaccins, enfants, administrations, rendezvous] = await Promise.all([
    getAllVaccins(),
    getAllEnfants(),
    getAllAdministrations(),
    getAllRendezVous(),
  ]);
  const meta = getScheduleMeta();
  return {
    calendrierOfficiel: {
      source: meta.source,
      version: meta.version,
      vaccins,
    },
    enfants,
    administrations: administrations.map(({id: _id, ...rest}) => rest),
    rendezvous: rendezvous.map(({id: _id, ...rest}) => rest),
  };
}
