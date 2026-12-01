import {
  Component,
  computed,
  HostListener,
  inject,
  input,
  OnDestroy,
  OnInit,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Title } from '@angular/platform-browser';
import { CalendarService } from '../../core/calendar.service';
import { CalendarRow, DayKind, DayRow, TIMEZONES } from '../../core/models';
import { SupabaseService } from '../../core/supabase.service';
import { copyText, decemberDate, pad2 } from '../../core/time';
import { ToastService } from '../../core/toast.service';
import { Icon, IconName } from '../../ui/icon';

@Component({
  selector: 'app-editor',
  imports: [FormsModule, Icon],
  templateUrl: './editor.html',
  styleUrl: './editor.css',
})
export class Editor implements OnInit, OnDestroy {
  private readonly supa = inject(SupabaseService);
  private readonly calendars = inject(CalendarService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly titleSvc = inject(Title);

  readonly id = input<string>('');
  /** ?dia=12 abre directo ese día. */
  readonly dia = input<string>('');

  readonly calendar = signal<CalendarRow | null>(null);
  readonly days = signal<Map<number, DayRow>>(new Map());
  readonly loading = signal(true);
  readonly notFound = signal(false);
  readonly tab = signal<'days' | 'settings'>('days');

  readonly savingSettings = signal(false);
  readonly publishing = signal(false);
  readonly copied = signal(false);
  readonly confirmDeleteCalendar = signal(false);

  readonly sTitle = signal('');
  readonly sSubtitle = signal('');
  readonly sSignature = signal('');
  readonly sYear = signal(new Date().getFullYear());
  readonly sTimezone = signal('America/Mexico_City');

  readonly openDay = signal<number | null>(null);
  readonly kind = signal<DayKind>('text');
  readonly message = signal('');
  readonly songTitle = signal('');
  readonly songUrl = signal('');
  readonly voucher = signal('');
  readonly file = signal<File | null>(null);
  readonly filePreview = signal<string | null>(null);
  readonly existingUrl = signal<string | null>(null);
  readonly originalKind = signal<DayKind>('text');
  readonly removeMedia = signal(false);
  readonly savingDay = signal(false);
  readonly loadingMedia = signal(false);
  readonly confirmRemove = signal(false);

  readonly regularDays = Array.from({ length: 24 }, (_, i) => i + 1);
  readonly giftDays = Array.from({ length: 7 }, (_, i) => i + 25);
  readonly daysList = [...this.regularDays, ...this.giftDays];
  readonly totalDays = this.daysList.length;
  readonly pad = pad2;
  readonly decemberDate = decemberDate;

  readonly zones = computed(() => {
    const set = new Set<string>([...TIMEZONES]);
    set.add(this.sTimezone());
    return [...set];
  });

  readonly readyCount = computed(
    () =>
      [...this.days().values()].filter(
        (d) => !!d.message?.trim() || !!d.media_path || !!d.song_url || !!d.voucher?.trim(),
      ).length,
  );

  readonly shareLink = computed(() => {
    const cal = this.calendar();
    return cal ? this.calendars.linkFor(cal.slug) : '';
  });

  readonly todayDay = computed(() => {
    const cal = this.calendar();
    if (!cal) return 0;
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: cal.timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date());
    const part = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
    const y = part('year');
    const m = part('month');
    const d = part('day');
    return y === cal.year && m === 12 ? d : 0;
  });

  readonly hasMedia = computed(() => {
    if (this.filePreview()) return true;
    if (this.removeMedia()) return false;
    return !!this.existingUrl() && this.originalKind() === this.kind();
  });

  readonly mediaSrc = computed(
    () => this.filePreview() ?? (this.hasMedia() ? this.existingUrl() : null),
  );

  private mediaRequest = 0;

  async ngOnInit(): Promise<void> {
    await this.supa.whenReady();
    await this.loadEditor();
  }

  async retry(): Promise<void> {
    if (this.loading()) return;
    await this.loadEditor();
  }

  private async loadEditor(): Promise<void> {
    this.loading.set(true);
    this.notFound.set(false);

    try {
      const cal = await this.ensureCalendar();
      this.calendar.set(cal);
      this.hydrateSettings(cal);
      this.titleSvc.setTitle(`${cal.title} · Navida`);

      const days = await this.calendars.listDays(cal.id);
      this.days.set(new Map<number, DayRow>(days.map((d) => [d.day_number, d])));

      const initialDay = Number(this.dia());
      if (initialDay >= 1 && initialDay <= this.totalDays) this.openEditor(initialDay);
    } catch {
      this.notFound.set(true);
      this.toast.show('No pudimos abrir tu calendario.', 'error');
    } finally {
      this.loading.set(false);
    }
  }

  private async ensureCalendar(): Promise<CalendarRow> {
    const explicitId = this.id();
    if (explicitId) {
      const cal = await this.calendars.getMine(explicitId);
      if (!cal) throw new Error('No encontramos el calendario.');
      return cal;
    }

    const mine = await this.calendars.listMine();
    if (mine.length) return mine[0];

    const created = await this.calendars.create({
      title: 'Nuestro diciembre',
      subtitle: '',
      signature: this.supa.displayName(),
      year: new Date().getFullYear(),
      timezone: this.defaultTimezone(),
    });
    this.toast.show('Te creamos tu calendario. Ya puedes llenar sus 31 sorpresas.', 'success');
    return created;
  }

  private defaultTimezone(): string {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Mexico_City';
    } catch {
      return 'America/Mexico_City';
    }
  }

  ngOnDestroy(): void {
    this.revokePreview();
    this.mediaRequest++;
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.openDay() !== null) this.closeEditor();
  }

  // ---------- ajustes ----------

  async saveSettings(): Promise<void> {
    const cal = this.calendar();
    if (!cal || this.savingSettings()) return;

    if (this.sTitle().trim().length < 2) {
      this.toast.show('Ponle un título al calendario.', 'error');
      return;
    }

    const year = Number(this.sYear());
    if (!Number.isFinite(year) || year < 2024 || year > 2100) {
      this.toast.show('El año debe estar entre 2024 y 2100.', 'error');
      return;
    }

    this.savingSettings.set(true);
    try {
      const updated = await this.calendars.update(cal.id, {
        title: this.sTitle(),
        subtitle: this.sSubtitle(),
        signature: this.sSignature(),
        year,
        timezone: this.sTimezone(),
      });
      this.calendar.set(updated);
      this.hydrateSettings(updated);
      this.titleSvc.setTitle(`${updated.title} · Navida`);
      this.toast.show('Ajustes guardados.', 'success');
    } catch {
      this.toast.show('No pudimos guardar los ajustes.', 'error');
    } finally {
      this.savingSettings.set(false);
    }
  }

  async togglePublish(): Promise<void> {
    const cal = this.calendar();
    if (!cal || this.publishing()) return;

    const next = !cal.published;
    this.publishing.set(true);
    try {
      const updated = await this.calendars.update(cal.id, { published: next });
      this.calendar.set(updated);
      this.toast.show(
        next
          ? 'Link activo. Ya pueden entrar a abrir sus sorpresas.'
          : 'Link en pausa. Nadie puede entrar por ahora.',
        'success',
      );
    } catch {
      this.toast.show('No pudimos cambiar la publicación.', 'error');
    } finally {
      this.publishing.set(false);
    }
  }

  async deleteCalendar(): Promise<void> {
    const cal = this.calendar();
    if (!cal) return;

    if (!this.confirmDeleteCalendar()) {
      this.confirmDeleteCalendar.set(true);
      return;
    }

    try {
      await this.calendars.remove(cal.id);
      await this.supa.signOut();
      this.toast.show('Calendario eliminado. Vuelve a entrar para empezar otro.', 'success');
      await this.router.navigateByUrl('/entrar');
    } catch {
      this.toast.show('No pudimos eliminarlo. Intenta de nuevo.', 'error');
      this.confirmDeleteCalendar.set(false);
    }
  }

  async signOut(): Promise<void> {
    await this.supa.signOut();
    await this.router.navigateByUrl('/entrar');
  }

  // ---------- compartir ----------

  async copyLink(): Promise<void> {
    const ok = await copyText(this.shareLink());
    if (!ok) {
      this.toast.show('No pudimos copiar el link.', 'error');
      return;
    }
    this.copied.set(true);
    setTimeout(() => this.copied.set(false), 2200);
    this.toast.show('Link copiado.', 'success');
  }

  shareWhatsApp(): void {
    const cal = this.calendar();
    if (!cal) return;
    const text = `Te hice un calendario de adviento 🎄 Se llama “${cal.title}”. Ábrelo aquí: ${this.shareLink()}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
  }

  openGuest(): void {
    window.open(this.shareLink(), '_blank', 'noopener');
  }

  selectAll(event: Event): void {
    (event.target as HTMLInputElement).select();
  }

  // ---------- días ----------

  openEditor(day: number): void {
    const existing = this.days().get(day) ?? null;
    this.resetDraft();

    this.openDay.set(day);
    this.originalKind.set(existing?.kind ?? 'text');
    this.kind.set(existing?.kind ?? 'text');
    this.message.set(existing?.message ?? '');
    this.songTitle.set(existing?.song_title ?? '');
    this.songUrl.set(existing?.song_url ?? '');
    this.voucher.set(existing?.voucher ?? '');
    this.confirmRemove.set(false);

    if (existing?.media_path) {
      void this.loadExistingMedia(existing.media_path, day);
    }
  }

  closeEditor(): void {
    if (this.savingDay()) return;
    this.mediaRequest++;
    this.openDay.set(null);
    this.resetDraft();
  }

  setKind(kind: DayKind): void {
    if (this.kind() === kind) return;

    // Si venía un archivo recién elegido, no lo arrastramos a otro tipo.
    this.clearFilePreview();
    this.kind.set(kind);
    this.confirmRemove.set(false);
    this.removeMedia.set(kind === 'text');
  }

  onFile(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;
    input.value = '';
    if (file) this.acceptFile(file);
  }

  onDrop(event: DragEvent): void {
    event.preventDefault();
    const file = event.dataTransfer?.files?.[0];
    if (file) this.acceptFile(file);
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault();
  }

  removeExisting(): void {
    this.clearFilePreview();
    this.removeMedia.set(true);
  }

  async saveDay(): Promise<void> {
    const cal = this.calendar();
    const day = this.openDay();
    if (!cal || !day || this.savingDay()) return;

    const songTitle = this.songTitle().trim();
    const songUrl = this.songUrl().trim();
    if (day >= 25 && songTitle && !songUrl) {
      this.toast.show('Agrega el enlace de la canción o borra su título.', 'error');
      return;
    }
    if (day >= 25 && songUrl) {
      try {
        if (new URL(songUrl).protocol !== 'https:') throw new Error('insecure-url');
      } catch {
        this.toast.show(
          'El enlace de la canción debe ser una URL válida que empiece con https://.',
          'error',
        );
        return;
      }
    }

    const hasGiftExtra = day >= 25 && (!!songUrl || !!this.voucher().trim());
    let kind = this.kind();
    if (kind !== 'text' && !this.hasMedia() && !this.file()) {
      if (hasGiftExtra) {
        kind = 'text';
      } else {
        this.toast.show(
          kind === 'photo' ? 'Sube la foto de este día.' : 'Sube el video de este día.',
          'error',
        );
        return;
      }
    }
    if (kind === 'text' && !this.message().trim() && !hasGiftExtra) {
      this.toast.show('Escribe la frase de este día.', 'error');
      return;
    }

    this.savingDay.set(true);
    try {
      const saved = await this.calendars.saveDay({
        calendarId: cal.id,
        day,
        kind,
        message: this.message(),
        songTitle: day >= 25 ? songTitle : '',
        songUrl: day >= 25 ? songUrl : '',
        voucher: day >= 25 ? this.voucher() : '',
        file: this.file(),
        removeMedia: this.removeMedia(),
        currentPath: this.days().get(day)?.media_path ?? null,
      });

      this.days.update((map) => {
        const next = new Map(map);
        next.set(day, saved);
        return next;
      });

      this.toast.show(`Día ${day} guardado.`, 'success');
      this.savingDay.set(false);
      this.closeEditor();
    } catch (error) {
      this.toast.show(this.friendlyError(error), 'error');
    } finally {
      this.savingDay.set(false);
    }
  }

  async removeDay(): Promise<void> {
    const cal = this.calendar();
    const day = this.openDay();
    if (!cal || !day) return;

    if (!this.confirmRemove()) {
      this.confirmRemove.set(true);
      return;
    }

    this.savingDay.set(true);
    try {
      await this.calendars.removeDay(cal.id, day, this.days().get(day)?.media_path ?? null);
      this.days.update((map) => {
        const next = new Map(map);
        next.delete(day);
        return next;
      });
      this.toast.show(`Día ${day} vaciado.`, 'success');
      this.savingDay.set(false);
      this.closeEditor();
    } catch {
      this.toast.show('No pudimos borrar este día.', 'error');
    } finally {
      this.savingDay.set(false);
    }
  }

  dayOf(day: number): DayRow | null {
    return this.days().get(day) ?? null;
  }

  isFilled(day: number): boolean {
    const row = this.dayOf(day);
    return (
      !!row &&
      (!!row.message?.trim() || !!row.media_path || !!row.song_url || !!row.voucher?.trim())
    );
  }

  snippet(day: number): string {
    const row = this.dayOf(day);
    if (!row) return 'Todavía vacío';
    if (row.message?.trim()) return row.message.trim();
    if (row.kind === 'photo') return 'Foto sin pie de texto';
    if (row.kind === 'video') return 'Video sin pie de texto';
    if (row.song_title) return `Canción: ${row.song_title}`;
    if (row.song_url) return 'Canción agregada';
    if (row.voucher?.trim()) return 'Vale sorpresa';
    return 'Todavía vacío';
  }

  kindIcon(day: number): IconName {
    const row = this.dayOf(day);
    if (!row) return 'plus';
    if (day >= 25) return 'gift';
    if (row.kind === 'photo') return 'image';
    if (row.kind === 'video') return 'video';
    return 'quote';
  }

  // ---------- internos ----------

  private async loadExistingMedia(path: string, day: number): Promise<void> {
    const request = ++this.mediaRequest;
    this.loadingMedia.set(true);
    const url = await this.calendars.signedUrl(path);
    if (request !== this.mediaRequest || this.openDay() !== day) return;
    this.loadingMedia.set(false);
    if (url) {
      this.existingUrl.set(url);
    } else {
      this.toast.show('No pudimos cargar el archivo de este día.', 'error');
    }
  }

  private acceptFile(file: File): void {
    const kind = this.kind();
    if (kind === 'text') return;

    if (file.size > 50 * 1024 * 1024) {
      this.toast.show('El archivo pesa más de 50 MB. Usa uno más ligero.', 'error');
      return;
    }

    const valid =
      kind === 'video' ? file.type.startsWith('video/') : file.type.startsWith('image/');
    if (!valid) {
      this.toast.show(
        kind === 'video' ? 'Ese archivo no es un video.' : 'Ese archivo no es una imagen.',
        'error',
      );
      return;
    }

    this.revokePreview();
    this.file.set(file);
    this.filePreview.set(URL.createObjectURL(file));
    this.removeMedia.set(false);
  }

  private resetDraft(): void {
    this.revokePreview();
    this.message.set('');
    this.songTitle.set('');
    this.songUrl.set('');
    this.voucher.set('');
    this.file.set(null);
    this.existingUrl.set(null);
    this.originalKind.set('text');
    this.removeMedia.set(false);
    this.loadingMedia.set(false);
    this.confirmRemove.set(false);
  }

  private revokePreview(): void {
    const url = this.filePreview();
    if (url) URL.revokeObjectURL(url);
    this.filePreview.set(null);
  }

  private clearFilePreview(): void {
    this.revokePreview();
    this.file.set(null);
  }

  private hydrateSettings(cal: CalendarRow): void {
    this.sTitle.set(cal.title);
    this.sSubtitle.set(cal.subtitle ?? '');
    this.sSignature.set(cal.signature ?? '');
    this.sYear.set(cal.year);
    this.sTimezone.set(cal.timezone);
  }

  private friendlyError(error: unknown): string {
    const message = (error instanceof Error ? error.message : String(error)).toLowerCase();
    if (message.includes('bucket')) return 'Falta crear el bucket _navida-media en Supabase.';
    if (message.includes('row-level security') || message.includes('permission')) {
      return 'Tu sesión no tiene permiso para guardar esto. Vuelve a entrar.';
    }
    if (
      message.includes('payload') ||
      message.includes('too large') ||
      message.includes('maximum')
    ) {
      return 'El archivo es muy grande. Usa uno de menos de 50 MB.';
    }
    return 'No pudimos guardar. Revisa tu conexión e intenta de nuevo.';
  }
}
