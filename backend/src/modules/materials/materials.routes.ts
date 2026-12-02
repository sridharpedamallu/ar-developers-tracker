import { Request, Router } from 'express';
import { z } from 'zod';
import { authenticate, requireRole } from '../../middleware/auth.middleware';
import { MATERIAL_UNITS, PAYMENT_MODES, PAYMENT_STATUSES } from '../../common/constants';
import { MaterialsService } from './materials.service';

const router = Router({ mergeParams: true });

const getParam = (req: Request, key: string): string =>
  String((req.params as Record<string, string | undefined>)[key] ?? '');

const materialSchema = z.object({
  purchaseDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  materialName: z.string().min(1).max(160),
  quantity: z.coerce.number().positive(),
  unit: z.enum(MATERIAL_UNITS),
  unitRate: z.coerce.number().min(0),
  totalAmount: z.coerce.number().positive().optional(),
  isTotalOverridden: z.boolean().optional(),
  supplierName: z.string().max(160).nullable().optional(),
  paymentMode: z.enum(PAYMENT_MODES).default('UPI'),
  paymentStatus: z.enum(PAYMENT_STATUSES).default('Paid'),
  remarks: z.string().max(2000).nullable().optional()
});

router.use(authenticate);

// Read access for both Admin & Staff
router.get('/', async (req, res, next) => {
  try {
    const data = await MaterialsService.listByProject(
      getParam(req, 'projectUuid'),
      req.query.search as string | undefined
    );
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

// Admin-only Export & CRUD
router.get('/export/csv', requireRole('Admin'), async (req, res, next) => {
  try {
    const { filename, csvContent } = await MaterialsService.buildCsv(getParam(req, 'projectUuid'));
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(csvContent);
  } catch (err) {
    next(err);
  }
});

router.post('/', requireRole('Admin'), async (req, res, next) => {
  try {
    const body = materialSchema.parse(req.body);
    const material = await MaterialsService.create(getParam(req, 'projectUuid'), body, {
      userId: req.user?.id,
      ip: req.ip
    });
    res.status(201).json({ success: true, data: { material } });
  } catch (err) {
    next(err);
  }
});

router.patch('/:materialUuid', requireRole('Admin'), async (req, res, next) => {
  try {
    const body = materialSchema.partial().parse(req.body);
    const material = await MaterialsService.update(
      getParam(req, 'projectUuid'),
      getParam(req, 'materialUuid'),
      body,
      { userId: req.user?.id, ip: req.ip }
    );
    res.json({ success: true, data: { material } });
  } catch (err) {
    next(err);
  }
});

router.delete('/:materialUuid', requireRole('Admin'), async (req, res, next) => {
  try {
    await MaterialsService.softDelete(
      getParam(req, 'projectUuid'),
      getParam(req, 'materialUuid'),
      { userId: req.user?.id, ip: req.ip }
    );
    res.json({ success: true, data: { deleted: true } });
  } catch (err) {
    next(err);
  }
});

export default router;