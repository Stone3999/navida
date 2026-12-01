import { Injectable } from '@angular/core';
import { environment } from '../../environments/environment';
import { SupabaseService } from './supabase.service';
import {
  CalendarRow,
  CalendarWithDays,
  DayContent,
  DayKind,
  DayResult,
  DayRow,
  PublicCalendar,
  PublicResult,
} from './models';

const CALENDARS = '_navida_calendars';
const DAYS = '_navida_days';
const BUCKET = environment.bucket;

export interface NewCalendar {
  title: string;
  subtitle: string;
  signature: string;
  year: number;
  timezone: string;
}

export interface SaveDayInput {
  calendarId: string;
  day: number;
  kind: DayKind;
  message: string;
  songTitle: string;
  songUrl: string;
  voucher: string;
  file?: File | null;
  removeMedia?: boolean;
  currentPath?: string | null;
}

@Injectable({ providedIn: 'root' })
export class CalendarService {
  constructor(private readonly supa: SupabaseService) {}

  private get db() {
    return this.supa.client;
  }

  // ---------- Dueño ----------

  async listMine(): Promise<CalendarWithDays[]> {
    const { data, error } = await this.db
      .from(CALENDARS)
      .select('*, days:_navida_days(day_number, kind)')
      .order('created_at', { ascending: false });
    if (error) throw error;
    return (data ?? []) as unknown as CalendarWithDays[];
  }

  async getMine(id: string): Promise<CalendarRow | null> {
    const { data, error } = await this.db.from(CALENDARS).select('*').eq('id', id).maybeSingle();
    if (error) throw error;
    return (data as CalendarRow | null) ?? null;
  }

  async create(input: NewCalendar): Promise<CalendarRow> {
    const ownerId = this.supa.user()?.id;
    if (!ownerId) throw new Error('Tu sesión terminó. Vuelve a entrar.');

    const { data, error } = await this.db
      .from(CALENDARS)
      .insert({
        owner_id: ownerId,
        title: input.title.trim() || 'Nuestro calendario',
        subtitle: input.subtitle.trim() || null,
        signature: input.signature.trim() || null,
        year: input.year,
        timezone: input.timezone,
      })
      .select()
      .single();
    if (error) throw error;
    return data as CalendarRow;
  }

  async update(
    id: string,
    patch: Partial<NewCalendar> & { published?: boolean },
  ): Promise<CalendarRow> {
    const clean: Record<string, unknown> = { ...patch };
    if (typeof patch.title === 'string')
      clean['title'] = patch.title.trim() || 'Nuestro calendario';
    if (typeof patch.subtitle === 'string') clean['subtitle'] = patch.subtitle.trim() || null;
    if (typeof patch.signature === 'string') clean['signature'] = patch.signature.trim() || null;

    const { data, error } = await this.db
      .from(CALENDARS)
      .update(clean)
      .eq('id', id)
      .select()
      .single();
    if (error) throw error;
    return data as CalendarRow;
  }

  async remove(id: string): Promise<void> {
    await this.removeFolder(id).catch(() => undefined);
    const { error } = await this.db.from(CALENDARS).delete().eq('id', id);
    if (error) throw error;
  }

  async listDays(calendarId: string): Promise<DayRow[]> {
    const { data, error } = await this.db
      .from(DAYS)
      .select('*')
      .eq('calendar_id', calendarId)
      .order('day_number');
    if (error) throw error;
    return (data ?? []) as DayRow[];
  }

  async saveDay(input: SaveDayInput): Promise<DayRow> {
    let mediaPath: string | null = input.currentPath ?? null;
    let mediaName: string | null = null;

    if (input.currentPath) {
      const current = await this.dayRow(input.calendarId, input.day);
      mediaName = current?.media_name ?? null;
    }

    if (input.kind === 'text') {
      mediaPath = null;
      mediaName = null;
    } else if (input.file) {
      if (input.file.size > 50 * 1024 * 1024) {
        throw new Error('El archivo pesa más de 50 MB. Prueba con uno más ligero.');
      }
      const extension = this.extensionOf(input.file);
      const path = `${input.calendarId}/${input.day}/${this.randomId()}.${extension}`;
      const { error: uploadError } = await this.db.storage.from(BUCKET).upload(path, input.file, {
        contentType: input.file.type || undefined,
        cacheControl: '3600',
        upsert: false,
      });
      if (uploadError) throw uploadError;
      mediaPath = path;
      mediaName = input.file.name;
    } else if (input.removeMedia) {
      mediaPath = null;
      mediaName = null;
    }

    const { data, error } = await this.db
      .from(DAYS)
      .upsert(
        {
          calendar_id: input.calendarId,
          day_number: input.day,
          kind: input.kind,
          message: input.message.trim() || null,
          media_path: mediaPath,
          media_name: mediaName,
          song_title: input.songTitle.trim() || null,
          song_url: input.songUrl.trim() || null,
          voucher: input.voucher.trim() || null,
        },
        { onConflict: 'calendar_id,day_number' },
      )
      .select()
      .single();
    if (error) throw error;

    if (input.currentPath && input.currentPath !== mediaPath) {
      await this.deleteFiles([input.currentPath]);
    }

    return data as DayRow;
  }

  async removeDay(calendarId: string, day: number, mediaPath: string | null): Promise<void> {
    if (mediaPath) await this.deleteFiles([mediaPath]);
    const { error } = await this.db
      .from(DAYS)
      .delete()
      .eq('calendar_id', calendarId)
      .eq('day_number', day);
    if (error) throw error;
  }

  private async dayRow(calendarId: string, day: number): Promise<DayRow | null> {
    const { data, error } = await this.db
      .from(DAYS)
      .select('*')
      .eq('calendar_id', calendarId)
      .eq('day_number', day)
      .maybeSingle();
    if (error) throw error;
    return (data as DayRow | null) ?? null;
  }

  // ---------- Invitado ----------

  async getPublic(slug: string): Promise<PublicResult> {
    const { data, error } = await this.db.rpc('_navida_get_public_calendar', { p_slug: slug });
    if (error) return { ok: false, error: 'unknown' };
    const payload = data as (PublicCalendar & { error?: string }) | null;
    if (!payload) return { ok: false, error: 'unknown' };
    if (payload.error === 'not_found') return { ok: false, error: 'not_found' };
    if (payload.error === 'unpublished') return { ok: false, error: 'unpublished' };
    if (payload.error) return { ok: false, error: 'unknown' };
    return { ok: true, calendar: payload };
  }

  async openDay(slug: string, day: number): Promise<DayResult> {
    const { data, error } = await this.db.rpc('_navida_open_day', {
      p_slug: slug,
      p_day: day,
    });
    if (error) return { ok: false, error: 'unknown' };
    const payload = data as (DayContent & { error?: string }) | null;
    if (!payload) return { ok: false, error: 'unknown' };
    if (payload.error === 'locked') return { ok: false, error: 'locked' };
    if (payload.error === 'empty') return { ok: false, error: 'empty' };
    if (payload.error === 'not_found') return { ok: false, error: 'not_found' };
    if (payload.error === 'unpublished') return { ok: false, error: 'unpublished' };
    if (payload.error) return { ok: false, error: 'unknown' };
    return { ok: true, content: payload };
  }

  // ---------- Archivos ----------

  async signedUrl(path: string): Promise<string | null> {
    const { data, error } = await this.db.storage.from(BUCKET).createSignedUrl(path, 60 * 60 * 3);
    if (error) return null;
    return data?.signedUrl ?? null;
  }

  async deleteFiles(paths: string[]): Promise<void> {
    if (!paths.length) return;
    await this.db.storage.from(BUCKET).remove(paths);
  }

  private async removeFolder(calendarId: string): Promise<void> {
    const { data: root } = await this.db.storage.from(BUCKET).list(calendarId, { limit: 100 });
    if (!root?.length) return;

    const files: string[] = [];
    for (const entry of root) {
      if (entry.id === null) {
        const { data: inner } = await this.db.storage
          .from(BUCKET)
          .list(`${calendarId}/${entry.name}`, { limit: 100 });
        for (const file of inner ?? []) {
          files.push(`${calendarId}/${entry.name}/${file.name}`);
        }
      } else {
        files.push(`${calendarId}/${entry.name}`);
      }
    }
    await this.deleteFiles(files);
  }

  linkFor(slug: string): string {
    return `${window.location.origin}/c/${slug}`;
  }

  private extensionOf(file: File): string {
    const fromName = file.name.split('.').pop()?.toLowerCase() ?? '';
    if (/^[a-z0-9]{2,5}$/.test(fromName)) return fromName;
    if (file.type.startsWith('video/')) return file.type.includes('webm') ? 'webm' : 'mp4';
    if (file.type === 'image/png') return 'png';
    if (file.type === 'image/webp') return 'webp';
    if (file.type === 'image/gif') return 'gif';
    return 'jpg';
  }

  private randomId(): string {
    if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
      return crypto.randomUUID();
    }
    return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
  }
}
