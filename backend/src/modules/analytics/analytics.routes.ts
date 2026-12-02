import { Request, Router } from 'express';
import { authenticate, requireRole } from '../../middleware/auth.middleware';
import { AnalyticsService } from './analytics.service';

export const projectAnalyticsRouter = Router({ mergeParams: true });
export const globalAnalyticsRouter = Router();

const getParam = (req: Request, key: string): string =>
  String((req.params as Record<string, string | undefined>)[key] ?? '');

projectAnalyticsRouter.use(authenticate);
globalAnalyticsRouter.use(authenticate);

// Both Admin & Staff can view Dashboard & Reports
projectAnalyticsRouter.get('/dashboard', async (req, res, next) => {
  try {
    const months = Number(req.query.months) === 12 ? 12 : 6;
    const data = await AnalyticsService.getDashboard(getParam(req, 'projectUuid'), months);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

projectAnalyticsRouter.get('/reports', async (req, res, next) => {
  try {
    const data = await AnalyticsService.getReports(getParam(req, 'projectUuid'), {
      month: req.query.month as string | undefined,
      category: req.query.category as string | undefined,
      fromDate: req.query.fromDate as string | undefined,
      toDate: req.query.toDate as string | undefined
    });
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

globalAnalyticsRouter.get('/project-comparison', async (_req, res, next) => {
  try {
    const projects = await AnalyticsService.getProjectComparison();
    res.json({ success: true, data: { projects } });
  } catch (err) {
    next(err);
  }
});

// Admin-only CSV Exports
projectAnalyticsRouter.get('/reports/export/monthly-csv', requireRole('Admin'), async (req, res, next) => {
  try {
    const { filename, csvContent } = await AnalyticsService.buildMonthlyReportCsv(getParam(req, 'projectUuid'), {
      month: req.query.month as string | undefined,
      category: req.query.category as string | undefined,
      fromDate: req.query.fromDate as string | undefined,
      toDate: req.query.toDate as string | undefined
    });
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(csvContent);
  } catch (err) {
    next(err);
  }
});

projectAnalyticsRouter.get('/reports/export/category-csv', requireRole('Admin'), async (req, res, next) => {
  try {
    const { filename, csvContent } = await AnalyticsService.buildCategorySummaryCsv(getParam(req, 'projectUuid'));
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(csvContent);
  } catch (err) {
    next(err);
  }
});