/**
 * Utilitaires de cookies (analyse, écriture, signature HMAC) sans dépendance.
 */
'use strict';

const crypto = require('node:crypto');
const config = require('../config');

function parseCookies(header = '') {
  const out = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx < 0) continue;
    const key = part.slice(0, idx).trim();
    if (!key || key in out) continue;
    try { out[key] = decodeURIComponent(part.slice(idx + 1).trim()); } catch { /* cookie malformé ignoré */ }
  }
  return out;
}

/** Options par défaut : HttpOnly, SameSite=Lax, Secure en production. */
function setCookie(res, name, value, { maxAgeMs, httpOnly = true, sameSite = 'Lax' } = {}) {
  let c = `${name}=${encodeURIComponent(value)}; Path=/; SameSite=${sameSite}`;
  if (httpOnly) c += '; HttpOnly';
  if (config.isProduction) c += '; Secure';
  if (maxAgeMs !== undefined) c += `; Max-Age=${Math.floor(maxAgeMs / 1000)}`;
  res.append('Set-Cookie', c);
}

function clearCookie(res, name) {
  res.append('Set-Cookie', `${name}=; Path=/; Max-Age=0; SameSite=Lax; HttpOnly${config.isProduction ? '; Secure' : ''}`);
}

function sign(value) {
  const mac = crypto.createHmac('sha256', config.sessionSecret).update(value).digest('base64url');
  return `${value}.${mac}`;
}

function unsign(signed) {
  if (typeof signed !== 'string') return null;
  const idx = signed.lastIndexOf('.');
  if (idx < 0) return null;
  const value = signed.slice(0, idx);
  const expected = sign(value);
  const a = Buffer.from(signed);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b) ? value : null;
}

module.exports = { parseCookies, setCookie, clearCookie, sign, unsign };
