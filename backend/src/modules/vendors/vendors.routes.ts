import { Router } from 'express';
import { z } from 'zod';
import { authenticate, requireRole } from '../../middleware/auth.middleware';
import { VENDOR_TYPES } from '../../common/constants';
import { VendorsService } from './vendors.service';

const router = Router();

const vendorSchema = z.object({
  name: z.string().min(2).max(160),
  contactPerson: z.string().max(120).nullable().optional(),
  phone: z.string().max(40).nullable().optional(),
  email: z.string().email().max(160).nullable().optional().or(z.literal('')),
  gstin: z.string().max(20).nullable().optional(),
  vendorType: z.enum(VENDOR_TYPES).default('Material supplier'),
  address: z.string().max(2000).nullable().optional(),
  remarks: z.string().max(2000).nullable().optional()
});

router.use(authenticate);

// Both Admin & Staff can browse the global vendor directory
router.get('/', async (req, res, next) => {
  try {
    const data = await VendorsService.list({
      projectUuid: req.query.projectUuid as string | undefined,
      search: req.query.search as string | undefined,
      vendorType: req.query.vendorType as string | undefined
    });
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

// Admin-only Export & CRUD
router.get('/export/csv', requireRole('Admin'), async (_req, res, next) => {
  try {
    const { filename, csvContent } = await VendorsService.buildCsv();
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(csvContent);
  } catch (err) {
    next(err);
  }
});

router.post('/', requireRole('Admin'), async (req, res, next) => {
  try {
    const body = vendorSchema.parse(req.body);
    const vendor = await VendorsService.create(
      { ...body, email: body.email || null },
      { userId: req.user?.id, ip: req.ip }
    );
    res.status(201).json({ success: true, data: { vendor } });
  } catch (err) {
    next(err);
  }
});

router.patch('/:uuid', requireRole('Admin'), async (req, res, next) => {
  try {
    const body = vendorSchema.partial().parse(req.body);
    const vendor = await VendorsService.update(
      req.params.uuid.toString(),
      { ...body, email: body.email === '' ? null : body.email },
      { userId: req.user?.id, ip: req.ip }
    );
    res.json({ success: true, data: { vendor } });
  } catch (err) {
    next(err);
  }
});

router.delete('/:uuid', requireRole('Admin'), async (req, res, next) => {
  try {
    await VendorsService.softDelete(req.params.uuid.toString(), { userId: req.user?.id, ip: req.ip });
    res.json({ success: true, data: { deleted: true } });
  } catch (err) {
    next(err);
  }
});

export default router;