import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { LucideLock, LucideMail, LucideArrowRight, LucideCircleAlert } from '@lucide/angular';
import { AuthService } from '../../core/auth/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, LucideLock, LucideMail, LucideArrowRight, LucideCircleAlert],
  template: `
    <div class="min-h-screen flex items-center justify-center p-4">
      <div class="glass-surface rounded-glass-lg w-full max-w-[430px] p-8">
        <div class="flex items-center gap-3.5 mb-7">
          <div class="w-11 h-11 rounded-[14px] flex items-center justify-center text-apple-blue font-bold text-base shadow-glass-sm"
               style="background: linear-gradient(145deg, rgba(255,255,255,.98), rgba(224,237,255,.9)); box-shadow: 0 6px 18px rgba(0,122,255,.15), inset 0 1px 0 #fff, inset 0 0 0 1px rgba(0,122,255,.2)">
            AR
          </div>
          <div>
            <h1 class="text-[22px] font-semibold tracking-tight text-ink leading-tight">AR Developers</h1>
            <p class="text-xs text-ink-muted">Construction Finance & Project Portfolio</p>
          </div>
        </div>

        @if (errorMessage()) {
          <div class="mb-4 flex items-center gap-2 rounded-[14px] px-3.5 py-2.5 text-xs font-medium text-apple-red"
               style="background: rgba(255, 59, 48, 0.11)">
            <svg lucideCircleAlert class="w-4 h-4 shrink-0"></svg>
            <span>{{ errorMessage() }}</span>
          </div>
        }

        <form [formGroup]="form" (ngSubmit)="submit()" class="space-y-4">
          <div>
            <label class="block text-xs font-medium text-ink-soft mb-1.5">Email address</label>
            <div class="relative">
              <svg lucideMail class="w-4 h-4 text-ink-subtle pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2"></svg>
              <input type="email" formControlName="email" class="glass-input !pl-10" placeholder="admin@ardevelopers.local" autocomplete="email">
            </div>
          </div>

          <div>
            <label class="block text-xs font-medium text-ink-soft mb-1.5">Password</label>
            <div class="relative">
              <svg lucideLock class="w-4 h-4 text-ink-subtle pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2"></svg>
              <input type="password" formControlName="password" class="glass-input !pl-10" placeholder="••••••••••••" autocomplete="current-password">
            </div>
          </div>

          <button type="submit" [disabled]="form.invalid || submitting()" class="pill-btn-primary w-full justify-center py-2.5 mt-2">
            <span>{{ submitting() ? 'Signing in…' : 'Sign in to workspace' }}</span>
            <svg lucideArrowRight class="w-4 h-4"></svg>
          </button>
        </form>
      </div>
    </div>
  `
})
export class LoginComponent {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly submitting = signal(false);
  readonly errorMessage = signal<string | null>(null);

  readonly form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required]]
  });

  submit(): void {
    if (this.form.invalid || this.submitting()) return;
    this.submitting.set(true);
    this.errorMessage.set(null);

    const { email, password } = this.form.getRawValue();
    this.auth.login(email, password).subscribe({
      next: () => {
        this.submitting.set(false);
        void this.router.navigate(['/portfolio']);
      },
      error: (err) => {
        this.submitting.set(false);
        this.errorMessage.set(err?.error?.error?.message || 'Unable to sign in. Please verify your credentials.');
      }
    });
  }
}