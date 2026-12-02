import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env';
import { AppError } from '../../common/app-error';
import { recordAudit } from '../../common/audit.service';
import { RefreshToken, Role, User } from '../../database/models';

function hashToken(raw: string): string {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

function signAccessToken(userUuid: string, role: string): string {
  return jwt.sign({ sub: userUuid, role }, env.JWT_ACCESS_SECRET, {
    expiresIn: env.JWT_ACCESS_EXPIRES_IN as jwt.SignOptions['expiresIn']
  });
}

export class AuthService {
  static async login(email: string, password: string, meta: { ip?: string; userAgent?: string }) {
    const user = await User.findOne({
      where: { email: email.toLowerCase().trim() },
      include: [{ model: Role, as: 'role' }]
    });

    if (!user || !user.isActive || !user.role) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
    }

    const matches = await bcrypt.compare(password, user.passwordHash);
    if (!matches) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
    }

    const rawRefresh = crypto.randomBytes(48).toString('hex');
    const expiresAt = new Date(Date.now() + env.JWT_REFRESH_EXPIRES_DAYS * 86400 * 1000);

    await RefreshToken.create({
      userId: user.id,
      tokenHash: hashToken(rawRefresh),
      expiresAt,
      userAgent: meta.userAgent ?? null,
      ipAddress: meta.ip ?? null
    });

    await user.update({ lastLoginAt: new Date() });
    await recordAudit({
      userId: user.id,
      entityType: 'user',
      entityId: user.uuid,
      action: 'LOGIN',
      ipAddress: meta.ip ?? null
    });

    return {
      accessToken: signAccessToken(user.uuid, user.role.name),
      refreshToken: rawRefresh,
      refreshExpiresAt: expiresAt,
      user: {
        uuid: user.uuid,
        name: user.name,
        email: user.email,
        role: user.role.name
      }
    };
  }

  static async refresh(rawRefresh: string | undefined, meta: { ip?: string; userAgent?: string }) {
    if (!rawRefresh) {
      throw new AppError(401, 'MISSING_REFRESH_TOKEN', 'Refresh token missing');
    }

    const tokenRecord = await RefreshToken.findOne({
      where: { tokenHash: hashToken(rawRefresh) },
      include: [{ model: User, as: 'user', include: [{ model: Role, as: 'role' }] }]
    });

    if (!tokenRecord || tokenRecord.revokedAt || tokenRecord.expiresAt <= new Date()) {
      throw new AppError(401, 'INVALID_REFRESH_TOKEN', 'Session expired. Please sign in again.');
    }

    const user = (tokenRecord as RefreshToken & { user?: User }).user;
    if (!user || !user.isActive || !user.role) {
      throw new AppError(401, 'UNAUTHORIZED', 'User account is disabled');
    }

    await tokenRecord.update({ revokedAt: new Date() });

    const nextRawRefresh = crypto.randomBytes(48).toString('hex');
    const expiresAt = new Date(Date.now() + env.JWT_REFRESH_EXPIRES_DAYS * 86400 * 1000);

    await RefreshToken.create({
      userId: user.id,
      tokenHash: hashToken(nextRawRefresh),
      expiresAt,
      userAgent: meta.userAgent ?? null,
      ipAddress: meta.ip ?? null
    });

    return {
      accessToken: signAccessToken(user.uuid, user.role.name),
      refreshToken: nextRawRefresh,
      refreshExpiresAt: expiresAt,
      user: {
        uuid: user.uuid,
        name: user.name,
        email: user.email,
        role: user.role.name
      }
    };
  }

  static async logout(rawRefresh: string | undefined): Promise<void> {
    if (!rawRefresh) return;
    await RefreshToken.update(
      { revokedAt: new Date() },
      { where: { tokenHash: hashToken(rawRefresh), revokedAt: null } }
    );
  }
}