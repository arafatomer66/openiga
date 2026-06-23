import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import type { LoginRequest, LoginResponse, SessionUser } from '@openiga/api-contracts';
import { API_BASE } from '../api.config';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  readonly user = signal<SessionUser | null>(null);

  async login(req: LoginRequest): Promise<LoginResponse> {
    const res = await firstValueFrom(
      this.http.post<LoginResponse>(`${API_BASE}/auth/login`, req),
    );
    this.user.set(res.user);
    return res;
  }

  async logout(): Promise<void> {
    await firstValueFrom(this.http.post(`${API_BASE}/auth/logout`, {}));
    this.user.set(null);
  }

  hasRole(role: string): boolean {
    return this.user()?.roles.includes(role) ?? false;
  }
}
