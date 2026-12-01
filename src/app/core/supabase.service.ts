import { computed, Injectable, signal } from '@angular/core';
import { createClient, Session, SupabaseClient } from '@supabase/supabase-js';
import { environment, isSupabaseConfigured } from '../../environments/environment';

@Injectable({ providedIn: 'root' })
export class SupabaseService {
  readonly configured = isSupabaseConfigured;

  readonly client: SupabaseClient = createClient(
    isSupabaseConfigured ? environment.supabaseUrl : 'https://placeholder.supabase.co',
    isSupabaseConfigured ? environment.supabaseAnonKey : 'sb_publishable_1tosci749QdC3wBQJMgGJA_KjZV93-D',
    {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    },
  );

  private readonly _session = signal<Session | null>(null);
  private readonly _ready = signal(false);

  readonly session = this._session.asReadonly();
  readonly ready = this._ready.asReadonly();
  readonly user = computed(() => this._session()?.user ?? null);
  readonly displayName = computed(() => {
    const u = this.user();
    if (!u) return '';
    const meta = (u.user_metadata ?? {}) as Record<string, unknown>;
    const name = typeof meta['display_name'] === 'string' ? meta['display_name'].trim() : '';
    return name || (u.email ?? '').split('@')[0] || 'invitado';
  });

  constructor() {
    if (!isSupabaseConfigured) {
      this._ready.set(true);
      return;
    }

    void this.client.auth.getSession().then(({ data }) => {
      this._session.set(data.session);
      this._ready.set(true);
    });

    this.client.auth.onAuthStateChange((_event, session) => {
      this._session.set(session);
      this._ready.set(true);
    });
  }

  /** Garantiza que la sesión guardada ya se restauró antes de llamar RPCs. */
  async whenReady(): Promise<void> {
    if (this._ready()) return;
    const { data } = await this.client.auth.getSession();
    this._session.set(data.session);
    this._ready.set(true);
  }

  signIn(email: string, password: string) {
    return this.client.auth.signInWithPassword({ email, password });
  }

  signUp(email: string, password: string, displayName: string) {
    return this.client.auth.signUp({
      email,
      password,
      options: {
        data: { display_name: displayName.trim() },
        emailRedirectTo: `${window.location.origin}/entrar`,
      },
    });
  }

  signOut() {
    return this.client.auth.signOut();
  }
}
