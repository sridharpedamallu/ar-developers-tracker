import assert from 'assert';

const BASE = process.env.API_URL || 'http://localhost:4000/api/v1';
const ADMIN_EMAIL = process.env.SEED_ADMIN_EMAIL || 'admin@ardevelopers.local';
const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD || 'ChangeMe@12345';

async function runSmokeTests() {
  console.log('1. Checking /health...');
  const healthRes = await fetch(`${BASE}/health`);
  assert.strictEqual(healthRes.status, 200, 'Health endpoint should return 200');

  console.log('2. Authenticating as Admin...');
  const loginRes = await fetch(`${BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD })
  });
  assert.strictEqual(loginRes.status, 200, 'Admin login should succeed');
  const loginJson = (await loginRes.json()) as { data: { accessToken: string } };
  const token = loginJson.data.accessToken;
  const authHeaders = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };

  console.log('3. Verifying Portfolio Projects...');
  const projRes = await fetch(`${BASE}/projects`, { headers: authHeaders });
  const projJson = (await projRes.json()) as { data: { projects: Array<{ uuid: string; name: string }> } };
  assert.ok(projJson.data.projects.length >= 1, 'At least one project must exist');
  const firstProjectUuid = projJson.data.projects[0].uuid;

  console.log('4. Verifying Dashboard Analytics & Reports...');
  const dashRes = await fetch(`${BASE}/projects/${firstProjectUuid}/analytics/dashboard?months=6`, {
    headers: authHeaders
  });
  assert.strictEqual(dashRes.status, 200, 'Dashboard analytics should return 200');

  console.log('5. Verifying Global Vendors Directory...');
  const vendRes = await fetch(`${BASE}/vendors?projectUuid=${firstProjectUuid}`, { headers: authHeaders });
  assert.strictEqual(vendRes.status, 200, 'Global vendors endpoint should return 200');

  console.log('6. Verifying Full System ZIP Backup Stream...');
  const zipRes = await fetch(`${BASE}/system/backup`, { headers: { Authorization: `Bearer ${token}` } });
  assert.strictEqual(zipRes.status, 200, 'Full ZIP backup should return 200');
  const zipBuf = await zipRes.arrayBuffer();
  assert.ok(zipBuf.byteLength > 100, 'ZIP archive must be non-empty');

  console.log('All Phase 10 production smoke checks passed successfully!');
}

runSmokeTests().catch((err) => {
  console.error('Smoke test failed:', err);
  process.exit(1);
});