require('dotenv').config();
const request = require('supertest');
const app = require('../../src/app');
const { pool } = require('../../src/config/database');
const { validateUrl, isPrivateHostname } = require('../../src/audit-engine/utils/url-validator');

afterAll(async () => {
  await pool.end();
});

describe('url-validator.js - isPrivateHostname (resolution DNS reelle)', () => {
  test('bloque les IP privees litterales', async () => {
    await expect(isPrivateHostname('127.0.0.1')).resolves.toBe(true);
    await expect(isPrivateHostname('192.168.1.1')).resolves.toBe(true);
    await expect(isPrivateHostname('10.0.0.5')).resolves.toBe(true);
    await expect(isPrivateHostname('172.16.0.1')).resolves.toBe(true);
    await expect(isPrivateHostname('169.254.169.254')).resolves.toBe(true);
  });

  test('bloque localhost explicitement', async () => {
    await expect(isPrivateHostname('localhost')).resolves.toBe(true);
  });

  test('naccepte pas de bloquer un domaine public reel', async () => {
    await expect(isPrivateHostname('example.com')).resolves.toBe(false);
  });
});

describe('url-validator.js - validateUrl (HTTP reel, avec redirections)', () => {
  test('autorise un site reel accessible', async () => {
    const result = await validateUrl('https://example.com');
    expect(result.valid).toBe(true);
  });

  test('bloque une IP privee des la validation initiale', async () => {
    const result = await validateUrl('http://192.168.1.1');
    expect(result.valid).toBe(false);
  });

  test('bloque les metadonnees cloud (169.254.169.254)', async () => {
    const result = await validateUrl('http://169.254.169.254/latest/meta-data/');
    expect(result.valid).toBe(false);
  });
});

describe('POST /api/v1/projects - SSRF bloque au niveau API', () => {
  let accessToken;
  let email;

  beforeAll(async () => {
    email = `test-ssrf-${Date.now()}@example.com`;
    await request(app).post('/api/v1/auth/register').send({ name: 'SSRF Test', email, password: 'Password123!' });
    const loginRes = await request(app).post('/api/v1/auth/login').send({ email, password: 'Password123!' });
    accessToken = loginRes.body.data.accessToken;
  });

  afterAll(async () => {
    await pool.execute('DELETE FROM users WHERE email = ?', [email]);
  });

  test('refuse la creation de projet avec une IP privee', async () => {
    const res = await request(app)
      .post('/api/v1/projects')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ name: 'Projet SSRF', url: 'http://169.254.169.254/latest/meta-data/' });

    expect(res.status).toBe(422);
  });

  test('accepte un site web reel et public', async () => {
    const res = await request(app)
      .post('/api/v1/projects')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ name: 'Projet Legitime', url: 'https://example.com' });

    expect(res.status).toBe(201);

    await pool.execute('DELETE FROM projects WHERE id = ?', [res.body.data.id]);
  });
});

describe('POST /api/v1/demo/audit - SSRF bloque sur endpoint public', () => {
  test('refuse une IP privee sans authentification requise', async () => {
    const res = await request(app)
      .post('/api/v1/demo/audit')
      .send({ url: 'http://169.254.169.254/latest/meta-data/', fingerprint: 'ssrf-http-test' });

    expect(res.status).toBe(422);
  });
});
