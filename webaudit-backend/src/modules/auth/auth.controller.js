const authService = require('./auth.service');
const { ok } = require('../../utils/response.util');

exports.register = async (req, res, next) => {
  try {
    await authService.register(req.body, { ip: req.ip });
    return ok(res, null, 'Compte créé.', 201);
  } catch (err) { next(err); }
};

exports.verifyEmail = async (req, res, next) => {
  try {
    await authService.verifyEmail(req.body.token);
    return ok(res, null, 'Adresse confirmée, vous pouvez vous connecter.');
  } catch (err) { next(err); }
};

exports.login = async (req, res, next) => {
  try {
    return ok(res, await authService.login(req.body), 'Connexion réussie');
  } catch (err) { next(err); }
};

exports.refresh = async (req, res, next) => {
  try {
    return ok(res, await authService.refresh(req.body.refreshToken));
  } catch (err) { next(err); }
};

exports.logout = async (req, res, next) => {
  try {
    await authService.logout(req.user.id);
    return ok(res, null, 'Déconnexion réussie');
  } catch (err) { next(err); }
};

exports.forgotPassword = async (req, res, next) => {
  try {
    await authService.forgotPassword(req.body.email);
    return ok(res, null, 'Si un compte existe avec cet email, un lien de réinitialisation a été envoyé.');
  } catch (err) { next(err); }
};

exports.resetPassword = async (req, res, next) => {
  try {
    await authService.resetPassword(req.body.token, req.body.password);
    return ok(res, null, 'Mot de passe mis à jour, vous pouvez vous connecter.');
  } catch (err) { next(err); }
};

exports.me = async (req, res, next) => {
  try {
    return ok(res, await authService.me(req.user.id));
  } catch (err) { next(err); }
};
