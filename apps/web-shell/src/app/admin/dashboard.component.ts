import { Component, OnInit, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { API_BASE } from '../api.config';

interface ObjectTypeRow {
  id: string;
  name: string;
  tableName: string;
  description: string | null;
}

@Component({
  selector: 'openiga-dashboard',
  standalone: true,
  template: `
    <h1>Dashboard</h1>
    <p class="hint">
      Phase 0 smoke view — lists registered metamodel object types from the API.
    </p>

    @if (loading()) {
      <p>Loading…</p>
    } @else if (error()) {
      <p class="err">{{ error() }}</p>
    } @else {
      <table>
        <thead>
          <tr>
            <th>Name</th>
            <th>Table</th>
            <th>Description</th>
          </tr>
        </thead>
        <tbody>
          @for (t of types(); track t.id) {
            <tr>
              <td>{{ t.name }}</td>
              <td><code>{{ t.tableName }}</code></td>
              <td>{{ t.description || '—' }}</td>
            </tr>
          } @empty {
            <tr><td colspan="3">No object types registered yet. Run <code>pnpm seed</code>.</td></tr>
          }
        </tbody>
      </table>
    }
  `,
  styles: [
    `
      h1 { margin-top: 0; }
      .hint { color: #6b7280; }
      .err { color: #dc2626; }
      table { width: 100%; border-collapse: collapse; margin-top: 1rem; }
      th, td { text-align: left; padding: 0.5rem 0.75rem; border-bottom: 1px solid #e5e7eb; }
      th { font-weight: 600; color: #374151; background: #f9fafb; }
      code { background: #f3f4f6; padding: 1px 4px; border-radius: 3px; }
    `,
  ],
})
export class DashboardComponent implements OnInit {
  private readonly http = inject(HttpClient);
  loading = signal(true);
  error = signal<string | null>(null);
  types = signal<ObjectTypeRow[]>([]);

  async ngOnInit(): Promise<void> {
    try {
      const rows = await firstValueFrom(
        this.http.get<ObjectTypeRow[]>(`${API_BASE}/metamodel/object-types`),
      );
      this.types.set(rows);
    } catch (e) {
      this.error.set('Failed to load object types from the API.');
    } finally {
      this.loading.set(false);
    }
  }
}
