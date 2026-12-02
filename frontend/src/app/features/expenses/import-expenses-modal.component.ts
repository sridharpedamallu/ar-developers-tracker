import { Component, EventEmitter, Input, Output, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { LucideX } from '@lucide/angular';
import { EXPENSE_CATEGORIES, ExpenseCategory } from '../../core/models/project.models';
import { ExpenseService } from '../../core/services/expense.service';
import { InrPipe } from '../../shared/pipes/inr.pipe';

interface MappedImportRow {
  date: string;
  category: ExpenseCategory;
  purpose: string;
  amount: number;
  mode: string;
  vendor: string;
  remarks: string;
}

@Component({
  selector: 'app-import-expenses-modal',
  standalone: true,
  imports: [CommonModule, FormsModule, LucideX, InrPipe],
  template: `
    @if (open) {
      <div class="fixed inset-0 z-30 flex items-center justify-center p-4 bg-slate-900/30 backdrop-blur-md"
           (click)="onBackdrop($event)">
        <div class="w-full max-w-[800px] max-h-[92vh] overflow-auto rounded-glass-lg p-7"
             style="background: rgba(255,255,255,.92); box-shadow: 0 30px 72px rgba(15,23,42,.14), inset 0 1px 0 #fff, inset 0 0 0 1px rgba(255,255,255,.78)">
          <div class="flex items-center justify-between mb-5">
            <h2 class="text-[19px] font-semibold tracking-tight text-ink">
              Import expense data · {{ projectName }}
            </h2>
            <button type="button" (click)="closed.emit()"
                    class="w-7 h-7 rounded-full bg-black/5 hover:bg-black/10 grid place-items-center text-ink-muted">
              <svg lucideX class="w-4 h-4"></svg>
            </button>
          </div>

          <div class="border-[1.5px] border-dashed border-apple-blue/40 bg-apple-blue/5 rounded-[18px] p-5 text-center mb-4">
            <div class="text-2xl mb-1.5">📄</div>
            <div class="font-semibold text-sm text-ink">Select Excel (.xlsx, .xls), CSV, or PDF file</div>
            <p class="text-xs text-ink-muted mt-1 mb-3">
              Automatically extracts expense rows and maps columns into your active project's expense register.
            </p>
            <label class="pill-btn-primary cursor-pointer text-xs">
              <span>{{ parsing() ? 'Parsing file…' : 'Choose file to import' }}</span>
              <input type="file"
                     accept=".xlsx,.xls,.csv,.pdf,application/pdf,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv"
                     (change)="onFilePicked($event)"
                     class="hidden">
            </label>
            @if (selectedFileName()) {
              <div class="text-xs font-medium text-apple-blue mt-2">Selected: {{ selectedFileName() }}</div>
            }
          </div>

          @if (headers().length > 0) {
            <div>
              <div class="flex items-center justify-between gap-2 flex-wrap mb-2.5">
                <strong class="text-[13.5px] text-ink">Column Mapping</strong>
                <span class="rounded-full px-3 py-0.5 text-xs font-medium bg-apple-blue/10 text-apple-blue num">
                  {{ mappedRecords().length }} valid expenses ready
                </span>
              </div>

              <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-3 rounded-[15px] bg-white/70 border border-black/5 mb-3.5">
                <div>
                  <label class="block text-[11px] font-semibold text-ink-muted mb-1">Date column</label>
                  <select [(ngModel)]="dateCol" (change)="recompute()" class="glass-input !py-1.5 !text-xs">
                    <option value="">— Today —</option>
                    @for (h of headers(); track $index) { <option [value]="$index">{{ h }}</option> }
                  </select>
                </div>
                <div>
                  <label class="block text-[11px] font-semibold text-ink-muted mb-1">Purpose / Description *</label>
                  <select [(ngModel)]="purposeCol" (change)="recompute()" class="glass-input !py-1.5 !text-xs">
                    <option value="">— Not mapped —</option>
                    @for (h of headers(); track $index) { <option [value]="$index">{{ h }}</option> }
                  </select>
                </div>
                <div>
                  <label class="block text-[11px] font-semibold text-ink-muted mb-1">Amount (₹) *</label>
                  <select [(ngModel)]="amountCol" (change)="recompute()" class="glass-input !py-1.5 !text-xs">
                    <option value="">— Not mapped —</option>
                    @for (h of headers(); track $index) { <option [value]="$index">{{ h }}</option> }
                  </select>
                </div>
                <div>
                  <label class="block text-[11px] font-semibold text-ink-muted mb-1">Category</label>
                  <select [(ngModel)]="categoryCol" (change)="recompute()" class="glass-input !py-1.5 !text-xs">
                    <option value="">— Use default —</option>
                    @for (h of headers(); track $index) { <option [value]="$index">{{ h }}</option> }
                  </select>
                </div>
                <div>
                  <label class="block text-[11px] font-semibold text-ink-muted mb-1">Payment Mode</label>
                  <select [(ngModel)]="modeCol" (change)="recompute()" class="glass-input !py-1.5 !text-xs">
                    <option value="">— Bank transfer —</option>
                    @for (h of headers(); track $index) { <option [value]="$index">{{ h }}</option> }
                  </select>
                </div>
                <div>
                  <label class="block text-[11px] font-semibold text-ink-muted mb-1">Vendor / Paid to</label>
                  <select [(ngModel)]="vendorCol" (change)="recompute()" class="glass-input !py-1.5 !text-xs">
                    <option value="">— None —</option>
                    @for (h of headers(); track $index) { <option [value]="$index">{{ h }}</option> }
                  </select>
                </div>
                <div>
                  <label class="block text-[11px] font-semibold text-ink-muted mb-1">Remarks</label>
                  <select [(ngModel)]="remarksCol" (change)="recompute()" class="glass-input !py-1.5 !text-xs">
                    <option value="">— Imported record —</option>
                    @for (h of headers(); track $index) { <option [value]="$index">{{ h }}</option> }
                  </select>
                </div>
                <div>
                  <label class="block text-[11px] font-semibold text-ink-muted mb-1">Default Category</label>
                  <select [(ngModel)]="defaultCategory" (change)="recompute()" class="glass-input !py-1.5 !text-xs">
                    @for (cat of categories; track cat) { <option [value]="cat">{{ cat }}</option> }
                  </select>
                </div>
              </div>

              <div class="text-xs font-semibold text-ink-soft mb-1.5">Preview (first 15 valid entries)</div>
              <div class="overflow-auto max-h-[220px] rounded-[14px] border border-black/5 bg-white/75">
                <table class="w-full text-left border-collapse min-w-[580px]">
                  <thead>
                    <tr class="border-b border-black/10 text-[11px] uppercase text-ink-muted">
                      <th class="p-2.5">Date</th>
                      <th class="p-2.5">Category</th>
                      <th class="p-2.5">Purpose</th>
                      <th class="p-2.5">Amount</th>
                      <th class="p-2.5">Mode</th>
                      <th class="p-2.5">Vendor</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (r of mappedRecords().slice(0, 15); track $index) {
                      <tr class="border-b border-black/5 text-xs">
                        <td class="p-2.5 num">{{ r.date }}</td>
                        <td class="p-2.5"><span class="px-2 py-0.5 rounded-full bg-black/5 text-[11px]">{{ r.category }}</span></td>
                        <td class="p-2.5 font-semibold">{{ r.purpose }}</td>
                        <td class="p-2.5 font-semibold num">{{ r.amount | inr }}</td>
                        <td class="p-2.5">{{ r.mode }}</td>
                        <td class="p-2.5">{{ r.vendor || '—' }}</td>
                      </tr>
                    } @empty {
                      <tr>
                        <td colspan="6" class="p-6 text-center text-xs text-ink-muted">
                          No valid rows matched. Adjust Purpose and Amount column mapping above.
                        </td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            </div>
          }

          <div class="flex justify-end gap-2 mt-5">
            <button type="button" (click)="closed.emit()" class="pill-btn">Cancel</button>
            <button type="button"
                    [disabled]="mappedRecords().length === 0 || importing()"
                    (click)="commit()"
                    class="pill-btn-primary">
              {{ importing() ? 'Importing…' : (mappedRecords().length ? 'Import ' + mappedRecords().length + ' expenses' : 'Import expenses') }}
            </button>
          </div>
        </div>
      </div>
    }
  `
})
export class ImportExpensesModalComponent {
  private readonly expenseService = inject(ExpenseService);

  @Input() open = false;
  @Input() projectUuid = '';
  @Input() projectName = '';
  @Output() closed = new EventEmitter<void>();
  @Output() imported = new EventEmitter<number>();

  readonly categories = EXPENSE_CATEGORIES;
  readonly parsing = signal(false);
  readonly importing = signal(false);
  readonly selectedFileName = signal('');
  readonly headers = signal<string[]>([]);
  readonly rawRows = signal<string[][]>([]);
  readonly mappedRecords = signal<MappedImportRow[]>([]);

  dateCol = '';
  purposeCol = '';
  amountCol = '';
  categoryCol = '';
  modeCol = '';
  vendorCol = '';
  remarksCol = '';
  defaultCategory: ExpenseCategory = 'Material Purchase';

  onBackdrop(ev: MouseEvent): void {
    if (ev.target === ev.currentTarget) this.closed.emit();
  }

  onFilePicked(ev: Event): void {
    const file = (ev.target as HTMLInputElement).files?.[0];
    if (!file || !this.projectUuid) return;
    this.selectedFileName.set(file.name);
    this.parsing.set(true);

    this.expenseService.previewImport(this.projectUuid, file).subscribe({
      next: (res) => {
        this.parsing.set(false);
        this.headers.set(res.headers);
        this.rawRows.set(res.rows);
        this.dateCol = res.suggestedMapping.dateCol;
        this.purposeCol = res.suggestedMapping.purposeCol;
        this.amountCol = res.suggestedMapping.amountCol;
        this.categoryCol = res.suggestedMapping.categoryCol;
        this.modeCol = res.suggestedMapping.modeCol;
        this.vendorCol = res.suggestedMapping.vendorCol;
        this.remarksCol = res.suggestedMapping.remarksCol;
        this.recompute();
      },
      error: () => {
        this.parsing.set(false);
        this.headers.set([]);
        this.rawRows.set([]);
        this.mappedRecords.set([]);
      }
    });
  }

  recompute(): void {
    const today = new Date().toISOString().slice(0, 10);
    const out: MappedImportRow[] = [];

    for (const row of this.rawRows()) {
      const purpose = this.purposeCol !== '' ? (row[Number(this.purposeCol)] || '').trim() : '';
      const rawAmt = this.amountCol !== '' ? (row[Number(this.amountCol)] || '') : '';
      const amount = parseFloat(rawAmt.replace(/[₹$,\sINR]/gi, ''));
      if (!purpose || !isFinite(amount) || amount <= 0) continue;

      const rawDate = this.dateCol !== '' ? (row[Number(this.dateCol)] || '').trim() : '';
      const rawCat = this.categoryCol !== '' ? (row[Number(this.categoryCol)] || '').trim() : '';
      const mode = this.modeCol !== '' && row[Number(this.modeCol)]?.trim() ? row[Number(this.modeCol)].trim() : 'Bank transfer';
      const vendor = this.vendorCol !== '' ? (row[Number(this.vendorCol)] || '').trim() : '';
      const remarks = this.remarksCol !== '' && row[Number(this.remarksCol)]?.trim() ? row[Number(this.remarksCol)].trim() : 'Imported record';

      out.push({
        date: this.normalizeDate(rawDate, today),
        category: this.matchCategory(rawCat),
        purpose,
        amount: Math.round(amount * 100) / 100,
        mode,
        vendor,
        remarks
      });
    }
    this.mappedRecords.set(out);
  }

  private normalizeDate(val: string, fallback: string): string {
    if (!val) return fallback;
    const num = Number(val);
    if (isFinite(num) && num > 25000 && num < 75000) {
      const d = new Date(Math.floor(num - 25569) * 86400 * 1000);
      if (!isNaN(d.getTime())) return d.toISOString().slice(0, 10);
    }
    const iso = val.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
    if (iso) return `${iso[1]}-${iso[2].padStart(2, '0')}-${iso[3].padStart(2, '0')}`;
    const dmy = val.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/);
    if (dmy) {
      const yr = dmy[3].length === 2 ? '20' + dmy[3] : dmy[3];
      return `${yr}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
    }
    const parsed = new Date(val);
    return !isNaN(parsed.getTime()) ? parsed.toISOString().slice(0, 10) : fallback;
  }

  private matchCategory(raw: string): ExpenseCategory {
    if (!raw) return this.defaultCategory;
    const low = raw.toLowerCase();
    if (low === 'materials' || low === 'material') return 'Material Purchase';
    return (
      this.categories.find((c) => c.toLowerCase() === low || c.toLowerCase().includes(low)) ||
      this.defaultCategory
    );
  }

  commit(): void {
    const records = this.mappedRecords();
    if (!records.length || !this.projectUuid) return;
    this.importing.set(true);
    this.expenseService.commitImport(this.projectUuid, records).subscribe({
      next: (res) => {
        this.importing.set(false);
        this.imported.emit(res.importedCount);
      },
      error: () => this.importing.set(false)
    });
  }
}