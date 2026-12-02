import { Router } from 'express';
import multer from 'multer';
import { AppError } from '../../common/app-error';
import { authenticate, requireRole } from '../../middleware/auth.middleware';
import { SystemService } from './system.service';

const router = Router();

const uploadBackup = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 500 * 1024 * 1024, files: 1 } // Up to 500 MB archive for full multi-project ZIP restore
});

router.use(authenticate, requireRole('Admin'));

router.get('/backup', async (req, res, next) => {
  try {
    const dateStamp = new Date().toISOString().slice(0, 10);
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="AR-Developers-backup-${dateStamp}.zip"`);
    await SystemService.streamFullZipBackup(res, {
      userId: req.user?.id,
      ip: req.ip
    });
  } catch (err) {
    if (!res.headersSent) {
      next(err);
    }
  }
});

router.post('/restore/preview', uploadBackup.single('file'), (req, res, next) => {
  try {
    if (!req.file) throw new AppError(400, 'FILE_REQUIRED', 'Please choose a .zip or .json backup file');
    const summary = SystemService.inspectBackup(req.file.originalname, req.file.buffer);
    res.json({ success: true, data: { summary } });
  } catch (err) {
    next(err);
  }
});

router.post('/restore/commit', uploadBackup.single('file'), async (req, res, next) => {
  try {
    if (!req.file) throw new AppError(400, 'FILE_REQUIRED', 'Please choose a .zip or .json backup file');
    if (req.body?.confirmed !== 'true') {
      throw new AppError(400, 'CONFIRMATION_REQUIRED', 'Explicit confirmation is required before overwriting production data');
    }
    const stats = await SystemService.restoreFromBackup(req.file.originalname, req.file.buffer, {
      userId: req.user?.id,
      ip: req.ip
    });
    res.json({ success: true, data: { restored: stats } });
  } catch (err) {
    next(err);
  }
});

export default router;