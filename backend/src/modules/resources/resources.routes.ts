import path from 'path';
import { Request, Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { env } from '../../config/env';
import { AppError } from '../../common/app-error';
import { RESOURCE_CATEGORIES } from '../../common/constants';
import { authenticate, requireRole } from '../../middleware/auth.middleware';
import { ResourcesService } from './resources.service';

const router = Router({ mergeParams: true });

const getParam = (req: Request, key: string): string =>
  String((req.params as Record<string, string | undefined>)[key] ?? '');

const ALLOWED_EXTENSIONS = new Set([
  '.pdf',
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.gif',
  '.svg',
  '.dwg',
  '.dxf',
  '.doc',
  '.docx',
  '.xls',
  '.xlsx',
  '.csv',
  '.zip'
]);

const uploadResource = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.MAX_FILE_SIZE_MB * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (ALLOWED_EXTENSIONS.has(ext)) {
      cb(null, true);
    } else {
      cb(new AppError(400, 'UNSUPPORTED_FILE_TYPE', `File extension "${ext}" is not supported`));
    }
  }
});

const resourceSchema = z.object({
  title: z.string().min(2).max(200),
  category: z.enum(RESOURCE_CATEGORIES),
  documentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  versionRef: z.string().max(120).nullable().optional(),
  notes: z.string().max(2000).nullable().optional()
});

router.use(authenticate);

// Both Admin & Staff can browse, preview & download project resources
router.get('/', async (req, res, next) => {
  try {
    const data = await ResourcesService.listByProject(getParam(req, 'projectUuid'), {
      search: req.query.search as string | undefined,
      category: req.query.category as string | undefined,
      sort: (req.query.sort as 'newest' | 'oldest' | 'title' | undefined) || 'newest'
    });
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.get('/:resourceUuid/file', async (req, res, next) => {
  try {
    const file = await ResourcesService.getFileForStream(
      getParam(req, 'projectUuid'),
      getParam(req, 'resourceUuid')
    );
    res.setHeader('Content-Type', file.mimeType);
    const disposition = req.query.download === '1' ? 'attachment' : 'inline';
    res.setHeader('Content-Disposition', `${disposition}; filename="${encodeURIComponent(file.originalName)}"`);
    res.sendFile(file.fullPath);
  } catch (err) {
    next(err);
  }
});

// Admin-only Upload, Edit & Delete
router.post('/', requireRole('Admin'), uploadResource.single('file'), async (req, res, next) => {
  try {
    if (!req.file) throw new AppError(400, 'FILE_REQUIRED', 'Please choose a document or plan file to upload');
    const body = resourceSchema.parse(req.body);
    const resource = await ResourcesService.create(getParam(req, 'projectUuid'), body, req.file, {
      userId: req.user?.id,
      ip: req.ip
    });
    res.status(201).json({ success: true, data: { resource } });
  } catch (err) {
    next(err);
  }
});

router.patch('/:resourceUuid', requireRole('Admin'), uploadResource.single('file'), async (req, res, next) => {
  try {
    const body = resourceSchema.partial().parse(req.body);
    const resource = await ResourcesService.update(
      getParam(req, 'projectUuid'),
      getParam(req, 'resourceUuid'),
      body,
      req.file,
      { userId: req.user?.id, ip: req.ip }
    );
    res.json({ success: true, data: { resource } });
  } catch (err) {
    next(err);
  }
});

router.delete('/:resourceUuid', requireRole('Admin'), async (req, res, next) => {
  try {
    await ResourcesService.softDelete(
      getParam(req, 'projectUuid'),
      getParam(req, 'resourceUuid'),
      { userId: req.user?.id, ip: req.ip }
    );
    res.json({ success: true, data: { deleted: true } });
  } catch (err) {
    next(err);
  }
});

export default router;