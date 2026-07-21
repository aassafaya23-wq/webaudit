const projectModel = require('./projects.model');
const { validateUrl: validateUrlSSRF } = require('../../audit-engine/utils/url-validator');

const httpError = (message, status) => Object.assign(new Error(message), { status, expose: true });

/** BF-02 ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â Validation d'URL : format + protocole + protection SSRF complete
 * (IP privees bloquees avant ET apres redirections, status HTTP reel verifie). */
async function validateUrl(rawUrl) {
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw httpError('URL invalide', 400);
  }
  if (!['http:', 'https:'].includes(parsed.protocol)) {
    throw httpError('Seuls les protocoles http et https sont acceptes', 400);
  }

  const result = await validateUrlSSRF(parsed.href);
  if (!result.valid) {
    throw httpError("Cette URL n'est pas valide ou le site n'existe pas. Veuillez saisir une URL valide.", 422);
  }
  return result.finalUrl;
}

exports.validateUrl = validateUrl;

exports.create = async (userId, data) => {
  const url = await validateUrl(data.url);
  const id = await projectModel.create({ userId, ...data, url });
  return projectModel.findById(id, userId);
};

exports.list = (userId, query) => projectModel.listByUser(userId, query);

exports.getOne = async (id, userId) => {
  const project = await projectModel.findById(id, userId);
  if (!project) throw httpError('Projet introuvable', 404);
  return project;
};

exports.update = async (id, userId, data) => {
  await exports.getOne(id, userId);
  const url = await validateUrl(data.url);
  await projectModel.update(id, userId, { ...data, url });
  return projectModel.findById(id, userId);
};

exports.remove = async (id, userId) => {
  const removed = await projectModel.remove(id, userId);
  if (!removed) throw httpError('Projet introuvable', 404);
};