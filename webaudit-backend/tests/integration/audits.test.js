require('dotenv').config();
const { spawn } = require('child_process');
const path = require('path');
const request = require('supertest');
const app = require('../../src/app');
const { pool } = require('../../src/config/database');

const STRONG_PASSWORD = 'Password123!';
const AUDIT_TIMEOUT_MS = 120000;
const POLL_INTERVAL_MS = 2000;

let workerProcess;

function startWorker() {
  return new Promise((resolve) => {
    workerProcess = spawn('node', [path.join(__dirname, '../../src/queue/audit.worker.js')], {
      env: process.env,
      stdio: 'pipe',
    });
    workerProcess.stdout.once('data', () => resolve());
    setTimeout(resolve, 3000);
  });
}

function stopWorker() {
  if (workerProcess) {
    workerProcess.kill('SIGTERM');
  }
}

async function waitForAuditCompletion(auditId, accessToken, timeoutMs) {
  timeoutMs = timeoutMs || AUDIT_TIMEOUT_MS;
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const res = await request(app).get(`/api/v1/audits/${auditId}/status`).set('Authorization', `Bearer ${accessToken}`);
    if (res.body.data.status === 'completed' || res.body.data.status === 'failed') {
      return res.body.data;
    }
    await new Promise((r) => setTimeout(r, POLL_INTERVAL_MS));
  }
  throw new Error(`Timeout : audit ${auditId} n a pas termine`);
}

async function createUserAndLogin(label) {
  const email = `test-${label}-${Date.now()}-${Math.floor(Math.random() * 10000)}@example.com`;
  const ip = `10.99.0.${Math.floor(Math.random() * 200) + 1}`;
  await request(app).post('/api/v1/auth/register').set('X-Forwarded-For', ip).send({ name: 'Audit Test', email, password: STRONG_PASSWORD });
  const loginRes = await request(app).post('/api/v1/auth/login').set('X-Forwarded-For', ip).send({ email, password: STRONG_PASSWORD });
  return { email, accessToken: loginRes.body.data.accessToken };
}

beforeAll(async () => {
  await startWorker();
}, 15000);

afterAll(async () => {
  stopWorker();
  await pool.end();
});

describe('Cycle de vie complet dun audit reel', () => {
  let email, accessToken, projectId, auditId;

  beforeAll(async () => {
    ({ email, accessToken } = await createUserAndLogin('audit-full'));

    const projectRes = await request(app)
      .post('/api/v1/projects')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ name: 'Site pour Audit Reel', url: 'https://example.com' });
    projectId = projectRes.body.data.id;
  }, 30000);

  afterAll(async () => {
    if (auditId) await pool.execute('DELETE FROM audits WHERE id = ?', [auditId]);
    await pool.execute('DELETE FROM projects WHERE id = ?', [projectId]);
    await pool.execute('DELETE FROM users WHERE email = ?', [email]);
  });

  test('POST /audits met en file un audit reel', async () => {
    const res = await request(app)
      .post('/api/v1/audits')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ projectId });

    expect(res.status).toBe(202);
    expect(res.body.data.status).toBe('pending');
    auditId = res.body.data.id;
  });

  test(
    'le worker reel traite laudit jusqua completion',
    async () => {
      const finalStatus = await waitForAuditCompletion(auditId, accessToken);

      expect(finalStatus.status).toBe('completed');
      expect(finalStatus.globalScore).toEqual(expect.any(Number));
    },
    AUDIT_TIMEOUT_MS + 10000
  );

  test('GET /audits/:id renvoie les 7 categories de scores', async () => {
    const res = await request(app).get(`/api/v1/audits/${auditId}`).set('Authorization', `Bearer ${accessToken}`);

    expect(res.status).toBe(200);
    const audit = res.body.data;

    const expectedCategories = ['security', 'speed', 'seo', 'content', 'geo', 'design', 'stack'];
    for (const cat of expectedCategories) {
      expect(audit.categoryScores).toHaveProperty(cat);
    }
  });
});

describe('Isolation - un audit dun autre utilisateur nest pas accessible', () => {
  let userA, userB, projectId, auditId;

  beforeAll(async () => {
    userA = await createUserAndLogin('audit-iso-a');
    userB = await createUserAndLogin('audit-iso-b');

    const projectRes = await request(app)
      .post('/api/v1/projects')
      .set('Authorization', `Bearer ${userA.accessToken}`)
      .send({ name: 'Projet Prive Audit', url: 'https://example.com' });
    projectId = projectRes.body.data.id;

    const auditRes = await request(app)
      .post('/api/v1/audits')
      .set('Authorization', `Bearer ${userA.accessToken}`)
      .send({ projectId });
    auditId = auditRes.body.data.id;
  }, 30000);

  afterAll(async () => {
    await pool.execute('DELETE FROM audits WHERE id = ?', [auditId]);
    await pool.execute('DELETE FROM projects WHERE id = ?', [projectId]);
    await pool.execute('DELETE FROM users WHERE email IN (?, ?)', [userA.email, userB.email]);
  });

  test('B ne peut pas lire le statut de laudit de A', async () => {
    const res = await request(app).get(`/api/v1/audits/${auditId}/status`).set('Authorization', `Bearer ${userB.accessToken}`);
    expect(res.status).toBe(404);
  });
});

describe('POST /api/v1/audits - validations', () => {
  let email, accessToken;

  beforeAll(async () => {
    ({ email, accessToken } = await createUserAndLogin('audit-valid'));
  });

  afterAll(async () => {
    await pool.execute('DELETE FROM users WHERE email = ?', [email]);
  });

  test('refuse un projectId inexistant', async () => {
    const res = await request(app)
      .post('/api/v1/audits')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ projectId: 999999999 });

    expect([400, 404]).toContain(res.status);
  });

  test('refuse sans authentification', async () => {
    const res = await request(app).post('/api/v1/audits').send({ projectId: 1 });
    expect(res.status).toBe(401);
  });
});
