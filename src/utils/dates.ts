export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentMonthISO(referenceDateISO?: string): string {
  const base = referenceDateISO || getTodayISO();
  return base.slice(0, 7);
}

function parseUTC(dateStr: string): number {
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) {
    return NaN;
  }
  const [y, m, d] = parts;
  return Date.UTC(y, m - 1, d);
}

export function addDaysToDateString(dateStr: string, days: number): string {
  const utc = parseUTC(dateStr);
  if (isNaN(utc)) return dateStr;
  const result = new Date(utc + days * 86400000);
  const y = result.getUTCFullYear();
  const m = String(result.getUTCMonth() + 1).padStart(2, '0');
  const d = String(result.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function diffDays(laterDateStr: string, earlierDateStr: string): number {
  const t1 = parseUTC(laterDateStr);
  const t2 = parseUTC(earlierDateStr);
  if (isNaN(t1) || isNaN(t2)) return 0;
  return Math.round((t1 - t2) / 86400000);
}

export function formatDateFR(dateStr: string): string {
  if (!dateStr) return '—';
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function formatDateProseFR(dateStr: string): string {
  const utc = parseUTC(dateStr);
  if (isNaN(utc)) return dateStr;
  return new Date(utc).toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function formatLongDateFR(dateStr: string): string {
  const utc = parseUTC(dateStr);
  if (isNaN(utc)) return dateStr;
  return new Date(utc).toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function formatMonthFR(monthISO: string): string {
  const parts = monthISO.split('-').map(Number);
  if (parts.length !== 2 || parts.some(isNaN)) return monthISO;
  const date = new Date(Date.UTC(parts[0], parts[1] - 1, 1));
  return date.toLocaleDateString('fr-FR', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function formatAgeFromDays(days: number): string {
  if (days < 0) return 'À naître';
  if (days === 0) return 'Nouveau-né';
  if (days < 30) return `${days} jour${days > 1 ? 's' : ''}`;
  const months = Math.floor(days / 30.4375);
  if (months < 24) {
    const weeks = Math.floor(days / 7);
    if (days < 120) return `${weeks} sem.`;
    return `${months} mois`;
  }
  const years = Math.floor(months / 12);
  const remMonths = months % 12;
  return remMonths > 0
    ? `${years} an${years > 1 ? 's' : ''} ${remMonths} m.`
    : `${years} an${years > 1 ? 's' : ''}`;
}

export function formatRecommendedAge(days: number): string {
  if (days <= 0) return 'À la naissance';
  if (days >= 270 && days <= 280) return '9 mois';
  if (days >= 360 && days <= 370) return '12 mois';
  if (days >= 450 && days <= 465) return '15 mois';
  if (days >= 540 && days <= 555) return '18 mois';
  if (days % 7 === 0 && days < 180) {
    const weeks = days / 7;
    return `${weeks} semaine${weeks > 1 ? 's' : ''}`;
  }
  return `${days} jour${days > 1 ? 's' : ''}`;
}
