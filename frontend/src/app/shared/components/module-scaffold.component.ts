import { Component, Input, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AuthService } from '../../core/auth/auth.service';

@Component({
  selector: 'app-module-scaffold',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="glass-surface rounded-glass p-6">
      <div class="flex items-center justify-between gap-4 flex-wrap mb-3">
        <div>
          <span class="text-xs font-medium text-ink-muted">{{ phaseLabel }}</span>
          <h2 class="text-xl font-semibold tracking-tight text-ink mt-0.5">{{ title }}</h2>
        </div>
        <span class="text-xs font-semibold px-3 py-1 rounded-full"
              [ngStyle]="auth.isAdmin()
                ? {'background': 'rgba(52,199,89,.13)', 'color': '#1d8338'}
                : {'background': 'rgba(0,122,255,.11)', 'color': '#007AFF'}">
          {{ auth.isAdmin() ? 'Admin Full Access' : 'Staff Read-Only Access' }}
        </span>
      </div>
      <p class="text-sm text-ink-muted">{{ description }}</p>
    </div>
  `
})
export class ModuleScaffoldComponent {
  readonly auth = inject(AuthService);
  @Input({ required: true }) title = '';
  @Input({ required: true }) phaseLabel = '';
  @Input({ required: true }) description = '';
}