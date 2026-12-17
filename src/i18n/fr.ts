import { defineTranslations } from '@jadis/core';

export default defineTranslations({
  apps: {
    launcher: {
      heading: 'Choisissez une application',
      title: 'Applications',
    },
    screen: {
      ended: 'Le partage est arrêté',
      endedText: 'Partagez à nouveau pour revoir l’écran ici.',
      idle: 'Aucun écran partagé',
      idleText: 'Partagez une fenêtre du Mac : Keynote, PowerPoint, un PDF…',
      share: 'Partager l’écran',
      shareAgain: 'Partager à nouveau',
      title: 'Écran partagé',
    },
    whiteboard: {
      title: 'Tableau blanc',
    },
  },
  ink: {
    clear: 'Tout effacer',
    colors: {
      black: 'Noir',
      blue: 'Bleu',
      green: 'Vert',
      label: 'Couleur',
      orange: 'Orange',
      purple: 'Violet',
      red: 'Rouge',
      white: 'Blanc',
      yellow: 'Jaune',
    },
    fileName: 'Whiteboard+ {stamp}',
    freeze: 'Figer',
    label: 'Outils de dessin',
    redo: 'Rétablir',
    save: 'Enregistrer',
    tools: {
      eraser: 'Gomme',
      highlighter: 'Surligneur',
      label: 'Outil',
      pen: 'Stylo',
    },
    undo: 'Annuler',
    unfreeze: 'Reprendre',
    widths: {
      label: 'Épaisseur',
      medium: 'Moyen',
      thick: 'Épais',
      thin: 'Fin',
    },
  },
  inkGuard: {
    cancel: 'Garder le dessin',
    confirm: 'Effacer le dessin',
    heading: 'Effacer le dessin ?',
    text: 'Ce qui est dessiné dans ce panneau sera perdu. Cela ne peut pas être annulé.',
  },
  pane: {
    changeApp: 'Changer',
    changeAppHint: 'Ouvrir une autre application dans ce panneau',
    close: 'Fermer',
    draw: 'Dessiner',
    drawHint: 'Dessiner par-dessus cette application',
    stopDrawing: 'Terminer',
  },
  shareDialog: {
    blocked: {
      heading: 'Le partage d’écran n’a pas démarré',
      stepAllow: 'Activez votre navigateur dans la liste.',
      stepOpen:
        'Ouvrez Réglages Système → Confidentialité et sécurité → Enregistrement de l’écran et de l’audio du système.',
      stepRestart: 'Quittez le navigateur, puis rouvrez-le.',
      text: 'Si vous avez fermé la fenêtre de choix, appuyez sur Réessayer. Si macOS bloque le partage, autorisez le navigateur :',
    },
    cancel: 'Annuler',
    close: 'Fermer',
    failed: {
      heading: 'Le partage d’écran n’a pas démarré',
      text: 'Le navigateur n’a pas pu capturer l’écran. Réessayez ; si cela se répète, quittez et rouvrez le navigateur.',
    },
    retry: 'Réessayer',
    tip: {
      confirm: 'Choisir une fenêtre',
      heading: 'Partagez une fenêtre, pas l’écran entier',
      text: 'Le tableau montre l’écran du Mac : partager l’écran entier ferait apparaître Whiteboard+ en lui-même, à l’infini. Choisissez plutôt la fenêtre de Keynote, de PowerPoint ou d’un PDF.',
    },
    unsupported: {
      heading: 'Ce navigateur ne partage pas l’écran',
      text: 'Ouvrez Whiteboard+ dans Chrome ou Safari, à jour, sur le Mac.',
    },
  },
  storage: {
    failedHeading: 'Enregistrement impossible',
    failedText: 'Ce navigateur ne garde pas les tableaux sur ce Mac. Ce qui est dessiné sera perdu en fermant la page.',
  },
  toolbar: {
    label: 'Barre d’outils',
    presetHint: '{start} % à gauche, {end} % à droite',
    presets: 'Répartition',
    share: 'Partager l’écran',
    split: 'Diviser',
    stopShare: 'Arrêter le partage',
    swap: 'Inverser',
    unsplit: 'Plein écran',
  },
});
