const router = require('express').Router();
const { body } = require('express-validator');
const controller = require('./auth.controller');
const validate = require('../../middlewares/validate.middleware');
const auth = require('../../middlewares/auth.middleware');
const { loginLimiter, sensitiveLimiter } = require('../../middlewares/rateLimit.middleware');

// Règles de mot de passe fort : 8+ car., 1 maj, 1 min, 1 chiffre, 1 spécial
const passwordRule = (field = 'password') =>
  body(field)
    .isLength({ min: 8 }).withMessage('8 caractères minimum')
    .matches(/[A-Z]/).withMessage('Une majuscule requise')
    .matches(/[a-z]/).withMessage('Une minuscule requise')
    .matches(/\d/).withMessage('Un chiffre requis')
    .matches(/[^A-Za-z0-9]/).withMessage('Un caractère spécial requis');

router.post('/register', sensitiveLimiter, [
  body('name').trim().isLength({ min: 2, max: 100 }).withMessage('Nom invalide'),
  body('email').isEmail().normalizeEmail().withMessage('Email invalide'),
  passwordRule(),
], validate, controller.register);

router.post('/verify-email', [body('token').isHexadecimal().isLength({ min: 64, max: 64 })], validate, controller.verifyEmail);

router.post('/login', loginLimiter, [
  body('email').isEmail().normalizeEmail(),
  body('password').notEmpty(),
], validate, controller.login);

router.post('/refresh', [body('refreshToken').isJWT()], validate, controller.refresh);
router.post('/logout', auth, controller.logout);

router.post('/forgot-password', sensitiveLimiter, [body('email').isEmail().normalizeEmail()], validate, controller.forgotPassword);
router.post('/reset-password', [
  body('token').isHexadecimal().isLength({ min: 64, max: 64 }),
  passwordRule(),
], validate, controller.resetPassword);

router.get('/me', auth, controller.me);

module.exports = router;
