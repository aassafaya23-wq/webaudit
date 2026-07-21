const transporter = require('../config/mailer');
const logger = require('../utils/logger');

const FRONT = process.env.FRONTEND_URL || 'http://localhost:4200';
const FROM = process.env.SMTP_FROM || 'WebAudit Pro <no-reply@webaudit.local>';

/** Version minimale (étape 2) : confirmation + reset. Complétée à l'étape 8. */
async function send(to, subject, html) {
  try {
    await transporter.sendMail({ from: FROM, to, subject, html });
  } catch (err) {
    logger.error(`Envoi email impossible (${subject}) : ${err.message}`);
    throw Object.assign(new Error("L'email n'a pas pu être envoyé, réessayez plus tard"), {
      status: 502,
      expose: true,
    });
  }
}

exports.sendVerificationEmail = (to, token) =>
  send(
    to,
    'Confirmez votre adresse — WebAudit Pro',
    `<p>Bienvenue sur WebAudit Pro !</p>
     <p>Confirmez votre adresse en cliquant sur ce lien :</p>
     <p><a href="${FRONT}/verify-email?token=${token}">Confirmer mon adresse</a></p>`
  );

exports.sendResetEmail = (to, token) =>
  send(
    to,
    'Réinitialisation de votre mot de passe — WebAudit Pro',
    `<p>Vous avez demandé la réinitialisation de votre mot de passe.</p>
     <p>Ce lien est valable <strong>1 heure</strong> :</p>
     <p><a href="${FRONT}/reset-password?token=${token}">Réinitialiser mon mot de passe</a></p>
     <p>Si vous n'êtes pas à l'origine de cette demande, ignorez cet email.</p>`
  );
