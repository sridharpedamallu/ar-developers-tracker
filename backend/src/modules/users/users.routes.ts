import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';
import { z } from 'zod';
import { AppError } from '../../common/app-error';
import { recordAudit } from '../../common/audit.service';
import { Role, User } from '../../database/models';
import { authenticate, requireRole } from '../../middleware/auth.middleware';

const router = Router();

const createUserSchema = z.object({
  name: z.string().min(2).max(120),
  email: z.string().email().max(160),
  password: z.string().min(8).max(128),
  role: z.enum(['Admin', 'Staff'])
});

const updateUserSchema = z.object({
  name: z.string().min(2).max(120).optional(),
  role: z.enum(['Admin', 'Staff']).optional(),
  isActive: z.boolean().optional(),
  password: z.string().min(8).max(128).optional()
});

router.use(authenticate, requireRole('Admin'));

router.get('/', async (_req, res, next) => {
  try {
    const users = await User.findAll({
      include: [{ model: Role, as: 'role' }],
      order: [['createdAt', 'ASC']]
    });
    res.json({
      success: true,
      data: users.map((u) => ({
        uuid: u.uuid,
        name: u.name,
        email: u.email,
        role: u.role?.name,
        isActive: u.isActive,
        lastLoginAt: u.lastLoginAt
      }))
    });
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const input = createUserSchema.parse(req.body);
    const existing = await User.findOne({ where: { email: input.email.toLowerCase().trim() } });
    if (existing) {
      throw new AppError(409, 'EMAIL_EXISTS', 'A user with this email already exists');
    }

    const role = await Role.findOne({ where: { name: input.role } });
    if (!role) {
      throw new AppError(400, 'INVALID_ROLE', 'Specified role does not exist');
    }

    const passwordHash = await bcrypt.hash(input.password, 12);
    const created = await User.create({
      uuid: uuidv4(),
      name: input.name.trim(),
      email: input.email.toLowerCase().trim(),
      passwordHash,
      roleId: role.id,
      isActive: true
    });

    await recordAudit({
      userId: req.user?.id,
      entityType: 'user',
      entityId: created.uuid,
      action: 'CREATE',
      after: { name: created.name, email: created.email, role: role.name },
      ipAddress: req.ip
    });

    res.status(201).json({
      success: true,
      data: {
        uuid: created.uuid,
        name: created.name,
        email: created.email,
        role: role.name,
        isActive: created.isActive
      }
    });
  } catch (err) {
    next(err);
  }
});

router.patch('/:uuid', async (req, res, next) => {
  try {
    const input = updateUserSchema.parse(req.body);
    const user = await User.findOne({
      where: { uuid: req.params.uuid },
      include: [{ model: Role, as: 'role' }]
    });
    if (!user) {
      throw new AppError(404, 'USER_NOT_FOUND', 'User not found');
    }

    const before = { name: user.name, role: user.role?.name, isActive: user.isActive };
    if (input.name !== undefined) user.name = input.name.trim();
    if (input.isActive !== undefined) {
      if (user.uuid === req.user?.uuid && !input.isActive) {
        throw new AppError(400, 'SELF_DEACTIVATION', 'You cannot deactivate your own Admin account');
      }
      user.isActive = input.isActive;
    }
    if (input.role !== undefined) {
      const role = await Role.findOne({ where: { name: input.role } });
      if (!role) throw new AppError(400, 'INVALID_ROLE', 'Invalid role');
      user.roleId = role.id;
    }
    if (input.password !== undefined) {
      user.passwordHash = await bcrypt.hash(input.password, 12);
    }

    await user.save();
    await recordAudit({
      userId: req.user?.id,
      entityType: 'user',
      entityId: user.uuid,
      action: 'UPDATE',
      before,
      after: { name: user.name, role: input.role ?? before.role, isActive: user.isActive },
      ipAddress: req.ip
    });

    res.json({
      success: true,
      data: {
        uuid: user.uuid,
        name: user.name,
        email: user.email,
        role: input.role ?? before.role,
        isActive: user.isActive
      }
    });
  } catch (err) {
    next(err);
  }
});

export default router;