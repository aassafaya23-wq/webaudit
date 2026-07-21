const logger = require('../../utils/logger');
const tls = require('tls');

function checkTlsCertificate(url) {
  return new Promise(function (resolve) {
    var hostname;
    try {
      hostname = new URL(url).hostname;
    } catch (e) {
      return resolve(null);
    }
    if (!url.startsWith('https')) return resolve(null);

    var socket = tls.connect(443, hostname, { servername: hostname, timeout: 8000, rejectUnauthorized: false }, function () {
      var cert = socket.getPeerCertificate();
      socket.end();
      if (!cert || !cert.valid_to) return resolve(null);

      var validTo = new Date(cert.valid_to);
      var daysRemaining = Math.round((validTo.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
      resolve({
        daysRemaining: daysRemaining,
        issuer: (cert.issuer && (cert.issuer.O || cert.issuer.CN)) || 'Inconnu',
        validTo: cert.valid_to
      });
    });

    socket.on('error', function () { resolve(null); });
    socket.on('timeout', function () { socket.destroy(); resolve(null); });
  });
}

async function analyzeSecurity(data, auditId) {
  logger.info('[Audit ' + auditId + '] Analyzing security...');

  var issues = [];
  var headers = (data.headers && data.headers.headers) || {};

  if (!data.url.startsWith('https')) {
    issues.push({ code: 'SEC_NO_HTTPS', severity: 'critical', title: 'Not HTTPS' });
  }

  var securityHeaders = {
    'strict-transport-security': 'SEC_NO_HSTS',
    'content-security-policy': 'SEC_NO_CSP',
    'x-frame-options': 'SEC_NO_XFRAME',
    'x-content-type-options': 'SEC_NO_XTYPE',
    'referrer-policy': 'SEC_NO_REFERRER'
  };

  for (var header in securityHeaders) {
    if (!headers[header]) {
      issues.push({ code: securityHeaders[header], severity: 'major', title: 'Missing ' + header });
    }
  }

  if (headers['server']) {
    issues.push({ code: 'SEC_SERVER_VERSION_EXPOSED', severity: 'minor', title: 'Server: ' + headers['server'] });
  }

  var certInfo = await checkTlsCertificate(data.url);
  if (certInfo) {
    if (certInfo.daysRemaining < 0) {
      issues.push({
        code: 'SEC_CERT_EXPIRED',
        severity: 'critical',
        title: 'Certificat SSL expire depuis ' + Math.abs(certInfo.daysRemaining) + ' jour(s) (emetteur : ' + certInfo.issuer + ')'
      });
    } else if (certInfo.daysRemaining <= 30) {
      issues.push({
        code: 'SEC_CERT_EXPIRING',
        severity: 'major',
        title: 'Certificat SSL expire dans ' + certInfo.daysRemaining + ' jour(s) (emetteur : ' + certInfo.issuer + ')'
      });
    }
  }

  return { score: Math.max(30, 100 - issues.length * 8), issues: issues };
}

module.exports = { analyzeSecurity: analyzeSecurity };
