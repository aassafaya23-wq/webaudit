const bcrypt = require('bcrypt');
const crypto = require('crypto');
const userModel = require('./auth.model');
const emailService = require('../../services/email.service');
const { signAccess, signRefresh, verifyRefresh } = require('../../utils/jwt.util');

const sha256 = (v) => crypto.createHash('sha256').update(v).digest('hex');
const httpError = (message, status) => Object.assign(new Error(message), { status, expose: true });

/** BF-01 — Inscription directe, sans email de confirmation (login immédiat possible) */
exports.register = async ({ name, email, password }, { ip } = {}) => {
  const existing = await userModel.findByEmail(email);
  if (existing) throw httpError('Un compte existe déjà avec cet email', 409);

  const passwordHash = await bcrypt.hash(password, 12);
  await userModel.create({
    name,
    email,
    passwordHash,
    signupIp: ip,
  });
};

exports.verifyEmail = async (token) => {
  const user = await userModel.findByVerificationToken(sha256(token));
  if (!user) throw httpError('Lien de confirmation invalide ou déjà utilisé', 400);
  await userModel.markVerified(user.id);
};

/** BF-01 — Connexion : JWT access 15 min + refresh 7 j */
exports.login = async ({ email, password }) => {
  const user = await userModel.findByEmail(email);
  const dummy = '$2b$12$C6UzMDM.H6dfI/f/IKcEeO7ZFDoK0hZ0sJk1oQ1kQ1kQ1kQ1kQ1kO';
  const valid = await bcrypt.compare(password, user ? user.password_hash : dummy);
  if (!user || !valid) throw httpError('Email ou mot de passe incorrect', 401);
  if (!user.is_active) throw httpError('Ce compte a été désactivé', 403);

  const accessToken = signAccess(user);
  const refreshToken = signRefresh(user);
  await userModel.setRefreshTokenHash(user.id, sha256(refreshToken));

  return {
    accessToken,
    refreshToken,
    user: { id: user.id, name: user.name, email: user.email, role: user.role },
  };
};

/** Refresh avec rotation : l'ancien token est invalidé */
exports.refresh = async (refreshToken) => {
  let payload;
  try {
    payload = verifyRefresh(refreshToken);
  } catch {
    throw httpError('Session expirée, reconnectez-vous', 401);
  }
  const user = await userModel.findByEmail((await userModel.findById(payload.sub))?.email || '');
  if (!user || user.refresh_token_hash !== sha256(refreshToken)) {
    throw httpError('Session invalide, reconnectez-vous', 401);
  }
  const newAccess = signAccess(user);
  const newRefresh = signRefresh(user);
  await userModel.setRefreshTokenHash(user.id, sha256(newRefresh));
  return { accessToken: newAccess, refreshToken: newRefresh };
};

exports.logout = (userId) => userModel.setRefreshTokenHash(userId, null);

/** BF-01 — Mot de passe oublié : lien valable 1 h. Réponse identique que l'email existe ou non. */
exports.forgotPassword = async (email) => {
  const user = await userModel.findByEmail(email);
  if (!user) return; // pas de fuite d'existence de compte
  const rawToken = crypto.randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + 60 * 60 * 1000);
  await userModel.setResetToken(user.id, sha256(rawToken), expiresAt);
  await emailService.sendResetEmail(email, rawToken);
};

exports.resetPassword = async (token, password) => {
  const user = await userModel.findByValidResetToken(sha256(token));
  if (!user) throw httpError('Lien de réinitialisation invalide ou expiré', 400);
  await userModel.updatePassword(user.id, await bcrypt.hash(password, 12));
};

exports.me = async (userId) => {
  const user = await userModel.findById(userId);
  if (!user) throw httpError('Utilisateur introuvable', 404);
  return user;
};
