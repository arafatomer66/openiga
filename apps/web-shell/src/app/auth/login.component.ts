import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from './auth.service';

@Component({
  selector: 'openiga-login',
  standalone: true,
  imports: [FormsModule],
  template: `
    <main class="login">
      <div class="card">
        <h1>OpenIGA</h1>
        <p class="subtitle">Open-source Identity Governance &amp; Administration</p>

        <form (ngSubmit)="submit()" #f="ngForm">
          <label>
            <span>Username</span>
            <input [(ngModel)]="username" name="username" autocomplete="username" required />
          </label>
          <label>
            <span>Password</span>
            <input
              [(ngModel)]="password"
              name="password"
              type="password"
              autocomplete="current-password"
              required
            />
          </label>
          @if (error()) {
            <p class="err">{{ error() }}</p>
          }
          <button type="submit" [disabled]="loading() || !f.valid">
            {{ loading() ? 'Signing in…' : 'Sign in' }}
          </button>
        </form>
      </div>
    </main>
  `,
  styles: [
    `
      .login {
        display: grid;
        place-items: center;
        min-height: 100vh;
      }
      .card {
        background: #fff;
        padding: 2rem 2.5rem;
        border-radius: 12px;
        box-shadow: 0 10px 25px rgba(0, 0, 0, 0.06);
        width: 360px;
      }
      h1 {
        margin: 0;
        font-size: 1.5rem;
      }
      .subtitle {
        color: #6b7280;
        margin-top: 4px;
        margin-bottom: 1.5rem;
      }
      label {
        display: block;
        margin-bottom: 1rem;
      }
      label span {
        display: block;
        font-size: 0.85rem;
        color: #374151;
        margin-bottom: 0.25rem;
      }
      input {
        width: 100%;
        padding: 0.6rem 0.8rem;
        border: 1px solid #d1d5db;
        border-radius: 6px;
        font-size: 1rem;
      }
      button {
        width: 100%;
        background: var(--openiga-accent);
        color: white;
        border: 0;
        padding: 0.7rem;
        border-radius: 6px;
        font-size: 1rem;
        font-weight: 500;
        cursor: pointer;
      }
      button[disabled] {
        opacity: 0.6;
        cursor: not-allowed;
      }
      .err {
        color: #dc2626;
        font-size: 0.85rem;
        margin: 0 0 0.75rem;
      }
    `,
  ],
})
export class LoginComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  username = '';
  password = '';
  loading = signal(false);
  error = signal<string | null>(null);

  async submit(): Promise<void> {
    if (this.loading()) return;
    this.loading.set(true);
    this.error.set(null);
    try {
      await this.auth.login({ username: this.username, password: this.password });
      await this.router.navigate(['/admin']);
    } catch (e) {
      this.error.set('Invalid username or password.');
    } finally {
      this.loading.set(false);
    }
  }
}
