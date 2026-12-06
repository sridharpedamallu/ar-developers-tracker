import { Request, Router } from 'express';
import { z } from 'zod';
import { authenticate, requireRole } from '../../middleware/auth.middleware';
import { ENQUIRY_STATUSES, FOLLOW_UP_ACTION_TYPES } from '../../common/constants';
import { EnquiriesService } from './enquiries.service';

export const portfolioEnquiriesRouter = Router({ mergeParams: true });
export const projectEnquiriesRouter = Router({ mergeParams: true });

const getParam = (req: Request, key: string): string =>
  String((req.params as Record<string, string | undefined>)[key] ?? '');

const createEnquirySchema = z.object({
  customerName: z.string().min(2).max(150),
  phone: z.string().min(5).max(40),
  email: z.string().email().max(160).nullable().optional().or(z.literal('')),
  enquiryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  interestedUnit: z.string().max(200).nullable().optional(),
  status: z.enum(ENQUIRY_STATUSES).default('Follow-up Scheduled'),
  nextFollowUpAt: z.string().nullable().optional(),
  notes: z.string().max(2000).nullable().optional()
});

const updateEnquirySchema = createEnquirySchema.partial();

const followUpSchema = z.object({
  actionType: z.enum(FOLLOW_UP_ACTION_TYPES).default('Call'),
  notes: z.string().max(2000).nullable().optional(),
  markContacted: z.boolean().optional(),
  nextFollowUpAt: z.string().nullable().optional(),
  nextStatus: z.enum(ENQUIRY_STATUSES).optional()
});

// Portfolio-level summary (read-only for Admin & Staff)
portfolioEnquiriesRouter.use(authenticate);
portfolioEnquiriesRouter.get('/portfolio-summary', async (_req, res, next) => {
  try {
    const data = await EnquiriesService.portfolioSummary();
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

// Project-scoped enquiries
projectEnquiriesRouter.use(authenticate);

projectEnquiriesRouter.get('/', async (req, res, next) => {
  try {
    const data = await EnquiriesService.listByProject(getParam(req, 'projectUuid'), {
      search: req.query.search as string | undefined,
      status: req.query.status as string | undefined,
      sort: (req.query.sort as 'reminder' | 'newest' | undefined) || 'reminder'
    });
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

projectEnquiriesRouter.get('/:enquiryUuid', async (req, res, next) => {
  try {
    const enquiry = await EnquiriesService.getDetail(
      getParam(req, 'projectUuid'),
      getParam(req, 'enquiryUuid')
    );
    res.json({ success: true, data: { enquiry } });
  } catch (err) {
    next(err);
  }
});

// Admin-only mutations
projectEnquiriesRouter.post('/', requireRole('Admin'), async (req, res, next) => {
  try {
    const body = createEnquirySchema.parse(req.body);
    const enquiry = await EnquiriesService.create(
      getParam(req, 'projectUuid'),
      { ...body, email: body.email || null },
      { userId: req.user?.id, ip: req.ip }
    );
    res.status(201).json({ success: true, data: { enquiry } });
  } catch (err) {
    next(err);
  }
});

projectEnquiriesRouter.patch('/:enquiryUuid', requireRole('Admin'), async (req, res, next) => {
  try {
    const body = updateEnquirySchema.parse(req.body);
    const enquiry = await EnquiriesService.update(
      getParam(req, 'projectUuid'),
      getParam(req, 'enquiryUuid'),
      { ...body, email: body.email === '' ? null : body.email },
      { userId: req.user?.id, ip: req.ip }
    );
    res.json({ success: true, data: { enquiry } });
  } catch (err) {
    next(err);
  }
});

projectEnquiriesRouter.post('/:enquiryUuid/follow-ups', requireRole('Admin'), async (req, res, next) => {
  try {
    const body = followUpSchema.parse(req.body);
    const enquiry = await EnquiriesService.logFollowUp(
      getParam(req, 'projectUuid'),
      getParam(req, 'enquiryUuid'),
      body,
      { userId: req.user?.id, ip: req.ip }
    );
    res.status(201).json({ success: true, data: { enquiry } });
  } catch (err) {
    next(err);
  }
});

projectEnquiriesRouter.delete('/:enquiryUuid', requireRole('Admin'), async (req, res, next) => {
  try {
    await EnquiriesService.softDelete(
      getParam(req, 'projectUuid'),
      getParam(req, 'enquiryUuid'),
      { userId: req.user?.id, ip: req.ip }
    );
    res.json({ success: true, data: { deleted: true } });
  } catch (err) {
    next(err);
  }
});

projectEnquiriesRouter.post(
  '/:enquiryUuid/sync-calendar',
  authenticate,
  // Keep the exact same RBAC middleware used on your update / follow-up routes (e.g., authorizeProjectWrite)
  async (req, res, next) => {
    try {
      const data = await EnquiriesService.syncCalendar(
        req.params.projectUuid.toString(),
        req.params.enquiryUuid.toString(),
        { userId: req.user?.id }
      );
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);