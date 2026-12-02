import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { LucidePlus } from '@lucide/angular';
import { AuthService } from '../../core/auth/auth.service';
import { ProjectService } from '../../core/services/project.service';
import { ProjectResource, RESOURCE_CATEGORIES, ResourceService } from '../../core/services/resource.service';
import { ResourceModalComponent } from './resource-modal.component';

@Component({
  selector: 'app-resources',
  standalone: true,
  imports: [CommonModule, FormsModule, LucidePlus, ResourceModalComponent],
  template: `
    <div class="glass-surface rounded-glass p-6">
      <!-- Toolbar -->
      <div class="flex items-center justify-between gap-3.5 flex-wrap mb-4">
        <div>
          <h3 class="text-[16.5px] font-semibold tracking-tight text-ink">Project resources & documents</h3>
          <div class="text-xs text-ink-muted mt-0.5">
            Store house plans, structural drawings, site records, approvals and contracts for {{ projectService.activeProject()?.name || 'project' }}
          </div>
        </div>

        <div class="flex items-center gap-2 flex-wrap">
          <input [(ngModel)]="search" (input)="reload()" placeholder="Search plan title, ref no. or notes…"
                 class="glass-input !w-auto min-w-[205px]">

          <select [(ngModel)]="categoryFilter" (change)="reload()" class="glass-input !w-auto">
            <option value="">All document types</option>
            @for (cat of categories; track cat) {
              <option [value]="cat">{{ cat }}</option>
            }
          </select>

          <select [(ngModel)]="sort" (change)="reload()" class="glass-input !w-auto">
            <option value="newest">Date: newest first</option>
            <option value="oldest">Date: oldest first</option>
            <option value="title">Title: A to Z</option>
          </select>

          @if (auth.isAdmin()) {
            <button type="button" (click)="openAddModal()" class="pill-btn-primary">
              <svg lucidePlus class="w-4 h-4"></svg>
              <span>Upload resource</span>
            </button>
          }
        </div>
      </div>

      @if (toastMessage()) {
        <div class="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 rounded-full px-4 py-2 text-xs font-medium text-white shadow-glass-lg"
             style="background: rgba(29,29,31,.88)">
          {{ toastMessage() }}
        </div>
      }

      <!-- 4 Mini KPIs -->
      <div class="flex gap-3 flex-wrap mb-5">
        <div class="rounded-[15px] px-4 py-2.5 bg-white/65 border border-black/5">
          <small class="block text-[11.5px] font-medium text-ink-muted">Total documents</small>
          <b class="text-[17.5px] font-semibold text-ink num">{{ kpis().totalCount }}</b>
        </div>
        <div class="rounded-[15px] px-4 py-2.5 bg-white/65 border border-black/5">
          <small class="block text-[11.5px] font-medium text-ink-muted">Document categories</small>
          <b class="text-[17.5px] font-semibold text-ink num">{{ kpis().categoryCount }}</b>
        </div>
        <div class="rounded-[15px] px-4 py-2.5 bg-white/65 border border-black/5">
          <small class="block text-[11.5px] font-medium text-ink-muted">Total file size</small>
          <b class="text-[17.5px] font-semibold text-ink num">{{ formatBytes(kpis().totalSizeBytes) }}</b>
        </div>
        <div class="rounded-[15px] px-4 py-2.5 bg-white/65 border border-black/5">
          <small class="block text-[11.5px] font-medium text-ink-muted">Latest upload</small>
          <b class="text-[17.5px] font-semibold text-ink num">{{ kpis().latestDate || '—' }}</b>
        </div>
      </div>

      <!-- 3-Column Resource Repository Cards -->
      @if (loading()) {
        <div class="p-8 text-center text-sm text-ink-muted">Loading resources…</div>
      } @else if (resources().length === 0) {
        <div class="p-8 text-center text-[13.5px] text-ink-muted">
          No house plans or site documents uploaded for {{ projectService.activeProject()?.name || 'this project' }} yet.
        </div>
      } @else {
        <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          @for (r of resources(); track r.uuid) {
            <div class="rounded-[22px] p-4.5 bg-white/75 border border-white/70 shadow-glass-sm flex flex-col justify-between gap-3.5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-glass">
              <div>
                <!-- Preview Box -->
                <div (click)="openPreview(r)"
                     title="Click to open {{ r.originalName }}"
                     class="relative h-[132px] rounded-[15px] overflow-hidden grid place-items-center cursor-pointer border border-black/5"
                     style="background: linear-gradient(145deg, rgba(242,246,252,.9), rgba(232,240,254,.72))">
                  <span class="absolute top-2.5 left-2.5 z-10 bg-white/90 backdrop-blur-md text-ink-soft text-[11px] font-semibold px-2.5 py-0.5 rounded-full shadow-xs">
                    {{ r.category }}
                  </span>

                  @if (thumbnailUrls()[r.uuid]; as thumbUrl) {
                    <img [src]="thumbUrl" [alt]="r.title" class="w-full h-full object-cover">
                  } @else {
                    <div class="flex flex-col items-center gap-1.5">
                      <span [ngClass]="extBadgeClass(r.originalName)"
                            class="px-3 py-1.5 rounded-[12px] text-[13px] font-bold tracking-wider bg-white shadow-glass-xs">
                        {{ fileExt(r.originalName) }}
                      </span>
                      <span class="text-xs text-ink-muted num">{{ formatBytes(r.fileSize) }}</span>
                    </div>
                  }
                </div>

                <!-- Metadata Body -->
                <div class="mt-3">
                  <h4 class="text-[15.5px] font-semibold text-ink leading-snug mb-1">{{ r.title }}</h4>
                  <div class="flex items-center gap-2 flex-wrap text-xs text-ink-muted mb-1.5">
                    <span class="num">📅 {{ r.documentDate }}</span>
                    @if (r.versionRef) {
                      <span class="px-2 py-0.5 rounded-full text-[11px] font-medium bg-apple-blue/10 text-apple-blue">
                        {{ r.versionRef }}
                      </span>
                    }
                  </div>
                  <div class="inline-flex items-center gap-1 text-[11.5px] text-ink-soft bg-black/5 px-2.5 py-1 rounded-[9px] max-w-full truncate">
                    📎 {{ r.originalName }}
                  </div>
                  @if (r.notes) {
                    <p class="text-xs text-ink-muted mt-2 line-clamp-2 leading-relaxed">{{ r.notes }}</p>
                  }
                </div>
              </div>

              <!-- Footer Actions -->
              <div class="pt-2.5 border-t border-black/5 flex items-center justify-between gap-2 flex-wrap">
                <div class="flex items-center gap-1.5">
                  <button type="button" (click)="openPreview(r)"
                          class="rounded-full px-2.5 py-1 text-[11.5px] font-medium bg-apple-blue/10 text-apple-blue hover:bg-apple-blue hover:text-white transition">
                    ↗ Open
                  </button>
                  <button type="button" (click)="downloadFile(r)"
                          class="rounded-full px-2.5 py-1 text-[11.5px] font-medium bg-apple-green/15 text-apple-greenInk hover:bg-apple-green hover:text-white transition">
                    ↓ Download
                  </button>
                </div>

                @if (auth.isAdmin()) {
                  <div class="flex items-center gap-1.5">
                    <button type="button" (click)="openEditModal(r)"
                            class="rounded-full px-2.5 py-1 text-[11.5px] font-medium bg-apple-blue/10 text-apple-blue hover:bg-apple-blue hover:text-white transition">
                      Edit
                    </button>
                    <button type="button" (click)="deleteResource(r)"
                            class="rounded-full px-2.5 py-1 text-[11.5px] font-medium bg-apple-red/10 text-apple-red hover:bg-apple-red hover:text-white transition">
                      Delete
                    </button>
                  </div>
                }
              </div>
            </div>
          }
        </div>
      }

      <div class="text-xs text-ink-muted mt-3.5 num">
        Showing {{ resources().length }} of {{ kpis().totalCount }} project resources
      </div>

      <app-resource-modal
        [open]="modalOpen()"
        [projectName]="projectService.activeProject()?.name || ''"
        [resource]="editingResource()"
        (closed)="modalOpen.set(false)"
        (saved)="saveResource($event)">
      </app-resource-modal>
    </div>
  `
})
export class ResourcesComponent implements OnInit, OnDestroy {
  readonly auth = inject(AuthService);
  readonly projectService = inject(ProjectService);
  private readonly resourceService = inject(ResourceService);
  private readonly route = inject(ActivatedRoute);

  readonly categories = RESOURCE_CATEGORIES;
  readonly resources = signal<ProjectResource[]>([]);
  readonly kpis = signal({ totalCount: 0, categoryCount: 0, totalSizeBytes: 0, latestDate: null as string | null });
  readonly thumbnailUrls = signal<Record<string, string>>({});
  readonly loading = signal(false);

  readonly modalOpen = signal(false);
  readonly editingResource = signal<ProjectResource | null>(null);
  readonly toastMessage = signal<string | null>(null);

  projectUuid = '';
  search = '';
  categoryFilter = '';
  sort: 'newest' | 'oldest' | 'title' = 'newest';

  ngOnInit(): void {
    this.route.parent?.paramMap.subscribe((params) => {
      this.projectUuid = params.get('projectId') || '';
      if (this.projectUuid) {
        this.projectService.setActiveProjectUuid(this.projectUuid);
        this.reload();
      }
    });
  }

  ngOnDestroy(): void {
    Object.values(this.thumbnailUrls()).forEach((u) => URL.revokeObjectURL(u));
  }

  reload(): void {
    if (!this.projectUuid) return;
    this.loading.set(true);
    this.resourceService
      .list(this.projectUuid, { search: this.search, category: this.categoryFilter, sort: this.sort })
      .subscribe({
        next: (res) => {
          this.resources.set(res.resources);
          this.kpis.set(res.kpis);
          this.loading.set(false);
          this.hydrateImageThumbnails(res.resources);
        },
        error: () => this.loading.set(false)
      });
  }

  private hydrateImageThumbnails(items: ProjectResource[]): void {
    for (const r of items) {
      if (!r.mimeType.startsWith('image/') || this.thumbnailUrls()[r.uuid]) continue;
      this.resourceService.fetchFileBlob(this.projectUuid, r.uuid, false).subscribe({
        next: (blob) => {
          const objUrl = URL.createObjectURL(blob);
          this.thumbnailUrls.update((prev) => ({ ...prev, [r.uuid]: objUrl }));
        }
      });
    }
  }

  fileExt(name: string): string {
    return (name.split('.').pop() || 'FILE').toUpperCase().slice(0, 5);
  }

  extBadgeClass(name: string): string {
    const ext = this.fileExt(name);
    if (ext === 'PDF') return 'text-apple-red';
    if (['DWG', 'DXF', 'SKP', 'RVT'].includes(ext)) return 'text-apple-purple';
    if (['XLS', 'XLSX', 'CSV'].includes(ext)) return 'text-apple-greenInk';
    return 'text-apple-blue';
  }

  formatBytes(bytes: number): string {
    const b = Number(bytes) || 0;
    if (b < 1024) return `${b} B`;
    if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
    return `${(b / (1024 * 1024)).toFixed(2)} MB`;
  }

  openAddModal(): void {
    this.editingResource.set(null);
    this.modalOpen.set(true);
  }

  openEditModal(r: ProjectResource): void {
    this.editingResource.set(r);
    this.modalOpen.set(true);
  }

  saveResource(fd: FormData): void {
    const existing = this.editingResource();
    const req$ = existing
      ? this.resourceService.update(this.projectUuid, existing.uuid, fd)
      : this.resourceService.create(this.projectUuid, fd);

    req$.subscribe({
      next: () => {
        if (existing && this.thumbnailUrls()[existing.uuid]) {
          URL.revokeObjectURL(this.thumbnailUrls()[existing.uuid]);
          this.thumbnailUrls.update((prev) => {
            const copy = { ...prev };
            delete copy[existing.uuid];
            return copy;
          });
        }
        this.modalOpen.set(false);
        this.reload();
        this.showToast(existing ? 'Resource updated' : 'Resource uploaded');
      },
      error: (err) => this.showToast(err?.error?.error?.message || 'Failed to upload resource')
    });
  }

  openPreview(r: ProjectResource): void {
    this.resourceService.fetchFileBlob(this.projectUuid, r.uuid, false).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const w = window.open(url, '_blank');
        if (!w) {
          const a = document.createElement('a');
          a.href = url;
          a.download = r.originalName;
          a.click();
        }
        setTimeout(() => URL.revokeObjectURL(url), 60000);
      },
      error: () => this.showToast('Unable to open file preview')
    });
  }

  downloadFile(r: ProjectResource): void {
    this.resourceService.fetchFileBlob(this.projectUuid, r.uuid, true).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = r.originalName;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 5000);
      },
      error: () => this.showToast('Unable to download file')
    });
  }

  deleteResource(r: ProjectResource): void {
    if (!window.confirm(`Permanently delete "${r.title}" (${r.originalName})?`)) return;
    this.resourceService.delete(this.projectUuid, r.uuid).subscribe({
      next: () => {
        this.reload();
        this.showToast('Resource deleted');
      },
      error: (err) => this.showToast(err?.error?.error?.message || 'Failed to delete resource')
    });
  }

  private showToast(msg: string): void {
    this.toastMessage.set(msg);
    setTimeout(() => this.toastMessage.set(null), 2800);
  }
}