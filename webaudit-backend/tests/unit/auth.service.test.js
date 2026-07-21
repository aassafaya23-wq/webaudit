/**
 * Tests unitaires de sortie d'étape 2 : hachage, JWT, expiration du token de reset.
 * Le modèle et l'email sont mockés — aucun accès MySQL/SMTP requis.
 */
process.env.JWT_ACCESS_SECRET = 'test-access-secret';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret';
process.env.JWT_ACCESS_EXPIRES = '15m';
process.env.JWT_REFRESH_EXPIRES = '7d';

jest.mock('../../src/modules/auth/auth.model');
jest.mock('../../src/services/email.service', () => ({
  sendVerificationEmail: jest.fn().mockResolvedValue(),
  sendResetEmail: jest.fn().mockResolvedValue(),
}));
jest.mock('../../src/config/database', () => ({ pool: {} }));

const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const userModel = require('../../src/modules/auth/auth.model');
const emailService = require('../../src/services/email.service');
const authService = require('../../src/modules/auth/auth.service');

describe('auth.service', () => {
  beforeEach(() => jest.clearAllMocks());

  test('register : hache le mot de passe (bcrypt, coût 12) et envoie un email', async () => {
    userModel.findByEmail.mockResolvedValue(null);
    userModel.create.mockResolvedValue(1);

    await authService.register({ name: 'Test', email: 'a@b.fr', password: 'Password123!' });

    const args = userModel.create.mock.calls[0][0];
    expect(args.passwordHash).not.toBe('Password123!');
    expect(await bcrypt.compare('Password123!', args.passwordHash)).toBe(true);
    expect(args.passwordHash.startsWith('$2b$12$')).toBe(true);
    expect(emailService.sendVerificationEmail).toHaveBeenCalled();
  });

  test('register : refuse un email déjà utilisé (409)', async () => {
    userModel.findByEmail.mockResolvedValue({ id: 1 });
    await expect(authService.register({ name: 'x', email: 'a@b.fr', password: 'Password123!' }))
      .rejects.toMatchObject({ status: 409 });
  });

  test('login : renvoie un access JWT de 15 min et un refresh de 7 j', async () => {
    const hash = await bcrypt.hash('Password123!', 12);
    userModel.findByEmail.mockResolvedValue({
      id: 7, email: 'a@b.fr', password_hash: hash, is_verified: 1, is_active: 1, role: 'user', name: 'T',
    });
    userModel.setRefreshTokenHash.mockResolvedValue();

    const { accessToken, refreshToken } = await authService.login({ email: 'a@b.fr', password: 'Password123!' });
    const access = jwt.verify(accessToken, process.env.JWT_ACCESS_SECRET);
    const refresh = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET);

    expect(access.exp - access.iat).toBe(15 * 60);
    expect(refresh.exp - refresh.iat).toBe(7 * 24 * 3600);
  });

  test('login : mauvais mot de passe → 401', async () => {
    const hash = await bcrypt.hash('Password123!', 12);
    userModel.findByEmail.mockResolvedValue({ id: 7, password_hash: hash, is_verified: 1, is_active: 1 });
    await expect(authService.login({ email: 'a@b.fr', password: 'faux' }))
      .rejects.toMatchObject({ status: 401 });
  });

  test('forgotPassword : token de reset expirant dans 1 h', async () => {
    userModel.findByEmail.mockResolvedValue({ id: 3 });
    userModel.setResetToken.mockResolvedValue();

    const before = Date.now();
    await authService.forgotPassword('a@b.fr');
    const [, , expiresAt] = userModel.setResetToken.mock.calls[0];
    const delta = expiresAt.getTime() - before;
    expect(delta).toBeGreaterThan(59 * 60 * 1000);
    expect(delta).toBeLessThanOrEqual(60 * 60 * 1000 + 1000);
  });

  test('resetPassword : token expiré/invalide → 400', async () => {
    userModel.findByValidResetToken.mockResolvedValue(null);
    await expect(authService.resetPassword('a'.repeat(64), 'Password123!'))
      .rejects.toMatchObject({ status: 400 });
  });
});
