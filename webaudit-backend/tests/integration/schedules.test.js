require('dotenv').config();
const request = require('supertest');
const app = require('../../src/app');
const { pool } = require('../../src/config/database');

const STRONG_PASSWORD = 'Password123!';
let ipCounter = 200;
const nextFakeIp = () => `10.55.0.${ipCounter++}`;

async function createUserAndLogin(label) {
  const email = `test-${label}-${Date.now()}-${Math.floor(Math.random() * 10000)}@example.com`;
  const ip = nextFakeIp();
  await request(app).post('/api/v1/auth/register').set('X-Forwarded-For', ip).send({ name: 'Schedules Test', email, password: STRONG_PASSWORD });
  const loginRes = await request(app).post('/api/v1/auth/login').set('X-Forwarded-For', ip).send({ email, password: STRONG_PASSWORD });
  return { email, accessToken: loginRes.body.data.accessToken };
}

async function createProject(accessToken, name) {
  name = name || 'Projet Schedule Test';
  const res = await request(app)
    .post('/api/v1/projects')
    .set('Authorization', `Bearer ${accessToken}`)
    .send({ name, url: 'https://example.com' });
  return res.body.data.id;
}

async function cleanupUser(email) {
  await pool.execute('DELETE FROM users WHERE email = ?', [email]);
}

afterAll(async () => {
  await pool.end();
});

describe('POST /api/v1/projects/:projectId/schedules', () => {
  let email, accessToken, projectId;

  beforeAll(async () => {
    ({ email, accessToken } = await createUserAndLogin('sched-create'));
    projectId = await createProject(accessToken);
  });

  afterAll(async () => {
    await pool.execute('DELETE FROM schedules WHERE project_id = ?', [projectId]);
    await pool.execute('DELETE FROM projects WHERE id = ?', [projectId]);
    await cleanupUser(email);
  });

  test('cree une planification quotidienne reelle', async () => {
    const res = await request(app)
      .post(`/api/v1/projects/${projectId}/schedules`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ frequency: 'daily', hour: 8 });

    expect(res.status).toBe(201);
    expect(res.body.data.frequency).toBe('daily');
    expect(res.body.data.is_active).toBe(1);

    await pool.execute('DELETE FROM schedules WHERE id = ?', [res.body.data.id]);
  });

  test('refuse une frequence invalide', async () => {
    const res = await request(app)
      .post(`/api/v1/projects/${projectId}/schedules`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ frequency: 'hourly', hour: 8 });

    expect(res.status).toBe(400);
  });
});

describe('GET /api/v1/projects/:projectId/schedules', () => {
  let email, accessToken, projectId, scheduleId;

  beforeAll(async () => {
    ({ email, accessToken } = await createUserAndLogin('sched-list'));
    projectId = await createProject(accessToken);
    const res = await request(app).post(`/api/v1/projects/${projectId}/schedules`).set('Authorization', `Bearer ${accessToken}`).send({ frequency: 'daily', hour: 6 });
    scheduleId = res.body.data.id;
  });

  afterAll(async () => {
    await pool.execute('DELETE FROM schedules WHERE id = ?', [scheduleId]);
    await pool.execute('DELETE FROM projects WHERE id = ?', [projectId]);
    await cleanupUser(email);
  });

  test('liste les planifications creees', async () => {
    const res = await request(app).get(`/api/v1/projects/${projectId}/schedules`).set('Authorization', `Bearer ${accessToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBeGreaterThanOrEqual(1);
  });
});

describe('PATCH /api/v1/schedules/:id/toggle', () => {
  let email, accessToken, projectId, scheduleId;

  beforeEach(async () => {
    ({ email, accessToken } = await createUserAndLogin('sched-toggle'));
    projectId = await createProject(accessToken);
    const res = await request(app).post(`/api/v1/projects/${projectId}/schedules`).set('Authorization', `Bearer ${accessToken}`).send({ frequency: 'daily', hour: 8 });
    scheduleId = res.body.data.id;
  });

  afterEach(async () => {
    await pool.execute('DELETE FROM schedules WHERE id = ?', [scheduleId]);
    await pool.execute('DELETE FROM projects WHERE id = ?', [projectId]);
    await cleanupUser(email);
  });

  test('desactive reellement la planification', async () => {
    const res = await request(app).patch(`/api/v1/schedules/${scheduleId}/toggle`).set('Authorization', `Bearer ${accessToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data.is_active).toBe(0);
  });
});

describe('DELETE /api/v1/schedules/:id', () => {
  let email, accessToken, projectId, scheduleId;

  beforeEach(async () => {
    ({ email, accessToken } = await createUserAndLogin('sched-delete'));
    projectId = await createProject(accessToken);
    const res = await request(app).post(`/api/v1/projects/${projectId}/schedules`).set('Authorization', `Bearer ${accessToken}`).send({ frequency: 'daily', hour: 8 });
    scheduleId = res.body.data.id;
  });

  afterEach(async () => {
    await pool.execute('DELETE FROM projects WHERE id = ?', [projectId]);
    await cleanupUser(email);
  });

  test('supprime reellement la planification', async () => {
    const res = await request(app).delete(`/api/v1/schedules/${scheduleId}`).set('Authorization', `Bearer ${accessToken}`);
    expect(res.status).toBe(200);

    const [rows] = await pool.execute('SELECT id FROM schedules WHERE id = ?', [scheduleId]);
    expect(rows).toHaveLength(0);
  });
});
