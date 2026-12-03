import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { env } from '../../config/env';
import { authenticate } from '../../middleware/auth.middleware';
import { AuthService } from './auth.service';

const router = Router();

const isProd = process.env.NODE_ENV === 'production';

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: { code: 'TOO_MANY_REQUESTS', message: 'Too many login attempts. Please try again in 15 minutes.' }
  }
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1)
});

function setRefreshCookie(res: Parameters<Router['post']>[1] extends (req: infer _Req, res: infer Res, ...args: never[]) => unknown ? Res : never, token: string, expires: Date) {
  res.cookie('ar_refresh_token', token, {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: isProd ? 'none' : 'lax',
    expires,
    path: '/api/v1/auth'
  });
}

router.post('/login', loginLimiter, async (req, res, next) => {
  try {
    const body = loginSchema.parse(req.body);
    const result = await AuthService.login(body.email, body.password, {
      ip: req.ip,
      userAgent: req.headers['user-agent']
    });
    setRefreshCookie(res, result.refreshToken, result.refreshExpiresAt);
    res.json({
      success: true,
      data: {
        accessToken: result.accessToken,
        user: result.user
      }
    });
  } catch (err) {
    next(err);
  }
});

router.post('/refresh', async (req, res, next) => {
  try {
    const rawRefresh = req.cookies?.ar_refresh_token as string | undefined;
    const result = await AuthService.refresh(rawRefresh, {
      ip: req.ip,
      userAgent: req.headers['user-agent']
    });
    setRefreshCookie(res, result.refreshToken, result.refreshExpiresAt);
    res.json({
      success: true,
      data: {
        accessToken: result.accessToken,
        user: result.user
      }
    });
  } catch (err) {
    next(err);
  }
});

router.post('/logout', async (req, res, next) => {
  try {
    const rawRefresh = req.cookies?.ar_refresh_token as string | undefined;
    await AuthService.logout(rawRefresh);
    res.clearCookie('ar_refresh_token', { path: '/api/v1/auth' });
    res.json({ success: true, data: { loggedOut: true } });
  } catch (err) {
    next(err);
  }
});

router.get('/me', authenticate, (req, res) => {
  res.json({ success: true, data: { user: req.user } });
});

export default router;