/**
 * Réception sécurisée des fichiers (multipart) :
 * - stockage en mémoire uniquement (jamais en clair sur disque)
 * - taille et nombre de fichiers limités
 * - vérification CSRF après analyse du corps
 * - contrôle du type réel via les « magic bytes »
 * Les erreurs sont exposées dans req.uploadError (message lisible) pour être
 * réaffichées dans le formulaire, plutôt que de produire une page d'erreur brute.
 */
'use strict';

const multer = require('multer');
const config = require('../config');
const { verifyCsrf } = require('./security');
const { detectMime } = require('../lib/storage');

const MULTER_MESSAGES = {
  LIMIT_FILE_SIZE: `Un fichier dépasse la taille maximale autorisée (${config.upload.maxFileSize / 1024 / 1024} Mo).`,
  LIMIT_FILE_COUNT: `Vous pouvez envoyer au maximum ${config.upload.maxFiles} fichiers à la fois.`,
  LIMIT_UNEXPECTED_FILE: 'Trop de fichiers dans une même rubrique, ou champ de fichier inattendu.',
  LIMIT_FIELD_VALUE: 'Un champ du formulaire est trop long.',
};

const engine = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.upload.maxFileSize, files: config.upload.maxFiles, fields: 60, fieldSize: 20 * 1024 },
});

/**
 * @param {Array<{name:string,maxCount:number}>} fields
 */
function parseUpload(fields) {
  const handler = engine.fields(fields);
  return (req, res, next) => {
    handler(req, res, (err) => {
      req.body = req.body || {};
      // Sécurité : la vérification CSRF a lieu même si l'analyse a échoué partiellement
      return verifyCsrf(req, res, () => {
        if (err) {
          req.uploadError = MULTER_MESSAGES[err.code] || 'Le téléversement a échoué. Merci de réessayer.';
          req.files = {};
          return next();
        }
        // Aplatit et contrôle chaque fichier
        req.uploadedFiles = [];
        for (const [field, list] of Object.entries(req.files || {})) {
          for (const f of list) {
            if (!f.size) continue; // champ fichier laissé vide
            const realMime = detectMime(f.buffer);
            if (!realMime || !config.upload.allowedMime.includes(realMime)) {
              req.uploadError = `Le fichier « ${f.originalname} » n\u2019est pas accepté. Formats autorisés : PDF, JPG, PNG ou WEBP.`;
              req.uploadedFiles = [];
              return next();
            }
            req.uploadedFiles.push({ field, originalName: f.originalname, mime: realMime, buffer: f.buffer, size: f.size });
          }
        }
        return next();
      });
    });
  };
}

module.exports = { parseUpload };
