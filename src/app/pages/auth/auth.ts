import { Component, inject, input, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { SupabaseService } from '../../core/supabase.service';
import { Icon } from '../../ui/icon';

@Component({
  selector: 'app-auth',
  imports: [FormsModule, Icon],
  templateUrl: './auth.html',
  styleUrl: './auth.css',
})
export class AuthPage implements OnInit {
  private readonly supa = inject(SupabaseService);
  private readonly router = inject(Router);

  /** ?modo=registro abre directo el formulario de creación. */
  readonly modo = input<string>('');

  readonly mode = signal<'login' | 'register'>('login');
  readonly name = signal('');
  readonly email = signal('');
  readonly password = signal('');
  readonly showPassword = signal(false);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly notice = signal('');

  ngOnInit(): void {
    if (this.modo() === 'registro') this.mode.set('register');
  }

  toggle(): void {
    this.mode.update((m) => (m === 'login' ? 'register' : 'login'));
    this.error.set('');
    this.notice.set('');
  }

  async submit(): Promise<void> {
    if (this.busy()) return;

    const email = this.email().trim().toLowerCase();
    const password = this.password();
    const name = this.name().trim();

    this.error.set('');
    this.notice.set('');

    if (!email || !email.includes('@')) {
      this.error.set('Escribe un correo válido.');
      return;
    }
    if (password.length < 6) {
      this.error.set('La contraseña necesita al menos 6 caracteres.');
      return;
    }
    if (this.mode() === 'register' && name.length < 2) {
      this.error.set('Escribe tu nombre.');
      return;
    }

    this.busy.set(true);
    try {
      if (this.mode() === 'login') {
        const { error } = await this.supa.signIn(email, password);
        if (error) {
          this.error.set(this.translate(error.message));
          return;
        }
        await this.router.navigateByUrl('/panel');
      } else {
        const { data, error } = await this.supa.signUp(email, password, name);
        if (error) {
          this.error.set(this.translate(error.message));
          return;
        }
        if (data.session) {
          await this.router.navigateByUrl('/panel');
        } else {
          this.notice.set(
            'Cuenta creada. Te mandamos un correo para confirmarla; ábrelo y luego inicia sesión.',
          );
          this.mode.set('login');
        }
      }
    } finally {
      this.busy.set(false);
    }
  }

  private translate(message: string): string {
    const m = message.toLowerCase();
    if (m.includes('invalid login')) return 'Correo o contraseña incorrectos.';
    if (m.includes('email not confirmed')) return 'Primero confirma tu correo (revisa tu bandeja).';
    if (m.includes('already registered') || m.includes('already exists')) {
      return 'Ese correo ya tiene cuenta. Mejor inicia sesión.';
    }
    if (m.includes('password should be at least')) {
      return 'La contraseña necesita al menos 6 caracteres.';
    }
    if (m.includes('unable to validate email')) return 'Ese correo no parece válido.';
    if (m.includes('rate limit') || m.includes('too many')) {
      return 'Demasiados intentos. Espera un momento e inténtalo otra vez.';
    }
    if (m.includes('signups not allowed')) return 'Los registros están desactivados en el proyecto.';
    return 'Algo salió mal. Intenta de nuevo.';
  }
}
