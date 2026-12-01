import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { SupabaseService } from './supabase.service';

export const authGuard: CanActivateFn = async () => {
  const supa = inject(SupabaseService);
  const router = inject(Router);

  if (!supa.configured) return router.createUrlTree(['/']);

  const { data } = await supa.client.auth.getSession();
  return data.session ? true : router.createUrlTree(['/entrar']);
};

export const guestGuard: CanActivateFn = async () => {
  const supa = inject(SupabaseService);
  const router = inject(Router);

  if (!supa.configured) return true;

  const { data } = await supa.client.auth.getSession();
  return data.session ? router.createUrlTree(['/panel']) : true;
};
