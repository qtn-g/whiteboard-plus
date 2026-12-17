import { defineTranslations } from '@jadis/core';

import fr from './fr';

// Swiss Standard German: "ss", never "ß". macOS's own German names for its settings.
export default defineTranslations(fr, {
  apps: {
    launcher: {
      heading: 'Wählen Sie eine Anwendung',
      title: 'Anwendungen',
    },
    screen: {
      bar: {
        changeSource: 'Anderes Fenster',
        changeSourceHint: 'Ein anderes Fenster an Stelle von diesem freigeben',
        close: 'Schliessen',
        draw: 'Zeichnen',
        drawHint: 'Über dem freigegebenen Bildschirm zeichnen',
        live: 'Live',
        picking: 'Fenster wird gewählt …',
        stop: 'Beenden',
        stopDrawing: 'Fertig',
        stopHint: 'Die Freigabe beenden und dieses Fenster schliessen',
        stopped: 'Freigabe beendet',
      },
      ended: 'Die Freigabe ist beendet',
      endedText: 'Geben Sie den Bildschirm erneut frei, um ihn hier wieder zu sehen.',
      idle: 'Kein Bildschirm freigegeben',
      idleText: 'Geben Sie ein Fenster des Mac frei: Keynote, PowerPoint, ein PDF …',
      share: 'Bildschirm freigeben',
      shareAgain: 'Erneut freigeben',
      stoppedNotice: {
        heading: 'Freigabe beendet',
        text: 'Der Mac zeichnet das Fenster nicht mehr auf.',
      },
      stopQuestion: {
        cancel: 'Freigabe fortsetzen',
        confirm: 'Beenden und löschen',
        heading: 'Freigabe beenden?',
        text: 'Die Zeichnung auf dem freigegebenen Bildschirm wird gelöscht. Das kann nicht rückgängig gemacht werden.',
      },
      surface: {
        browser: 'Tab',
        monitor: 'Ganzer Bildschirm',
        window: 'Fenster',
      },
      title: 'Freigegebener Bildschirm',
    },
    whiteboard: {
      boards: {
        changed: 'Geändert am {date}',
        close: 'Schliessen',
        create: 'Neue Tafel',
        emptyHeading: 'Keine gespeicherte Tafel',
        emptyText: 'Was auf einer Tafel gezeichnet wird, wird auf diesem Mac gespeichert und erscheint hier.',
        heading: 'Tafeln',
        list: 'Tafeln',
        name: 'Tafel vom {date}',
        nameNumbered: 'Tafel vom {date} ({number})',
        open: 'Öffnen',
        openElsewhere: 'Daneben geöffnet',
        openHere: 'Hier geöffnet',
        remove: 'Löschen',
        removeCancel: 'Behalten',
        removeConfirm: 'Tafel löschen',
        removeHeading: 'Diese Tafel löschen?',
        removeText: 'Sie wird von diesem Mac gelöscht. Das kann nicht rückgängig gemacht werden.',
      },
      notSaved: 'Nicht auf diesem Mac gespeichert',
      saved: 'Auf diesem Mac gespeichert',
      title: 'Wandtafel',
    },
  },
  dock: {
    label: 'Aktionen',
    language: 'Sprache',
    languageCurrent: 'Sprache: {name}',
    screen: 'Bildschirm',
    share: 'Bildschirm freigeben',
    split: 'Teilen',
    swap: 'Bereiche tauschen',
    unsplit: 'Vollbild',
  },
  ink: {
    clear: 'Alles löschen',
    colors: {
      black: 'Schwarz',
      blue: 'Blau',
      green: 'Grün',
      label: 'Farbe',
      orange: 'Orange',
      purple: 'Violett',
      red: 'Rot',
    },
    fileName: 'Whiteboard+ {stamp}',
    freeze: 'Einfrieren',
    redo: 'Wiederholen',
    save: 'Speichern',
    tools: {
      eraser: 'Radierer',
      highlighter: 'Leuchtstift',
      label: 'Werkzeug',
      pen: 'Stift',
    },
    undo: 'Rückgängig',
    unfreeze: 'Fortsetzen',
    widths: {
      label: 'Strichstärke',
      medium: 'Mittel',
      thick: 'Dick',
      thin: 'Dünn',
    },
  },
  inkGuard: {
    cancel: 'Zeichnung behalten',
    confirm: 'Zeichnung löschen',
    heading: 'Zeichnung löschen?',
    text: 'Was in diesem Bereich gezeichnet wurde, geht verloren. Das kann nicht rückgängig gemacht werden.',
  },
  pane: {
    changeAppHint: 'Eine andere Anwendung in diesem Bereich öffnen',
    close: 'Diesen Bereich schliessen',
  },
  pwa: {
    offlineHeading: 'Offline bereit',
    offlineText: 'Whiteboard+ funktioniert jetzt ohne Internet.',
    update: 'Aktualisieren',
    updateHeading: 'Neue Version verfügbar',
    updateText: 'Aktualisieren Sie, wenn es die Lektion erlaubt: Die Seite wird neu geladen.',
  },
  shareDialog: {
    blocked: {
      heading: 'Die Bildschirmfreigabe hat nicht begonnen',
      stepAllow: 'Aktivieren Sie Ihren Browser in der Liste.',
      stepOpen: 'Öffnen Sie Systemeinstellungen → Datenschutz & Sicherheit → Bildschirm- & Systemaudioaufnahme.',
      stepRestart: 'Beenden Sie den Browser und öffnen Sie ihn wieder.',
      text: 'Wenn Sie das Auswahlfenster geschlossen haben, tippen Sie auf «Erneut versuchen». Wenn macOS die Freigabe blockiert, erlauben Sie den Browser:',
    },
    cancel: 'Abbrechen',
    close: 'Schliessen',
    failed: {
      heading: 'Die Bildschirmfreigabe hat nicht begonnen',
      text: 'Der Browser konnte den Bildschirm nicht aufnehmen. Versuchen Sie es erneut; wenn es wieder geschieht, beenden Sie den Browser und öffnen Sie ihn wieder.',
    },
    retry: 'Erneut versuchen',
    tip: {
      confirm: 'Ein Fenster wählen',
      heading: 'Geben Sie ein Fenster frei, nicht den ganzen Bildschirm',
      text: 'Die Tafel zeigt den Bildschirm des Mac: Würden Sie den ganzen Bildschirm freigeben, erschiene Whiteboard+ in sich selbst, endlos. Wählen Sie stattdessen das Fenster von Keynote, PowerPoint oder einem PDF.',
    },
    unsupported: {
      heading: 'Dieser Browser kann den Bildschirm nicht freigeben',
      text: 'Öffnen Sie Whiteboard+ auf dem Mac in einem aktuellen Chrome oder Safari.',
    },
  },
  split: {
    divider: 'Trennlinie der Bereiche: ziehen, um aufzuteilen',
  },
  storage: {
    failedHeading: 'Speichern nicht möglich',
    failedText:
      'Dieser Browser behält die Tafeln nicht auf diesem Mac. Was gezeichnet wird, geht beim Schliessen der Seite verloren.',
  },
});
