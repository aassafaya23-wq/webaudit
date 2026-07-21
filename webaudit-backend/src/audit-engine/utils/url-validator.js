/**
 * URL Validator — Étape 4 (corrigé étape 9)
 * Protection SSRF complète avec validation post-redirection + DNS resolution
 * + verification reelle du status HTTP avant de considerer une URL "valide"
 */

const axios = require('axios');
const dns = require('dns').promises;
const logger = require('../../utils/logger');

// Bug corrige (etape 9) : de nombreux sites (Wikipedia, sites derriere un WAF)
// renvoient 403 aux requetes sans User-Agent, ce qui rejetait a tort des URLs
// parfaitement valides et accessibles a un vrai navigateur.
const VALIDATOR_USER_AGENT = 'Mozilla/5.0 (compatible; WebAuditProBot/1.0; +https://webaudit.local/bot)';

// Plages d'IP privees
const PRIVATE_IP_RANGES = [
  { start: '0.0.0.0', end: '0.255.255.255' },
  { start: '10.0.0.0', end: '10.255.255.255' },
  { start: '127.0.0.0', end: '127.255.255.255' },
  { start: '169.254.0.0', end: '169.254.255.255' },
  { start: '172.16.0.0', end: '172.31.255.255' },
  { start: '192.0.0.0', end: '192.0.0.255' },
  { start: '192.0.2.0', end: '192.0.2.255' },
  { start: '192.88.99.0', end: '192.88.99.255' },
  { start: '192.168.0.0', end: '192.168.255.255' },
  { start: '198.18.0.0', end: '198.19.255.255' },
  { start: '198.51.100.0', end: '198.51.100.255' },
  { start: '203.0.113.0', end: '203.0.113.255' },
  { start: '224.0.0.0', end: '239.255.255.255' },
  { start: '240.0.0.0', end: '255.255.255.254' },
];

const BLOCKED_HOSTS = ['localhost', '127.0.0.1', '::1', '[::1]'];

function ipToNumber(ip) {
  const parts = ip.split('.');
  if (parts.length !== 4) return null;

  let num = 0;
  for (let i = 0; i < 4; i++) {
    const part = parseInt(parts[i], 10);
    if (isNaN(part) || part < 0 || part > 255) return null;
    num = num * 256 + part;
  }
  return num;
}

function isPrivateIP(ip) {
  if (BLOCKED_HOSTS.includes(ip.toLowerCase())) {
    return true;
  }

  const ipNum = ipToNumber(ip);
  if (ipNum === null) {
    return true;
  }

  for (const range of PRIVATE_IP_RANGES) {
    const startNum = ipToNumber(range.start);
    const endNum = ipToNumber(range.end);
    if (ipNum >= startNum && ipNum <= endNum) {
      return true;
    }
  }

  return false;
}

/**
 * Resout un hostname en IP puis verifie si cette IP est privee.
 * Corrige un bug ou tout hostname textuel (example.com) etait bloque a tort
 * faute de resolution DNS.
 */
async function isPrivateHostname(hostname) {
  if (BLOCKED_HOSTS.includes(hostname.toLowerCase())) return true;

  if (ipToNumber(hostname) !== null) {
    return isPrivateIP(hostname);
  }

  try {
    const { address } = await dns.lookup(hostname);
    return isPrivateIP(address);
  } catch {
    return true;
  }
}

/**
 * Valider une URL (avant et apres redirections)
 * @param {string} rawUrl - URL a valider
 * @returns {Promise<{valid: boolean, finalUrl: string, error?: string}>}
 */
async function validateUrl(rawUrl) {
  try {
    const url = new URL(rawUrl);

    if (!['http:', 'https:'].includes(url.protocol)) {
      return { valid: false, error: 'Protocol not allowed (use http/https)' };
    }

    if (await isPrivateHostname(url.hostname)) {
      return { valid: false, error: 'Private IP or localhost not allowed' };
    }

    let response = await axios.head(rawUrl, {
      maxRedirects: 5,
      timeout: 10000,
      validateStatus: () => true,
      headers: { 'User-Agent': VALIDATOR_USER_AGENT },
    });

    if (response.status === 405 || response.status === 501) {
      response = await axios.get(rawUrl, {
        maxRedirects: 5,
        timeout: 10000,
        validateStatus: () => true,
        headers: { 'User-Agent': VALIDATOR_USER_AGENT },
        maxContentLength: 1024,
        maxBodyLength: 1024,
      });
    }

    if (response.status >= 400) {
      return {
        valid: false,
        error: `Le site a repondu avec le statut ${response.status} (${response.statusText || 'erreur'})`,
      };
    }

    const finalUrl = response.request.res.responseUrl || rawUrl;
    const finalUrlObj = new URL(finalUrl);

    if (await isPrivateHostname(finalUrlObj.hostname)) {
      return { valid: false, error: 'Redirected to private IP (SSRF)' };
    }

    return { valid: true, finalUrl };
  } catch (err) {
    logger.warn('URL validation error:', err.message);
    return { valid: false, error: err.message };
  }
}

/**
 * Valider l'URL ET verifier qu'elle repond (HEAD request)
 */
async function validateAndPing(rawUrl) {
  const validation = await validateUrl(rawUrl);
  if (!validation.valid) {
    return { valid: false, error: validation.error };
  }

  try {
    const response = await axios.head(validation.finalUrl, {
      timeout: 10000,
      validateStatus: (status) => status < 500,
      headers: { 'User-Agent': VALIDATOR_USER_AGENT },
    });

    return {
      valid: response.status !== 404,
      finalUrl: validation.finalUrl,
      statusCode: response.status,
    };
  } catch (err) {
    return { valid: false, error: err.message };
  }
}

module.exports = {
  validateUrl,
  validateAndPing,
  isPrivateIP,
  isPrivateHostname,
};