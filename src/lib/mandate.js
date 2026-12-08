/**
 * Génération du modèle de mandat de représentation pré-rempli (PDF).
 */
'use strict';

const { createPdf } = require('./pdf');
const format = require('./format');
const config = require('../config');

function buildMandatePdf({ request, service }) {
  const isProche = request.beneficiary_type === 'PROCHE';
  const blocks = [
    { text: 'MANDAT DE REPRÉSENTATION ADMINISTRATIVE', size: 16, bold: true, gap: 4 },
    { text: `Dossier ${request.reference} - établi le ${format.date(new Date().toISOString())}`, size: 10, gap: 18 },

    { text: '1. Le mandant (personne représentée)', size: 12, bold: true },
    { text: `Nom et prénoms : ${request.beneficiary_name}` },
    { text: 'Date et lieu de naissance : ........................................................................' },
    { text: 'N° de pièce d\u2019identité : ........................................................................', gap: 12 },

    ...(isProche ? [
      { text: 'Aidant agissant pour le compte du mandant', size: 12, bold: true },
      { text: `Nom : ${request.contact_name} - lien : ${request.beneficiary_relation || '................'}` },
      { text: 'L\u2019aidant atteste disposer de l\u2019accord du mandant ou d\u2019un pouvoir légal (tutelle, curatelle, habilitation familiale), dont la copie est jointe.', gap: 12 },
    ] : []),

    { text: '2. Le mandataire', size: 12, bold: true },
    { text: `${config.appName}, conciergerie administrative, représentée par l\u2019agent habilité désigné sur le dossier.`, gap: 12 },

    { text: '3. Objet du mandat', size: 12, bold: true },
    { text: `Le mandant donne pouvoir au mandataire d\u2019accomplir en son nom la démarche suivante : ${service.name}, auprès de : ${request.target_administration}.` },
    { text: `Précisions : ${request.description}` },
    { text: 'Le mandataire est autorisé à déposer et retirer les pièces, signer les registres de dépôt et de retrait, et acquitter les frais administratifs (timbres, droits) pour le compte du mandant.', gap: 12 },

    { text: '4. Limites et durée', size: 12, bold: true },
    { text: 'Ce mandat est strictement limité à la démarche décrite ci-dessus. Il prend fin à la clôture du dossier ou sur révocation écrite du mandant, à tout moment.', gap: 12 },

    { text: '5. Protection des données', size: 12, bold: true },
    { text: 'Les pièces transmises sont chiffrées et utilisées uniquement pour cette démarche. Les copies des pièces d\u2019identité sont détruites de manière sécurisée après la clôture du dossier.', gap: 22 },

    { text: 'Fait à ........................................, le ..........................................', gap: 18 },
    { text: 'Signature du mandant, précédée de la mention manuscrite « Bon pour mandat » :', gap: 60 },
    { text: 'En cas d\u2019impossibilité de signer : empreinte ou signature du représentant légal, avec mention de la qualité.', size: 9, gap: 14 },
    { text: 'À déposer signé dans votre espace client, rubrique « Mandat de représentation » (photo lisible ou scan PDF).', size: 9 },
  ];
  return createPdf(blocks, { title: `Mandat ${request.reference}` });
}

module.exports = { buildMandatePdf };
