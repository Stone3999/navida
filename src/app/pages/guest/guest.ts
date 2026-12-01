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
import { RouterLink } from '@angular/router';
import { CalendarService } from '../../core/calendar.service';
import { DayContent, PublicCalendar, PublicDay } from '../../core/models';
import { SupabaseService } from '../../core/supabase.service';
import { copyText, countdownText, dateLong, dateShort, decemberDate, pad2 } from '../../core/time';
import { ToastService } from '../../core/toast.service';
import { Icon } from '../../ui/icon';
import { Lights } from '../../ui/lights';
import { Snow } from '../../ui/snow';
import { Wreath } from '../../ui/wreath';

@Component({
  selector: 'app-guest',
  imports: [RouterLink, Icon, Snow, Lights, Wreath],
  templateUrl: './guest.html',
  styleUrl: './guest.css',
})
export class Guest implements OnInit, OnDestroy {
  private readonly supa = inject(SupabaseService);
  private readonly calendars = inject(CalendarService);
  private readonly toast = inject(ToastService);

  readonly slug = input.required<string>();
  /** ?dia=12 abre directo esa puerta (si ya se puede). */
  readonly dia = input<string>('');

  readonly state = signal<'loading' | 'error' | 'ready'>('loading');
  readonly errorKind = signal<'not_found' | 'unpublished' | 'unknown'>('unknown');
  readonly calendar = signal<PublicCalendar | null>(null);
  readonly now = signal(Date.now());

  readonly modalOpen = signal(false);
  readonly selected = signal<number | null>(null);
  readonly content = signal<DayContent | null>(null);
  readonly mediaUrl = signal<string | null>(null);
  readonly mediaFailed = signal(false);
  readonly modalLoading = signal(false);
  readonly modalError = signal<'locked' | 'empty' | 'not_found' | 'unpublished' | 'unknown' | null>(
    null,
  );
  readonly seen = signal<Set<number>>(new Set());
  readonly shaking = signal<number | null>(null);
  readonly openingGift = signal<number | null>(null);

  readonly pad = pad2;
  readonly regularDays = computed(() => this.calendar()?.days.filter((day) => day.day <= 24) ?? []);
  readonly giftDays = computed(() => this.calendar()?.days.filter((day) => day.day >= 25) ?? []);

  private offset = 0;
  private timer = 0;
  private shakeTimer = 0;
  private giftTimer = 0;

  readonly countdown = computed(() => {
    const cal = this.calendar();
    if (!cal) return '';
    return countdownText(cal.days, this.now() + this.offset, cal.timezone);
  });

  readonly todayDoor = computed(() => {
    const cal = this.calendar();
    if (!cal) return 0;
    return cal.days.filter((d) => d.unlocked).reduce((max, d) => Math.max(max, d.day), 0);
  });

  readonly selectedDate = computed(() => {
    const cal = this.calendar();
    const day = this.selected();
    return cal && day ? decemberDate(cal.year, day) : '';
  });

  readonly ownerEditLink = computed(() => {
    const cal = this.calendar();
    const day = this.selected();
    return cal && day ? `/panel?dia=${day}` : '/panel';
  });

  async ngOnInit(): Promise<void> {
    await this.supa.whenReady();

    try {
      const result = await this.calendars.getPublic(this.slug());
      if (!result.ok) {
        this.errorKind.set(result.error);
        this.state.set('error');
        return;
      }

      const cal = result.calendar;
      this.calendar.set(cal);
      this.offset = new Date(cal.server_now).getTime() - Date.now();
      this.now.set(Date.now() + this.offset);
      this.loadSeen();
      this.state.set('ready');

      this.timer = window.setInterval(() => this.now.set(Date.now() + this.offset), 20000);

      const requested = Number(this.dia());
      if (requested >= 1 && requested <= 31) {
        const door = cal.days.find((d) => d.day === requested);
        if (door) this.openDoor(door);
      }
    } catch {
      this.errorKind.set('unknown');
      this.state.set('error');
    }
  }

  ngOnDestroy(): void {
    clearInterval(this.timer);
    clearTimeout(this.shakeTimer);
    clearTimeout(this.giftTimer);
    document.body.style.overflow = '';
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.modalOpen()) this.closeModal();
    if (this.openingGift() !== null) {
      clearTimeout(this.giftTimer);
      this.openingGift.set(null);
    }
  }

  doorDate(door: PublicDay): string {
    const cal = this.calendar();
    return cal ? dateShort(door.unlock_at, cal.timezone) : '';
  }

  isSeen(day: number): boolean {
    return this.seen().has(day);
  }

  openDoor(door: PublicDay): void {
    const cal = this.calendar();
    if (!cal) return;

    if (!door.unlocked) {
      this.shake(door.day);
      this.toast.show(
        `Esta sorpresa se abre el ${dateLong(door.unlock_at, cal.timezone)}.`,
        'info',
      );
      return;
    }

    if (this.openingGift() === door.day) return;
    if (this.openingGift() !== null) {
      clearTimeout(this.giftTimer);
      this.openingGift.set(null);
    }

    if (door.day >= 25) {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        this.showDoor(door.day);
        return;
      }
      this.openingGift.set(door.day);
      this.giftTimer = window.setTimeout(() => {
        this.openingGift.set(null);
        this.showDoor(door.day);
      }, 620);
      return;
    }

    this.showDoor(door.day);
  }

  private showDoor(day: number): void {
    this.selected.set(day);
    this.modalOpen.set(true);
    this.content.set(null);
    this.mediaUrl.set(null);
    this.mediaFailed.set(false);
    this.modalError.set(null);
    this.modalLoading.set(true);
    this.markSeen(day);
    document.body.style.overflow = 'hidden';

    void this.loadDoor(day);
  }

  private async loadDoor(day: number): Promise<void> {
    try {
      const result = await this.calendars.openDay(this.slug(), day);
      if (!result.ok) {
        this.modalError.set(result.error);
        return;
      }

      const content = result.content;
      if (content.media_path) {
        const url = await this.calendars.signedUrl(content.media_path);
        if (url) {
          this.mediaUrl.set(url);
        } else {
          this.mediaFailed.set(true);
        }
      }
      this.content.set(content);
    } catch {
      this.modalError.set('unknown');
    } finally {
      this.modalLoading.set(false);
    }
  }

  closeModal(): void {
    this.modalOpen.set(false);
    this.selected.set(null);
    this.content.set(null);
    this.mediaUrl.set(null);
    this.mediaFailed.set(false);
    this.modalError.set(null);
    document.body.style.overflow = '';
  }

  async share(): Promise<void> {
    const cal = this.calendar();
    if (!cal) return;
    const url = `${window.location.origin}/c/${cal.slug}`;
    const data = {
      title: cal.title,
      text: `Te hice un calendario de adviento 🎄 ${cal.title}`,
      url,
    };

    if (typeof navigator.share === 'function') {
      try {
        await navigator.share(data);
        return;
      } catch {
        // El usuario canceló: no hacemos nada.
        return;
      }
    }

    const ok = await copyText(url);
    this.toast.show(ok ? 'Link copiado.' : 'No pudimos copiar el link.', ok ? 'success' : 'error');
  }

  private markSeen(day: number): void {
    const next = new Set(this.seen());
    next.add(day);
    this.seen.set(next);
    try {
      localStorage.setItem(`navida:seen:${this.slug()}`, JSON.stringify([...next]));
    } catch {
      // Sin almacenamiento: no pasa nada.
    }
  }

  private loadSeen(): void {
    try {
      const raw = localStorage.getItem(`navida:seen:${this.slug()}`);
      const days = raw ? (JSON.parse(raw) as unknown) : [];
      if (Array.isArray(days)) {
        this.seen.set(new Set(days.filter((d): d is number => typeof d === 'number')));
      }
    } catch {
      this.seen.set(new Set());
    }
  }

  private shake(day: number): void {
    clearTimeout(this.shakeTimer);
    this.shaking.set(day);
    this.shakeTimer = window.setTimeout(() => this.shaking.set(null), 560);
  }
}
