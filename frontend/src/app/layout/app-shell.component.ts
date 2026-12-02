import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import {
  LucideLayoutDashboard,
  LucideArrowUpRight,
  LucidePhoneCall,
  LucideChartBar,
  LucideUsers,
  LucidePackage,
  LucideFolderOpen,
  LucideSettings,
  LucideLogOut,
  LucideMenu,
  LucideX,
  LucideShieldCheck,
  LucideArrowLeftRight,
} from '@lucide/angular';
import { AuthService } from '../core/auth/auth.service';
import { ProjectService } from '../core/services/project.service';
import { ProjectStatus } from '../core/models/project.models';
import { EnquiryService } from '../core/services/enquiry.service';

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [
    CommonModule,
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    LucideLayoutDashboard,
    LucideArrowUpRight,
    LucidePhoneCall,
    LucideChartBar,
    LucideUsers,
    LucidePackage,
    LucideFolderOpen,
    LucideSettings,
    LucideLogOut,
    LucideMenu,
    LucideX,
    LucideShieldCheck,
    LucideArrowLeftRight,
  ],
  template: `
    <div
      class="min-h-screen"
      [ngClass]="isHomeMode() ? 'block' : 'lg:grid lg:grid-cols-[264px_minmax(0,1fr)]'"
    >
      <!-- Desktop Liquid-Glass Sidebar (Workspace Mode) -->
      @if (!isHomeMode()) {
        <aside
          class="hidden lg:flex glass-sidebar sticky top-0 h-screen px-4 pt-5 pb-5 flex-col z-10"
        >
          <a
            routerLink="/portfolio"
            class="flex items-center gap-2.5 px-2 pb-4 hover:opacity-80 transition"
          >
            <div
              class="w-9 h-9 rounded-[12px] flex items-center justify-center text-apple-blue font-bold text-sm"
              style="background: linear-gradient(145deg, rgba(255,255,255,.98), rgba(226,238,255,.88)); box-shadow: 0 5px 14px rgba(0,122,255,.14), inset 0 1px 0 #fff, inset 0 0 0 1px rgba(0,122,255,.18)"
            >
              AR
            </div>
            <div>
              <span class="block text-[15.5px] font-semibold tracking-tight text-ink leading-tight"
                >AR Developers</span
              >
              <span class="block text-[11px] text-ink-muted">Project Workspace</span>
            </div>
          </a>

          <!-- Live Active Project Switcher -->
          <div
            class="rounded-[16px] p-2.5 mb-3.5"
            style="background: rgba(255,255,255,.68); box-shadow: 0 2px 10px rgba(15,23,42,.03), inset 0 1px 0 #fff, inset 0 0 0 1px rgba(255,255,255,.65)"
          >
            <div class="flex items-center justify-between px-0.5 mb-1.5">
              <span class="text-[11px] font-medium text-ink-muted">Active project</span>
              <a
                routerLink="/portfolio"
                class="text-[11px] font-semibold text-apple-blue px-2 py-0.5 rounded-full hover:bg-apple-blue hover:text-white transition"
                style="background: rgba(0,122,255,.11)"
              >
                ← All projects
              </a>
            </div>
            <select
              [value]="activeProjectUuid()"
              (change)="switchProject($event)"
              aria-label="Switch active project"
              class="w-full text-[13px] font-medium text-ink bg-white/90 border border-black/10 rounded-[11px] px-2.5 py-1.5 outline-none cursor-pointer focus:border-apple-blue/50"
            >
              @for (p of projectService.projects(); track p.uuid) {
                <option [value]="p.uuid">{{ p.name }}</option>
              }
            </select>
          </div>

          <div class="text-[11px] font-semibold text-ink-subtle px-3 mt-2 mb-1">Workspace</div>
          <nav class="grid gap-0.5">
            <a
              [routerLink]="['/projects', activeProjectUuid(), 'dashboard']"
              routerLinkActive="bg-white/90 text-apple-blue font-semibold shadow-glass-xs"
              class="flex items-center gap-2.5 px-3 py-2 rounded-[12px] text-[13.5px] text-ink-soft hover:bg-white/70 hover:text-ink transition"
            >
              <svg lucideLayoutDashboard class="w-4 h-4 opacity-80"></svg>
              <span>Dashboard</span>
            </a>
            <a
              [routerLink]="['/projects', activeProjectUuid(), 'expenses']"
              routerLinkActive="bg-white/90 text-apple-blue font-semibold shadow-glass-xs"
              class="flex items-center gap-2.5 px-3 py-2 rounded-[12px] text-[13.5px] text-ink-soft hover:bg-white/70 hover:text-ink transition"
            >
              <svg lucideArrowUpRight class="w-4 h-4 opacity-80"></svg>
              <span>Expenses</span>
            </a>
            <a
              [routerLink]="['/projects', activeProjectUuid(), 'enquiries']"
              routerLinkActive="bg-white/90 text-apple-blue font-semibold shadow-glass-xs"
              class="flex items-center gap-2.5 px-3 py-2 rounded-[12px] text-[13.5px] text-ink-soft hover:bg-white/70 hover:text-ink transition"
            >
              <svg lucidePhoneCall class="w-4 h-4 opacity-80"></svg>
              <span>Enquiries</span>
            </a>
            <a
              [routerLink]="['/projects', activeProjectUuid(), 'reports']"
              routerLinkActive="bg-white/90 text-apple-blue font-semibold shadow-glass-xs"
              class="flex items-center gap-2.5 px-3 py-2 rounded-[12px] text-[13.5px] text-ink-soft hover:bg-white/70 hover:text-ink transition"
            >
              <svg lucideChartBar class="w-4 h-4 opacity-80"></svg>
              <span>Reports</span>
            </a>
          </nav>

          <div class="text-[11px] font-semibold text-ink-subtle px-3 mt-3.5 mb-1">Records</div>
          <nav class="grid gap-0.5">
            <a
              [routerLink]="['/projects', activeProjectUuid(), 'vendors']"
              routerLinkActive="bg-white/90 text-apple-blue font-semibold shadow-glass-xs"
              class="flex items-center gap-2.5 px-3 py-2 rounded-[12px] text-[13.5px] text-ink-soft hover:bg-white/70 hover:text-ink transition"
            >
              <svg lucideUsers class="w-4 h-4 opacity-80"></svg>
              <span>Vendors</span>
            </a>
            <a
              [routerLink]="['/projects', activeProjectUuid(), 'materials']"
              routerLinkActive="bg-white/90 text-apple-blue font-semibold shadow-glass-xs"
              class="flex items-center gap-2.5 px-3 py-2 rounded-[12px] text-[13.5px] text-ink-soft hover:bg-white/70 hover:text-ink transition"
            >
              <svg lucidePackage class="w-4 h-4 opacity-80"></svg>
              <span>Materials</span>
            </a>
            <a
              [routerLink]="['/projects', activeProjectUuid(), 'resources']"
              routerLinkActive="bg-white/90 text-apple-blue font-semibold shadow-glass-xs"
              class="flex items-center gap-2.5 px-3 py-2 rounded-[12px] text-[13.5px] text-ink-soft hover:bg-white/70 hover:text-ink transition"
            >
              <svg lucideFolderOpen class="w-4 h-4 opacity-80"></svg>
              <span>Resources</span>
            </a>
          </nav>

          <div class="text-[11px] font-semibold text-ink-subtle px-3 mt-3.5 mb-1">System</div>
          <nav class="grid gap-0.5">
            <a
              [routerLink]="['/projects', activeProjectUuid(), 'settings']"
              routerLinkActive="bg-white/90 text-apple-blue font-semibold shadow-glass-xs"
              class="flex items-center gap-2.5 px-3 py-2 rounded-[12px] text-[13.5px] text-ink-soft hover:bg-white/70 hover:text-ink transition"
            >
              <svg lucideSettings class="w-4 h-4 opacity-80"></svg>
              <span>Settings & backup</span>
            </a>
          </nav>

          <div class="mt-auto border-t border-black/10 pt-3.5 px-2 text-xs text-ink-muted">
            <div class="flex items-center justify-between mb-1.5">
              <span
                class="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold text-apple-greenInk"
                style="background: rgba(52,199,89,.13)"
              >
                <svg lucideShieldCheck class="w-3 h-3"></svg>
                {{ auth.user()?.role }}
              </span>
              <button
                type="button"
                (click)="auth.logout()"
                class="text-xs font-medium text-apple-red hover:underline inline-flex items-center gap-1"
              >
                <svg lucideLogOut class="w-3.5 h-3.5"></svg>
                Logout
              </button>
            </div>
            <div class="truncate font-medium text-ink">{{ auth.user()?.name }}</div>
          </div>
        </aside>

        <!-- Mobile Compact Header & Navigation -->
        <div
          class="lg:hidden sticky top-0 z-20 px-3.5 py-2.5 bg-white/85 backdrop-blur-xl border-b border-black/5"
        >
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-2 font-semibold text-sm text-ink min-w-0">
              <span class="text-apple-blue shrink-0">◈</span>
              <span class="truncate">{{
                projectService.activeProject()?.name || 'AR Developers'
              }}</span>
            </div>
            <div class="flex items-center gap-2 shrink-0">
              <a
                routerLink="/portfolio"
                class="text-[11.5px] font-semibold text-apple-blue px-2.5 py-1 rounded-full"
                style="background: rgba(0,122,255,.11)"
              >
                ← All projects
              </a>
              <button
                type="button"
                (click)="mobileMenuOpen.set(!mobileMenuOpen())"
                class="p-1.5 rounded-full bg-black/5"
              >
                @if (mobileMenuOpen()) {
                  <svg lucideX class="w-4 h-4"></svg>
                } @else {
                  <svg lucideMenu class="w-4 h-4"></svg>
                }
              </button>
            </div>
          </div>

          <div class="flex overflow-x-auto gap-1.5 pt-2 pb-0.5 no-scrollbar">
            @for (item of allMobileNav(); track item.label) {
              <a
                [routerLink]="item.path"
                routerLinkActive="bg-white text-apple-blue font-semibold shadow-glass-xs"
                class="shrink-0 px-3 py-1.5 rounded-full text-xs text-ink-soft whitespace-nowrap"
              >
                {{ item.label }}
              </a>
            }
          </div>

          @if (mobileMenuOpen()) {
            <div class="mt-2 pt-2 border-t border-black/10 space-y-2 text-xs">
              <div>
                <label class="block text-[11px] text-ink-muted mb-1">Switch project</label>
                <select
                  [value]="activeProjectUuid()"
                  (change)="switchProject($event)"
                  class="w-full text-xs font-medium text-ink bg-white border border-black/10 rounded-[10px] px-2.5 py-1.5"
                >
                  @for (p of projectService.projects(); track p.uuid) {
                    <option [value]="p.uuid">{{ p.name }}</option>
                  }
                </select>
              </div>
              <div class="flex items-center justify-between pt-1">
                <span class="text-ink-muted"
                  >{{ auth.user()?.name }} ({{ auth.user()?.role }})</span
                >
                <button type="button" (click)="auth.logout()" class="text-apple-red font-semibold">
                  Logout
                </button>
              </div>
            </div>
          }
        </div>
      }

      <!-- Main Content Viewport -->
      <main
        class="min-w-0 w-full mx-auto"
        [ngClass]="
          isHomeMode()
            ? 'max-w-[1240px] pt-8 px-4 sm:px-8 pb-16'
            : 'max-w-[1520px] pt-6 px-4 sm:px-8 pb-16'
        "
      >
        <!-- Workspace Context Header -->
        @if (!isHomeMode()) {
          <header class="flex items-center justify-between gap-4 flex-wrap mb-6">
            <div>
              <div class="text-xs font-medium text-ink-muted">
                {{ projectService.activeProject()?.name || 'Project' }} · {{ currentPageTitle() }}
              </div>
              <div class="flex items-center gap-3 flex-wrap mt-0.5">
                <h1
                  class="text-[24px] sm:text-[28px] font-semibold tracking-tight text-ink leading-tight"
                >
                  {{ currentPageTitle() }}
                </h1>
                @if (projectService.activeProject(); as activeProj) {
                  @if (auth.isAdmin()) {
                    <select
                      [value]="activeProj.status"
                      (change)="onWorkspaceStatusChange(activeProj.uuid, $event)"
                      [ngClass]="statusPillClasses(activeProj.status)"
                      title="Change project status"
                      class="rounded-full px-3 py-1 text-[11.5px] font-semibold outline-none cursor-pointer"
                    >
                      <option value="Upcoming">Upcoming</option>
                      <option value="In Progress">In Progress</option>
                      <option value="Completed">Completed</option>
                    </select>
                  } @else {
                    <span
                      [ngClass]="statusPillClasses(activeProj.status)"
                      class="rounded-full px-3 py-1 text-[11.5px] font-semibold"
                    >
                      {{ activeProj.status }}
                    </span>
                  }
                }
              </div>
            </div>

            <div class="flex items-center gap-2 flex-wrap">
              <div
                class="hidden sm:block rounded-full px-3.5 py-2 text-xs font-medium text-ink-muted"
                style="background: rgba(255,255,255,.62); box-shadow: inset 0 1px 0 rgba(255,255,255,.95), inset 0 0 0 1px rgba(255,255,255,.55)"
              >
                {{ todayLabel }}
              </div>
              <a routerLink="/portfolio" class="pill-btn">
                <svg lucideArrowLeftRight class="w-3.5 h-3.5"></svg>
                <span>All projects</span>
              </a>
            </div>
          </header>
        }

        <router-outlet></router-outlet>
      </main>
    </div>
  `,
})
export class AppShellComponent {
  readonly auth = inject(AuthService);
  readonly projectService = inject(ProjectService);
  private readonly router = inject(Router);

  readonly currentUrl = signal(this.router.url);
  readonly mobileMenuOpen = signal(false);
  readonly enquiryService = inject(EnquiryService);

  readonly todayLabel = new Date().toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  readonly isHomeMode = computed(() => this.currentUrl().startsWith('/portfolio'));

  readonly activeProjectUuid = computed(() => {
    const match = this.currentUrl().match(/^\/projects\/([^/]+)/);
    return match ? match[1] : '';
  });

  readonly currentPageTitle = computed(() => {
    const segment = this.currentUrl().split('/')[3]?.split('?')[0] || 'dashboard';
    const titles: Record<string, string> = {
      dashboard: 'Dashboard',
      expenses: 'Expenses',
      enquiries: 'Enquiries',
      reports: 'Reports',
      vendors: 'Vendors',
      materials: 'Materials',
      resources: 'Resources',
      settings: 'Settings & backup',
    };
    return titles[segment] || 'Dashboard';
  });

  readonly allMobileNav = computed(() => {
    const pid = this.activeProjectUuid();
    return [
      { label: 'Dashboard', path: ['/projects', pid, 'dashboard'] },
      { label: 'Expenses', path: ['/projects', pid, 'expenses'] },
      { label: 'Enquiries', path: ['/projects', pid, 'enquiries'] },
      { label: 'Reports', path: ['/projects', pid, 'reports'] },
      { label: 'Vendors', path: ['/projects', pid, 'vendors'] },
      { label: 'Materials', path: ['/projects', pid, 'materials'] },
      { label: 'Resources', path: ['/projects', pid, 'resources'] },
      { label: 'Settings', path: ['/projects', pid, 'settings'] },
    ];
  });

  constructor() {
    this.syncProjectContext(this.router.url);

    this.router.events
      .pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd))
      .subscribe((e) => {
        this.currentUrl.set(e.urlAfterRedirects);
        this.mobileMenuOpen.set(false);
        this.syncProjectContext(e.urlAfterRedirects);
      });
  }

  private syncProjectContext(url: string): void {
    const match = url.match(/^\/projects\/([^/]+)/);
    if (match?.[1]) {
      this.projectService.setActiveProjectUuid(match[1]);
      if (this.projectService.projects().length === 0) {
        this.projectService.loadPortfolio().subscribe();
        this.enquiryService.listByProject(match[1]).subscribe();
      }
    }
  }

  switchProject(ev: Event): void {
    const nextUuid = (ev.target as HTMLSelectElement).value;
    if (!nextUuid) return;
    this.projectService.setActiveProjectUuid(nextUuid);
    const subRoute = this.currentUrl().split('/')[3]?.split('?')[0] || 'dashboard';
    void this.router.navigate(['/projects', nextUuid, subRoute]);
  }

  onWorkspaceStatusChange(uuid: string, ev: Event): void {
    const nextStatus = (ev.target as HTMLSelectElement).value as ProjectStatus;
    this.projectService.updateStatus(uuid, nextStatus).subscribe();
  }

  statusPillClasses(status: ProjectStatus): string {
    if (status === 'Completed') return 'bg-black/10 text-ink-soft';
    if (status === 'Upcoming') return 'bg-apple-blue/15 text-apple-blue';
    return 'bg-apple-green/15 text-apple-greenInk';
  }
}
