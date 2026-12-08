/**
 * Génération des références uniques.
 * - Dossiers : REQ-<année>-XXXX, suffixe aléatoire (non énumérable) sur un alphabet
 *   sans caractères ambigus (pas de 0/O, 1/I/L) pour une dictée facile au téléphone.
 * - Devis : DEV-<année>-NNNN, séquentiel par année.
 */
'use strict';

const crypto = require('node:crypto');
const { one } = require('../db/database');

const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';

function randomSuffix(length) {
  let out = '';
  const bytes = crypto.randomBytes(length);
  for (let i = 0; i < length; i += 1) out += ALPHABET[bytes[i] % ALPHABET.length];
  return out;
}

/** Retourne une référence de dossier inédite (vérification d'unicité en base). */
async function generateRequestReference(date = new Date()) {
  const year = date.getUTCFullYear();
  for (let attempt = 0; attempt < 20; attempt += 1) {
    // 4 caractères ≈ 923 521 combinaisons/an ; on passe à 6 en cas de collisions répétées
    const ref = `REQ-${year}-${randomSuffix(attempt < 10 ? 4 : 6)}`;
    if (!(await one('SELECT 1 FROM requests WHERE reference = ?', ref))) return ref;
  }
  throw new Error('Impossible de générer une référence unique');
}

async function generateInvoiceNumber(date = new Date()) {
  const year = date.getUTCFullYear();
  const row = await one('SELECT COUNT(*) AS n FROM invoices WHERE number LIKE ?', `DEV-${year}-%`);
  return `DEV-${year}-${String(Number(row.n) + 1).padStart(4, '0')}`;
}

const REFERENCE_PATTERN = /^REQ-\d{4}-[2-9A-HJKMNP-Z]{4,6}$/;

module.exports = { generateRequestReference, generateInvoiceNumber, REFERENCE_PATTERN };
