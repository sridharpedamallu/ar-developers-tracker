import * as XLSX from 'xlsx';
import { PDFParse } from 'pdf-parse';
import { EXPENSE_CATEGORIES } from '../../common/constants';

export interface ParsedImportPreview {
  headers: string[];
  rows: string[][];
  suggestedMapping: {
    dateCol: string;
    purposeCol: string;
    amountCol: string;
    categoryCol: string;
    modeCol: string;
    vendorCol: string;
    remarksCol: string;
  };
}

function guessHeaderIndex(headers: string[], keywords: string[]): string {
  const idx = headers.findIndex((h) => keywords.some((k) => h.toLowerCase().includes(k)));
  return idx >= 0 ? String(idx) : '';
}

export class ExpenseImportService {
  static async parseFile(fileName: string, buffer: Buffer): Promise<ParsedImportPreview> {
    const ext = fileName.split('.').pop()?.toLowerCase() ?? '';
    let matrix: string[][] = [];

    if (ext === 'pdf') {
      const parser = new PDFParse({ data: buffer });
      try {
        const parsed = await parser.getText();
        const lines = (parsed.text || '')
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter(Boolean);
        matrix = lines
          .map((line) => line.split(/\s{2,}|\t|\|/).map((cell) => cell.trim()))
          .filter((cells) => cells.length >= 2);
      } finally {
        await parser.destroy();
      }
    } else {
      const wb = XLSX.read(buffer, { type: 'buffer' });
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const raw = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '' });
      matrix = raw
        .filter((r) => Array.isArray(r) && r.some((c) => String(c ?? '').trim() !== ''))
        .map((r) => r.map((c) => String(c ?? '').trim()));
    }

    if (matrix.length < 2) {
      return {
        headers: [],
        rows: [],
        suggestedMapping: {
          dateCol: '',
          purposeCol: '',
          amountCol: '',
          categoryCol: '',
          modeCol: '',
          vendorCol: '',
          remarksCol: ''
        }
      };
    }

    const headerIdx = Math.max(
      0,
      matrix.findIndex((r) => r.filter((c) => c !== '').length >= 2)
    );
    const headers = matrix[headerIdx].map((h, i) => h || `Column ${i + 1}`);
    const rows = matrix.slice(headerIdx + 1);

    const suggestedMapping = {
      dateCol: guessHeaderIndex(headers, ['date', 'dt', 'day']),
      purposeCol: guessHeaderIndex(headers, ['purpose', 'description', 'desc', 'particular', 'item', 'detail', 'expense', 'work']),
      amountCol: guessHeaderIndex(headers, ['amount', 'total', 'cost', 'price', 'inr', 'rs', 'debit', 'paid']),
      categoryCol: guessHeaderIndex(headers, ['category', 'head', 'type', 'group']),
      modeCol: guessHeaderIndex(headers, ['mode', 'payment', 'method', 'via', 'bank', 'upi']),
      vendorCol: guessHeaderIndex(headers, ['vendor', 'supplier', 'party', 'paid to', 'contractor', 'name']),
      remarksCol: guessHeaderIndex(headers, ['remark', 'note', 'bill', 'invoice', 'comment'])
    };

    if (!suggestedMapping.purposeCol && headers.length > 0) suggestedMapping.purposeCol = '0';
    if (!suggestedMapping.amountCol && headers.length > 1) suggestedMapping.amountCol = String(headers.length - 1);

    return { headers, rows, suggestedMapping };
  }

  static matchCategory(rawCat: string | undefined, fallback: string): string {
    if (!rawCat) return fallback;
    const low = rawCat.trim().toLowerCase();
    if (low === 'materials' || low === 'material') return 'Material Purchase';
    const exact = EXPENSE_CATEGORIES.find((c) => c.toLowerCase() === low);
    if (exact) return exact;
    const partial = EXPENSE_CATEGORIES.find(
      (c) => c.toLowerCase().includes(low) || low.includes(c.toLowerCase().split(' ')[0])
    );
    return partial || fallback;
  }
}