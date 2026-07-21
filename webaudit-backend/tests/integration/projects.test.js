require('dotenv').config();
const request = require('supertest');
const app = require('../../src/app');
const { pool } = require('../../src/config/database');

const STRONG_PASSWORD = 'Password123!';
let ipCounter = 100;
const nextFakeIp = () => `10.88.0.${ipCounter++}`;

async function createUserAndLogin(label) {
  const email = `test-${label}-${Date.now()}-${Math.floor(Math.random() * 10000)}@example.com`;
  const ip = nextFakeIp();
  await request(app).post('/api/v1/auth/register').set('X-Forwarded-For', ip).send({ name: 'Projects Test', email, password: STRONG_PASSWORD });
  const loginRes = await request(app).post('/api/v1/auth/login').set('X-Forwarded-For', ip).send({ email, password: STRONG_PASSWORD });
  return { email, accessToken: loginRes.body.data.accessToken };
}

async function cleanupUser(email) {
  await pool.execute('DELETE FROM users WHERE email = ?', [email]);
}

afterAll(async () => {
  await pool.end();
});

describe('POST /api/v1/projects', () => {
  let email, accessToken;

  beforeAll(async () => {
    ({ email, accessToken } = await createUserAndLogin('proj-create'));
  });

  afterAll(async () => {
    await cleanupUser(email);
  });

  test('cree reellement un projet avec un site web accessible', async () => {
    const res = await request(app)
      .post('/api/v1/projects')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ name: 'Mon Site Example', url: 'https://example.com' });

    expect(res.status).toBe(201);
    expect(res.body.data.name).toBe('Mon Site Example');

    const [rows] = await pool.execute('SELECT id, name FROM projects WHERE id = ?', [res.body.data.id]);
    expect(rows).toHaveLength(1);

    await pool.execute('DELETE FROM projects WHERE id = ?', [res.body.data.id]);
  });

  test('refuse un site qui ne repond pas', async () => {
    const res = await request(app)
      .post('/api/v1/projects')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ name: 'Site Inexistant', url: 'https://ce-domaine-nexiste-vraiment-pas-12345.com' });

    expect(res.status).toBe(422);
  });

  test('refuse un nom trop court', async () => {
    const res = await request(app)
      .post('/api/v1/projects')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ name: 'A', url: 'https://example.com' });

    expect(res.status).toBe(400);
  });

  test('refuse sans authentification', async () => {
    const res = await request(app).post('/api/v1/projects').send({ name: 'Sans Auth', url: 'https://example.com' });
    expect(res.status).toBe(401);
  });
});

describe('GET /api/v1/projects - liste et pagination', () => {
  let email, accessToken;
  const createdIds = [];

  beforeAll(async () => {
    ({ email, accessToken } = await createUserAndLogin('proj-list'));

    const sites = [
      { name: 'Wikipedia FR', url: 'https://fr.wikipedia.org' },
      { name: 'Example Domain', url: 'https://example.com' },
      { name: 'IANA', url: 'https://www.iana.org' },
    ];
    for (const site of sites) {
      const res = await request(app).post('/api/v1/projects').set('Authorization', `Bearer ${accessToken}`).send(site);
      createdIds.push(res.body.data.id);
    }
  });

  afterAll(async () => {
    for (const id of createdIds) {
      await pool.execute('DELETE FROM projects WHERE id = ?', [id]);
    }
    await cleanupUser(email);
  });

  test('renvoie les 3 projets crees', async () => {
    const res = await request(app).get('/api/v1/projects').set('Authorization', `Bearer ${accessToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data.items.length).toBeGreaterThanOrEqual(3);
  });

  test('la recherche filtre par nom', async () => {
    const res = await request(app)
      .get('/api/v1/projects')
      .query({ search: 'Wikipedia' })
      .set('Authorization', `Bearer ${accessToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.items.length).toBeGreaterThanOrEqual(1);
  });
});

describe('Isolation entre utilisateurs', () => {
  let userA, userB;
  let projectId;

  beforeAll(async () => {
    userA = await createUserAndLogin('isolation-a');
    userB = await createUserAndLogin('isolation-b');

    const res = await request(app)
      .post('/api/v1/projects')
      .set('Authorization', `Bearer ${userA.accessToken}`)
      .send({ name: 'Projet Prive A', url: 'https://example.com' });
    projectId = res.body.data.id;
  });

  afterAll(async () => {
    await pool.execute('DELETE FROM projects WHERE id = ?', [projectId]);
    await cleanupUser(userA.email);
    await cleanupUser(userB.email);
  });

  test('le proprietaire (A) peut voir son projet', async () => {
    const res = await request(app).get(`/api/v1/projects/${projectId}`).set('Authorization', `Bearer ${userA.accessToken}`);
    expect(res.status).toBe(200);
  });

  test('un autre utilisateur (B) ne peut PAS voir le projet de A', async () => {
    const res = await request(app).get(`/api/v1/projects/${projectId}`).set('Authorization', `Bearer ${userB.accessToken}`);
    expect(res.status).toBe(404);
  });
});

describe('PUT/DELETE /api/v1/projects/:id', () => {
  let email, accessToken, projectId;

  beforeEach(async () => {
    ({ email, accessToken } = await createUserAndLogin('proj-crud'));
    const res = await request(app)
      .post('/api/v1/projects')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ name: 'Projet A Modifier', url: 'https://example.com' });
    projectId = res.body.data.id;
  });

  afterEach(async () => {
    await pool.execute('DELETE FROM projects WHERE id = ?', [projectId]);
    await cleanupUser(email);
  });

  test('met a jour reellement le nom en base', async () => {
    const res = await request(app)
      .put(`/api/v1/projects/${projectId}`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ name: 'Nouveau Nom', url: 'https://www.iana.org' });

    expect(res.status).toBe(200);
    expect(res.body.data.name).toBe('Nouveau Nom');

    const [rows] = await pool.execute('SELECT name FROM projects WHERE id = ?', [projectId]);
    expect(rows[0].name).toBe('Nouveau Nom');
  });

  test('supprime reellement le projet de la base', async () => {
    const res = await request(app).delete(`/api/v1/projects/${projectId}`).set('Authorization', `Bearer ${accessToken}`);
    expect(res.status).toBe(200);

    const [rows] = await pool.execute('SELECT id FROM projects WHERE id = ?', [projectId]);
    expect(rows).toHaveLength(0);
  });
});
