import type { Routes } from '@angular/router';
import { authGuard } from './auth/auth.guard';

export const appRoutes: Routes = [
  {
    path: 'login',
    loadComponent: () =>
      import('./auth/login.component').then((m) => m.LoginComponent),
  },
  {
    path: 'setup',
    loadComponent: () =>
      import('./setup/setup.component').then((m) => m.SetupComponent),
  },
  {
    path: 'admin',
    canActivate: [authGuard(['system.superuser', 'admin'])],
    loadChildren: () => import('./admin/admin.routes').then((m) => m.adminRoutes),
  },
  // Phase 2+: /shop, /ops, /designer, /pwd
  { path: '', pathMatch: 'full', redirectTo: 'admin' },
  { path: '**', redirectTo: 'admin' },
];
