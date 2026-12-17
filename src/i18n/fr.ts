import { defineTranslations } from '@jadis/core';

export default defineTranslations({
  apps: {
    launcher: {
      heading: 'Choisissez une application',
      title: 'Applications',
    },
    screen: {
      placeholderHeading: 'Partage d’écran',
      placeholderText: 'Le partage d’écran arrive dans une prochaine version.',
      title: 'Écran partagé',
    },
    whiteboard: {
      placeholderHeading: 'Tableau blanc',
      placeholderText: 'Le dessin arrive dans une prochaine version.',
      title: 'Tableau blanc',
    },
  },
  pane: {
    changeApp: 'Changer',
    changeAppHint: 'Ouvrir une autre application dans ce panneau',
    close: 'Fermer',
  },
  toolbar: {
    label: 'Barre d’outils',
    presetHint: '{start} % à gauche, {end} % à droite',
    presets: 'Répartition',
    split: 'Diviser',
    swap: 'Inverser',
    unsplit: 'Plein écran',
  },
});
