import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { CalendarService, NewCalendar } from '../../core/calendar.service';
import { TIMEZONES } from '../../core/models';
import { SupabaseService } from '../../core/supabase.service';
import { copyText } from '../../core/time';
import { ToastService } from '../../core/toast.service';
import { Icon } from '../../ui/icon';
import { Wreath } from '../../ui/wreath';

interface CardVM {
  id: string;
  slug: string;
  title: string;
  year: number;
  published: boolean;
  filled: number;
  dayNumbers: Set<number>;
  link: string;
}

@Component({
  selector: 'app-dashboard',
  imports: [FormsModule, RouterLink, Icon, Wreath],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css',
})
export class Dashboard implements OnInit {
  private readonly supa = inject(SupabaseService);
  private readonly calendars = inject(CalendarService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  readonly name = this.supa.displayName;
  readonly initial = computed(() => this.name().trim().charAt(0).toUpperCase() || 'N');
  readonly doors = Array.from({ length: 31 }, (_, i) => i + 1);

  readonly cards = signal<CardVM[]>([]);
  readonly loading = signal(true);
  readonly showCreate = signal(false);
  readonly creating = signal(false);
  readonly deleting = signal<CardVM | null>(null);
  readonly removing = signal(false);
  readonly copied = signal('');

  readonly title = signal('Nuestro diciembre');
  readonly subtitle = signal('');
  readonly signature = signal('');
  readonly year = signal(new Date().getFullYear());
  readonly timezone = signal(this.defaultTimezone());

  readonly zones = computed(() => {
    const set = new Set<string>([...TIMEZONES]);
    set.add(this.timezone());
    return [...set];
  });

  async ngOnInit(): Promise<void> {
    await this.supa.whenReady();
    await this.load();
  }

  private async load(): Promise<void> {
    this.loading.set(true);
    try {
      const rows = await this.calendars.listMine();
      this.cards.set(
        rows.map((c) => {
          const days = c.days ?? [];
          return {
            id: c.id,
            slug: c.slug,
            title: c.title,
            year: c.year,
            published: c.published,
            filled: days.length,
            dayNumbers: new Set(days.map((d) => d.day_number)),
            link: this.calendars.linkFor(c.slug),
          };
        }),
      );
    } catch {
      this.toast.show('No pudimos cargar tus calendarios. Revisa tu conexión.', 'error');
    } finally {
      this.loading.set(false);
    }
  }

  openCreate(): void {
    this.title.set('Nuestro diciembre');
    this.subtitle.set('');
    this.signature.set(this.name());
    this.year.set(new Date().getFullYear());
    this.timezone.set(this.defaultTimezone());
    this.showCreate.set(true);
  }

  closeCreate(): void {
    if (!this.creating()) this.showCreate.set(false);
  }

  async create(): Promise<void> {
    if (this.creating()) return;

    if (this.title().trim().length < 2) {
      this.toast.show('Ponle un título a tu calendario.', 'error');
      return;
    }

    const input: NewCalendar = {
      title: this.title(),
      subtitle: this.subtitle(),
      signature: this.signature(),
      year: Number(this.year()) || new Date().getFullYear(),
      timezone: this.timezone(),
    };

    this.creating.set(true);
    try {
      const row = await this.calendars.create(input);
      this.showCreate.set(false);
      this.toast.show('Calendario creado. Ahora llena sus 31 sorpresas.', 'success');
      await this.router.navigate(['/panel', row.id]);
    } catch {
      this.toast.show('No pudimos crear el calendario. Intenta de nuevo.', 'error');
    } finally {
      this.creating.set(false);
    }
  }

  askDelete(card: CardVM): void {
    this.deleting.set(card);
  }

  async confirmDelete(): Promise<void> {
    const card = this.deleting();
    if (!card || this.removing()) return;

    this.removing.set(true);
    try {
      await this.calendars.remove(card.id);
      this.cards.update((list) => list.filter((c) => c.id !== card.id));
      this.deleting.set(null);
      this.toast.show('Calendario eliminado.', 'success');
    } catch {
      this.toast.show('No pudimos eliminarlo. Intenta de nuevo.', 'error');
    } finally {
      this.removing.set(false);
    }
  }

  async copy(card: CardVM): Promise<void> {
    const ok = await copyText(card.link);
    if (!ok) {
      this.toast.show('No pudimos copiar el link. Cópialo a mano.', 'error');
      return;
    }
    this.copied.set(card.id);
    setTimeout(() => {
      if (this.copied() === card.id) this.copied.set('');
    }, 2200);
    this.toast.show('Link copiado. Mándalo cuando esté listo.', 'success');
  }

  selectAll(event: Event): void {
    (event.target as HTMLInputElement).select();
  }

  async signOut(): Promise<void> {
    await this.supa.signOut();
    await this.router.navigateByUrl('/');
  }

  private defaultTimezone(): string {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Mexico_City';
    } catch {
      return 'America/Mexico_City';
    }
  }
}
