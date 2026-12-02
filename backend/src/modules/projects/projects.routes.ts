import { Router } from 'express';
import { z } from 'zod';
import { authenticate, requireRole } from '../../middleware/auth.middleware';
import { EXPENSE_CATEGORIES, PROJECT_STATUSES } from '../../common/constants';
import { ProjectsService } from './projects.service';

const router = Router();

const createProjectSchema = z.object({
  code: z.string().max(32).optional(),
  name: z.string().min(2).max(150),
  location: z.string().max(255).nullable().optional(),
  phase: z.string().max(80).nullable().optional(),
  description: z.string().max(2000).nullable().optional(),
  status: z.enum(PROJECT_STATUSES).default('In Progress'),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  expectedCompletionDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  actualCompletionDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  notes: z.string().max(2000).nullable().optional(),
  monthlyBudget: z.coerce.number().min(0).optional()
});

const updateProjectSchema = createProjectSchema.partial();

const statusSchema = z.object({
  status: z.enum(PROJECT_STATUSES)
});

const budgetsSchema = z.object({
  monthlyBudget: z.coerce.number().min(0).optional(),
  categoryBudgets: z
    .record(z.enum(EXPENSE_CATEGORIES), z.coerce.number().min(0))
    .optional()
});

router.use(authenticate);

// Both Admin and Staff can view portfolio and project metadata
router.get('/', async (_req, res, next) => {
  try {
    const data = await ProjectsService.listAll();
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.get('/:uuid', async (req, res, next) => {
  try {
    const project = await ProjectsService.getByUuid(req.params.uuid);
    res.json({ success: true, data: { project } });
  } catch (err) {
    next(err);
  }
});

// Admin-only mutations
router.post('/', requireRole('Admin'), async (req, res, next) => {
  try {
    const body = createProjectSchema.parse(req.body);
    const project = await ProjectsService.create(body, { userId: req.user?.id, ip: req.ip });
    res.status(201).json({ success: true, data: { project } });
  } catch (err) {
    next(err);
  }
});

router.patch('/:uuid', requireRole('Admin'), async (req, res, next) => {
  try {
    const body = updateProjectSchema.parse(req.body);
    const project = await ProjectsService.update(req.params.uuid.toString(), body, { userId: req.user?.id, ip: req.ip });
    res.json({ success: true, data: { project } });
  } catch (err) {
    next(err);
  }
});

router.patch('/:uuid/status', requireRole('Admin'), async (req, res, next) => {
  try {
    const body = statusSchema.parse(req.body);
    const project = await ProjectsService.updateStatus(req.params.uuid.toString(), body.status, { userId: req.user?.id, ip: req.ip });
    res.json({ success: true, data: { project } });
  } catch (err) {
    next(err);
  }
});

router.put('/:uuid/budgets', requireRole('Admin'), async (req, res, next) => {
  try {
    const body = budgetsSchema.parse(req.body);
    const project = await ProjectsService.upsertBudgets(req.params.uuid.toString(), body, { userId: req.user?.id, ip: req.ip });
    res.json({ success: true, data: { project } });
  } catch (err) {
    next(err);
  }
});

router.delete('/:uuid', requireRole('Admin'), async (req, res, next) => {
  try {
    await ProjectsService.softDelete(req.params.uuid.toString(), { userId: req.user?.id, ip: req.ip });
    res.json({ success: true, data: { deleted: true } });
  } catch (err) {
    next(err);
  }
});

export default router;