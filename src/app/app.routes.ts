import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './core/guards';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'entrar' },
  {
    path: 'entrar',
    title: 'Entrar · nabidA',
    canActivate: [guestGuard],
    loadComponent: () => import('./pages/auth/auth').then((m) => m.AuthPage),
  },
  {
    path: 'panel',
    title: 'Tu calendario · nabidA',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/editor/editor').then((m) => m.Editor),
  },
  {
    path: 'c/:slug',
    title: 'Tu calendario · nabidA',
    loadComponent: () => import('./pages/guest/guest').then((m) => m.Guest),
  },
  { path: '**', redirectTo: '' },
];
