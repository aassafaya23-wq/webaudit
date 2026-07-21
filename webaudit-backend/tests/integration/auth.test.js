require('dotenv').config();
const request = require('supertest');
const app = require('../../src/app');
const { pool } = require('../../src/config/database');

const uniqueEmail = (label) => `test-${label}-${Date.now()}-${Math.floor(Math.random() * 10000)}@example.com`;
const STRONG_PASSWORD = 'Password123!';
let ipCounter = 1;
const nextFakeIp = () => `10.77.0.${ipCounter++}`;

async function cleanupUser(email) {
  await pool.execute('DELETE FROM users WHERE email = ?', [email]);
}

afterAll(async () => {
  await pool.execute("DELETE FROM users WHERE email LIKE 'test-rl-%@example.com'");
  await pool.end();
});

describe('POST /api/v1/auth/register', () => {
  const fakeIp = nextFakeIp();

  test('cree un compte reel avec un mot de passe fort', async () => {
    const email = uniqueEmail('register-ok');
    const res = await request(app)
      .post('/api/v1/auth/register')
      .set('X-Forwarded-For', fakeIp)
      .send({ name: 'Test User', email, password: STRONG_PASSWORD });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);

    const [rows] = await pool.execute('SELECT id, email, is_verified FROM users WHERE email = ?', [email]);
    expect(rows).toHaveLength(1);
    expect(rows[0].is_verified).toBe(1);

    await cleanupUser(email);
  });

  test('refuse un email deja utilise (409)', async () => {
    const ip = nextFakeIp();
    const email = uniqueEmail('register-dup');
    await request(app).post('/api/v1/auth/register').set('X-Forwarded-For', ip).send({ name: 'Premier', email, password: STRONG_PASSWORD });

    const res = await request(app)
      .post('/api/v1/auth/register')
      .set('X-Forwarded-For', ip)
      .send({ name: 'Second', email, password: STRONG_PASSWORD });

    expect(res.status).toBe(409);
    expect(res.body.success).toBe(false);

    await cleanupUser(email);
  });

  test('refuse un mot de passe faible (400)', async () => {
    const email = uniqueEmail('register-weak');
    const res = await request(app)
      .post('/api/v1/auth/register')
      .set('X-Forwarded-For', nextFakeIp())
      .send({ name: 'Test', email, password: 'abc' });

    expect(res.status).toBe(400);
    await cleanupUser(email);
  });

  test('refuse un email jetable (yopmail.com)', async () => {
    const email = `test-${Date.now()}@yopmail.com`;
    const res = await request(app)
      .post('/api/v1/auth/register')
      .set('X-Forwarded-For', nextFakeIp())
      .send({ name: 'Test', email, password: STRONG_PASSWORD });

    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/jetable/i);
  });

  test('6 tentatives declenchent le rate limit sensitiveLimiter (429)', async () => {
    const ip = nextFakeIp();
    let lastStatus;
    for (let i = 0; i < 11; i++) {
      const res = await request(app)
        .post('/api/v1/auth/register')
        .set('X-Forwarded-For', ip)
        .send({ name: 'RL', email: uniqueEmail('rl-' + i), password: STRONG_PASSWORD });
      lastStatus = res.status;
    }
    expect(lastStatus).toBe(429);
  });
});

describe('POST /api/v1/auth/login', () => {
  const fakeIp = nextFakeIp();
  let email;

  beforeAll(async () => {
    email = uniqueEmail('login');
    await request(app)
      .post('/api/v1/auth/register')
      .set('X-Forwarded-For', fakeIp)
      .send({ name: 'Login Test', email, password: STRONG_PASSWORD });
  });

  afterAll(async () => {
    await cleanupUser(email);
  });

  test('connexion reussie renvoie un accessToken et un refreshToken JWT valides', async () => {
    const res = await request(app).post('/api/v1/auth/login').set('X-Forwarded-For', fakeIp).send({ email, password: STRONG_PASSWORD });

    expect(res.status).toBe(200);
    expect(res.body.data.accessToken).toEqual(expect.any(String));
    expect(res.body.data.refreshToken).toEqual(expect.any(String));
    expect(res.body.data.user.email).toBe(email);
  });

  test('mauvais mot de passe -> 401', async () => {
    const res = await request(app).post('/api/v1/auth/login').set('X-Forwarded-For', fakeIp).send({ email, password: 'MauvaisMotDePasse1!' });
    expect(res.status).toBe(401);
  });

  test('6 tentatives erronees declenchent le rate limit loginLimiter (429)', async () => {
    const ip = nextFakeIp();
    const rateLimitEmail = uniqueEmail('ratelimit');
    let lastStatus;
    for (let i = 0; i < 6; i++) {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .set('X-Forwarded-For', ip)
        .send({ email: rateLimitEmail, password: 'WrongPassword1!' });
      lastStatus = res.status;
    }
    expect(lastStatus).toBe(429);
  });
});

describe('GET /api/v1/auth/me (protege par JWT)', () => {
  const fakeIp = nextFakeIp();
  let email;
  let accessToken;

  beforeAll(async () => {
    email = uniqueEmail('me');
    await request(app).post('/api/v1/auth/register').set('X-Forwarded-For', fakeIp).send({ name: 'Me Test', email, password: STRONG_PASSWORD });
    const loginRes = await request(app).post('/api/v1/auth/login').set('X-Forwarded-For', fakeIp).send({ email, password: STRONG_PASSWORD });
    accessToken = loginRes.body.data.accessToken;
  });

  afterAll(async () => {
    await cleanupUser(email);
  });

  test('sans token -> 401', async () => {
    const res = await request(app).get('/api/v1/auth/me');
    expect(res.status).toBe(401);
  });

  test('avec token valide -> renvoie le profil', async () => {
    const res = await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${accessToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data.email).toBe(email);
  });
});

describe('Profil utilisateur - PATCH/DELETE /api/v1/auth/me', () => {
  let email;
  let accessToken;

  beforeEach(async () => {
    const fakeIp = nextFakeIp();
    email = uniqueEmail('profile');
    await request(app).post('/api/v1/auth/register').set('X-Forwarded-For', fakeIp).send({ name: 'Profile Test', email, password: STRONG_PASSWORD });
    const loginRes = await request(app).post('/api/v1/auth/login').set('X-Forwarded-For', fakeIp).send({ email, password: STRONG_PASSWORD });
    accessToken = loginRes.body.data.accessToken;
  });

  afterEach(async () => {
    await cleanupUser(email);
  });

  test('PATCH /me met a jour le nom', async () => {
    const res = await request(app)
      .patch('/api/v1/auth/me')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ name: 'Nouveau Nom', email });

    expect(res.status).toBe(200);
    expect(res.body.data.name).toBe('Nouveau Nom');
  });

  test('PATCH /me/password refuse un mauvais mot de passe actuel', async () => {
    const res = await request(app)
      .patch('/api/v1/auth/me/password')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ currentPassword: 'Faux123!', newPassword: 'NouveauPass123!' });

    expect(res.status).toBe(400);
  });

  test('PATCH /me/password change reellement le mot de passe', async () => {
    const fakeIp = nextFakeIp();
    const newPassword = 'NouveauPass123!';
    const changeRes = await request(app)
      .patch('/api/v1/auth/me/password')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ currentPassword: STRONG_PASSWORD, newPassword });
    expect(changeRes.status).toBe(200);

    const oldLoginRes = await request(app).post('/api/v1/auth/login').set('X-Forwarded-For', fakeIp).send({ email, password: STRONG_PASSWORD });
    expect(oldLoginRes.status).toBe(401);

    const newLoginRes = await request(app).post('/api/v1/auth/login').set('X-Forwarded-For', fakeIp).send({ email, password: newPassword });
    expect(newLoginRes.status).toBe(200);
  });

  test('DELETE /me supprime reellement le compte', async () => {
    const res = await request(app)
      .delete('/api/v1/auth/me')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ password: STRONG_PASSWORD });

    expect(res.status).toBe(200);

    const [rows] = await pool.execute('SELECT id FROM users WHERE email = ?', [email]);
    expect(rows).toHaveLength(0);
  });
});
