import { inject } from '@angular/core';
import { Router, type CanActivateFn } from '@angular/router';
import { AuthService } from './auth.service';

export function authGuard(anyOfRoles: string[]): CanActivateFn {
  return () => {
    const auth = inject(AuthService);
    const router = inject(Router);
    const u = auth.user();
    if (!u) {
      router.navigate(['/login']);
      return false;
    }
    if (anyOfRoles.length === 0) return true;
    const ok = anyOfRoles.some((r) => u.roles.includes(r));
    if (!ok) router.navigate(['/login']);
    return ok;
  };
}
