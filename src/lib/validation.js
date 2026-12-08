/**
 * Validations côté serveur (source de vérité ; la validation côté client n'est
 * qu'un confort d'utilisation). Chaque validateur retourne { data, errors } où
 * `errors` associe un nom de champ à un message en français compréhensible.
 */
'use strict';

const { COLLECTION_SLOTS } = require('./domain');

const EMAIL_RE = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[a-z]{2,}$/i;
const PHONE_RE = /^\+?[0-9 .\-()]{8,22}$/;

function str(v, max = 2000) {
  if (v === undefined || v === null) return '';
  return String(Array.isArray(v) ? v[0] : v).replace(/\u0000/g, '').trim().slice(0, max);
}
function bool(v) { return v === 'on' || v === '1' || v === 'true' || v === true; }

function isEmail(v) { return v.length <= 160 && EMAIL_RE.test(v); }
function isPhone(v) { return PHONE_RE.test(v) && v.replace(/\D/g, '').length >= 8; }

/** Date ISO (AAAA-MM-JJ) du jour + n jours, en UTC. */
function isoDayOffset(days) {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Valide le formulaire de demande multi-étapes. */
async function validateRequestForm(body, { serviceExists }) {
  const errors = {};
  const data = {
    beneficiary_type: str(body.beneficiary_type, 10),
    beneficiary_name: str(body.beneficiary_name, 120),
    beneficiary_relation: str(body.beneficiary_relation, 60),
    needs_reduced_mobility: bool(body.needs_reduced_mobility),
    needs_home_collection: bool(body.needs_home_collection),
    prefers_phone_call: bool(body.prefers_phone_call),
    accessibility_notes: str(body.accessibility_notes, 500),
    service_id: Number.parseInt(str(body.service_id, 10), 10) || null,
    target_administration: str(body.target_administration, 120),
    urgency: str(body.urgency, 10) || 'STANDARD',
    description: str(body.description, 2000),
    delivery_mode: str(body.delivery_mode, 10),
    collection_address: str(body.collection_address, 300),
    collection_date: str(body.collection_date, 10),
    collection_slot: str(body.collection_slot, 20),
    contact_name: str(body.contact_name, 120),
    contact_phone: str(body.contact_phone, 25),
    contact_whatsapp: bool(body.contact_whatsapp),
    contact_email: str(body.contact_email, 160).toLowerCase(),
    consent: bool(body.consent),
    create_account: bool(body.create_account),
    password: typeof body.password === 'string' ? body.password : '',
    password_confirm: typeof body.password_confirm === 'string' ? body.password_confirm : '',
  };

  // --- Étape 1 : bénéficiaire
  if (!['SELF', 'PROCHE'].includes(data.beneficiary_type)) {
    errors.beneficiary_type = 'Indiquez pour qui est la demande.';
  }
  if (data.beneficiary_type === 'PROCHE') {
    if (data.beneficiary_name.length < 2) errors.beneficiary_name = 'Indiquez le nom complet de votre proche.';
    if (data.beneficiary_relation.length < 2) errors.beneficiary_relation = 'Précisez votre lien avec cette personne (ex. : fille, tuteur).';
  }

  // --- Étape 2 : prestation
  if (!data.service_id || !(await serviceExists(data.service_id))) errors.service_id = 'Choisissez un service dans la liste.';
  if (data.target_administration.length < 2) errors.target_administration = 'Indiquez l\u2019administration concernée.';
  if (!['STANDARD', 'EXPRESS'].includes(data.urgency)) errors.urgency = 'Choisissez un niveau d\u2019urgence.';
  if (data.description.length < 10) errors.description = 'Décrivez votre besoin en quelques mots (10 caractères minimum).';

  // --- Étape 3 : remise des pièces
  if (!['UPLOAD', 'COLLECTE'].includes(data.delivery_mode)) {
    errors.delivery_mode = 'Choisissez comment nous transmettre vos pièces.';
  } else if (data.delivery_mode === 'COLLECTE') {
    if (data.collection_address.length < 8) errors.collection_address = 'Indiquez l\u2019adresse complète de collecte (quartier, rue, repère).';
    const min = isoDayOffset(1);
    const max = isoDayOffset(60);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data.collection_date)) {
      errors.collection_date = 'Choisissez une date de collecte.';
    } else if (data.collection_date < min || data.collection_date > max) {
      errors.collection_date = 'La date de collecte doit être comprise entre demain et les 60 prochains jours.';
    } else if (new Date(`${data.collection_date}T00:00:00Z`).getUTCDay() === 0) {
      errors.collection_date = 'Les collectes n\u2019ont pas lieu le dimanche. Choisissez un autre jour.';
    }
    if (!COLLECTION_SLOTS[data.collection_slot]) errors.collection_slot = 'Choisissez un créneau horaire.';
  } else {
    // Mode téléversement : les champs de collecte sont ignorés
    data.collection_address = '';
    data.collection_date = '';
    data.collection_slot = '';
  }

  // --- Étape 4 : coordonnées et consentement
  if (data.contact_name.length < 2) errors.contact_name = 'Indiquez votre nom complet.';
  if (!isPhone(data.contact_phone)) errors.contact_phone = 'Indiquez un numéro de téléphone valide (8 chiffres minimum, ex. : +221 77 123 45 67).';
  if (!isEmail(data.contact_email)) errors.contact_email = 'Indiquez une adresse e-mail valide (ex. : nom@exemple.com).';
  if (!data.consent) errors.consent = 'Votre accord est nécessaire pour traiter vos données et vous représenter.';
  if (data.create_account) {
    const pwdError = passwordError(data.password);
    if (pwdError) errors.password = pwdError;
    else if (data.password !== data.password_confirm) errors.password_confirm = 'Les deux mots de passe ne correspondent pas.';
  }

  if (data.beneficiary_type === 'SELF') {
    data.beneficiary_name = data.contact_name;
    data.beneficiary_relation = '';
  }
  return { data, errors };
}

function passwordError(pwd) {
  if (typeof pwd !== 'string' || pwd.length < 10) return 'Le mot de passe doit contenir au moins 10 caractères.';
  if (pwd.length > 200) return 'Le mot de passe est trop long (200 caractères maximum).';
  if (!/[A-Za-zÀ-ÿ]/.test(pwd) || !/\d/.test(pwd)) return 'Le mot de passe doit contenir au moins une lettre et un chiffre.';
  return null;
}

function validateRegister(body) {
  const errors = {};
  const data = {
    full_name: str(body.full_name, 120),
    email: str(body.email, 160).toLowerCase(),
    phone: str(body.phone, 25),
    role: str(body.role, 10) === 'aidant' ? 'aidant' : 'client',
    password: typeof body.password === 'string' ? body.password : '',
    password_confirm: typeof body.password_confirm === 'string' ? body.password_confirm : '',
  };
  if (data.full_name.length < 2) errors.full_name = 'Indiquez votre nom complet.';
  if (!isEmail(data.email)) errors.email = 'Indiquez une adresse e-mail valide.';
  if (data.phone && !isPhone(data.phone)) errors.phone = 'Numéro de téléphone invalide.';
  const pe = passwordError(data.password);
  if (pe) errors.password = pe;
  else if (data.password !== data.password_confirm) errors.password_confirm = 'Les deux mots de passe ne correspondent pas.';
  return { data, errors };
}

/** Valide la saisie d'un montant FCFA (entier positif, plafonné). */
function amount(v) {
  const n = Number.parseInt(String(v ?? '').replace(/[\s\u00a0\u202f]/g, ''), 10);
  if (!Number.isFinite(n) || n < 0 || n > 100_000_000) return null;
  return n;
}

module.exports = { str, bool, isEmail, isPhone, isoDayOffset, validateRequestForm, validateRegister, passwordError, amount };
