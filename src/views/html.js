/**
 * Mini moteur de gabarits basé sur les « tagged templates » JavaScript.
 * Toute valeur interpolée est échappée par défaut (protection XSS) ;
 * seul le contenu produit par html`` ou raw() est inséré tel quel.
 */
'use strict';

class SafeHtml {
  constructor(value) { this.value = value; }
  toString() { return this.value; }
}

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '`': '&#96;' };

function escapeHtml(value) {
  return String(value).replace(/[&<>"'`]/g, (c) => ESCAPES[c]);
}

function render(value) {
  if (value === null || value === undefined || value === false) return '';
  if (value instanceof SafeHtml) return value.value;
  if (Array.isArray(value)) return value.map(render).join('');
  return escapeHtml(value);
}

/** Gabarit HTML sûr : html`<p>${texte}</p>` */
function html(strings, ...values) {
  let out = strings[0];
  for (let i = 0; i < values.length; i += 1) out += render(values[i]) + strings[i + 1];
  return new SafeHtml(out);
}

/** Insère du HTML de confiance sans échappement (à n'utiliser qu'avec des constantes). */
function raw(value) { return new SafeHtml(String(value)); }

/** Construit une liste d'attributs booléens/valeurs : attrs({ required: true, maxlength: 20 }) */
function attrs(obj = {}) {
  const parts = [];
  for (const [k, v] of Object.entries(obj)) {
    if (v === false || v === null || v === undefined) continue;
    parts.push(v === true ? k : `${k}="${escapeHtml(v)}"`);
  }
  return raw(parts.length ? ` ${parts.join(' ')}` : '');
}

module.exports = { html, raw, attrs, escapeHtml, SafeHtml };
