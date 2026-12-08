/**
 * Notifications client. En démonstration, les messages sont enregistrés dans la
 * table `notifications` (boîte d'envoi) et journalisés en console. Pour la
 * production, brancher ici un fournisseur e-mail / SMS / WhatsApp Business.
 */
'use strict';

const { run } = require('../db/database');

async function send({ request, userId = null, channel, recipient, subject, body }) {
  await run('INSERT INTO notifications (request_id, user_id, channel, recipient, subject, body) VALUES (?, ?, ?, ?, ?, ?)',
    request ? request.id : null, userId, channel, recipient, subject, body);
  if (process.env.NODE_ENV !== 'test') {
    console.log(`[notification:${channel}] -> ${recipient} | ${subject}`);
  }
}

/**
 * Notifie le client d'un dossier sur tous ses canaux préférés :
 * e-mail systématique, WhatsApp si accepté, tâche d'appel si l'utilisateur préfère l'oral
 * (utile pour les personnes malvoyantes ou peu à l'aise avec l'écrit).
 */
async function notifyClient(request, subject, body) {
  const fullSubject = `${request.reference} : ${subject}`;
  await send({ request, userId: request.user_id, channel: 'EMAIL', recipient: request.contact_email, subject: fullSubject, body });
  if (request.contact_whatsapp) {
    await send({ request, userId: request.user_id, channel: 'WHATSAPP', recipient: request.contact_phone, subject: fullSubject, body });
  }
  if (request.prefers_phone_call) {
    await send({ request, userId: request.user_id, channel: 'APPEL', recipient: request.contact_phone, subject: `À appeler — ${fullSubject}`, body });
  }
}

module.exports = { send, notifyClient };
