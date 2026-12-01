export type DayKind = 'text' | 'photo' | 'video';

export interface CalendarRow {
  id: string;
  owner_id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  signature: string | null;
  year: number;
  timezone: string;
  published: boolean;
  created_at: string;
  updated_at: string;
}

export interface DayRow {
  calendar_id: string;
  day_number: number;
  kind: DayKind;
  message: string | null;
  media_path: string | null;
  media_name: string | null;
  song_title: string | null;
  song_url: string | null;
  voucher: string | null;
  updated_at: string;
}

export interface CalendarWithDays extends CalendarRow {
  days: Pick<DayRow, 'day_number' | 'kind'>[];
}

export interface PublicDay {
  day: number;
  unlock_at: string;
  unlocked: boolean;
}

export interface PublicCalendar {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  signature: string | null;
  year: number;
  timezone: string;
  published: boolean;
  is_owner: boolean;
  server_now: string;
  days: PublicDay[];
}

export interface DayContent {
  day: number;
  kind: DayKind;
  message: string | null;
  media_path: string | null;
  media_name: string | null;
  song_title: string | null;
  song_url: string | null;
  voucher: string | null;
}

export type PublicResult =
  | { ok: true; calendar: PublicCalendar }
  | { ok: false; error: 'not_found' | 'unpublished' | 'unknown' };

export type DayResult =
  | { ok: true; content: DayContent }
  | { ok: false; error: 'locked' | 'empty' | 'not_found' | 'unpublished' | 'unknown' };

export const TIMEZONES = [
  'America/Mexico_City',
  'America/Tijuana',
  'America/Monterrey',
  'America/Cancun',
  'America/Hermosillo',
  'America/Bogota',
  'America/Lima',
  'America/Santiago',
  'America/Argentina/Buenos_Aires',
  'America/Sao_Paulo',
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'Europe/Madrid',
  'Europe/London',
  'Europe/Berlin',
  'UTC',
] as const;
