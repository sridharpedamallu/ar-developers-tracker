import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { LucidePlus, LucideDownload } from '@lucide/angular';
import { AuthService } from '../../core/auth/auth.service';
import { ProjectService } from '../../core/services/project.service';
import { MaterialRecord, MaterialService } from '../../core/services/material.service';
import { InrPipe } from '../../shared/pipes/inr.pipe';
import { MaterialModalComponent } from './material-modal.component';

@Component({
  selector: 'app-materials',
  standalone: true,
  imports: [CommonModule, FormsModule, LucidePlus, LucideDownload, InrPipe, MaterialModalComponent],
  template: `
    <div class="glass-surface rounded-glass p-6">
      <!-- Toolbar -->
      <div class="flex items-center justify-between gap-3.5 flex-wrap mb-4">
        <div>
          <h3 class="text-[16.5px] font-semibold tracking-tight text-ink">Material cost register</h3>
          <div class="text-xs text-ink-muted mt-0.5">
            Track quantity, unit rates, global suppliers and purchase costs (synced automatically with Material Purchase expenses)
          </div>
        </div>

        <div class="flex items-center gap-2 flex-wrap">
          <input [(ngModel)]="search" (input)="reload()" placeholder="Search material or supplier…"
                 class="glass-input !w-auto min-w-[205px]">

          @if (auth.isAdmin()) {
            <button type="button" (click)="exportCsv()" class="pill-btn !py-1.5 !px-3 !text-xs">
              <svg lucideDownload class="w-3.5 h-3.5"></svg>
              <span>CSV</span>
            </button>
            <button type="button" (click)="openAddModal()" class="pill-btn-primary">
              <svg lucidePlus class="w-4 h-4"></svg>
              <span>Add material</span>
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

      <!-- 3 Summary KPIs -->
      <div class="flex gap-3 flex-wrap mb-4">
        <div class="rounded-[15px] px-4 py-2.5 bg-white/65 border border-black/5">
          <small class="block text-[11.5px] font-medium text-ink-muted">Total material cost</small>
          <b class="text-[17.5px] font-semibold text-ink num">{{ kpis().totalCost | inr }}</b>
        </div>
        <div class="rounded-[15px] px-4 py-2.5 bg-white/65 border border-black/5">
          <small class="block text-[11.5px] font-medium text-ink-muted">Total quantity</small>
          <b class="text-[17.5px] font-semibold text-ink num">{{ kpis().totalQuantity | number:'1.0-3' }}</b>
        </div>
        <div class="rounded-[15px] px-4 py-2.5 bg-white/65 border border-black/5">
          <small class="block text-[11.5px] font-medium text-ink-muted">Material entries</small>
          <b class="text-[17.5px] font-semibold text-ink num">{{ kpis().entriesCount }}</b>
        </div>
      </div>

      <!-- Register Table -->
      <div class="overflow-auto">
        <table class="w-full border-separate border-spacing-0 min-w-[820px]">
          <thead>
            <tr class="text-left text-[11px] uppercase tracking-wider text-ink-muted font-semibold">
              <th class="p-2.5 border-b border-black/10">Sno</th>
              <th class="p-2.5 border-b border-black/10">Date</th>
              <th class="p-2.5 border-b border-black/10">Material</th>
              <th class="p-2.5 border-b border-black/10">Quantity</th>
              <th class="p-2.5 border-b border-black/10">Unit rate</th>
              <th class="p-2.5 border-b border-black/10">Total cost</th>
              <th class="p-2.5 border-b border-black/10">Supplier</th>
              @if (auth.isAdmin()) {
                <th class="p-2.5 border-b border-black/10">Actions</th>
              }
            </tr>
          </thead>
          <tbody>
            @if (loading()) {
              <tr><td colspan="8" class="p-8 text-center text-sm text-ink-muted">Loading materials…</td></tr>
            } @else {
              @for (m of materials(); track m.uuid; let i = $index) {
                <tr class="hover:bg-white/60 transition text-[13px]">
                  <td class="p-3 border-b border-black/5 num">{{ i + 1 }}</td>
                  <td class="p-3 border-b border-black/5 num whitespace-nowrap">{{ m.purchaseDate }}</td>
                  <td class="p-3 border-b border-black/5">
                    <b class="font-semibold text-ink">{{ m.materialName }}</b>
                    @if (m.remarks) {
                      <div class="text-xs text-ink-muted">{{ m.remarks }}</div>
                    }
                  </td>
                  <td class="p-3 border-b border-black/5 num whitespace-nowrap">
                    {{ m.quantity | number:'1.0-3' }} {{ m.unit }}
                  </td>
                  <td class="p-3 border-b border-black/5 num whitespace-nowrap">{{ m.unitRate | inr }}</td>
                  <td class="p-3 border-b border-black/5 font-semibold num whitespace-nowrap">{{ m.totalAmount | inr }}</td>
                  <td class="p-3 border-b border-black/5">{{ m.supplierName || '—' }}</td>
                  @if (auth.isAdmin()) {
                    <td class="p-3 border-b border-black/5 whitespace-nowrap">
                      <div class="flex items-center gap-1.5">
                        <button type="button" (click)="openEditModal(m)"
                                class="rounded-full px-2.5 py-1 text-[11.5px] font-medium bg-apple-blue/10 text-apple-blue hover:bg-apple-blue hover:text-white transition">
                          Edit
                        </button>
                        <button type="button" (click)="deleteMaterial(m)"
                                class="rounded-full px-2.5 py-1 text-[11.5px] font-medium bg-apple-red/10 text-apple-red hover:bg-apple-red hover:text-white transition">
                          Delete
                        </button>
                      </div>
                    </td>
                  }
                </tr>
              } @empty {
                <tr>
                  <td colspan="8" class="p-8 text-center text-[13.5px] text-ink-muted">
                    No material purchases recorded for {{ projectService.activeProject()?.name || 'this project' }}.
                  </td>
                </tr>
              }
            }
          </tbody>
        </table>
      </div>

      <app-material-modal
        [open]="modalOpen()"
        [projectName]="projectService.activeProject()?.name || ''"
        [material]="editingMaterial()"
        (closed)="modalOpen.set(false)"
        (saved)="saveMaterial($event)">
      </app-material-modal>
    </div>
  `
})
export class MaterialsComponent implements OnInit {
  readonly auth = inject(AuthService);
  readonly projectService = inject(ProjectService);
  private readonly materialService = inject(MaterialService);
  private readonly route = inject(ActivatedRoute);

  readonly materials = signal<MaterialRecord[]>([]);
  readonly kpis = signal({ totalCost: 0, totalQuantity: 0, entriesCount: 0 });
  readonly loading = signal(false);

  readonly modalOpen = signal(false);
  readonly editingMaterial = signal<MaterialRecord | null>(null);
  readonly toastMessage = signal<string | null>(null);

  projectUuid = '';
  search = '';

  ngOnInit(): void {
    this.route.parent?.paramMap.subscribe((params) => {
      this.projectUuid = params.get('projectId') || '';
      if (this.projectUuid) {
        this.projectService.setActiveProjectUuid(this.projectUuid);
        this.reload();
      }
    });
  }

  reload(): void {
    if (!this.projectUuid) return;
    this.loading.set(true);
    this.materialService.list(this.projectUuid, this.search).subscribe({
      next: (res) => {
        this.materials.set(res.materials);
        this.kpis.set(res.kpis);
        this.loading.set(false);
      },
      error: () => this.loading.set(false)
    });
  }

  openAddModal(): void {
    this.editingMaterial.set(null);
    this.modalOpen.set(true);
  }

  openEditModal(m: MaterialRecord): void {
    this.editingMaterial.set(m);
    this.modalOpen.set(true);
  }

  saveMaterial(payload: Parameters<MaterialService['create']>[1]): void {
    const existing = this.editingMaterial();
    const req$ = existing
      ? this.materialService.update(this.projectUuid, existing.uuid, payload)
      : this.materialService.create(this.projectUuid, payload);

    req$.subscribe({
      next: () => {
        this.modalOpen.set(false);
        this.reload();
        this.showToast(existing ? 'Material entry updated' : 'Material entry saved');
      },
      error: (err) => this.showToast(err?.error?.error?.message || 'Failed to save material entry')
    });
  }

  deleteMaterial(m: MaterialRecord): void {
    if (!window.confirm(`Delete ${m.materialName} (${m.quantity} ${m.unit}) entry?`)) return;
    this.materialService.delete(this.projectUuid, m.uuid).subscribe({
      next: () => {
        this.reload();
        this.showToast('Material entry deleted');
      },
      error: (err) => this.showToast(err?.error?.error?.message || 'Failed to delete material entry')
    });
  }

  exportCsv(): void {
    this.materialService.exportCsv(this.projectUuid).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        const slug = (this.projectService.activeProject()?.name || 'Project').replace(/\W+/g, '-');
        a.download = `AR-Developers-${slug}-materials.csv`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 2000);
      }
    });
  }

  private showToast(msg: string): void {
    this.toastMessage.set(msg);
    setTimeout(() => this.toastMessage.set(null), 2800);
  }
}