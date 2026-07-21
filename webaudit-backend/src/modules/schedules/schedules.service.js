const scheduleModel = require('./schedules.model');
const projectModel = require('../projects/projects.model');

function httpError(message, status) {
  const err = new Error(message);
  err.status = status;
  err.expose = true;
  return err;
}

const FREQUENCIES = ['daily', 'weekly', 'monthly'];

function validatePayload(payload) {
  const frequency = payload.frequency;
  const hour = payload.hour;
  const dayOfWeek = payload.dayOfWeek;
  const dayOfMonth = payload.dayOfMonth;

  if (FREQUENCIES.indexOf(frequency) === -1) {
    throw httpError('frequency doit etre : ' + FREQUENCIES.join(', '), 400);
  }
  const h = Number(hour);
  if (!Number.isInteger(h) || h < 0 || h > 23) {
    throw httpError('hour doit etre un entier entre 0 et 23', 400);
  }
  if (frequency === 'weekly') {
    const d = Number(dayOfWeek);
    if (!Number.isInteger(d) || d < 0 || d > 6) {
      throw httpError('dayOfWeek doit etre un entier entre 0 et 6', 400);
    }
  }
  if (frequency === 'monthly') {
    const d = Number(dayOfMonth);
    if (!Number.isInteger(d) || d < 1 || d > 31) {
      throw httpError('dayOfMonth doit etre un entier entre 1 et 31', 400);
    }
  }
}

exports.create = async function (projectId, userId, payload) {
  const project = await projectModel.findById(projectId, userId);
  if (!project) throw httpError('Projet introuvable', 404);

  validatePayload(payload);

  const id = await scheduleModel.create({
    projectId: projectId,
    frequency: payload.frequency,
    hour: Number(payload.hour),
    dayOfWeek: payload.frequency === 'weekly' ? Number(payload.dayOfWeek) : null,
    dayOfMonth: payload.frequency === 'monthly' ? Number(payload.dayOfMonth) : null,
  });

  return scheduleModel.findByIdForUser(id, userId);
};

exports.listForProject = async function (projectId, userId) {
  const project = await projectModel.findById(projectId, userId);
  if (!project) throw httpError('Projet introuvable', 404);
  return scheduleModel.findByProject(projectId);
};

exports.update = async function (scheduleId, userId, payload) {
  const existing = await scheduleModel.findByIdForUser(scheduleId, userId);
  if (!existing) throw httpError('Planification introuvable', 404);

  validatePayload(payload);

  await scheduleModel.update(scheduleId, {
    frequency: payload.frequency,
    hour: Number(payload.hour),
    dayOfWeek: payload.frequency === 'weekly' ? Number(payload.dayOfWeek) : null,
    dayOfMonth: payload.frequency === 'monthly' ? Number(payload.dayOfMonth) : null,
  });

  return scheduleModel.findByIdForUser(scheduleId, userId);
};

exports.toggle = async function (scheduleId, userId) {
  const existing = await scheduleModel.findByIdForUser(scheduleId, userId);
  if (!existing) throw httpError('Planification introuvable', 404);

  await scheduleModel.setActive(scheduleId, !existing.is_active);
  return scheduleModel.findByIdForUser(scheduleId, userId);
};

exports.remove = async function (scheduleId, userId) {
  const existing = await scheduleModel.findByIdForUser(scheduleId, userId);
  if (!existing) throw httpError('Planification introuvable', 404);
  await scheduleModel.remove(scheduleId);
};