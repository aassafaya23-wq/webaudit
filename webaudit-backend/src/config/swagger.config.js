const swaggerJSDoc = require('swagger-jsdoc');

const definition = {
  openapi: '3.0.3',
  info: {
    title: 'WebAudit Pro API',
    version: '1.0.0',
    description: 'API audit de sites web sur 7 categories.',
    contact: { name: 'WebAudit Pro' },
  },
  servers: [{ url: '/api/v1', description: 'Prefixe API' }],
  tags: [
    { name: 'Auth', description: 'Inscription, connexion, profil' },
    { name: 'Projects', description: 'Gestion des projets audites' },
    { name: 'Audits', description: 'Lancement et consultation des audits' },
    { name: 'Schedules', description: 'Planifications recurrentes' },
    { name: 'Notifications', description: 'Notifications in-app' },
    { name: 'Admin', description: 'Back-office (role admin requis)' },
    { name: 'Demo', description: 'Audit demo public, sans compte' },
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
    schemas: {
      ApiResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean' },
          message: { type: 'string', nullable: true },
          data: { type: 'object', nullable: true },
        },
      },
    },
  },
  paths: {
    '/auth/register': {
      post: {
        tags: ['Auth'],
        summary: 'Creer un compte',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['name', 'email', 'password'],
                properties: {
                  name: { type: 'string' },
                  email: { type: 'string', format: 'email' },
                  password: { type: 'string', format: 'password' },
                },
              },
            },
          },
        },
        responses: {
          201: { description: 'Compte cree' },
          409: { description: 'Email deja utilise' },
        },
      },
    },
    '/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Se connecter',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email', 'password'],
                properties: {
                  email: { type: 'string', format: 'email' },
                  password: { type: 'string', format: 'password' },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Connexion reussie' },
          401: { description: 'Identifiants incorrects' },
        },
      },
    },
    '/auth/me': {
      get: {
        tags: ['Auth'],
        summary: 'Profil utilisateur connecte',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Profil' } },
      },
    },
    '/projects': {
      get: {
        tags: ['Projects'],
        summary: 'Lister mes projets',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Liste paginee' } },
      },
      post: {
        tags: ['Projects'],
        summary: 'Creer un projet',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['name', 'url'],
                properties: { name: { type: 'string' }, url: { type: 'string', format: 'uri' } },
              },
            },
          },
        },
        responses: {
          201: { description: 'Projet cree' },
          422: { description: 'URL inaccessible' },
        },
      },
    },
    '/projects/{id}': {
      get: {
        tags: ['Projects'],
        summary: 'Detail dun projet',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: { description: 'Detail' }, 404: { description: 'Introuvable' } },
      },
      delete: {
        tags: ['Projects'],
        summary: 'Supprimer un projet',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: { description: 'Supprime' } },
      },
    },
    '/audits': {
      post: {
        tags: ['Audits'],
        summary: 'Lancer un audit',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { type: 'object', required: ['projectId'], properties: { projectId: { type: 'integer' } } } } },
        },
        responses: { 202: { description: 'Audit mis en file' } },
      },
    },
    '/audits/{id}': {
      get: {
        tags: ['Audits'],
        summary: 'Detail dun audit',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: { description: 'Detail audit' } },
      },
    },
    '/audits/{id}/status': {
      get: {
        tags: ['Audits'],
        summary: 'Statut dun audit',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: { description: 'Statut' } },
      },
    },
    '/demo/audit': {
      post: {
        tags: ['Demo'],
        summary: 'Audit demo public sans compte',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['url'],
                properties: { url: { type: 'string', format: 'uri' }, fingerprint: { type: 'string' } },
              },
            },
          },
        },
        responses: {
          200: { description: 'Resultat audit demo' },
          429: { description: 'Quota demo atteint' },
        },
      },
    },
    '/projects/{projectId}/schedules': {
      get: {
        tags: ['Schedules'],
        summary: 'Lister les planifications',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'projectId', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: { description: 'Liste' } },
      },
      post: {
        tags: ['Schedules'],
        summary: 'Creer une planification',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['frequency', 'hour'],
                properties: { frequency: { type: 'string', enum: ['daily', 'weekly', 'monthly'] }, hour: { type: 'integer' } },
              },
            },
          },
        },
        responses: { 201: { description: 'Planification creee' } },
      },
    },
    '/notifications': {
      get: {
        tags: ['Notifications'],
        summary: 'Lister mes notifications',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Liste et compteur' } },
      },
    },
    '/notifications/unread-count': {
      get: {
        tags: ['Notifications'],
        summary: 'Nombre non lues',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'count' } },
      },
    },
    '/admin/stats': {
      get: {
        tags: ['Admin'],
        summary: 'Statistiques globales',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Statistiques' }, 403: { description: 'Role admin requis' } },
      },
    },
    '/admin/users': {
      get: {
        tags: ['Admin'],
        summary: 'Lister les utilisateurs',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Liste paginee' } },
      },
    },
    '/admin/queue': {
      get: {
        tags: ['Admin'],
        summary: 'Supervision de la file audits',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Liste des audits recents' } },
      },
    },
    '/admin/queue/{id}/retry': {
      post: {
        tags: ['Admin'],
        summary: 'Relancer un audit en echec',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: { description: 'Audit relance' } },
      },
    },
  },
};

const options = {
  definition,
  apis: [],
};

module.exports = swaggerJSDoc(options);
