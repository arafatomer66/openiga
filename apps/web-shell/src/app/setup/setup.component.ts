import { Component } from '@angular/core';

@Component({
  selector: 'openiga-setup',
  standalone: true,
  template: `
    <main>
      <h1>OpenIGA setup wizard</h1>
      <p>Phase 0 placeholder. First-run setup will guide:</p>
      <ol>
        <li>Database connection check</li>
        <li>KMS key initialization</li>
        <li>Initial admin user creation</li>
        <li>Mail provider configuration</li>
      </ol>
    </main>
  `,
  styles: [
    `
      main { max-width: 640px; margin: 4rem auto; padding: 2rem; background: #fff; border-radius: 8px; }
    `,
  ],
})
export class SetupComponent {}
