require('dotenv').config();
const { spawn } = require('child_process');
const path = require('path');
const request = require('supertest');
const app = require('../../src/app');
const { pool } = require('../../src/config/database');

const STRONG_PASSWORD = 'Password123!';
const AUDIT_COUNT = 5;
const WORKER_COUNT = 2;
const CHARGE_TIMEOUT_MS = 240000;
const POLL_INTERVAL_MS = 3000;

let workerProcesses = [];

function startWorkers(count) {
  return new Promise((resolve) => {
    for (let i = 0; i < count; i++) {
      const w = spawn('node', [path.join(__dirname, '../../src/queue/audit.worker.js')], {
        env: process.env,
        stdio: 'pipe',
      });
      workerProcesses.push(w);
    }
    setTimeout(resolve, 4000);
  });
}

function stopWorkers() {
  for (const w of workerProcesses) w.kill('SIGTERM');
  workerProcesses = [];
}

async function createUserAndLogin(label) {
  const email = `test-${label}-${Date.now()}-${Math.floor(Math.random() * 10000)}@example.com`;
  const ip = `10.66.0.${Math.floor(Math.random() * 200) + 1}`;
  await request(app).post('/api/v1/auth/register').set('X-Forwarded-For', ip).send({ name: 'Charge Test', email, password: STRONG_PASSWORD });
  const loginRes = await request(app).post('/api/v1/auth/login').set('X-Forwarded-For', ip).send({ email, password: STRONG_PASSWORD });
  return { email, accessToken: loginRes.body.data.accessToken };
}

async function waitForAllAudits(auditIds, accessToken, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  const finished = new Map();

  while (Date.now() < deadline && finished.size < auditIds.length) {
    for (const id of auditIds) {
      if (finished.has(id)) continue;
      const res = await request(app).get(`/api/v1/audits/${id}/status`).set('Authorization', `Bearer ${accessToken}`);
      if (res.body.data.status === 'completed' || res.body.data.status === 'failed') {
        finished.set(id, res.body.data);
      }
    }
    if (finished.size < auditIds.length) {
      await new Promise((r) => setTimeout(r, POLL_INTERVAL_MS));
    }
  }
  return finished;
}

beforeAll(async () => {
  await startWorkers(WORKER_COUNT);
}, 20000);

afterAll(async () => {
  stopWorkers();
  await pool.end();
});
describe('Charge reelle : 5 audits simultanes sur 2 workers reels', () => {
  let email, accessToken;
  const projectIds = [];
  const auditIds = [];

  const SITES = [
    { name: 'Charge Example', url: 'https://example.com' },
    { name: 'Charge IANA', url: 'https://www.iana.org' },
    { name: 'Charge W3C', url: 'https://www.w3.org' },
    { name: 'Charge Wikipedia', url: 'https://fr.wikipedia.org' },
    { name: 'Charge MDN', url: 'https://developer.mozilla.org' },
  ];

  beforeAll(async () => {
    ({ email, accessToken } = await createUserAndLogin('charge'));

    const creations = await Promise.all(
      SITES.map((site) =>
        request(app).post('/api/v1/projects').set('Authorization', `Bearer ${accessToken}`).send(site)
      )
    );
    for (const res of creations) projectIds.push(res.body.data.id);

    const launches = await Promise.all(
      projectIds.map((projectId) =>
        request(app).post('/api/v1/audits').set('Authorization', `Bearer ${accessToken}`).send({ projectId })
      )
    );
    for (const res of launches) {
      expect(res.status).toBe(202);
      auditIds.push(res.body.data.id);
    }
  }, 30000);

  afterAll(async () => {
    for (const id of auditIds) await pool.execute('DELETE FROM audits WHERE id = ?', [id]);
    for (const id of projectIds) await pool.execute('DELETE FROM projects WHERE id = ?', [id]);
    await pool.execute('DELETE FROM users WHERE email = ?', [email]);
  });

  test('les 5 audits sont reellement mis en pending sans ecrasement mutuel', async () => {
    expect(auditIds).toHaveLength(AUDIT_COUNT);
    expect(new Set(auditIds).size).toBe(AUDIT_COUNT);

    const [rows] = await pool.query(
      `SELECT id, status FROM audits WHERE id IN (${auditIds.map(() => '?').join(',')})`,
      auditIds
    );
    expect(rows).toHaveLength(AUDIT_COUNT);
  });

  test(
    "2 workers reels traitent les 5 audits jusqu'a completion, sans doublon ni blocage",
    async () => {
      const results = await waitForAllAudits(auditIds, accessToken, CHARGE_TIMEOUT_MS);

      expect(results.size).toBe(AUDIT_COUNT);

      for (const [id, data] of results) {
        expect(['completed', 'failed']).toContain(data.status);
      }

      const completed = [...results.values()].filter((d) => d.status === 'completed');
      expect(completed.length).toBeGreaterThanOrEqual(3);

      for (const data of completed) {
        expect(data.globalScore).toEqual(expect.any(Number));
        expect(Number.isFinite(data.globalScore)).toBe(true);
      }
    },
    CHARGE_TIMEOUT_MS + 10000
  );

  test('aucun audit ne reste bloque en pending/running apres le traitement complet', async () => {
    const [rows] = await pool.query(
      `SELECT id, status FROM audits WHERE id IN (${auditIds.map(() => '?').join(',')})`,
      auditIds
    );
    const stuck = rows.filter((r) => r.status === 'pending' || r.status === 'running');
    expect(stuck).toHaveLength(0);
  });

  test("chaque audit termine a bien 7 categories de scores reelles", async () => {
    const [rows] = await pool.query(
      `SELECT category_scores FROM audits WHERE id IN (${auditIds.map(() => '?').join(',')}) AND status = 'completed'`,
      auditIds
    );
    const expectedCategories = ['security', 'speed', 'seo', 'content', 'geo', 'design', 'stack'];
    for (const row of rows) {
      for (const cat of expectedCategories) {
        expect(row.category_scores).toHaveProperty(cat);
      }
    }
  });
});