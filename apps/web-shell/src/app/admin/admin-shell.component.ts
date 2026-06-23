import { Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../auth/auth.service';

@Component({
  selector: 'openiga-admin-shell',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <div class="layout">
      <nav class="sidebar">
        <div class="brand">OpenIGA</div>
        <a routerLink="dashboard" routerLinkActive="active">Dashboard</a>
        <a routerLink="people" routerLinkActive="active" class="disabled">People (phase 1)</a>
        <a routerLink="roles" routerLinkActive="active" class="disabled">Roles (phase 1)</a>
        <a routerLink="org-units" routerLinkActive="active" class="disabled">Org units (phase 1)</a>
        <button (click)="logout()" class="logout">Sign out</button>
      </nav>
      <main><router-outlet /></main>
    </div>
  `,
  styles: [
    `
      .layout {
        display: grid;
        grid-template-columns: 220px 1fr;
        min-height: 100vh;
      }
      .sidebar {
        background: #1f2937;
        color: white;
        padding: 1.25rem 1rem;
        display: flex;
        flex-direction: column;
        gap: 0.25rem;
      }
      .brand {
        font-weight: 700;
        font-size: 1.1rem;
        margin-bottom: 1.5rem;
      }
      .sidebar a {
        color: #d1d5db;
        text-decoration: none;
        padding: 0.5rem 0.75rem;
        border-radius: 6px;
      }
      .sidebar a:hover {
        background: #374151;
      }
      .sidebar a.active {
        background: #3b82f6;
        color: white;
      }
      .sidebar a.disabled {
        opacity: 0.5;
        pointer-events: none;
      }
      .logout {
        margin-top: auto;
        background: transparent;
        border: 1px solid #4b5563;
        color: #d1d5db;
        padding: 0.5rem;
        border-radius: 6px;
        cursor: pointer;
      }
      main {
        padding: 2rem;
      }
    `,
  ],
})
export class AdminShellComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  async logout(): Promise<void> {
    await this.auth.logout();
    await this.router.navigate(['/login']);
  }
}
