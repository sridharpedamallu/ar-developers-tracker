import { Request, Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { env } from '../../config/env';
import { AppError } from '../../common/app-error';
import { EXPENSE_CATEGORIES, PAYMENT_MODES, PAYMENT_STATUSES } from '../../common/constants';
import { authenticate, requireRole } from '../../middleware/auth.middleware';
import { ExpensesService } from './expenses.service';
import { ExpenseImportService } from './expense-import.service';

const router = Router({ mergeParams: true });

const getParam = (req: Request, key: string): string =>
  String((req.params as Record<string, string | undefined>)[key] ?? '');

const ALLOWED_BILL_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'application/pdf'
]);

const uploadBills = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.MAX_FILE_SIZE_MB * 1024 * 1024, files: 10 },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_BILL_MIMES.has(file.mimetype)) cb(null, true);
    else cb(new AppError(400, 'UNSUPPORTED_FILE_TYPE', `File type "${file.mimetype}" is not allowed for bills`));
  }
});

const uploadImportSheet = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.MAX_FILE_SIZE_MB * 1024 * 1024, files: 1 }
});

const expenseSchema = z.object({
  expenseDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  category: z.enum(EXPENSE_CATEGORIES),
  purpose: z.string().min(1).max(255),
  amount: z.coerce.number().positive(),
  paymentMode: z.enum(PAYMENT_MODES).default('UPI'),
  paymentStatus: z.enum(PAYMENT_STATUSES).default('Paid'),
  vendorName: z.string().max(160).nullable().optional(),
  remarks: z.string().max(2000).nullable().optional(),
  materialName: z.string().max(160).nullable().optional(),
  quantity: z.coerce.number().positive().nullable().optional(),
  unit: z.string().max(40).nullable().optional(),
  unitRate: z.coerce.number().min(0).nullable().optional(),
  isTotalOverridden: z
    .union([z.boolean(), z.string().transform((v) => v === 'true')])
    .optional()
});

const bulkCommitSchema = z.object({
  records: z
    .array(
      z.object({
        date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        category: z.enum(EXPENSE_CATEGORIES),
        purpose: z.string().min(1).max(255),
        amount: z.coerce.number().positive(),
        mode: z.string().min(1).max(40),
        vendor: z.string().max(160).optional(),
        remarks: z.string().max(2000).optional()
      })
    )
    .min(1)
    .max(2000)
});

router.use(authenticate);

// Read access for both Admin and Staff
router.get('/', async (req, res, next) => {
  try {
    const data = await ExpensesService.list(getParam(req, 'projectUuid'), {
      search: req.query.search as string | undefined,
      category: req.query.category as string | undefined,
      month: req.query.month as string | undefined,
      paymentMode: req.query.paymentMode as string | undefined,
      paymentStatus: req.query.paymentStatus as 'Paid' | 'Pending' | undefined,
      sort: req.query.sort as 'newest' | 'oldest' | 'highest' | 'lowest' | undefined
    });
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

// Authorized attachment download / inline preview (both Admin & Staff can view bills)
router.get('/attachments/:attachmentUuid/download', async (req, res, next) => {
  try {
    const file = await ExpensesService.getAttachmentForDownload(
      getParam(req, 'projectUuid'),
      getParam(req, 'attachmentUuid')
    );
    res.setHeader('Content-Type', file.mimeType);
    const disposition = req.query.inline === '1' ? 'inline' : 'attachment';
    res.setHeader('Content-Disposition', `${disposition}; filename="${encodeURIComponent(file.originalName)}"`);
    res.sendFile(file.fullPath);
  } catch (err) {
    next(err);
  }
});

// Admin-only Export, Import & CRUD
router.get('/export/csv', requireRole('Admin'), async (req, res, next) => {
  try {
    const { filename, csvContent } = await ExpensesService.buildCsv(getParam(req, 'projectUuid'), {
      search: req.query.search as string | undefined,
      category: req.query.category as string | undefined,
      month: req.query.month as string | undefined,
      paymentMode: req.query.paymentMode as string | undefined,
      paymentStatus: req.query.paymentStatus as 'Paid' | 'Pending' | undefined,
      sort: req.query.sort as 'newest' | 'oldest' | 'highest' | 'lowest' | undefined
    });
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(csvContent);
  } catch (err) {
    next(err);
  }
});

router.post('/import/preview', requireRole('Admin'), uploadImportSheet.single('file'), async (req, res, next) => {
  try {
    if (!req.file) throw new AppError(400, 'FILE_REQUIRED', 'Please upload an Excel, CSV, or PDF file');
    const preview = await ExpenseImportService.parseFile(req.file.originalname, req.file.buffer);
    res.json({ success: true, data: preview });
  } catch (err) {
    next(err);
  }
});

router.post('/import/commit', requireRole('Admin'), async (req, res, next) => {
  try {
    const body = bulkCommitSchema.parse(req.body);
    const result = await ExpensesService.bulkCommit(getParam(req, 'projectUuid'), body.records, {
      userId: req.user?.id,
      ip: req.ip
    });
    res.status(201).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

router.post('/', requireRole('Admin'), uploadBills.array('attachments', 10), async (req, res, next) => {
  try {
    const body = expenseSchema.parse(req.body);
    const files = (req.files as Express.Multer.File[]) || [];
    const expense = await ExpensesService.create(getParam(req, 'projectUuid'), body, files, {
      userId: req.user?.id,
      ip: req.ip
    });
    res.status(201).json({ success: true, data: { expense } });
  } catch (err) {
    next(err);
  }
});

router.patch('/:expenseUuid', requireRole('Admin'), uploadBills.array('attachments', 10), async (req, res, next) => {
  try {
    const body = expenseSchema.partial().parse(req.body);
    const files = (req.files as Express.Multer.File[]) || [];
    const expense = await ExpensesService.update(
      getParam(req, 'projectUuid'),
      getParam(req, 'expenseUuid'),
      body,
      files,
      {
        userId: req.user?.id,
        ip: req.ip
      }
    );
    res.json({ success: true, data: { expense } });
  } catch (err) {
    next(err);
  }
});

router.delete('/attachments/:attachmentUuid', requireRole('Admin'), async (req, res, next) => {
  try {
    await ExpensesService.deleteAttachment(getParam(req, 'projectUuid'), getParam(req, 'attachmentUuid'), {
      userId: req.user?.id,
      ip: req.ip
    });
    res.json({ success: true, data: { deleted: true } });
  } catch (err) {
    next(err);
  }
});

router.delete('/:expenseUuid', requireRole('Admin'), async (req, res, next) => {
  try {
    await ExpensesService.softDelete(getParam(req, 'projectUuid'), getParam(req, 'expenseUuid'), {
      userId: req.user?.id,
      ip: req.ip
    });
    res.json({ success: true, data: { deleted: true } });
  } catch (err) {
    next(err);
  }
});

export default router;