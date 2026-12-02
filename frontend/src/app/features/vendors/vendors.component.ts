import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { LucidePlus, LucideDownload } from '@lucide/angular';
import { AuthService } from '../../core/auth/auth.service';
import { ProjectService } from '../../core/services/project.service';
import { VendorService } from '../../core/services/vendor.service';
import { VENDOR_TYPES, Vendor, VendorType } from '../../core/models/vendor.models';
import { InrPipe } from '../../shared/pipes/inr.pipe';
import { VendorModalComponent } from './vendor-modal.component';

@Component({
  selector: 'app-vendors',
  standalone: true,
  imports: [CommonModule, FormsModule, LucidePlus, LucideDownload, InrPipe, VendorModalComponent],
  template: `
    <div class="glass-surface rounded-glass p-6">
      <!-- Toolbar -->
      <div class="flex items-center justify-between gap-3.5 flex-wrap mb-4">
        <div>
          <h3 class="text-[16.5px] font-semibold tracking-tight text-ink">Vendor directory</h3>
          <div class="text-xs text-ink-muted mt-0.5">
            Shared supplier & contractor contacts (spend calculated automatically for {{ projectService.activeProject()?.name || 'this project' }})
          </div>
        </div>

        <div class="flex items-center gap-2 flex-wrap">
          <input [(ngModel)]="search" (input)="reload()" placeholder="Search vendor, GSTIN or phone…"
                 class="glass-input !w-auto min-w-[205px]">

          <select [(ngModel)]="typeFilter" (change)="reload()" class="glass-input !w-auto">
            <option value="">All types</option>
            @for (t of vendorTypes; track t) {
              <option [value]="t">{{ t }}</option>
            }
          </select>

          @if (auth.isAdmin()) {
            <button type="button" (click)="exportCsv()" class="pill-btn !py-1.5 !px-3 !text-xs">
              <svg lucideDownload class="w-3.5 h-3.5"></svg>
              <span>CSV</span>
            </button>
            <button type="button" (click)="openAddModal()" class="pill-btn-primary">
              <svg lucidePlus class="w-4 h-4"></svg>
              <span>Add vendor</span>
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

      <!-- 3-Column Vendor Cards -->
      @if (loading()) {
        <div class="p-8 text-center text-sm text-ink-muted">Loading vendors…</div>
      } @else if (vendors().length === 0) {
        <div class="p-8 text-center text-[13.5px] text-ink-muted">
          No vendors found. Add suppliers and contractors to build your shared directory.
        </div>
      } @else {
        <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          @for (v of vendors(); track v.uuid) {
            <div class="rounded-[20px] p-5 bg-white/70 border border-black/5 shadow-glass-sm flex flex-col justify-between">
              <div>
                <div class="w-9 h-9 rounded-[12px] bg-apple-blue/10 text-apple-blue grid place-items-center font-semibold text-[15px]">
                  {{ v.name.slice(0, 1).toUpperCase() }}
                </div>
                <h4 class="text-[15.5px] font-semibold text-ink mt-2.5 mb-0.5">{{ v.name }}</h4>
                <p class="text-xs text-ink-muted">{{ v.vendorType }}</p>

                <div class="border-t border-black/5 mt-3 pt-2.5 grid gap-1 text-xs text-ink-soft">
                  <span>♙ {{ v.contactPerson || 'No contact person' }}</span>
                  <span>☎ {{ v.phone || 'No phone number' }}</span>
                  <span>✉ {{ v.email || 'No email' }}</span>
                  <span>GSTIN: <b class="font-semibold text-ink num">{{ v.gstin || '—' }}</b></span>
                  <span>
                    Project spend: <b class="font-semibold text-ink num">{{ v.projectSpend | inr }}</b>
                    <span class="text-[11px] text-ink-muted num"> (All: {{ v.totalSpend | inr }})</span>
                  </span>
                </div>
              </div>

              <div class="flex items-center justify-between gap-2 mt-3.5 pt-2.5 border-t border-black/5">
                <span class="text-xs text-ink-muted truncate">{{ v.address || 'Address not added' }}</span>
                @if (auth.isAdmin()) {
                  <div class="flex items-center gap-1.5 shrink-0">
                    <button type="button" (click)="openEditModal(v)"
                            class="rounded-full px-2.5 py-1 text-[11.5px] font-medium bg-apple-blue/10 text-apple-blue hover:bg-apple-blue hover:text-white transition">
                      Edit
                    </button>
                    <button type="button" (click)="deleteVendor(v)"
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
        {{ totalDirectoryCount() }} vendor records in shared directory
      </div>

      <app-vendor-modal
        [open]="modalOpen()"
        [vendor]="editingVendor()"
        (closed)="modalOpen.set(false)"
        (saved)="saveVendor($event)">
      </app-vendor-modal>
    </div>
  `
})
export class VendorsComponent implements OnInit {
  readonly auth = inject(AuthService);
  readonly projectService = inject(ProjectService);
  private readonly vendorService = inject(VendorService);
  private readonly route = inject(ActivatedRoute);

  readonly vendorTypes = VENDOR_TYPES;
  readonly vendors = signal<Vendor[]>([]);
  readonly totalDirectoryCount = signal(0);
  readonly loading = signal(false);

  readonly modalOpen = signal(false);
  readonly editingVendor = signal<Vendor | null>(null);
  readonly toastMessage = signal<string | null>(null);

  projectUuid = '';
  search = '';
  typeFilter = '';

  ngOnInit(): void {
    this.route.parent?.paramMap.subscribe((params) => {
      this.projectUuid = params.get('projectId') || '';
      if (this.projectUuid) {
        this.projectService.setActiveProjectUuid(this.projectUuid);
      }
      this.reload();
    });
  }

  reload(): void {
    this.loading.set(true);
    this.vendorService
      .list({
        projectUuid: this.projectUuid,
        search: this.search,
        vendorType: this.typeFilter
      })
      .subscribe({
        next: (res) => {
          this.vendors.set(res.vendors);
          this.totalDirectoryCount.set(res.totalDirectoryCount);
          this.loading.set(false);
        },
        error: () => this.loading.set(false)
      });
  }

  openAddModal(): void {
    this.editingVendor.set(null);
    this.modalOpen.set(true);
  }

  openEditModal(v: Vendor): void {
    this.editingVendor.set(v);
    this.modalOpen.set(true);
  }

  saveVendor(payload: {
    name: string;
    contactPerson: string | null;
    phone: string | null;
    email: string | null;
    gstin: string | null;
    vendorType: VendorType;
    address: string | null;
    remarks: string | null;
  }): void {
    const existing = this.editingVendor();
    const req$ = existing
      ? this.vendorService.update(existing.uuid, payload)
      : this.vendorService.create(payload);

    req$.subscribe({
      next: () => {
        this.modalOpen.set(false);
        this.reload();
        this.showToast(existing ? 'Vendor updated' : 'Vendor saved');
      },
      error: (err) => this.showToast(err?.error?.error?.message || 'Failed to save vendor')
    });
  }

  deleteVendor(v: Vendor): void {
    if (!window.confirm(`Remove "${v.name}" from your vendor directory?`)) return;
    this.vendorService.delete(v.uuid).subscribe({
      next: () => {
        this.reload();
        this.showToast('Vendor deleted');
      },
      error: (err) => this.showToast(err?.error?.error?.message || 'Failed to delete vendor')
    });
  }

  exportCsv(): void {
    this.vendorService.exportCsv().subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'AR-Developers-vendors.csv';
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