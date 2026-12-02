import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import app  from '../app';
import { sequelize } from '../database/connection';
import { env } from '../config/env';

describe('Phase 1 Auth & RBAC Integration', () => {
  beforeAll(async () => {
    await sequelize.authenticate();
  });

  afterAll(async () => {
    await sequelize.close();
  });

  it('rejects invalid credentials with 401', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: env.SEED_ADMIN_EMAIL, password: 'WrongPassword!' });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('logs in seeded Admin user, returns JWT, and allows /auth/me', async () => {
    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: env.SEED_ADMIN_EMAIL, password: env.SEED_ADMIN_PASSWORD });

    expect(loginRes.status).toBe(200);
    expect(loginRes.body.success).toBe(true);
    expect(loginRes.body.data.user.role).toBe('Admin');

    const token = loginRes.body.data.accessToken;
    const meRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${token}`);

    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.email).toBe(env.SEED_ADMIN_EMAIL);
  });
});