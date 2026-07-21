require('dotenv').config();
const request = require('supertest');
const app = require('../../src/app');
const { pool } = require('../../src/config/database');
const { validateUrl } = require('../../src/audit-engine/utils/url-validator');

const STRONG_PASSWORD = 'Password123!';

afterAll(async () => {
  await pool.end();
});

describe('url-validator.js - validateUrl (site reel obligatoire)', () => {
  test('accepte un site reel qui repond 200 (example.com)', async () => {
    const result = await validateUrl('https://example.com');
    expect(result.valid).toBe(true);
  });

  test('refuse une page reelle qui nexiste pas (404)', async () => {
    const result = await validateUrl('https://example.com/page-inexistante-xyz123');
    expect(result.valid).toBe(false);
  });

  test('refuse un domaine qui nexiste pas du tout', async () => {
    const result = await validateUrl('https://ce-domaine-n-existe-vraiment-pas-987654321.com');
    expect(result.valid).toBe(false);
  });

  test('accepte un site reel protege (wikipedia.org)', async () => {
    const result = await validateUrl('https://www.wikipedia.org');
    expect(result.valid).toBe(true);
    expect(result.finalUrl).toMatch(/wikipedia/);
  });
});

describe('POST /api/v1/projects - le site doit etre reel et accessible', () => {
  let accessToken;
  let email;

  beforeAll(async () => {
    email = `test-urlreal-${Date.now()}@example.com`;
    await request(app).post('/api/v1/auth/register').send({ name: 'URL Real Test', email, password: STRONG_PASSWORD });
    const loginRes = await request(app).post('/api/v1/auth/login').send({ email, password: STRONG_PASSWORD });
    accessToken = loginRes.body.data.accessToken;
  });

  afterAll(async () => {
    await pool.execute('DELETE FROM users WHERE email = ?', [email]);
  });

  test('refuse un site qui nexiste pas reellement', async () => {
    const res = await request(app)
      .post('/api/v1/projects')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ name: 'Site Faux', url: 'https://example.com/page-qui-nexiste-pas-du-tout' });

    expect(res.status).toBe(422);

    const [rows] = await pool.execute('SELECT id FROM projects WHERE name = ?', ['Site Faux']);
    expect(rows).toHaveLength(0);
  });

  test('accepte un site reellement accessible', async () => {
    const res = await request(app)
      .post('/api/v1/projects')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ name: 'Site Vrai', url: 'https://example.com' });

    expect(res.status).toBe(201);

    await pool.execute('DELETE FROM projects WHERE id = ?', [res.body.data.id]);
  });
});
