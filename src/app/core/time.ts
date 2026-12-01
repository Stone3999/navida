import { PublicDay } from './models';

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function dateLong(iso: string, timezone: string): string {
  return new Intl.DateTimeFormat('es-MX', {
    day: 'numeric',
    month: 'long',
    timeZone: timezone,
  }).format(new Date(iso));
}

export function dateShort(iso: string, timezone: string): string {
  return new Intl.DateTimeFormat('es-MX', {
    day: 'numeric',
    month: 'short',
    timeZone: timezone,
  })
    .format(new Date(iso))
    .replace('.', '');
}

export function decemberDate(year: number, day: number): string {
  return new Intl.DateTimeFormat('es-MX', {
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(year, 11, day, 12)));
}

export function nextLocked(days: PublicDay[]): PublicDay | null {
  return days.find((d) => !d.unlocked) ?? null;
}

export function countdownText(days: PublicDay[], nowMs: number, timezone: string): string {
  const next = nextLocked(days);
  if (!next) return 'Las 31 sorpresas están abiertas';

  const diff = new Date(next.unlock_at).getTime() - nowMs;
  if (diff <= 0) return 'Abriendo una sorpresa…';

  const totalMinutes = Math.floor(diff / 60000);
  const d = Math.floor(totalMinutes / 1440);
  const h = Math.floor((totalMinutes % 1440) / 60);
  const m = totalMinutes % 60;

  if (d >= 2) return `La sorpresa ${next.day} se abre el ${dateLong(next.unlock_at, timezone)}`;
  if (d === 1) return `La sorpresa ${next.day} se abre mañana`;
  if (h > 0) return `La sorpresa ${next.day} se abre en ${h} h ${m} min`;
  return `La sorpresa ${next.day} se abre en ${m} min`;
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const area = document.createElement('textarea');
      area.value = text;
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand('copy');
      area.remove();
      return ok;
    } catch {
      return false;
    }
  }
}
