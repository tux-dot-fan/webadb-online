import type { ToolsMessages } from "./types";

/**
 * German copy for the tools section.
 *
 * The file is typed as `ToolsMessages`, so a string that exists in the
 * English source but not here is a compile error rather than an
 * English sentence that slipped through.
 */
export const de: ToolsMessages = {
  index: {
    metaTitle:
      "Android-Werkzeuge, die vollständig in Ihrem Browser laufen · WebADB Tools",
    metaDescription:
      "Datenbank einer App auslesen, Absturzprotokolle lesen, den Akku prüfen, GPS simulieren, Funkverbindungen umschalten — Android-Werkzeuge, die vollständig in Ihrem Browser über USB laufen: ohne Installation, ohne root und ohne Upload.",
    title: "Werkzeuge, die eine Sache richtig machen",
    lead:
      "Jedes Werkzeug hier beantwortet eine Frage, für die Sie sonst hundert Zeilen adb schreiben müssten: Was steckt in der Datenbank dieser App, was ist gerade abgestürzt, wie abgenutzt ist der Akku, wo glaubt das Telefon zu sein.",
    listHeading: "Was möchten Sie tun?",
    categories: {
      mirror: {
        name: "Spiegeln & steuern",
        summary:
          "Sehen Sie den Telefonbildschirm auf dem Computer und bedienen Sie ihn mit Tastatur und Maus.",
      },
      inspect: {
        name: "Prüfen & diagnostizieren",
        summary:
          "Lesen Sie, was das Telefon gerade tut: Apps, Datenbanken, Abstürze, Netzwerk und Akku.",
      },
      tune: {
        name: "Anpassen & simulieren",
        summary:
          "Ändern Sie das Verhalten des Telefons: Geräteidentität, Eigenschaften, Frequenzen und Sensoren.",
      },
      clean: {
        name: "Aufräumen & exportieren",
        summary: "Apps vom Telefon entfernen oder Daten daraus holen.",
      },
    },
    toolName: "Vorinstallierte Apps deinstallieren",
    toolSummary:
      "Sehen Sie, welche Apps werksseitig installiert sind und was jede davon tut, und entfernen Sie Bloatware ohne root und ohne etwas unbrauchbar zu machen.",
    tools: {
      "uninstall-preinstalled-apps": {
        name: "Bloatware ohne root entfernen",
        summary:
          "Entfernen Sie die Apps, mit denen Ihr Telefon geliefert wurde – ohne root.",
        short: "Apps entfernen",
      },
      "export-messages": {
        name: "WeChat-Chats, SMS und Anruflisten exportieren",
        summary:
          "Holen Sie WeChat-Chats, SMS und Anruflisten als Datei vom Telefon.",
        short: "Nachrichten exportieren",
      },
      "identity-editor": {
        name: "Modell und Android ID Ihres Telefons ändern",
        summary:
          "Lassen Sie das Telefon ein anderes Modell, eine andere Marke oder eine andere Android ID melden.",
        short: "Modell ändern",
      },
      "property-lab": {
        name: "Android-Systemeigenschaften lesen und bearbeiten",
        summary:
          "Lesen Sie alle Systemeigenschaften und ändern Sie die, die sich ändern lassen.",
        short: "Systemeigenschaften",
      },
      "apk-analyzer": {
        name: "APK-Analyse",
        summary:
          "Sehen Sie, was in einer APK steckt, ohne sie irgendwohin zu senden.",
        short: "APK-Analyse",
      },
      "frequency-lab": {
        name: "CPU- und GPU-Takt beobachten und festlegen",
        summary:
          "Beobachten Sie CPU-, GPU- und Speichertakt und legen Sie sie nach Wunsch fest.",
        short: "Takt festlegen",
      },
      "database-viewer": {
        name: "SQLite-Datenbank einer App öffnen",
        summary:
          "Öffnen Sie die Datenbank einer App und führen Sie SQL darauf aus – ohne root.",
        short: "Datenbank",
      },
      "crash-collector": {
        name: "Android-Absturzprotokolle lesen",
        summary:
          "Lesen Sie die Abstürze auf dem Telefon und gruppieren Sie sie nach Ursache.",
        short: "Absturzprotokolle",
      },
      "network-tools": {
        name: "WLAN und mobile Daten vom PC umschalten",
        summary:
          "Schalten Sie die Funkverbindungen des Telefons vom Computer aus um.",
        short: "Netzwerk",
      },
      "battery-doctor": {
        name: "Akkuzustand und Ladezyklen prüfen",
        summary:
          "Sehen Sie, wie abgenutzt der Akku ist und was ihn entladen hat.",
        short: "Akkuzustand",
      },
      "sensor-simulator": {
        name: "GPS-Standort auf Android simulieren",
        summary: "Lassen Sie das Telefon glauben, es sei woanders.",
        short: "GPS simulieren",
      },
      "screen-mirror": {
        name: "Bildschirmspiegelung",
        summary:
          "Spiegeln Sie einen Telefonbildschirm mit Ton und Vollbildvideo auf den Computer.",
        short: "Bildschirmspiegel",
      },
      "game-mirror": {
        name: "Spielspiegelung",
        summary:
          "Führen Sie ein Telefonspiel auf einem virtuellen Bildschirm aus und spielen Sie es im Browser.",
        short: "Spielspiegel",
      },
      "phone-control": {
        name: "Telefonsteuerung",
        summary:
          "Steuern Sie ein Telefon vom Computer aus mit Maus und Tastatur, mit Ton.",
        short: "Telefonsteuerung",
      },
    },
    navHeading: "Funktionen",
    openTool: "Werkzeug öffnen",
    moreHeading: "Weitere Werkzeuge sind unterwegs",
    moreBody:
      "Diesen Bereich gibt es, weil manche Aufgaben zu klein für die Haupt-App und zu umständlich für ein Suchergebnis sind. Jedes Werkzeug bekommt eine eigene URL, eine eigene Dokumentation und eine eigene Sprache.",
    promises: [
      {
        title: "Nichts zu installieren",
        body:
          "Keine App, kein Treiber, keine adb-Binary. Das Werkzeug läuft in dem Tab, den Sie ohnehin offen haben.",
      },
      {
        title: "Ihr Gerät bleibt Ihr Gerät",
        body:
          "Befehle gehen direkt über USB an das Telefon. Die Seite hat kein Backend und speichert nichts über Ihr Gerät.",
      },
      {
        title: "Erklärt, bevor es passiert",
        body:
          "Jede Aktion nennt genau den Befehl, den sie ausführt, und wie Sie sie rückgängig machen. Nichts wird stillschweigend entfernt.",
      },
    ],
  },
  uninstall: {
    features: [
      "Alle Apps scannen, mit denen das Telefon geliefert wurde",
      "Sehen Sie, was jede davon tut und wie groß sie ist",
      "Ohne root deaktivieren oder entfernen",
      "Jede Änderung zurücknehmen",
    ],
    metaTitle:
      "Bloatware ohne root entfernen — vorinstallierte Apps deinstallieren",
    metaDescription:
      "Entfernen Sie die Apps, mit denen Ihr Android-Telefon geliefert wurde. Sehen Sie, was jede davon tut, wählen Sie die Bloatware aus und deinstallieren Sie sie für Ihr Benutzerprofil — aus Ihrem Browser, über USB, ohne root und ohne Installation.",
    title: "Entfernen Sie die Apps, mit denen Ihr Telefon geliefert wurde",
    lead:
      "Die meisten Telefone kommen mit einem Dutzend Apps, die Sie nie installiert haben: ein Anbieter-Store, ein zweiter Browser, drei Spiele, ein Videoplayer, den Sie nie geöffnet haben. Dieses Werkzeug zeigt Ihnen genau, was auf dem Gerät ist, erklärt, was jede App tut, und entfernt die, die Sie nicht wollen.",
    promise:
      "Alles läuft über USB in diesem Tab. Kein root, kein Recovery-Image, und jede Entfernung lässt sich rückgängig machen.",
    badges: {
      noRoot: "Kein root",
      reversible: "Umkehrbar",
      noInstall: "Nichts zu installieren",
      onDevice: "Läuft auf Ihrem Gerät",
    },
    how: {
      heading: "So funktioniert es",
      lead: "Drei Schritte, und nur der erste verlangt etwas von Ihnen.",
      steps: [
        {
          title: "Telefon anschließen und USB-Debugging aktivieren",
          body:
            "Aktivieren Sie auf dem Telefon Entwickleroptionen → USB-Debugging und schließen Sie dann das Kabel an. Beim ersten Mal fragt das Telefon, ob Sie diesem Computer vertrauen — tippen Sie auf Zulassen und setzen Sie ein Häkchen bei „Immer zulassen“.",
        },
        {
          title: "Das Werkzeug die Paketliste lesen lassen",
          body:
            "Das Werkzeug fragt das Gerät nach der Liste der installierten Pakete und dem Pfad, unter dem jedes liegt. Ein reiner Lesebefehl, und er läuft vollständig auf Ihrem Telefon ab.",
        },
        {
          title: "Auswählen, was weg soll, und entfernen",
          body:
            "Bekannte Pakete sind mit ihrer Funktion beschriftet. Wählen Sie die, die verschwinden sollen, und das Werkzeug deinstalliert sie für Ihr Benutzerprofil — das Telefon funktioniert weiter, und Sie können jede davon wiederherstellen.",
        },
      ],
    },
    scanner: {
      heading: "Ihr Telefon scannen",
      lead:
        "Verbinden Sie ein Gerät, um aufzulisten, was tatsächlich installiert ist. Die Liste ist auf die Pakete gefiltert, die mit dem System-Image ausgeliefert werden, denn um diese geht es in diesem Werkzeug.",
      connect: "Telefon verbinden",
      connecting: "Warte auf Gerät…",
      disconnect: "Trennen",
      scan: "Vorinstallierte Apps scannen",
      scanning: "Paketliste wird gelesen…",
      modeLabel: "Was mit den ausgewählten Paketen geschehen soll",
      modeRemove: "Für mein Profil deinstallieren",
      modeDisable: "Deaktivieren",
      modeHint:
        "Deinstallieren blendet die App aus dem Launcher aus und beendet sie; die Systemkopie bleibt auf dem Gerät und kann wiederhergestellt werden. Deaktivieren verhindert, dass die App läuft, behält aber Symbol und Daten. Beides ist umkehrbar.",
      apply: "Auf Auswahl anwenden",
      clear: "Auswahl aufheben",
      selectSafe: "Die unbedenklichen auswählen",
      listHeading: "Gefundene vorinstallierte Pakete auf Ihrem Gerät",
      emptyDevice:
        "Nichts gefunden. Meist bedeutet das, dass das Telefon die Einrichtung noch nicht abgeschlossen hat oder die Paketliste über diese Verbindung nicht lesbar ist.",
      unknownPackage:
        "Nicht in unserer Liste — Sie sollten wissen, was es ist, bevor Sie es entfernen.",
      neverHeading: "Diese nicht anfassen",
      neverLead:
        "Auf diese Pakete ist das System selbst angewiesen. Ihr Entfernen kann verhindern, dass das Telefon startet, deshalb bietet dieses Werkzeug sie nicht zum Entfernen an.",
      resultsHeading: "Was gerade passiert ist",
      undoHeading: "Rückgängig machen",
      restore: "Wiederherstellen",
      restoreAll: "Alle wiederherstellen",
      selected: "{count} ausgewählt",
      found: "{count} vorinstalliert",
      ok: "erledigt",
      failed: "fehlgeschlagen",
      notOffered: "nicht angeboten",
      unsupported:
        "Dieser Browser kann nicht mit USB-Geräten kommunizieren. Verwenden Sie Chrome, Edge oder Opera auf einem Desktop-Computer.",
      connectFailed:
        "Die Verbindung zum Telefon konnte nicht hergestellt werden.",
      privacyNote:
        "Kein Paketname, keine Geräteseriennummer und kein persönliches Detail wird jemals irgendwohin gesendet. Die Seite hat überhaupt kein Backend.",
      removeOne: "Entfernen",
      disableOne: "Deaktivieren",
      confirmRemove: "Wirklich entfernen?",
      confirmDisable: "Wirklich deaktivieren?",
      cancel: "Abbrechen",
      working: "Wird verarbeitet…",
      sizeLabel: "APK-Größe",
      totalSize: "APK-Größe aller {count}: {size}",
      sizeLoading: "wird gemessen…",
      sizeUnknown: "unbekannt",
      searchPlaceholder: "Pakete dieses Telefons filtern",
      filterAll: "Alle Stufen",
      noMatch: "Auf diesem Telefon passt nichts zu diesem Filter.",
      progress: "In Arbeit: {done} von {total}",
      bulkRemove: "Alle unbedenklichen entfernen",
      changedSummary: "{count} geändert · APK-Größe {size}",
      choosing:
        "Chrome zeigt eine Liste von USB-Geräten an. Wählen Sie dort Ihr Telefon aus.",
      choosingSlow:
        "Keine Liste? Der Dialog liegt möglicherweise hinter diesem Fenster, oder Chrome hat ihn blockiert. Drücken Sie Esc, um ihn zu schließen, und klicken Sie dann erneut auf die Schaltfläche.",
      checklistTitle: "Wenn das Telefon nicht in dieser Liste erscheint",
      checklist: [
        "USB-Debugging aktivieren: Einstellungen → Über das Telefon → siebenmal auf die Build-Nummer tippen, dann Entwickleroptionen → USB-Debugging.",
        "Xiaomi / HyperOS: Aktivieren Sie zusätzlich „USB-Debugging (Sicherheitseinstellungen)“ — das normale allein reicht nicht.",
        "Stellen Sie den USB-Modus des Telefons von „Nur laden“ auf „Dateiübertragung / MTP“ um.",
        "Entsperren Sie das Telefon und tippen Sie auf „Zulassen“ in der Abfrage „USB-Debugging zulassen?“; setzen Sie ein Häkchen bei „Immer von diesem Computer zulassen“.",
        "Verwenden Sie ein Datenkabel und einen Anschluss am Computer selbst statt an einem Hub. Ein reines Ladekabel sieht identisch aus und funktioniert nie.",
        "Wenn das Telefon bereits in einem anderen Tab geöffnet ist, schließen Sie diesen Tab — die USB-Schnittstelle kann nur von einer Seite belegt werden.",
      ],
      retry: "Erneut versuchen",
      reconnecting: "Verbindung zum Telefon wird wiederhergestellt…",
      honestNote:
        "Die Zahl oben ist die APK-Größe. Das Entfernen für den aktuellen Benutzer gibt die Daten der App und alle seit der Auslieferung heruntergeladenen Updates frei; die ursprüngliche APK bleibt auf der schreibgeschützten Systempartition — genau deshalb funktioniert die Wiederherstellung mit einem Klick.",
    },
    operations: {
      heading: "Was „Deinstallieren“ tatsächlich bewirkt",
      lead:
        "Android bietet mehrere Wege, eine vorinstallierte App loszuwerden, und sie unterscheiden sich darin, was sie anfassen und wie schwer sie rückgängig zu machen sind. Das Werkzeug nutzt den ersten.",
      columns: {
        operation: "Vorgang",
        command: "Befehl",
        effect: "Was betroffen ist",
        reverse: "So machen Sie es rückgängig",
      },
      offered: "Das macht dieses Werkzeug",
      notOffered: "Hier nicht angeboten",
      rows: [
        {
          name: "Für Ihr Benutzerprofil deinstallieren",
          command: "pm uninstall --user 0 <package>",
          effect:
            "Entfernt die App nur für den aktuellen Benutzer. Die APK bleibt auf der schreibgeschützten Systempartition, das Telefon funktioniert weiter, und andere Benutzer des Geräts sind nicht betroffen.",
          reverse:
            "pm install-existing --user 0 <package> — die App kehrt mit ihrem ursprünglichen Symbol und ihren Berechtigungen zurück.",
          offered: true,
        },
        {
          name: "Das Paket deaktivieren",
          command: "pm disable-user --user 0 <package>",
          effect:
            "Das Paket bleibt installiert und behält seine Daten, aber das System startet es nicht mehr. Die sicherste Option und die am leichtesten rückgängig zu machende.",
          reverse: "pm enable <package>",
          offered: true,
        },
        {
          name: "System-APK löschen",
          command: "pm uninstall <package> (als root)",
          effect:
            "Entfernt die Datei tatsächlich von der Systempartition. Erfordert ein gerootetes Telefon, bricht Signaturprüfungen und ist nicht das, was dieses Werkzeug tut.",
          reverse:
            "Nur durch Neuinstallieren der Firmware. Auf den meisten Telefonen ist das eine Einbahnstraße.",
          offered: false,
        },
        {
          name: "Auf Werkseinstellungen zurücksetzen",
          command: "pm clear-user-data / recovery wipe",
          effect:
            "Entfernt jede App und jede Datei, die Sie hinzugefügt haben. Ein Vorschlaghammer für eine Mücke.",
          reverse: "Nichts — Sie fangen von vorn an.",
          offered: false,
        },
      ],
      footnote:
        "Ein großes Android-Update ersetzt die Systempartition und kann entfernte Apps zurückbringen. Das liegt ohnehin nicht in Ihrer Hand, und es ist ein weiterer Grund zu deinstallieren statt zu löschen.",
    },
    tiers: {
      heading: "Wie das Werkzeug jede App einstuft",
      lead:
        "Nicht jede vorinstallierte App verdient dieselbe Behandlung. Die Stufen unten sind dieselben, die die Debloat-Community verwendet, sodass diese Liste zu dem passt, was Sie anderswo gelesen haben.",
      items: [
        {
          name: "Bedenkenlos entfernbar",
          description:
            "Bloatware, Testspiele, Werbenetzwerke, Partner-Apps und Anbieter-Extras. Nichts sonst auf dem Telefon hängt davon ab.",
          consequence:
            "Diese zu entfernen wird kaum etwas ändern, das Sie nutzen. Es gibt Speicher frei und beendet den Hintergrundverkehr.",
        },
        {
          name: "Mit Vorsicht verwenden",
          description:
            "Eine echte Funktion, die Sie nutzen könnten: ein Spiel, eine Cloud-Suite, eine Anbieter-App, auf die Sie angewiesen sind, ein Assistent des Herstellers.",
          consequence:
            "Entfernen kostet Sie diese Funktion. Lesen Sie, was die App tut, bevor Sie entscheiden.",
        },
        {
          name: "Nur für Experten",
          description:
            "Das Entfernen verändert das System so, dass es schwer zurückzunehmen ist — ein App-Store, eine Lizenzprüfung, ein Sync-Dienst, den das Telefon für Backups nutzt.",
          consequence:
            "Sie beschließen, eine Funktion absichtlich zu brechen. Stellen Sie sicher, dass Sie wissen, welche.",
        },
        {
          name: "Niemals entfernen",
          description:
            "Kernsystem: der Launcher, der Telefonie-Provider, Bluetooth, die Notfallinfo-App. Das Telefon braucht diese zum Starten und für Anrufe.",
          consequence:
            "Ihr Entfernen kann das Telefon unstartbar machen. Das Werkzeug weigert sich, sie anzubieten.",
        },
      ],
    },
    catalog: {
      heading: "Was diese Pakete üblicherweise sind",
      lead:
        "Die Liste unten ist das, was das Werkzeug erkennt. Steht eine App auf Ihrem Telefon nicht darin, sagt das Werkzeug das, statt zu raten — ein unbekanntes Paket erhält überhaupt keine Sicherheitseinstufung.",
      table: {
        app: "App",
        package: "Paket",
        tier: "Sicherheit",
        note: "Was es ist",
        searchLabel: "Liste durchsuchen",
        searchPlaceholder: "Facebook, Browser, Spiel…",
        tierLabel: "Nach Sicherheit filtern",
        allTiers: "Alle",
        empty: "Nichts in der Liste passt zu dieser Suche.",
        count: "{count} von {total} Paketen angezeigt",
      },
    },
    never: {
      heading: "Die Pakete, die dieses Werkzeug nicht entfernt",
      lead:
        "Diese liegen in der Systempartition, weil das Betriebssystem sie braucht. Jedes einzelne davon zu entfernen riskiert ein Telefon, das nicht mehr startet — deshalb sind sie hier zur Übersicht aufgeführt und im Scanner ausgegraut.",
    },
    faq: {
      heading: "Fragen, die wirklich gestellt werden",
      lead: "Die kurzen Antworten, ohne den Forumsthread.",
      items: [
        {
          q: "Kann ich vorinstallierte Apps ohne root deinstallieren?",
          a:
            "Nein. Das Deinstallieren für Ihr Benutzerprofil ist ein normaler Vorgang ohne Befehlsrechte — das Telefon bittet Sie um Erlaubnis, wie bei allem anderen über ADB. root braucht man nur, um die System-APK selbst zu löschen, was dieses Werkzeug nicht tut.",
        },
        {
          q: "Macht das Entfernen einer System-App mein Telefon unbrauchbar?",
          a:
            "Nicht, wenn es eine der Apps ist, die das Werkzeug als unbedenklich einstuft. Die Pakete, die einen Start verhindern können — der Launcher, der Telefonie-Provider, die Notfallinfo-App — werden gar nicht erst zum Entfernen angeboten.",
        },
        {
          q:
            "Kann ich eine Deinstallation rückgängig machen und die App zurückholen?",
          a:
            "Ja. Das Deinstallieren für Ihr Profil lässt die APK in der Systempartition, sodass die App mit einem einzigen Befehl wiederhergestellt wird und genau in ihrem alten Zustand zurückkehrt. Das Deaktivieren wird auf dieselbe Weise rückgängig gemacht.",
        },
        {
          q: "Gibt das Deinstallieren von Bloatware Speicherplatz frei?",
          a:
            "Teilweise. Die Systemkopie der APK bleibt auf der schreibgeschützten Partition — sie hat Ihren Speicher nie belegt. Zurück bekommen Sie die Daten der App unter /data und ein ruhigeres Telefon: kein Hintergrund-Sync, kein Werbenetzwerk, das jede Stunde aufwacht.",
        },
        {
          q: "Bringt ein System-Update die gelöschten Apps zurück?",
          a:
            "Ein großes Android-Update ersetzt die Systempartition komplett, sodass entfernte Apps in einer neuen Version wieder auftauchen können. Das passiert ohnehin, egal ob Sie etwas entfernt haben. Kleinere Updates lassen sie in der Regel unberührt.",
        },
        {
          q: "Ist es sicher, den App-Store meines Telefons zu deinstallieren?",
          a:
            "Nur, wenn Sie nie etwas anderes installieren. Den Store zu entfernen ist möglich und umkehrbar, aber Sie verlieren den einfachen Weg, Apps zurückzuholen, deshalb stuft das Werkzeug ihn für Experten statt als unbedenklich ein.",
        },
        {
          q: "Lädt das Werkzeug die Liste meiner Apps irgendwohin hoch?",
          a:
            "Nur die Paketliste, und nur in Ihrem Browser-Tab. Das Werkzeug hat kein Backend und keine Analytik zu Paketnamen — die Seite kann Ihre Daten nirgendwohin senden, selbst wenn sie wollte.",
        },
        {
          q: "Brauche ich ein USB-Kabel, oder geht es über WLAN?",
          a:
            "Ein USB-Kabel, denn das Werkzeug verbindet sich über WebUSB. Die Haupt-App von WebADB kann auch kabelloses Debugging aktivieren, doch dieses Werkzeug bleibt bewusst beim USB-Weg: Er ist derjenige, bei dem nichts am Telefon eingerichtet werden muss.",
        },
      ],
    },
    closing: {
      heading: "Bereit, wenn Sie es sind",
      body:
        "Schließen Sie das Telefon an, aktivieren Sie USB-Debugging und drücken Sie die Schaltfläche. Sie sehen die vollständige Liste, bevor etwas geändert wird.",
      primary: "Telefon verbinden",
      secondary: "Zuerst die Paketliste lesen",
    },
  },
  export: {
    features: [
      "WeChat-Chats, SMS und Anruflisten exportieren",
      "CSV, JSON oder reiner Text",
      "SMS zurück in das Telefon importieren",
      "Die WeChat-Datenbank direkt auf dem Telefon lesen",
    ],
    metaTitle: "WeChat-Chats, SMS und Anruflisten ohne root exportieren",
    metaDescription:
      "Holen Sie WeChat-Unterhaltungen, SMS und Anruflisten als CSV, JSON oder Text vom Android-Telefon. Es läuft in Ihrem Browser über USB: Nichts wird hochgeladen, und nichts wird auf einem Server entschlüsselt.",
    title: "Holen Sie die Nachrichten von Ihrem Telefon",
    lead:
      "Ihr Telefon enthält Jahre an Unterhaltungen, die nirgendwo sonst existieren: WeChat-Chats, SMS-Verläufe, Anruflisten. Dieses Werkzeug liest sie über USB und schreibt sie in Dateien, die Sie behalten — auf Ihrem Computer, in Ihrem eigenen Format.",
    promise:
      "Alles wird in diesem Browser-Tab gelesen und geschrieben. Kein Nachrichtentext, kein Kontaktname und kein Dateiindex wird an einen Server hochgeladen.",
    badges: {
      localOnly: "Bleibt auf Ihrem Computer",
      noInstall: "Nichts zu installieren",
      reversible: "Importiert sauber zurück",
    },
    how: {
      heading: "So funktioniert es",
      lead:
        "Telefon verbinden, wählen Sie, was Sie exportieren möchten, und speichern Sie die Datei.",
      steps: [
        {
          title: "Telefon verbinden",
          body:
            "Schließen Sie das Kabel an, aktivieren Sie USB-Debugging und drücken Sie Verbinden. Das Telefon fragt einmal nach der Berechtigung.",
        },
        {
          title: "Quelle wählen",
          body:
            "SMS und Anruflisten brauchen nichts Besonderes. WeChat liegt im privaten Ordner der App, deshalb erfordert es ein gerootetes Telefon.",
        },
        {
          title: "Datei speichern",
          body:
            "Wählen Sie JSON für Skripte und zum Zurückimportieren, CSV für eine Tabellenkalkulation oder reinen Text zum Lesen.",
        },
      ],
    },
    panel: {
      heading: "Von Ihrem Telefon exportieren",
      lead:
        "Alles unten passiert in diesem Tab. Das Telefon wird nur gelesen, außer wenn Sie ausdrücklich Nachrichten zurückimportieren.",
      connect: "Telefon verbinden",
      connectHint:
        "Über USB verbinden und dann wählen, was Sie exportieren möchten.",
      tabs: { sms: "SMS", calls: "Anrufliste", wechat: "WeChat" },
      sms: {
        heading: "Textnachrichten",
        lead:
          "Posteingang, Gesendet-Ordner und Entwürfe des Telefons, direkt vom Nachrichten-Provider gelesen.",
        read: "Nachrichten lesen",
        reading: "Nachrichten werden gelesen…",
        count: "{count} Nachrichten",
        empty: "Es sind keine Nachrichten vom Telefon zurückgekommen.",
        importHeading: "Nachrichten zurückholen",
        importLead:
          "Importieren Sie einen JSON-Export dieses Werkzeugs. Jede Nachricht behält ihren ursprünglichen Zeitstempel, sodass sie an ihrer alten Stelle im Verlauf landet.",
        importFile: "JSON-Export wählen",
        importRun: "In das Telefon importieren",
        importRunning: "Wird importiert…",
        importDone: "{count} Nachrichten importiert.",
        importFailed: "Der Import wurde abgebrochen: {error}",
        importNotOurFile:
          "Diese Datei ist kein Nachrichten-Export aus diesem Werkzeug.",
      },
      calls: {
        heading: "Anrufliste",
        lead:
          "Jeder eingehende, ausgehende, verpasste und abgelehnte Anruf, mit seiner Dauer.",
        read: "Anrufliste lesen",
        reading: "Anrufliste wird gelesen…",
        count: "{count} Anrufe",
        empty: "Es sind keine Anrufe vom Telefon zurückgekommen.",
      },
      wechat: {
        heading: "WeChat-Unterhaltungen",
        lead:
          "Der Chatverlauf, den WeChat in seiner eigenen verschlüsselten Datenbank führt, in diesem Browser entschlüsselt.",
        rootHeading: "Dafür braucht es ein gerootetes Telefon",
        rootBody:
          "WeChat legt seine Datenbank in seinem privaten App-Ordner ab, auf den nur die App selbst und root zugreifen können. Aktivieren Sie den root-Modus, und das Werkzeug holt die Datenbank über ADB und entschlüsselt sie hier.",
        rootEnable: "root-Modus aktivieren",
        rootEnabled: "root-Modus ist aktiv",
        keyHeading: "Der Verschlüsselungsschlüssel",
        keyBody:
          "Ältere WeChat-Versionen verschlüsseln die Datenbank mit einem Schlüssel, der aus der IMEI des Telefons und der UIN des Kontos abgeleitet wird. Das Werkzeug kann diesen Schlüssel selbst ableiten, oder Sie geben den siebenstelligen Schlüssel ein, wenn Sie ihn bereits haben.",
        keyAuto: "Den Schlüssel auf dem Telefon finden",
        keyManual: "Ich kenne den Schlüssel",
        keyLabel: "Schlüssel",
        keyPlaceholder: "7 Zeichen, z. B. 4bc36a0",
        keyDerived: "Schlüssel auf dem Telefon gefunden.",
        keyFailed:
          "Der Schlüssel ließ sich aus diesem Telefon nicht ermitteln.",
        read: "WeChat-Nachrichten lesen",
        reading: "WeChat-Datenbank wird gelesen…",
        count: "{count} Nachrichten",
        empty: "Die Datenbank wurde geöffnet, enthält aber keine Nachrichten.",
        conversations: "{count} Unterhaltungen",
        noDatabase: "Auf diesem Telefon wurde keine WeChat-Datenbank gefunden.",
        decryptFailed:
          "Die Datenbank ließ sich nicht entschlüsseln. Der Schlüssel ist vermutlich falsch, oder diese WeChat-Version speichert ihre Nachrichten anders.",
        notRooted:
          "Das Telefon verweigerte den Zugriff auf den privaten Ordner von WeChat. Aktivieren Sie den root-Modus und versuchen Sie es erneut.",
        mediaHeading: "Dateien",
        mediaLead:
          "WeChat speichert außerdem jedes Bild, jede Sprachnachricht und jedes Video, das es erhalten hat. Der Index kann zusammen mit den Nachrichten exportiert werden.",
        mediaCount: "{count} Dateien",
      },
      download: {
        format: "Format",
        formats: { json: "JSON", csv: "CSV", txt: "Text" },
        button: "Datei speichern",
        preparing: "Wird vorbereitet…",
        done: "Gespeichert.",
      },
      privacy:
        "Nachrichtentexte, Kontaktnamen und Dateiindizes bleiben in diesem Tab. Sie werden nie hochgeladen, und die Analyse-Ereignisse, die diese Seite sendet, enthalten keinen Nachrichteninhalt, keinen Kontakt und keine Gerätekennung.",
    },
    limits: {
      heading: "Was dieses Werkzeug kann und was nicht",
      lead: "Die ehrliche Version, damit Sie mittendrin nichts überrascht.",
      items: [
        {
          title: "SMS und Anruflisten brauchen kein root",
          body:
            "Android gibt dem Shell-Benutzer direkt die Berechtigung, die Nachrichten- und Anruf-Provider zu lesen, deshalb funktioniert es auf jedem Telefon mit aktiviertem USB-Debugging.",
        },
        {
          title: "WeChat braucht ein gerootetes Telefon",
          body:
            "Seine Datenbank liegt im privaten Ordner der App. Es gibt keinen Weg, sie ohne root zu lesen, und keinen, das vorzutäuschen.",
        },
        {
          title: "Der WeChat-Schlüssel funktioniert nur bei älteren Versionen",
          body:
            "WeChat bis 8.0.x leitet seinen Schlüssel aus der IMEI des Telefons und der UIN des Kontos ab. Neuere Versionen haben das Verfahren geändert, deshalb können Sie den Schlüssel selbst eingeben.",
        },
        {
          title: "WeChat ist schreibgeschützt",
          body:
            "Das Werkzeug schreibt nie in die WeChat-Datenbank. Ein Schreibzugriff riskiert die Zerstörung der Nachrichtenhistorie des Kontos, deshalb wird er nicht angeboten.",
        },
        {
          title: "Mediendateien werden indiziert, nicht kopiert",
          body:
            "Der Dateiindex wird exportiert, damit Sie wissen, was vorhanden war. Die Medien selbst zu kopieren ist eine separate Aufgabe, denn die Dateien liegen im selben privaten Ordner.",
        },
      ],
    },
    faq: {
      heading: "Fragen",
      lead: "Die, die sich vor dem Start zu lesen lohnen.",
      items: [
        {
          q:
            "Werden die exportierten WeChat-Nachrichten auf einen Server hochgeladen?",
          a:
            "Nein. Das Telefon wird über USB gelesen, die Datenbank wird in diesem Tab entschlüsselt, und die Datei schreibt Ihr Browser. Nichts wird hochgeladen — nicht die Nachrichten, nicht die Kontakte, nicht der Dateiindex.",
        },
        {
          q: "Warum braucht der WeChat-Export root, SMS aber nicht?",
          a:
            "Android gibt dem Shell-Benutzer bewusst Lesezugriff auf die Nachrichten- und Anruf-Provider, deshalb funktionieren diese auf jedem Telefon. Die WeChat-Datenbank liegt im privaten Ordner ihrer App, den nur root öffnen kann.",
        },
        {
          q:
            "Kann ich die exportierten Nachrichten wieder auf das Telefon importieren?",
          a:
            "SMS: ja — importieren Sie einen JSON-Export, und jede Nachricht behält ihren ursprünglichen Zeitstempel. WeChat: nein. In seine verschlüsselte Datenbank zu schreiben ist nicht sicher, deshalb liest das Werkzeug nur.",
        },
        {
          q: "Welches WeChat-Exportformat sollte ich wählen?",
          a:
            "JSON für alles, das Sie weiterverarbeiten oder wieder importieren möchten, CSV für eine Tabellenkalkulation und reinen Text zum Durchlesen.",
        },
        {
          q: "Der Schlüssel der WeChat-Datenbank funktioniert nicht — was tun?",
          a:
            "Die automatische Ableitung deckt ältere WeChat-Versionen ab. Neuere haben das Verfahren geändert, suchen Sie daher den Schlüssel für Ihre Version heraus und geben Sie die sieben Zeichen ein.",
        },
      ],
    },
    closing: {
      heading: "Schließen Sie ein Telefon an und sehen Sie, was darauf ist",
      body:
        "Es braucht einen Klick, und der erste Export ist meist mehr Verlauf, als Sie erwartet hätten.",
      primary: "Werkzeug öffnen",
      secondary: "Zurück zur Werkzeugliste",
    },
  },
  identity: {
    features: [
      "Modell, Marke und Hersteller ändern",
      "Android ID, Seriennummer und Bluetooth-Namen festlegen",
      "Den Namen des Mobilfunkanbieters ändern",
      "Jede Änderung wird zuerst gesichert",
    ],
    metaTitle: "Modell, Marke und Android ID Ihres Android-Telefons ändern",
    metaDescription:
      "Bearbeiten Sie Modell, Marke, Hersteller, Android ID, Seriennummer, Bluetooth-Namen und Mobilfunkanbieter eines Android-Telefons. Jede Änderung wird zuerst gesichert, und ein dauerhafter Hinweis erklärt, was kaputtgehen kann.",
    title: "Lassen Sie Ihr Telefon ein anderes Modell melden",
    lead:
      "Der Modellname, die Marke, die Android ID, die Seriennummer: Das Telefon trägt sie alle, und jede lässt sich neu schreiben. Dieses Werkzeug liest sie, erlaubt Ihnen, sie zu ändern, und stellt die ursprünglichen Werte wieder her, wenn es ein Fehler war.",
    promise:
      "Jede Änderung wird zuerst auf dem Telefon gesichert, und jede Schreibung wird zurückgelesen, um zu bestätigen, dass sie funktioniert hat. Ohne Sicherung wird nichts geändert, und nichts wird als erledigt gemeldet, wenn es nicht wirklich so ist.",
    badges: {
      backup: "Zuerst gesichert",
      verifiable: "Jede Schreibung wird geprüft",
      reversible: "Ein Klick zum Wiederherstellen",
    },
    warning: {
      heading: "Das kann Apps auf Ihrem Telefon brechen",
      body:
        "Die Werte auf dieser Seite bestimmen, wie das Telefon sich identifiziert, und manche Software entscheidet daran, ob sie überhaupt läuft. Lesen Sie dies, bevor Sie etwas ändern.",
      items: [
        "Google Play-Dienste prüfen das Gerätemodell und den Build-Fingerprint. Ändern Sie sie, und Play-Dienste funktionieren möglicherweise nicht mehr, verweigern die Anmeldung oder die Installation von Apps.",
        "Banking- und Bezahl-Apps prüfen Modell, Fingerprint und Android ID. Ein geändertes Modell kann dazu führen, dass sie nicht mehr starten.",
        "Apps, die ihre Lizenz oder ihren gespeicherten Zustand über die Seriennummer finden, halten das Telefon für ein anderes Gerät und verlangen möglicherweise eine erneute Anmeldung.",
        "Manche Mobilfunkanbieter lesen das Modell, um zu entscheiden, welche Bänder und Funktionen aktiviert werden. Ein falsches Modell kann bedeuten, dass es gar kein Signal gibt.",
        "Ein Fingerprint, der nicht zur echten Hardware passt, kann Sicherheitsprüfungen auslösen, die den Start des Telefons oder die Installation von Updates verhindern.",
      ],
    },
    how: {
      heading: "So funktioniert es",
      lead:
        "Lesen, bearbeiten, anwenden. Die Sicherung passiert dazwischen, bevor sich etwas ändert.",
      steps: [
        {
          title: "Das Telefon auslesen",
          body:
            "Das Werkzeug liest alle acht Werte und die build.prop-Dateien. Nichts wird geschrieben. Dieser Teil braucht kein root.",
        },
        {
          title: "Bearbeiten, was Sie möchten",
          body:
            "Ändern Sie die Felder, die Ihnen wichtig sind. Diejenigen, die eine root-Shell brauchen, sind markiert, und das Werkzeug sagt Ihnen, wenn das Telefon keine gewährt.",
        },
        {
          title: "Anwenden, mit Sicherung zuerst",
          body:
            "Die aktuellen Werte und die build.prop-Dateien werden vor der ersten Schreibung nach /data/local/tmp/webadb/ kopiert. Dann wird jede Änderung durchgeführt und zurückgelesen.",
        },
      ],
    },
    editor: {
      heading: "Die Identitätsfelder",
      lead:
        "Telefon auslesen, Felder bearbeiten und anwenden. Das Formular ist leer, bis das Telefon ausgelesen wurde.",
      connect: "Telefon verbinden",
      connectHint:
        "Über USB verbinden, um zu lesen, was das Telefon von sich behauptet.",
      read: "Telefon auslesen",
      reading: "Wird gelesen…",
      rootOn: "Root-Shell",
      rootOff: "Kein root",
      resetpropOn: "resetprop verfügbar",
      apply: "Änderungen anwenden",
      applying: "Wird angewendet…",
      restore: "Sicherung wiederherstellen",
      restoring: "Wird wiederhergestellt…",
      restored: "Die ursprünglichen Werte sind zurück.",
      downloadBackup: "Sicherung herunterladen",
      backupWritten: "Sicherung auf dem Telefon nach {path} geschrieben.",
      rebootNeeded:
        "Manche Änderungen wirken erst nach einem Neustart. Bis dahin behält das Telefon die alten Werte.",
      unchanged: "Nicht geändert",
      emptyValue: "Leer gelassen, daher nicht geändert.",
      needsRoot:
        "Dieser Wert braucht eine root-Shell. Aktivieren Sie den root-Modus und lesen Sie das Telefon erneut aus.",
      needsRootTag: "braucht root",
      notApplied:
        "Das Telefon nahm die Schreibung an, meldete aber nicht den neuen Wert zurück.",
      notInBuildProp:
        "Diese Eigenschaft steht in keiner build.prop auf dem Telefon, es gab also nichts zu bearbeiten.",
      noBackup: "Es gibt keine Sicherung zum Wiederherstellen.",
      fields: {
        device: {
          name: "Gerät",
          placeholder: "z. B. raven",
          hint: "Der Codename. Manche Apps prüfen darauf.",
        },
        brand: {
          name: "Marke",
          placeholder: "z. B. google",
          hint:
            "Die Marke, die im Launcher und in den Einstellungen angezeigt wird.",
        },
        manufacturer: {
          name: "Hersteller",
          placeholder: "z. B. Google",
          hint: "",
        },
        model: {
          name: "Modell",
          placeholder: "z. B. Pixel 6 Pro",
          hint: "Der Name auf der Verpackung. Auch der Ersatz-Bluetooth-Name.",
        },
        androidId: {
          name: "Android ID",
          placeholder: "16 Hex-Zeichen",
          hint:
            "Einzigartig pro App und Benutzer. Apps lesen sie oft nach einem Neustart.",
        },
        serial: {
          name: "Seriennummer",
          placeholder: "z. B. 1A231FDEB0031",
          hint:
            "Die Hardware-Seriennummer. Ändert man sie, kann eine App das Telefon als neu behandeln.",
        },
        bluetoothName: {
          name: "Bluetooth-Name",
          placeholder: "z. B. Pixel 6 Pro",
          hint: "Was andere Geräte sehen, wenn sie nach diesem Telefon suchen.",
        },
        operator: {
          name: "Mobilfunkanbieter",
          placeholder: "z. B. Three",
          hint:
            "Der Telefonie-Stack setzt möglicherweise seinen eigenen Wert zurück, sobald die SIM sich registriert.",
        },
      },
      results: {
        ok: "Geändert",
        failed: "Fehlgeschlagen",
        skipped: "Übersprungen",
      },
    },
    limits: {
      heading: "Was dieses Werkzeug kann und was nicht",
      lead: "Die ehrliche Version, damit Sie mittendrin nichts überrascht.",
      items: [
        {
          title:
            "Die über Einstellungen gespeicherten Werte brauchen kein root",
          body:
            "Android ID und Bluetooth-Name liegen in der Einstellungsdatenbank, und der Shell-Benutzer darf dort schreiben. Der Name des Anbieters ist eine Laufzeit-Eigenschaft, die SELinux verweigern kann.",
        },
        {
          title: "Modell, Marke und Seriennummer brauchen root",
          body:
            "ro.*-Eigenschaften sind nach dem Start des Telefons schreibgeschützt. Sie zu ändern bedeutet, build.prop neu zu schreiben und neu zu starten oder resetprop aus Magisk zu nutzen, um sie im Speicher zu überschreiben.",
        },
        {
          title: "resetprop überlebt keinen Neustart",
          body:
            "resetprop ändert den Wert nur für das laufende System. Ein neu gestartetes Telefon kehrt zu dem zurück, was in build.prop steht, es sei denn, die Überschreibung wird zu einem Magisk-Modul gemacht.",
        },
        {
          title: "Ein modernes Telefon kann das Remount verweigern",
          body:
            "build.prop zu bearbeiten erfordert, die Partition schreibbar einzuhängen. Telefone mit schreibgeschützter Systempartition oder Verified Boot verweigern das, und das Werkzeug meldet das, statt Erfolg vorzutäuschen.",
        },
        {
          title: "Der Name des Anbieters ist ein bewegliches Ziel",
          body:
            "Der Telefonie-Stack schreibt gsm.operator.alpha selbst, sobald die SIM sich registriert. Eine Änderung dort wird oft innerhalb einer Minute überschrieben.",
        },
      ],
    },
    faq: {
      heading: "Fragen",
      lead: "Die, die sich zu lesen lohnen, bevor Sie etwas ändern.",
      items: [
        {
          q:
            "Kann ich eine Änderung am Modell oder an der Android ID des Telefons rückgängig machen?",
          a:
            "Ja. Jedes Anwenden schreibt eine Sicherung der Werte und der build.prop-Dateien nach /data/local/tmp/webadb/ auf dem Telefon und bietet dieselbe Datei zum Herunterladen an. Die Schaltfläche Wiederherstellen setzt die ursprünglichen Werte zurück, und die heruntergeladene Datei funktioniert auf jedem Rechner.",
        },
        {
          q: "Bricht eine geänderte Android ID mein Google-Konto?",
          a:
            "Es kann. Play-Dienste prüfen Modell und Build-Fingerprint gegen das, was sie erwarten, und es wurde berichtet, dass eine Abweichung Play-Dienste stoppt oder verhindert, dass Apps installiert werden. Wenn das passiert, stellen Sie die Sicherung wieder her und starten Sie neu.",
        },
        {
          q:
            "Warum braucht das Ändern des Modells root, die Android ID aber nicht?",
          a:
            "Die Android ID ist eine Zeile in der Einstellungsdatenbank, und der Shell-Benutzer darf dort schreiben. Das Modell ist eine ro.*-Eigenschaft, die der Eigenschaftsdienst einmal beim Start lädt und dann nicht mehr ändert.",
        },
        {
          q: "Welche Geräteeigenschaft sollte ich ändern?",
          a:
            "Wenn das Ziel ist, dass eine App das Telefon für ein anderes Gerät hält, sind Modell und Fingerprint das, worauf sie schaut. Wenn das Ziel ist zu ändern, wie das Telefon sich selbst nennt, reichen Modell und Bluetooth-Name.",
        },
        {
          q: "Wird die Sicherung wirklich vor der Änderung geschrieben?",
          a:
            "Ja. Die Sicherung wird geschrieben und bestätigt, bevor der erste Wert geändert wird. Kann die Sicherung nicht geschrieben werden, stoppt das Werkzeug und ändert nichts.",
        },
      ],
    },
    closing: {
      heading: "Lesen Sie zuerst das Telefon aus",
      body:
        "Der Leseschritt ändert nichts und zeigt Ihnen genau, was Sie überschreiben würden.",
      primary: "Editor öffnen",
      secondary: "Zurück zur Werkzeugliste",
    },
  },
  props: {
    features: [
      "Jede Systemeigenschaft durchsuchen und filtern",
      "Eine Eigenschaft bearbeiten und den Wert zurücklesen",
      "build.prop sichern und wiederherstellen",
      "SELinux-Modus anzeigen und umschalten",
    ],
    metaTitle: "Android-Systemeigenschaften mit getprop lesen und bearbeiten",
    metaDescription:
      "Durchsuchen Sie jeden getprop-Wert auf einem Android-Telefon, suchen Sie darin, bearbeiten Sie die, die sich ändern lassen, sichern und restaurieren Sie build.prop und prüfen Sie den SELinux-Modus — alles aus Ihrem Browser über USB.",
    title:
      "Sehen Sie jede Systemeigenschaft und ändern Sie, was Sie ändern können",
    lead:
      "getprop weiß ein paar hundert Dinge über Ihr Telefon: das Modell, den Anbieter, das Funkmodul, den Build, die Sensoren, ein Dutzend Einstellungen, für die niemand einen Namen hat. Dieses Werkzeug listet sie alle auf, lässt Sie darin suchen und die ändern, die sich ändern lassen.",
    badges: {
      danger: "Gefährlich",
      readOnly: "Schreibgeschützte sind markiert",
      backup: "build.prop wird zuerst gesichert",
    },
    warning: {
      heading: "Das Ändern einer Systemeigenschaft kann das Telefon brechen",
      body:
        "Manche dieser Eigenschaften nutzt das Telefon, um zu wissen, was es ist und was es kann. Lesen Sie dies, bevor Sie eine ändern.",
      items: [
        "Die ro.*-Eigenschaften lassen sich nicht ändern, während das Telefon läuft. Der Eigenschaftsdienst lädt sie einmal beim Start und verweigert danach. Der Versuch, eine zu setzen, scheitert mit „Read-only property“.",
        "Die persist.*-Eigenschaften werden auf die Festplatte geschrieben, überstehen also einen Neustart. Alles andere ist weg, wenn das Telefon neu startet.",
        "Die Anbieter-Eigenschaften werden vom Telefonie-Stack geschrieben, der sie überschreibt, sobald die SIM sich registriert.",
        "Der SELinux-Schalter deaktiviert die eigenen Sicherheitsprüfungen des Kerns. Im Permissive-Modus prüft er weiter, protokolliert aber nur, was er gestoppt hätte; im Disabled-Modus prüft er gar nicht mehr. So oder so ist das Telefon leichter anzugreifen, und manche Schadsoftware sucht genau danach.",
        "Eine Eigenschaft, die ein Herstellerwerkzeug oder ein Bootloader prüft, kann den Start des Telefons oder die Installation eines Updates verhindern.",
      ],
    },
    how: {
      heading: "So funktioniert es",
      lead: "Eigenschaften lesen, darin suchen, die gewünschte ändern.",
      steps: [
        {
          title: "Alles auslesen",
          body:
            "Ein getprop-Aufruf liefert jede Eigenschaft, die das Telefon hat. Die Liste erscheint in einem scrollbaren Fenster mit einem Suchfeld, das sowohl Namen als auch Werte durchsucht.",
        },
        {
          title: "Das Gesuchte finden",
          body:
            "Die Suche findet Übereinstimmungen irgendwo im Namen oder im Wert, sodass „bluetooth“ die Eigenschaften findet, die Bluetooth erwähnen — egal, ob sie danach benannt sind oder es als Wert enthalten.",
        },
        {
          title: "Ändern und prüfen",
          body:
            "Beim Bearbeiten wird der Wert geschrieben und sofort zurückgelesen. Eine vom Telefon verweigerte Schreibung wird als Fehler mit den Worten des Telefons gemeldet.",
        },
      ],
    },
    properties: {
      heading: "Die Eigenschaften",
      lead:
        "Alles, was getprop kennt. Die schreibgeschützten sind markiert, denn das Telefon lässt sie während des Betriebs nicht ändern.",
      connect: "Telefon verbinden",
      connectHint:
        "Über USB verbinden, um die Eigenschaften des Telefons zu lesen.",
      readAll: "Alle Eigenschaften lesen",
      reading: "Wird gelesen…",
      search: "Namen und Werte durchsuchen",
      count: "{shown} von {total} Eigenschaften",
      keyColumn: "Name",
      valueColumn: "Wert",
      kindColumn: "Art",
      kindLabels: {
        "read-only": "schreibgeschützt",
        persistent: "persistent",
        volatile: "bis Neustart",
      },
      kindHints: {
        "read-only":
          "Einmal beim Start geladen. setprop verweigert die Änderung.",
        persistent:
          "Auf die Festplatte geschrieben, übersteht daher einen Neustart.",
        volatile: "Lebt nur im Speicher und ist nach einem Neustart weg.",
      },
      readOnly: "kann nicht gesetzt werden",
      edit: "Bearbeiten",
      save: "Speichern",
      cancel: "Abbrechen",
      written: "Geändert",
      failed: "Fehlgeschlagen",
    },
    buildProp: {
      heading: "build.prop",
      lead:
        "Die Dateien, aus denen die Boot-Eigenschaften stammen. Sie zu sichern ist der einzige Weg zurück, wenn eine Änderung schiefgeht.",
      paths:
        "Geprüft: /system/build.prop, /system/product/build.prop, /system/vendor/build.prop, /system/odm/etc/build.prop und /system_ext/etc/build.prop. Das Partitionslayout des Telefons entscheidet, welche davon existieren.",
      backup: "build.prop sichern",
      backingUp: "Wird gesichert…",
      restore: "Sicherung wiederherstellen",
      restoring: "Wird wiederhergestellt…",
      backupWritten: "Sicherung auf dem Telefon nach {path} geschrieben.",
      noBackup: "Es gibt keine Sicherung zum Wiederherstellen.",
      readPersistent: "Die persistenten Eigenschaften anzeigen",
      persistentCount: "Auf die Festplatte geschriebene Eigenschaften:",
    },
    selinux: {
      heading: "SELinux",
      lead: "Der Sicherheitsmodus, in dem der Kernel läuft.",
      danger:
        "SELinux ist das Regelbuch des Kerns selbst. Der Permissive-Modus prüft weiter, protokolliert aber nur, was er gestoppt hätte; der Disabled-Modus prüft gar nicht mehr. So oder so ist das Telefon leichter anzugreifen, und manche Schadsoftware sucht genau danach.",
      read: "Modus lesen",
      toPermissive: "Auf permissive umschalten",
      toEnforcing: "Auf enforcing umschalten",
      needsRoot:
        "Das Ändern des Modus braucht eine root-Shell. Der root-Schalter ist oben im Eigenschaften-Bereich.",
      confirmBody:
        "SELinux auf permissive schalten? Das ist die Einstellung, die verhindert, dass sich Apps danebenbenehmen. Schalten Sie sie wieder ein, wenn Sie fertig sind.",
      confirmYes: "Ja, ausschalten",
      confirmNo: "Nein, so lassen",
      notApplied:
        "Das Telefon hat sich nicht geändert: Es wollte {wanted} und meldet {after}.",
    },
    limits: {
      heading: "Was dieses Werkzeug kann und was nicht",
      lead: "Die ehrliche Version.",
      items: [
        {
          title: "Schreibgeschützte Eigenschaften bleiben schreibgeschützt",
          body:
            "Die ro.*-Eigenschaften identifizieren das Telefon und seine Hardware. Der Eigenschaftsdienst weigert sich, sie im laufenden Betrieb zu ändern, und dieses Werkzeug tut nicht so, als wäre es anders. Der Modell-Editor ändert sie auf dem einzigen möglichen Weg: in build.prop, mit einem Neustart.",
        },
        {
          title:
            "Eine Eigenschaft, die nicht persistent ist, ist nach einem Neustart weg",
          body:
            "Nur die persist.*-Eigenschaften werden nach /data/property/persistent_properties geschrieben. Alles andere liegt im Speicher und ist vergessen, wenn das Telefon neu startet.",
        },
        {
          title: "Die Anbieter-Eigenschaften sind nicht Ihre",
          body:
            "Der Telefonie-Stack schreibt gsm.operator.alpha, sobald die SIM sich registriert, deshalb wird eine Änderung dort meist innerhalb einer Minute rückgängig gemacht.",
        },
        {
          title: "Der SELinux-Schalter braucht root",
          body:
            "setenforce ist nur für root erlaubt. Das Telefon muss es außerdem zulassen: Manche Hersteller sperren den Modus so, dass er gar nicht geändert werden kann, und manche erfordern einen Neustart in den gewünschten Modus.",
        },
        {
          title:
            "Das Wiederherstellen von build.prop braucht eine neu einhängbare Partition",
          body:
            "In /system zu schreiben bedeutet, es schreibbar einzuhängen, was ein Telefon mit schreibgeschützter Systempartition oder Verified Boot verweigert. Das Werkzeug meldet die Verweigerung, statt Erfolg vorzutäuschen.",
        },
      ],
    },
    faq: {
      heading: "Fragen",
      lead: "Die, die sich zuerst zu lesen lohnen.",
      items: [
        {
          q: "Warum sagt eine Systemeigenschaft, sie sei schreibgeschützt?",
          a:
            "Weil der Eigenschaftsdienst sie einmal beim Start geladen hat und jetzt ihre Änderung verweigert. Das Präfix ro.* markiert diese. Eine zu ändern bedeutet, die Datei zu ändern, aus der sie stammt — build.prop — und neu zu starten, was der Modell-Editor tut.",
        },
        {
          q:
            "Woran erkenne ich, ob eine setprop-Änderung einen Neustart übersteht?",
          a:
            "Die persist.*-Eigenschaften werden vom Eigenschaftsdienst nach /data/property/persistent_properties geschrieben, und alles andere ist vergessen. Das Werkzeug kann Ihnen diese Datei zeigen, und die ist die Wahrheit, nicht das Versprechen.",
        },
        {
          q: "Ist es sicher, SELinux auf Android auszuschalten?",
          a:
            "Eigentlich nicht. Den Permissive-Modus nutzt man, wenn sich eine App danebennimmt und man sehen will, warum. Er hinterlässt das Telefon in einem Zustand, in dem alles, das sich seiner bemächtigt, viel mehr tun kann als es sollte, und das bleibt so, bis Sie ihn wieder einschalten. Nutzen Sie ihn zur Diagnose, dann stellen Sie ihn zurück.",
        },
        {
          q:
            "Kann das Bearbeiten von Systemeigenschaften mein Telefon unbrauchbar machen?",
          a:
            "Eine Eigenschaft im Speicher zu ändern kann das nicht — das Telefon startet neu und vergisst sie. Das Wiederherstellen von build.prop könnte es, wenn die Datei schlecht geschrieben wird, deshalb wird die Sicherung gemacht, bevor irgendetwas angefasst wird, und die Datei wird gepatcht statt ersetzt.",
        },
        {
          q:
            "Was ist der Unterschied zwischen der Systemeigenschaften-Ansicht und dem Modell-Editor?",
          a:
            "Der Modell-Editor ändert die Eigenschaften, aus denen die Identität des Telefons besteht — Modell, Marke, Seriennummer — und macht das ordentlich, über build.prop, mit Sicherung und Neustart. Dieser hier ist das Labor: Er zeigt alles, einschließlich der hunderte Eigenschaften, für die niemand einen Namen hat, und bearbeitet die, die sich live bearbeiten lassen.",
        },
      ],
    },
    closing: {
      heading: "Erst lesen, dann ändern",
      body:
        "Das Lesen der Eigenschaften ändert nichts und zeigt Ihnen genau, was gerade auf dem Telefon ist.",
      primary: "Labor öffnen",
      secondary: "Zurück zur Werkzeugliste",
    },
  },
  apk: {
    features: [
      "Paket, Version und SDK-Stufen lesen",
      "Jede Berechtigung auflisten und die gefährlichen kennzeichnen",
      "Manifest, Ressourcen und native Bibliotheken prüfen",
      "Das Signaturzertifikat prüfen — alles im Browser",
    ],
    metaTitle: "APK online analysieren — Berechtigungen, Signatur, Manifest",
    metaDescription:
      "Ziehen Sie eine APK hinein, um Paketnamen, Version, SDK-Stufen, Berechtigungen, Komponenten, native Bibliotheken, Assets, Ressourcen und Signatur zu lesen. Sie wird in Ihrem Browser geparst; die Datei verlässt niemals den Rechner.",
    title: "Sehen Sie, was in einer APK steckt",
    lead:
      "Eine APK ist eine Zip-Datei mit einem binären Manifest darin, und die meisten Menschen haben keine Möglichkeit, sie anzusehen. Dieses Werkzeug liest sie ordentlich: das Paket, die Version, jede Berechtigung mit Kennzeichnung der gefährlichen, die Komponenten, den nativen Code und die Signatur.",
    badges: {
      safe: "Sicher",
      local: "Verlässt den Browser nie",
      offline: "Funktioniert offline",
    },
    warning: {
      heading: "Dieses Werkzeug liest nur",
      body:
        "Das ist klar zu sagen, denn eine APK-Analyse ist die Art von Werkzeug, bei der man erwartet, dass man Dateien hochlädt.",
      items: [
        "Die Datei wird mit der File-API des Browsers gelesen und im Speicher entpackt. Es gibt keinen Upload, und diese Seite stellt überhaupt keine Netzwerkanfragen.",
        "Nichts wird installiert, ausgeführt oder extrahiert. Die APK ist kein Programm, das man durch Ansehen ausführen kann, und dieses Werkzeug versucht es nicht.",
        "Die Analyse zeigt, worum die App bittet, nicht, was sie tut. Eine Berechtigung ist eine Bitte, und eine App kann eine erteilte missbrauchen.",
      ],
    },
    how: {
      heading: "So funktioniert es",
      lead: "Datei hineinziehen, Bericht lesen.",
      steps: [
        {
          title: "APK hineinziehen",
          body:
            "Ziehen Sie sie auf das Feld, oder klicken Sie darauf, um eine von Ihrem Computer zu wählen. Nichts verlässt den Rechner.",
        },
        {
          title: "Manifest lesen",
          body:
            "Das Manifest ist binäres XML, kein Text. Es wird hier geparst, und genau das ermöglicht Paketname, SDK-Stufen und Berechtigungsliste.",
        },
        {
          title: "Den Rest ansehen",
          body:
            "Die nativen Bibliotheken und ihre Architekturen, die Assets, das Ressourcenverzeichnis und die Signatur — wer sie signiert hat und mit welchem Schema.",
        },
      ],
    },
    drop: {
      heading: "APK hier ablegen",
      lead:
        "Jede APK aus jeder Quelle. Nichts wird hochgeladen, nichts wird installiert.",
      dropHere: "APK hier ablegen",
      orBrowse: "oder klicken, um eine Datei zu wählen",
      reading: "Wird gelesen…",
      privacy:
        "Die Datei wird in Ihrem Browser gelesen und nie irgendwohin gesendet. Diese Seite enthält überhaupt keinen Netzwerkcode.",
    },
    identity: {
      heading: "Was es ist",
      package: "Paket",
      version: "Version",
      sdk: "SDK",
      size: "Größe",
      files: "Dateien",
      debuggable: "Debug-fähig",
      allowBackup: "Erlaubt Backup",
      yes: "Ja",
      no: "Nein",
    },
    permissions: {
      heading: "Berechtigungen",
      count: "{total} insgesamt, {dangerous} gefährlich",
      permission: "Berechtigung",
      group: "Wofür sie ist",
      kind: "Art",
      dangerous: "Gefährlich",
      normal: "Normal",
      none: "Diese App verlangt keine Berechtigungen.",
    },
    components: {
      heading: "Was darin steckt",
      activities: "Activities",
      services: "Dienste",
      receivers: "Broadcast-Empfänger",
      providers: "Content-Provider",
      none: "Keine.",
    },
    code: {
      heading: "Der Code und der Inhalt",
      architectures: "Architekturen",
      libraries: "Native Bibliotheken",
      noNative: "Keine — diese App hat keinen nativen Code.",
      assets: "Assets",
      noAssets: "Diese App liefert keine Assets mit.",
      resources: "Ressourcen",
    },
    signature: {
      heading: "Die Signatur",
      schemes: "Schemata",
      subject: "Signiert von",
      issuer: "Ausgestellt von",
      validity: "Gültig",
      none:
        "Diese Datei trägt keine Signatur und lässt sich daher nicht installieren.",
    },
    limits: {
      heading: "Was dieses Werkzeug kann und was nicht",
      lead: "Die ehrliche Version.",
      items: [
        {
          title: "Es liest das Manifest, nicht den Code",
          body:
            "Das Manifest sagt, was eine App deklariert: ihr Paket, ihre Berechtigungen, ihre Komponenten. Was der Code mit diesen Berechtigungen anstellt, ist etwas anderes, und das kann Ihnen dieses Werkzeug nicht sagen.",
        },
        {
          title: "Der App-Name ist oft eine Referenz, kein String",
          body:
            "Die Bezeichnung im Manifest zeigt meist in die Ressourcentabelle, statt ausgeschrieben zu sein. Dieses Werkzeug meldet die Referenz, statt den Namen zu raten.",
        },
        {
          title: "Split-APKs sind separate Dateien",
          body:
            "Eine App, die als mehrere APKs erscheint — die App selbst, die Sprachpakete, die Wear-App — ist mehrere Dateien, und jede muss einzeln hineingezogen werden.",
        },
        {
          title: "Die Signatur ist der Unterzeichner, nicht die App",
          body:
            "Das Zertifikat sagt Ihnen, wer die Datei signiert hat. Ein Unternehmen, das viele Apps signiert, nutzt dafür denselben Schlüssel, sodass ein übereinstimmender Fingerprint für denselben Herausgeber steht, nicht für dieselbe App.",
        },
      ],
    },
    faq: {
      heading: "Fragen",
      lead: "Die, die sich zuerst zu lesen lohnen.",
      items: [
        {
          q: "Wird meine APK irgendwohin hochgeladen, wenn ich sie analysiere?",
          a:
            "Nein. Die Datei wird mit der File-API des Browsers gelesen und im Speicher entpackt. Es gibt keinen Upload, und diese Seite enthält keinen Netzwerkcode — Sie können es prüfen, indem Sie die Entwicklerwerkzeuge öffnen und während der Nutzung den Netzwerkreiter ansehen.",
        },
        {
          q: "Was bedeutet eine gefährliche Berechtigung in einer APK?",
          a:
            "Sie bedeutet, dass die Plattform den Benutzer vor der Erteilung fragt, weil die App etwas Wichtiges tun kann — ein Foto aufnehmen, einen Standort lesen, eine Nachricht senden. Es bedeutet nicht, dass die App bösartig ist: Viele ehrliche Apps brauchen die Kamera.",
        },
        {
          q:
            "Wie prüfe ich, ob eine APK sicher ist, bevor ich sie installiere?",
          a:
            "Dieses Werkzeug sagt Ihnen, worum sie bittet und wer sie signiert hat. Was es Ihnen nicht sagen kann, ist, was der Code mit dem tut, was er bekommt. Ein bekannter Herausgeber, Berechtigungen, die zu dem passen, was die App zu tun behauptet, und ein Fingerprint, den Sie wiedererkennen, sind die Teile, die Sie hier prüfen können.",
        },
        {
          q: "Warum erscheint der App-Name als Referenz?",
          a:
            "Weil das Manifest für ihn auf die Ressourcentabelle zeigt, und die Ressourcentabelle ist ein eigenes Binärformat. Das Werkzeug meldet, was das Manifest tatsächlich sagt, statt zu raten.",
        },
      ],
    },
    closing: {
      heading: "Datei hineinziehen und sehen",
      body:
        "Die Analyse dauert ein oder zwei Sekunden, und alles bleibt auf Ihrem Rechner.",
      primary: "APK wählen",
      secondary: "Zurück zur Werkzeugliste",
    },
  },
  freq: {
    features: [
      "Die aktuelle Frequenz jedes Kerns, der GPU, des DRAM und der NPU beobachten",
      "Herausfinden, welche Frequenzen der Treiber erlaubt",
      "Ein Teil auf eine Frequenz festlegen und wieder freigeben",
      "Die Kurve zeichnen und die Aufzeichnung exportieren",
    ],
    metaTitle:
      "CPU-, GPU- und Speichertakt auf Android beobachten und festlegen",
    metaDescription:
      "Sehen Sie die aktuelle Frequenz jedes Kerns, der GPU, des Speichercontrollers und der NPU, legen Sie sie auf eine Frequenz Ihrer Wahl fest, zeichnen Sie die Kurve und exportieren Sie die Daten. Für Snapdragon-, Exynos- und Dimensity-Geräte gleichermaßen.",
    title: "Beobachten Sie den Takt und legen Sie ihn fest",
    lead:
      "Jeder Kern, die GPU, der Speichercontroller und die NPU melden ihre Frequenz an den Kernel, und der Kernel lässt Sie sie festlegen. Dieses Werkzeug liest sie alle, zeichnet sie als Kurven, lässt Sie jedes davon auf eine vom Treiber unterstützte Frequenz festlegen und exportiert die gesamte Aufzeichnung.",
    badges: {
      live: "Live",
      exportable: "CSV und JSON",
      reversible: "Ein Klick zum Freigeben",
    },
    warning: {
      heading: "Eine Frequenz festzulegen ist nicht kostenlos",
      body:
        "Eine Frequenz festzulegen bringt das Telefon auf eine Geschwindigkeit, die es vielleicht nicht dauerhaft halten kann. Lesen Sie dies, bevor Sie etwas festlegen.",
      items: [
        "Eine Frequenz, die die Hardware nicht dauerhaft halten kann, ist ein thermisches Problem. Ein Telefon, das über seiner Nenngeschwindigkeit festgelegt ist, wird heiß, und wenn es sich nicht abkühlen kann, drosselt es oder schaltet ab.",
        "Eine GPU, die auf ihr Maximum festgelegt ist, läuft heißer und verbraucht mehr Strom als eine, die sich selbst verwalten darf. So nutzt sich ein Akku ab.",
        "Der Speichercontroller hält das Telefon am Laufen. Die DRAM-Frequenz festzulegen kann das ganze Gerät langsamer erscheinen lassen, weil der Speicher nicht mit den Kernen mithalten kann.",
        "Einen Kern unterhalb seines Nennmaximums festzulegen macht ihn langsamer. Das ist der Zweck, aber langsamer ist es trotzdem.",
        "Die Grenzen werden mit der Schaltfläche zum Freigeben wiederhergestellt, die genau das zurückbringt, was vorher da war. Ein Telefon, das von etwas anderem festgelegt wurde, wird nicht angefasst.",
      ],
    },
    how: {
      heading: "So funktioniert es",
      lead: "Entdecken, beobachten, festlegen, exportieren.",
      steps: [
        {
          title: "Entdecken",
          body:
            "Das Werkzeug fragt das Telefon, welche frequenzgesteuerten Teile es hat. Ein modernes Telefon meldet einen Eintrag pro Kern-Cluster statt pro Kern, und GPU-, Speicher- und NPU-Treiber legen ihre Zahlen jeweils woanders ab. Die Pfade werden aufgezählt und die Dateien gefunden, nicht angenommen.",
        },
        {
          title: "Beobachten",
          body:
            "Ein Shell-Befehl pro Messung liest alle Knoten auf einmal, sodass die Kosten eine Rundreise pro Takt sind statt einer pro Kern. Die Kurven aktualisieren sich, während die Messwerte eintreffen.",
        },
        {
          title: "Festlegen",
          body:
            "Wählen Sie eine Frequenz aus der Liste, die der Treiber meldet, und legen Sie sie fest. Die beiden Grenzwertdateien werden in der Reihenfolge geschrieben, die nicht abgelehnt wird, und das Ergebnis wird zurückgelesen, um zu bestätigen, dass es angenommen wurde.",
        },
      ],
    },
    overview: {
      heading: "Die Teile",
      lead:
        "Lesen Sie das Telefon, um herauszufinden, welche frequenzgesteuerten Teile es hat.",
      connect: "Telefon verbinden",
      connectHint: "Über USB verbinden, um die Frequenzen zu lesen.",
      discover: "Telefon auslesen",
      discovering: "Wird gelesen…",
      start: "Beobachtung starten",
      stop: "Beobachtung stoppen",
      cores: "Kerne",
      coresUnit: "Kerne",
      clusters: "Cluster",
      nodes: "Gesteuerte Teile",
      samples: "Messwerte",
      nothingFound: "Das Telefon hat keine frequenzgesteuerten Teile gemeldet.",
    },
    groups: {
      cpu: "CPU",
      gpu: "GPU",
      dram: "Speicher",
      npu: "NPU",
      other: "Andere Teile",
    },
    lock: {
      heading: "Frequenz festlegen",
      lead:
        "Jede Zeile ist ein Teil. Wählen Sie eine Frequenz aus der Liste, die der Treiber meldet, und legen Sie sie fest.",
      nodeColumn: "Teil",
      nowColumn: "Jetzt",
      rangeColumn: "Grenzen",
      availableColumn: "Einstellbar auf",
      actionColumn: "Aktion",
      hardware: "Hardware {min} → {max}",
      pick: "Wählen…",
      noList: "Dieser Treiber listet seine Frequenzen nicht auf",
      noLimits:
        "Dieser Teil hat keine Frequenzgrenzen zum Schreiben und lässt sich daher nicht festlegen.",
      lock: "Festlegen",
      locking: "Wird festgelegt…",
      unlock: "Freigeben",
      unlocking: "Wird freigegeben…",
      locked: "Festgelegt.",
      notLocked:
        "Das Telefon meldet {min} → {max}, die Festlegung hat also nicht gegriffen.",
      unlocked: "Die ursprünglichen Grenzen sind zurück.",
      needsRoot:
        "Das Festlegen braucht eine root-Shell, denn die Grenzwertdateien gehören root. Der root-Schalter ist oben im Bereich.",
    },
    export: {
      heading: "Exportieren",
      lead: "Jeder bisher genommene Messwert, alle Teile zusammen.",
      csv: "CSV herunterladen",
      json: "JSON herunterladen",
      fast: "4 Messwerte pro Sekunde",
      normal: "1 Messwert pro Sekunde",
      slow: "Alle 2 Sekunden",
      slowest: "Alle 5 Sekunden",
      hint:
        "Die CSV hat eine Zeile pro Messwert und eine Spalte pro Teil, mit den Frequenzen in Hertz, damit CPU und GPU sich eine Datei teilen können. Die JSON enthält dieselben Daten mit den Teilnamen und Einheiten.",
    },
    limits: {
      heading: "Was dieses Werkzeug kann und was nicht",
      lead: "Die ehrliche Version.",
      items: [
        {
          title: "Nur die Teile, die der Treiber offenlegt",
          body:
            "Ein Telefon mit geschlossenem Treiber verbirgt seine GPU-Frequenz möglicherweise völlig, und manche Hersteller entfernen die Liste available_frequencies. Was das Werkzeug zeigt, ist, was der Kernel zu sagen bereit ist; was es nicht zeigt, kann es auch nicht festlegen.",
        },
        {
          title: "Die Festlegung ist eine Grenze, kein Befehl",
          body:
            "Minimal- und Maximalwert auf denselben Wert zu schreiben sagt dem Treiber, dass er außerhalb dieses Bereichs nicht laufen darf. Ein Governor, der die Grenzen ignoriert — manche Performance-Governoren tun das — läuft trotzdem über dem Maximum, und das Werkzeug zeigt, was das Telefon meldet, statt was verlangt wurde.",
        },
        {
          title: "Manche Teile lassen sich gar nicht festlegen",
          body:
            "Der Speichercontroller auf manchen Telefonen und die NPU auf anderen haben ihre Grenzwertdateien im Besitz des Hersteller-Daemons statt von root, und die Schreibung scheitert. Das Werkzeug meldet den Fehler, statt Erfolg vorzutäuschen.",
        },
        {
          title:
            "Freigeben macht nur rückgängig, was dieses Werkzeug getan hat",
          body:
            "Die Schaltfläche zum Freigeben stellt die Grenzen wieder her, die bei der Festlegung galten. Ein Telefon, das bereits von etwas anderem festgelegt war, behält diese Grenzen.",
        },
      ],
    },
    faq: {
      heading: "Fragen",
      lead: "Die, die sich zuerst zu lesen lohnen.",
      items: [
        {
          q: "Warum erscheint die CPU in kHz und die GPU in Hz?",
          a:
            "Weil die Treiber das so melden. Die cpufreq-Schnittstelle nutzt Kilohertz und die devfreq-Schnittstelle Hertz. Das Werkzeug rechnet alles in Hertz um, bevor es zeichnet oder exportiert, damit die Zahlen vergleichbar sind.",
        },
        {
          q: "Was ist ein CPU-Cluster auf Android?",
          a:
            "Ein Telefon mit big.LITTLE- oder Dreistufen-Design hat Gruppen von Kernen, die sich eine Maximalfrequenz teilen. Das Werkzeug gruppiert die Kerne nach diesem Hardware-Maximum, denn das sind die Gruppen, die man gemeinsam festlegen sollte.",
        },
        {
          q: "Schadet das Festlegen der CPU-Frequenz dem Telefon?",
          a:
            "Es schadet der Hardware nicht, ist aber auch nicht kostenlos: Eine Frequenz, die der Chip nicht dauerhaft halten kann, macht ihn heiß, und ein heißes Telefon drosselt oder schaltet ab. Unterhalb des Maximums festzulegen ist sicher und einfach langsamer.",
        },
        {
          q: "Warum zeigt mein 8-Kern-Telefon nur drei CPUs?",
          a:
            "Weil ein modernes Telefon seine Frequenzen pro Cluster meldet, nicht pro Kern: Die Kerne eines Clusters teilen sich eine Frequenz und einen Governor, daher führt der Kernel einen Satz Dateien für alle. Das Werkzeug zeigt die Cluster und die Kerne, die jedes umfasst. Ein älteres Telefon, das pro Kern meldet, wird pro Kern angezeigt.",
        },
        {
          q: "Kann ich eine CPU-Frequenzfestlegung rückgängig machen?",
          a:
            "Ja. Die Schaltfläche zum Freigeben stellt die Grenzen wieder her, die vor der Festlegung galten, und genau deshalb speichert das Werkzeug sie.",
        },
      ],
    },
    closing: {
      heading: "Beobachten Sie, wie sie sich bewegt",
      body:
        "Das Lesen der Frequenzen ändert nichts. Es zeigt Ihnen nur, was das Telefon tut.",
      primary: "Labor öffnen",
      secondary: "Zurück zur Werkzeugliste",
    },
  },
  db: {
    features: [
      "Datenbanken und Tabellen einer App durchsuchen",
      "Eine schreibgeschützte SQL-Abfrage ausführen",
      "Eine SharedPreferences-Datei bearbeiten, mit Sicherung",
      "Die WebView-Daten einer App lesen",
    ],
    metaTitle: "SQLite-Datenbank einer App auf Android ohne root öffnen",
    metaDescription:
      "Öffnen Sie die SQLite-Datenbanken einer Android-App in Ihrem Browser, führen Sie schreibgeschütztes SQL gegen eine Kopie aus, durchsuchen Sie Tabellen und Spalten und bearbeiten Sie SharedPreferences mit vorheriger Sicherung. Kein root, keine Installation.",
    title: "Die Datenbank einer App ohne root öffnen",
    lead:
      "Jede Android-App hält ihre Daten in einem Verzeichnis: SQLite-Datenbanken, SharedPreferences-Dateien und das WebView-Profil. Dieses Werkzeug öffnet sie in Ihrem Browser. Das SQL läuft gegen eine Kopie, sodass nichts das Telefon erreicht, es sei denn, Sie verlangen es.",
    badges: {
      caution: "Braucht root oder einen Debug-Build",
      local: "Das SQL läuft in Ihrem Browser",
      backup: "Sichert, bevor es schreibt",
    },
    warning: {
      heading: "Dies liest die privaten Daten einer App und kann sie ändern",
      body:
        "Das private Verzeichnis einer App enthält ihr Konto, ihre Tokens und ihre Nachrichten. Es zu lesen ist harmlos; hineinzuschreiben nicht. Der Einstellungseditor ändert eine Datei, die der App gehört, und eine laufende App überschreibt Ihre Änderung beim Beenden mit ihrer eigenen Kopie.",
      items: [
        "Beenden Sie die App, bevor Sie eine Datei bearbeiten — erzwingen Sie den Stopp, sonst ist Ihre Änderung verloren.",
        "Jede Schreibung wird zuerst nach /data/local/tmp/webadb/ gesichert.",
        "Ein Release-Build lässt sich ohne root gar nicht lesen. Das ist Androids Sandbox.",
        "Das SQL ist schreibgeschützt und läuft auf einer Kopie, die beim Verlassen verworfen wird.",
      ],
    },
    how: {
      heading: "So funktioniert es",
      lead:
        "Drei Schritte, und der dritte entscheidet, ob überhaupt etwas möglich ist.",
      steps: [
        {
          title: "Die App wählen",
          body:
            "Die Liste ist die Paketliste des Telefons selbst. Wählen Sie die App, deren Daten Sie ansehen möchten.",
        },
        {
          title: "Sehen, wie sie erreichbar ist",
          body:
            "Mit root ist das Verzeichnis lesbar. Ohne root lässt sich ein Debug-Build noch mit run-as lesen, das einen Befehl als die App selbst ausführt. Ein Release-Build ohne root ist unerreichbar, und das Werkzeug sagt das.",
        },
        {
          title: "Eine Datei öffnen",
          body:
            "Eine Datenbank öffnet sich im SQL-Bereich; eine Einstellungsdatei öffnet sich im Editor. Die Datenbank wird zuerst in Ihren Browser kopiert und dort von derselben SQLite-Engine abgefragt, die sie auf dem Telefon liest.",
        },
      ],
    },
    app: {
      heading: "Eine App wählen",
      lead:
        "Jede installierte App ist aufgeführt. Suchen Sie nach Namen oder Paket.",
      connect: "Telefon verbinden",
      connectHint:
        "Schließen Sie das Telefon mit einem USB-Kabel an und verbinden Sie es dann.",
      search: "Apps suchen",
      searchPlaceholder: "Nach Name oder Paket suchen",
      pick: "Öffnen",
      noApps: "Keine App passt zu dieser Suche.",
      accessHeading: "Wie diese App erreichbar ist",
      accessRoot: "Root — das Verzeichnis ist lesbar und schreibbar",
      accessDebuggable: "Debug-Build — run-as kann seine eigenen Daten lesen",
      accessDenied: "Nicht erreichbar: Ein Release-Build braucht root",
      accessCheck: "Prüfen",
    },
    files: {
      heading: "Die Dateien der App",
      databases: "Datenbanken",
      sharedPrefs: "SharedPreferences",
      webview: "WebView-Daten",
      other: "Andere Dateien",
      noFiles:
        "Das Verzeichnis ist leer, oder die App bewahrt hier nichts auf.",
      open: "Öffnen",
      back: "Zurück",
      unreadable:
        "Diese sind nicht als Datenbank lesbar. Der lokale Speicher der WebView ist ein LevelDB-Speicher, keine SQL-Datei.",
    },
    table: {
      heading: "Die Datenbank",
      tables: "Tabellen",
      columns: "Spalten",
      rows: "Zeilen",
      empty: "Wählen Sie eine Tabelle oder schreiben Sie eine Abfrage.",
      query: "Abfrage",
      queryPlaceholder: "SELECT * FROM messages LIMIT 50",
      run: "Ausführen",
      running: "Wird ausgeführt…",
      queryError: "Die Abfrage ist fehlgeschlagen.",
      readOnly:
        "Nur lesende Abfragen sind erlaubt. Die Anweisung läuft auf einer Kopie in Ihrem Browser, und die Kopie wird nie auf das Telefon zurückgeschrieben.",
      value: "Wert",
      search: "Die Zeilen durchsuchen",
      searchPlaceholder: "Jede Spalte durchsuchen",
      noMatch: "Keine Zeile passt zu dieser Suche.",
      truncated:
        "Der Browser zeigt nur die ersten Zeilen. Verwenden Sie eine Abfrage mit LIMIT, um auszuwählen, welche.",
    },
    prefs: {
      heading: "Die Einstellungen",
      key: "Schlüssel",
      value: "Wert",
      edit: "Bearbeiten",
      save: "Speichern",
      cancel: "Abbrechen",
      add: "Hinzufügen",
      remove: "Entfernen",
      backup:
        "Speichern schreibt die Datei auf das Telefon zurück. Die vorherige Version wird zuerst nach /data/local/tmp/webadb/ kopiert, und die neue wird zurückgelesen, um zu bestätigen, dass sie angekommen ist.",
      backedUp: "Gesichert.",
      written: "Gespeichert und zurückgelesen.",
      failed: "Die Schreibung ist fehlgeschlagen.",
      empty: "Diese Datei enthält keine Einstellungen.",
      invalidKey: "Ein Schlüssel darf nicht leer sein.",
    },
    limits: {
      heading: "Was dieses Werkzeug kann und was nicht",
      lead:
        "Die Grenzen sind Androids, nicht die des Browsers. Hier steht jede einzelne und der Grund dahinter.",
      items: [
        {
          title: "Ein Release-Build braucht root",
          body:
            "Das private Verzeichnis einer App ist nur für die App selbst und für root lesbar. Ein Debug-Build lässt sich mit run-as lesen, das als die App handelt. Nichts in einem Browser kann diese Grenze überschreiten.",
        },
        {
          title: "Eine verschlüsselte Datenbank bleibt verschlüsselt",
          body:
            "Manche Apps verschlüsseln ihre Datenbank mit einem aus der App abgeleiteten Schlüssel. Die Datei öffnet sich als unlesbarer Datenklumpen, und dieses Werkzeug versucht nicht, sie zu entschlüsseln.",
        },
        {
          title: "Das SQL erreicht das Telefon nie",
          body:
            "Die Datenbank wird in den Browser kopiert und dort abgefragt. In diese Kopie zu schreiben würde nichts auf dem Gerät ändern, deshalb wird kein Schreibweg angeboten.",
        },
        {
          title: "Eine laufende App überschreibt Ihre Änderung",
          body:
            "Eine App hält ihre Einstellungen im Speicher und schreibt die Datei, wenn sie sich ändern. Bearbeiten Sie sie, während die App läuft, schreibt die App beim Beenden ihre eigene Version über Ihre. Erzwingen Sie zuerst den Stopp.",
        },
      ],
    },
    faq: {
      heading: "Fragen",
      lead:
        "Was Menschen fragen, bevor sie die privaten Daten einer App öffnen.",
      items: [
        {
          q: "Kann ich die SQLite-Datenbank einer App ohne root lesen?",
          a:
            "Bei einem Release-Build: ja. Bei einem Debug-Build: nein — run-as führt einen Befehl als die App selbst aus, und das reicht, um ihre eigenen Daten zu lesen. Der Bereich sagt Ihnen, welcher Fall vorliegt, bevor Sie etwas öffnen.",
        },
        {
          q: "Kann das SQL, das ich ausführe, meine Daten ändern?",
          a:
            "Nein. Die Anweisung läuft gegen eine Kopie der Datenbank in Ihrem Browser, und die Kopie wird verworfen, wenn der Bereich geschlossen wird. Außerdem werden nur lesende Anweisungen akzeptiert.",
        },
        {
          q: "Wohin geht die SharedPreferences-Sicherung?",
          a:
            "Nach /data/local/tmp/webadb/ auf dem Telefon, neben die anderen Dateien des Werkzeugs. Es ist eine Kopie der Datei, wie sie vor der Schreibung war, sodass Sie sie zurücksetzen können.",
        },
        {
          q: "Wird die Datenbank der App irgendwohin hochgeladen?",
          a:
            "Nein. Die Datenbank wird über das USB-Kabel geholt, im Browser abgefragt und nie an einen Server oder einen Analysedienst gesendet.",
        },
      ],
    },
    closing: {
      heading: "Eine Datenbank öffnen",
      body:
        "Wählen Sie eine App, sehen Sie, wie ihre Daten erreichbar sind, und öffnen Sie die gewünschte Datei.",
      primary: "Werkzeug öffnen",
      secondary: "Alle Werkzeuge",
    },
  },
  crash: {
    features: [
      "Den Absturzpuffer, die Dropbox und die Tombstones lesen",
      "Die Abstürze danach gruppieren, was sie tatsächlich verursacht hat",
      "Die eigenen Frames der App zeigen, nicht die des Frameworks",
      "Alles als JSON oder CSV exportieren",
    ],
    metaTitle:
      "Android-Absturzprotokolle und Tombstones lesen, ohne etwas zu installieren",
    metaDescription:
      "Sammeln Sie die Abstürze auf einem Android-Telefon aus dem Absturzpuffer, der Dropbox und den Tombstones, gruppieren Sie sie nach Ursache statt nach Zeitstempel, lesen Sie die Stacktraces und exportieren Sie sie.",
    title: "Die Abstürze lesen, nach Ursache gruppiert",
    lead:
      "Ein Telefon zeichnet seine eigenen Abstürze auf. Dieses Werkzeug sammelt sie von den drei Orten, an denen das System sie aufbewahrt, gruppiert sie nach der Ursache statt nach dem Zeitstempel und zeigt Ihnen die Frames, die zur App gehören, nicht die des Frameworks.",
    badges: {
      readOnly: "Nichts wird auf das Telefon geschrieben",
      local: "Der Export wird im Browser erstellt",
      aggregated: "Zweihundert Abstürze sind meist fünf Fehler",
    },
    warning: {
      heading: "Der Absturzpuffer vergisst",
      body:
        "Der Absturzpuffer ist ein Ringpuffer. Er enthält die letzten paar Abstürze vollständig und verwirft den Rest, sodass ein Telefon, das vor einer Woche abgestürzt ist, möglicherweise nichts mehr zu zeigen hat. Die Dropbox behält ihre Einträge über einen Neustart hinweg; die Tombstones behalten die nativen, und sie brauchen root zum Lesen.",
      items: [
        "Der Absturzpuffer enthält eine Handvoll Abstürze; die Dropbox mehr.",
        "Die Tombstones brauchen root. Ohne root sagt das Werkzeug das und macht weiter.",
        "Der Export enthält den Absturztext selbst — Paketnamen, Stackframes und alles. Lesen Sie ihn, bevor Sie ihn irgendwohin senden.",
      ],
    },
    how: {
      heading: "So funktioniert es",
      lead:
        "Die Gruppierung ist der Punkt, deshalb lohnt es sich zu sagen, wie sie funktioniert.",
      steps: [
        {
          title: "Die drei Quellen lesen",
          body:
            "Den Absturzpuffer für den vollständigen Text, die Dropbox für die, die einen Neustart überstanden haben, und die Tombstones für die nativen Abstürze, falls root vorhanden ist.",
        },
        {
          title: "Die Spitze des Stapels finden",
          body:
            "Zwei Abstürze sind derselbe Fehler, wenn der erste Frame, der zur App gehört, derselbe ist. Die Framework-Frames darüber sind in jedem Absturz gleich und bedeuten nichts.",
        },
        {
          title: "Nach Häufigkeit ordnen",
          body:
            "Der Absturz, der vierzigmal passiert ist, ist der, dessen Behebung sich lohnt, deshalb sind die Gruppen danach geordnet, wie viele Abstürze sie enthalten.",
        },
      ],
    },
    collect: {
      heading: "Die Abstürze",
      lead: "Alles, was das Telefon hergibt, aus allen drei Quellen.",
      connect: "Telefon verbinden",
      connectHint:
        "Das Telefon muss über USB verbunden sein, bevor etwas gelesen werden kann.",
      read: "Die Abstürze sammeln",
      reading: "Wird gesammelt…",
      sources: "Quellen",
      crashBuffer: "Absturzpuffer",
      dropbox: "Dropbox",
      tombstones: "Tombstones",
      noCrashes: "Das Telefon hat keinen Absturz verzeichnet.",
      needsRoot:
        "Die Tombstones liegen im eigenen Verzeichnis des Systems, deshalb brauchen sie root.",
      source: "Quelle",
      time: "Wann",
      package: "App",
      summary: "Was passiert ist",
      occurrences: "Wie oft",
      truncated: "Die ältesten Abstürze sind bereits aus dem Puffer gefallen.",
    },
    group: {
      heading: "Die Gruppen",
      lead: "Eine Zeile pro Fehler, mit der Angabe, wie oft er passiert ist.",
      signature: "Die Ursache",
      occurrences: "Wie oft",
      lastSeen: "Zuletzt gesehen",
      stack: "Der Stapel",
      appFrames:
        "Die Frames, die zur App gehören, sind die, die Sie beheben können.",
      copy: "Kopieren",
      copied: "Kopiert",
      hideSystem: "Die eigenen Abstürze des Systems ausblenden",
      showSystem: "Die eigenen Abstürze des Systems anzeigen",
      noStack: "Dieser Absturz kam ohne Stapel.",
    },
    export: {
      heading: "Der Export",
      lead: "Alles, was gesammelt wurde, als Datei.",
      json: "Als JSON herunterladen",
      csv: "Als CSV herunterladen",
      exported: "Die Datei liegt in Ihren Downloads.",
      empty: "Es gibt noch nichts zu exportieren.",
    },
    limits: {
      heading: "Was dieses Werkzeug kann und was nicht",
      lead:
        "Jede Einschränkung hat einen Grund, und ihn zu kennen erspart einen verlorenen Nachmittag.",
      items: [
        {
          title: "Der Absturzpuffer ist kurz",
          body:
            "Er ist ein Ringpuffer, und das Telefon entscheidet, wie groß er ist. Auf einem viel beschäftigten Telefon enthält er eine Handvoll Abstürze, auf einem ruhigen mehr.",
        },
        {
          title: "Die Tombstones brauchen root",
          body:
            "Die nativen Absturzdateien liegen in /data/tombstones, was der Shell-Benutzer nicht lesen kann. Ohne root listet das Werkzeug von dort nichts auf und sagt das.",
        },
        {
          title: "Ein Absturz, der nie in den Puffer gelangt ist, ist weg",
          body:
            "Ein vom Low-Memory-Killer des Systems beendeter Prozess hinterlässt gar keinen Absturzdatensatz. Das ist ein Beenden, kein Absturz, und wird stattdessen als Anomalie gezählt.",
        },
        {
          title: "Die Gruppierung ist eine Heuristik",
          body:
            "Zwei Abstürze werden gruppiert, wenn ihr oberster App-Frame übereinstimmt. Ein Fehler, der an verschiedenen Stellen wirft, erscheint als mehrere Gruppen.",
        },
      ],
    },
    faq: {
      heading: "Fragen",
      lead: "Was Menschen fragen, wenn sie vor einem Haufen Abstürze sitzen.",
      items: [
        {
          q: "Wo finde ich die Android-Absturzprotokolle auf meinem Telefon?",
          a:
            "Drei Orte: der Absturzpuffer, der den vollständigen Text enthält, aber vergisst; die Dropbox, die einen Neustart übersteht; und die Tombstones, die nativen Absturzdateien, die root brauchen.",
        },
        {
          q: "Woran erkennt das Werkzeug, dass zwei Abstürze dieselben sind?",
          a:
            "Am ersten Frame des Stapels, der zur App gehört. Die Framework-Frames darüber sind in jedem Absturz identisch, sagen Ihnen also nichts.",
        },
        {
          q: "Ändert das Lesen der Absturzprotokolle etwas auf dem Telefon?",
          a:
            "Nein. Alles wird gelesen, und der Export wird im Browser aus dem Gelesenen erstellt.",
        },
        {
          q: "Warum fehlen die Tombstones?",
          a:
            "Sie liegen im eigenen Verzeichnis des Systems und brauchen root. Ohne root meldet das Werkzeug, dass es sie nicht lesen konnte, statt zu behaupten, es gäbe keine.",
        },
      ],
    },
    closing: {
      heading: "Probieren Sie es aus",
      body:
        "Sammeln Sie die Abstürze und sehen Sie, wie wenige Fehler es wirklich sind.",
      primary: "Werkzeug öffnen",
      secondary: "Alle Werkzeuge",
    },
  },
  net: {
    features: [
      "Jede Adresse, Route und jeder DNS-Server",
      "Das WLAN- und das Bluetooth-Funkmodul, wie das Telefon sie sieht",
      "Flugmodus und mobile Daten, umgeschaltet und zurückgelesen",
      "Ein Paketmitschnitt, auf dem Telefon aufgenommen",
    ],
    metaTitle: "WLAN und mobile Daten von Ihrem Computer ausschalten",
    metaDescription:
      "Adressen, DNS-Server, WLAN und Bluetooth eines Telefons lesen, Flugmodus, mobile Daten und WLAN umschalten, Pakete mit tcpdump mitschneiden und die USB-Verbindung prüfen — über USB, aus einem Browser.",
    title: "Die Funkverbindungen von Ihrem Computer umschalten",
    lead:
      "Alles, was das Telefon über sein eigenes Netz weiß, und die Schalter, die es ändern. Der Haken sollte vorab genannt sein: Ein Browser kann keinen Socket öffnen, deshalb liest und konfiguriert dieses Werkzeug die Schnittstellen des Telefons — es kann nicht als Netzwerkclient handeln.",
    badges: {
      caution: "Die Schalter ändern das Telefon, nicht den Browser",
      readOnly: "Lesen ändert nichts",
      reversible: "Jeder Schalter wird nach dem Setzen zurückgelesen",
    },
    warning: {
      heading: "Die Funkverbindungen auszuschalten ist kein Spielzeug",
      body:
        "Mobile Daten auszuschalten oder das Telefon in den Flugmodus zu versetzen kann den gerade klingelnden Anruf unterbrechen, das Tethering beenden und das Telefon unfähig lassen, irgendetwas zu erreichen, bis Sie es zurückstellen. Das Werkzeug liest den Zustand nach jedem Schalter zurück, sodass Sie immer sehen, was das Telefon tatsächlich getan hat.",
      items: [
        "Der Flugmodus auf Android 11 und neuer wird abgelehnt, wenn der Telefonie-Stack ihn besitzt.",
        "Mobile Daten auszuschalten stoppt keinen Upload über WLAN. Das sind getrennte Schalter.",
        "Der Flugmodus-Ersatzweg schreibt eine geschützte Einstellung und scheitert oft. Wenn er scheitert, sagt das Werkzeug das.",
      ],
    },
    how: {
      heading: "So funktioniert es",
      lead: "Drei Bereiche und eine ehrliche Einschränkung.",
      steps: [
        {
          title: "Lesen",
          body:
            "Die Adressen, die Routen, die DNS-Server, das WLAN- und Bluetooth-Funkmodul sowie die USB-Deskriptoren, die der Host sieht. Alles davon stammt aus einem Standardbefehl.",
        },
        {
          title: "Umschalten",
          body:
            "Flugmodus, mobile Daten und WLAN. Jeder Schalter wird geschrieben und dann zurückgelesen, und das Ergebnis ist die Antwort des Telefons selbst statt der Annahme des Werkzeugs.",
        },
        {
          title: "Mitschneiden",
          body:
            "tcpdump läuft auf dem Telefon und schreibt eine Mitschnittdatei in das eigene Verzeichnis der Shell. Der Browser holt sie über dieselbe USB-Verbindung zurück, die er bereits nutzt.",
        },
      ],
    },
    info: {
      heading: "Was das Telefon weiß",
      lead: "Die Bestandsaufnahme, gelesen mit den Standardbefehlen.",
      read: "Das Netzwerk lesen",
      reading: "Wird gelesen…",
      addresses: "Adressen",
      mac: "Hardware-Adresse",
      dns: "DNS-Server",
      wifi: "Das WLAN-Funkmodul",
      wifiSsid: "Netzwerk",
      wifiBssid: "Zugangspunkt",
      wifiSignal: "Signal",
      wifiSpeed: "Verbindungsgeschwindigkeit",
      wifiFrequency: "Frequenz",
      wifiState: "Zustand",
      noWifi: "Das WLAN-Funkmodul ist aus, oder das Telefon sagt nichts.",
      bluetooth: "Das Bluetooth-Funkmodul",
      bluetoothState: "Zustand",
      bluetoothName: "Name",
      noBluetooth: "Das Telefon meldet kein Bluetooth-Funkmodul.",
      failed: "Das Telefon hat die Antwort verweigert.",
    },
    toggles: {
      heading: "Die Schalter",
      lead:
        "Jeder wird geschrieben und dann zurückgelesen. Was Sie sehen, ist, was das Telefon getan hat.",
      airplane: "Flugmodus",
      airplaneState: "Zustand",
      mobileData: "Mobile Daten",
      dataState: "Zustand",
      wifi: "WLAN",
      wifiState: "Zustand",
      apply: "Umschalten",
      applying: "Wird umgeschaltet…",
      applied: "Das Telefon hat es angenommen.",
      failed: "Das Telefon hat es verweigert.",
      needsRoot: "Das braucht auf diesem Telefon root.",
      noAirplane: "Das Telefon meldet keinen Flugmodus.",
    },
    capture: {
      heading: "Der Mitschnitt",
      lead:
        "tcpdump, auf dem Telefon, schreibt eine Datei, die der Browser zurückholt.",
      start: "Mitschnitt starten",
      stop: "Stoppen",
      capturing: "Wird mitgeschnitten…",
      seconds: "Sekunden",
      saved: "Der Mitschnitt liegt auf dem Telefon.",
      failed: "Der Mitschnitt ist fehlgeschlagen.",
      noTcpdump:
        "Dieses Telefon hat kein tcpdump, es gibt also nichts zum Mitschneiden.",
      needsRoot:
        "Für den Mitschnitt ist eine Berechtigung nötig, die die Shell oft nicht hat.",
      pull: "Mitschnitt herunterladen",
      size: "Größe",
      noPackets: "Es wurde nichts mitgeschnitten.",
    },
    host: {
      heading: "Die USB-Verbindung",
      lead:
        "Das Telefon, wie der Computer es sieht, und die Identität, die es meldet.",
      serial: "Seriennummer",
      model: "Modell",
      product: "Produkt",
      device: "Gerät",
      speed: "Geschwindigkeit",
      usb: "USB",
      features: "Funktionen",
      unknown: "Das Telefon hat nichts gesagt.",
    },
    limits: {
      heading: "Was dieses Werkzeug kann und was nicht",
      lead: "Der Browser ist die Grenze, und sie ist echt.",
      items: [
        {
          title: "Er kann keinen Socket öffnen",
          body:
            "Ein Browser kann keine rohe Netzwerkverbindung herstellen, deshalb kann webadb nicht als Netzwerkclient handeln. Es liest und konfiguriert die Schnittstellen des Telefons selbst, was etwas völlig anderes ist.",
        },
        {
          title: "Der Flugmodus wird möglicherweise abgelehnt",
          body:
            "Ab Android 11 kann der Telefonie-Stack das Funkmodul oben halten, und der Befehl kommt mit einem Fehler zurück. Der Ersatzweg schreibt eine geschützte Einstellung und sendet einen geschützten Broadcast, was meist ebenfalls scheitert.",
        },
        {
          title: "tcpdump ist oft nicht vorhanden",
          body:
            "Die meisten modernen Android-Builds liefern es nicht mit, und wo es existiert, fehlt der Shell oft die Berechtigung zum Mitschneiden. Das Werkzeug prüft, bevor es die Schaltfläche anbietet.",
        },
        {
          title: "Mobile Daten und WLAN sind getrennt",
          body:
            "Mobile Daten auszuschalten stoppt keinen Upload über WLAN, und WLAN auszuschalten stoppt nicht die mobilen Daten. Es sind zwei Schalter, und sie tun zwei Dinge.",
        },
        {
          title: "Nichts hier ändert die Konfiguration des Telefons",
          body:
            "Das Werkzeug liest die Adressen; es gibt dem Telefon keine neue Adresse, keine neue Route und keinen neuen DNS-Server. Dafür braucht es den Einstellungsbildschirm des Telefons.",
        },
      ],
    },
    faq: {
      heading: "Fragen",
      lead:
        "Was Menschen fragen, wenn sie wissen wollen, was das Telefon wirklich tut.",
      items: [
        {
          q: "Kann dieses Werkzeug mein Telefon eine Anfrage senden lassen?",
          a:
            "Nein. Ein Browser kann keinen rohen Socket öffnen, deshalb kann webadb nicht als Netzwerkclient handeln. Es liest und konfiguriert die Schnittstellen des Telefons.",
        },
        {
          q: "Warum gibt es auf meinem Telefon keine tcpdump-Schaltfläche?",
          a:
            "Weil das Telefon kein tcpdump hat. Die meisten modernen Android-Builds liefern es nicht mit, und wo es existiert, fehlt der Shell oft die Berechtigung zum Mitschneiden. Das Werkzeug prüft zuerst und sagt, welcher der beiden Fälle vorliegt.",
        },
        {
          q: "Stoppt das Ausschalten der mobilen Daten auch die WLAN-Uploads?",
          a:
            "Nein. Es sind getrennte Schalter. Das Ausschalten der mobilen Daten stoppt das Mobilfunkmodul; das WLAN funktioniert weiter.",
        },
        {
          q: "Kann ich die IP-Adresse des Telefons von meinem Computer ändern?",
          a:
            "Nein. Es liest die Adresse, die Routen und die DNS-Server. Dem Telefon eine neue Adresse zu geben ist Sache seines eigenen Einstellungsbildschirms oder von root.",
        },
      ],
    },
    closing: {
      heading: "Probieren Sie es aus",
      body:
        "Lesen Sie, was das Telefon über sein Netz weiß, schalten Sie dann etwas um und sehen Sie zu, wie es wirkt.",
      primary: "Werkzeug öffnen",
      secondary: "Alle Werkzeuge",
    },
  },
  battery: {
    features: [
      "Ladestand, Temperatur, Spannung und Zustand",
      "Die Ladezyklen und wie abgenutzt die Zellen sind",
      "Was den Akku entladen hat, geordnet",
      "Ein vorgetäuschter niedriger Akkustand und eine Ladegrenze",
    ],
    metaTitle: "Akkuzustand und Ladezyklen unter Android prüfen",
    metaDescription:
      "Lesen Sie Ladestand, Temperatur, Spannung und Zustand des Akkus, ermitteln Sie aus der Design-Kapazität, wie abgenutzt die Zellen sind, ordnen Sie, was ihn entladen hat, simulieren Sie einen niedrigen Akkustand und setzen Sie eine Ladegrenze, wo das Telefon eine unterstützt.",
    title: "Wie abgenutzt ist der Akku, und was hat ihn entladen",
    lead:
      "Der Akku eines Telefons verrät Ihnen mehr als den Prozentwert in der Statusleiste. Dieses Werkzeug liest die eigenen Zahlen des Akkus, ermittelt, wie abgenutzt die Zellen sind, ordnet, was ihn entladen hat, und kann das Telefon sagen lassen, es sei fast leer.",
    badges: {
      readOnly: "Lesen ändert nichts",
      caution:
        "Der vorgetäuschte niedrige Akkustand ist eine Lüge, die das ganze Telefon glaubt",
      reversible: "Jeder Schalter hat einen Weg zurück",
    },
    warning: {
      heading:
        "Der vorgetäuschte niedrige Akkustand ist eine Lüge, die das ganze Telefon glaubt",
      body:
        "Die Plattform lässt Sie einstellen, was der Akku meldet. Die Statusleiste fällt, die Warnungen des Systems vor niedrigem Akkustand erscheinen, der Bildschirm wird dunkler — und das Telefon verhält sich, als würde es gleich ausgehen. An der Hardware ändert sich nichts, und nichts hindert den Akku am Laden. Es muss rückgängig gemacht werden, und das Werkzeug setzt die Schaltfläche zum Zurücksetzen neben die zum Setzen.",
      items: [
        "Die Schaltfläche zum Zurücksetzen steht direkt neben der zum Setzen. Nutzen Sie sie, bevor Sie das Telefon jemandem geben.",
        "Die Ladegrenze braucht root und funktioniert nur auf Telefonen, deren Hersteller das Ladekontrollmodul des Kernels mitgeliefert hat.",
        "Die Ladezyklen und die Design-Kapazität brauchen ebenfalls root — der Shell-Benutzer kann die Klasse power_supply nicht lesen.",
      ],
    },
    how: {
      heading: "So funktioniert es",
      lead:
        "Vier Dinge, in zunehmendem Maße der Mitarbeit, die das Telefon leisten muss.",
      steps: [
        {
          title: "Die Zahlen lesen",
          body:
            "Der Akku-Dienst meldet Ladestand, Temperatur, Spannung, Strom und Zustand. Es kostet nichts und braucht nichts.",
        },
        {
          title: "Den Verschleiß ermitteln",
          body:
            "Ladezyklen und Design-Kapazität liegen in der Klasse power_supply, und die volle Ladung geteilt durch die Design-Kapazität ist der Gesundheitszustand. Es braucht root.",
        },
        {
          title: "Die Entladung ordnen",
          body:
            "Der Akku-Statistikdienst schätzt, was jede App seit der letzten Ladung verbraucht hat. Es ist eine Schätzung, und das Werkzeug sagt das.",
        },
        {
          title: "Die Grenzen ausreizen",
          body:
            "Die Plattform lässt Sie einstellen, was der Akku meldet, und das Ladekontrollmodul des Kernels lässt Sie einstellen, wo das Laden aufhört. Das erste braucht nichts, das zweite root und ein Telefon, das es hat.",
        },
      ],
    },
    status: {
      heading: "Der Akku",
      lead: "Die Zahlen, die das Telefon über seinen eigenen Akku meldet.",
      read: "Den Akku lesen",
      reading: "Wird gelesen…",
      level: "Ladestand",
      state: "Zustand",
      health: "Zustand",
      temperature: "Temperatur",
      voltage: "Spannung",
      current: "Strom",
      technology: "Chemie",
      plugType: "Ladegerät",
      capacity: "Kapazität",
      cycleCount: "Zyklen",
      chargeFull: "Volle Ladung",
      chargeFullDesign: "Design-Kapazität",
      healthPercent: "Gesundheitszustand",
      uptime: "Seit der letzten Ladung",
      noSysfs:
        "Die Ladezyklen und die Design-Kapazität liegen in den eigenen Dateien des Systems, deshalb brauchen sie root.",
      failed: "Das Telefon hat die Antwort verweigert.",
    },
    drain: {
      heading: "Was ihn entladen hat",
      lead: "Die eigene Schätzung des Systems, was jede App verbraucht hat.",
      rank: "Die Entladung ordnen",
      app: "App",
      uid: "Benutzer",
      wakeups: "Aufweckungen",
      score: "Anteil",
      noData: "Das Telefon meldet keine Rangliste.",
      estimated: "Dies ist eine Schätzung.",
      note:
        "Die Schätzung deckt die Zeit seit der letzten vollständigen Ladung ab, und die eigene Vorstellung des Telefons davon, was eine App kostet, ist grob.",
    },
    simulate: {
      heading: "Der vorgetäuschte niedrige Akkustand",
      lead:
        "Lassen Sie das Telefon sagen, es sei fast leer. Es ist der Schalter der Plattform selbst.",
      level: "Der zu meldende Stand",
      setLevel: "Setzen",
      resetting: "Der Akku ist wieder normal.",
      reset: "Zurückstellen",
      applied: "Das Telefon meldet jetzt diesen Stand.",
      failed: "Das Telefon hat es verweigert.",
      warn:
        "Alles auf dem Telefon glaubt das. Stellen Sie es zurück, wenn Sie fertig sind.",
    },
    charge: {
      heading: "Die Ladegrenze",
      lead:
        "Wo das Telefon aufhört zu laden, wenn der Kernel es sich sagen lässt.",
      limit: "Die Grenze, in Prozent",
      setLimit: "Grenze setzen",
      clearLimit: "Grenze aufheben",
      node: "Der Knoten, in den geschrieben wird",
      unsupported:
        "Dieses Telefon hat keinen Ladekontrollknoten, daher kann es das nicht.",
      needsRoot: "Hineinzuschreiben braucht root.",
      applied: "Die Grenze ist gesetzt.",
      failed: "Das Telefon hat es verweigert.",
    },
    limits: {
      heading: "Was dieses Werkzeug kann und was nicht",
      lead: "Jede Grenze ist die der Plattform, nicht die des Werkzeugs.",
      items: [
        {
          title: "Der niedrige Akkustand ist nur ein Bericht",
          body:
            "Das Telefon sagt, es sei fast leer; die Zellen ändern sich nicht. Das Ladegerät funktioniert weiter, und der Akku lädt weiter — der gemeldete Stand wird lediglich überschrieben.",
        },
        {
          title: "Der Verschleiß braucht root",
          body:
            "Ladezyklen und Design-Kapazität liegen in der Klasse power_supply, die der Shell-Benutzer nicht lesen kann. Ohne root lässt das Werkzeug sie leer, statt zu raten.",
        },
        {
          title: "Die Entladungsrangliste ist eine Schätzung",
          body:
            "Der Akku-Statistikdienst schätzt, was eine App kostet, aus der Laufzeit und davon, wie sehr sie die Funkmodule wachgehalten hat. Es ist eine gute Schätzung, und es ist trotzdem eine Schätzung.",
        },
        {
          title: "Die Ladegrenze ist nicht überall",
          body:
            "Das Ladekontrollmodul des Kernels muss einkompiliert sein und der Hersteller des Telefons den Knoten in Ruhe lassen. Auf Telefonen, die es nicht haben, sagt das Werkzeug das.",
        },
      ],
    },
    faq: {
      heading: "Fragen",
      lead:
        "Was Menschen fragen, bevor sie ihrem eigenen Telefon etwas über seinen Akku vorlügen.",
      items: [
        {
          q: "Schadet ein vorgetäuschter niedriger Akkustand dem echten Akku?",
          a:
            "Nein. Es ändert, was das Telefon meldet, nicht die Hardware. Das Ladegerät funktioniert weiter und der Akku lädt weiter — der gemeldete Stand wird nur überschrieben, bis Sie ihn zurücksetzen.",
        },
        {
          q: "Warum sind Ladezyklen und Verschleiß leer?",
          a:
            "Sie liegen in der Klasse power_supply, die der Shell-Benutzer nicht lesen kann. Sie brauchen root, und ohne root lässt das Werkzeug sie leer.",
        },
        {
          q: "Kann ich das Laden des Telefons bei 80 % stoppen?",
          a:
            "Nur wenn der Kernel das Ladekontrollmodul hat und der Hersteller den Knoten in Ruhe gelassen hat. Das Werkzeug prüft, schreibt und liest zurück — und sagt klar, wenn das Telefon es nicht kann.",
        },
        {
          q: "Ist die Rangliste der Akkuentladung exakt?",
          a:
            "Nein. Es ist die eigene Schätzung des Systems, was jede App seit der letzten vollen Ladung gekostet hat, basierend auf ihrer Laufzeit und darauf, wie oft sie die Funkmodule wachgehalten hat.",
        },
      ],
    },
    closing: {
      heading: "Probieren Sie es aus",
      body:
        "Lesen Sie den Akku, ermitteln Sie, wie abgenutzt er ist, und sehen Sie, was ihn aufgezehrt hat.",
      primary: "Werkzeug öffnen",
      secondary: "Alle Werkzeuge",
    },
  },
  sensor: {
    features: [
      "Jeden Sensor auflisten, den das Telefon hat",
      "Eine vorgetäuschte GPS-Position setzen",
      "Eine simulierte Route durch das Telefon laufen lassen",
      "Den Sensordienst in den Injektionsmodus schalten",
    ],
    metaTitle:
      "GPS-Standort auf Android simulieren, ohne eine App zu installieren",
    metaDescription:
      "Setzen Sie eine vorgetäuschte GPS-Position, die jede App auf dem Telefon glaubt: Wählen Sie sie auf einer Karte, suchen Sie nach einem Ort, fügen Sie einen Kartenlink ein, laufen Sie sie entlang einer Route ab und schalten Sie den Sensordienst in den Dateninjektionsmodus. Keine Mock-Location-App, kein root.",
    title: "Lassen Sie das Telefon glauben, es sei woanders",
    lead:
      "Die Sensoren eines Telefons sind der Teil, den man nie sieht. Dieses Werkzeug liest die gesamte Bestandsaufnahme, täuscht eine GPS-Position vor, die jede App auf dem Telefon glaubt, und schaltet den Sensordienst in den Modus, in den eine Test-App injiziert.",
    badges: {
      caution: "Die vorgetäuschte Position erreicht jede App",
      reversible: "Der Provider wird entfernt, wenn Sie ihn stoppen",
      version: "Simuliertes GPS braucht Android 12",
    },
    warning: {
      heading: "Eine vorgetäuschte Position ist keine private",
      body:
        "Solange der Test-Provider an ist, bekommt jede App auf dem Telefon die Position, die Sie gesetzt haben — Karten, Fahrdienste, Wetter, alles. Eine Bezahl-App, die das Land prüft, sieht das Land, das Sie eingetippt haben.",
      items: [
        "Der Provider wird entfernt, wenn Sie ihn stoppen, und wenn Sie die Seite verlassen.",
        "Stoppen Sie ihn, bevor Sie das Telefon jemand anderem geben.",
        "Der Injektionsmodus ändert, wie sich die Sensoren für alle verhalten, nicht nur für eine App.",
      ],
    },
    how: {
      heading: "So funktioniert es",
      lead:
        "Zwei verschiedene Mechanismen, und es lohnt sich, sie auseinanderzuhalten.",
      steps: [
        {
          title: "Die Sensoren lesen",
          body:
            "Der Sensordienst listet jeden Sensor auf: seinen Namen, seinen Anbieter, seinen Bereich, seine Auflösung und was es kostet, ihn laufen zu lassen. Er sagt auch, in welchem Modus er ist.",
        },
        {
          title: "Eine Position setzen",
          body:
            "Android 12 hat einen Test-Standort-Provider hinzugefügt, den die Shell erstellen kann. Das Werkzeug erteilt der Shell die Mock-Location-Berechtigung, fügt den Provider hinzu und bewegt ihn dorthin, wo Sie eintippen.",
        },
        {
          title: "Eine Route ablaufen",
          body:
            "Fügen Sie Wegpunkte hinzu und spielen Sie sie ab. Der Provider bewegt sich von einem zum nächsten, und das Telefon glaubt jedem.",
        },
      ],
    },
    sensors: {
      heading: "Die Sensoren",
      lead:
        "Jeder vom Dienst gemeldete Sensor, mit den Zahlen, die ihn beschreiben.",
      read: "Die Sensoren lesen",
      reading: "Wird gelesen…",
      name: "Sensor",
      type: "Typ",
      vendor: "Anbieter",
      version: "Version",
      power: "Leistung",
      resolution: "Auflösung",
      maxRange: "Bereich",
      noSensors: "Es wurde kein Sensor gemeldet.",
      mode: "Modus",
      modeNormal: "Normal",
      modeInjection: "Dateninjektion",
      modeRestricted: "Eingeschränkt",
      modeUnknown: "Unbekannt",
    },
    gps: {
      inputHeading: "Wo soll das Telefon glauben zu sein?",
      inputLead:
        "Die meisten Menschen haben einen Ort im Sinn, kein Zahlenpaar. Wählen Sie ihn auf der Karte, suchen Sie ihn nach Namen, fügen Sie den Link aus einer Karten-App ein oder starten Sie von dort, wo das Telefon schon ist.",
      methodMap: "Karte",
      methodSearch: "Ortsname",
      methodLink: "Ein Kartenlink",
      methodHere: "Wo das Telefon ist",
      methodManual: "Koordinaten",
      mapHint: "Klicken Sie auf die Karte, um eine Markierung zu setzen.",
      mapLoading:
        "Suche nach einem Kartenserver, der in diesem Netz antwortet…",
      mapNote:
        "Die Karte ist von OpenStreetMap. Ist ein Kachelserver in Ihrem Netz blockiert, wird ein anderer genutzt. Keiner von ihnen sieht etwas über Ihr Telefon.",
      mapFailed:
        "Die Karte konnte nicht geladen werden: Jeder Kachelserver war blockiert. Die anderen Wege funktionieren weiterhin.",
      mapCredit: "© OpenStreetMap-Mitwirkende",
      searchPlaceholder: "Eine Straßenadresse, eine Stadt, ein Wahrzeichen",
      searchButton: "Suchen",
      searchNote:
        "Die Suche geht an Photon, einen Geocoder, der auf den Daten von OpenStreetMap läuft. Er bekommt die Wörter und sonst nichts: keine Koordinate, kein Gerät, keine Kennung.",
      searchEmpty: "Dazu wurde nichts gefunden.",
      linkPlaceholder:
        "Fügen Sie einen Link aus Google Maps, Apple Maps oder OpenStreetMap ein",
      linkButton: "Diesen Link verwenden",
      linkFailed: "In diesem Link stecken keine Koordinaten.",
      hereButton: "Die eigene Position des Telefons verwenden",
      hereFailed: "Das Telefon weiß noch nicht, wo es ist.",
      nudgeLabel: "Verschieben",
      manualNote:
        "Dezimalgrad oder Grad, Minuten und Sekunden — 37°25'17.4\"N funktioniert auch.",
      heading: "Die vorgetäuschte Position",
      lead:
        "Ein Test-Provider, dem das Telefon glaubt. Jede App darauf sieht die Position, die Sie setzen.",
      provider: "Provider",
      latitude: "Breitengrad",
      longitude: "Längengrad",
      accuracy: "Genauigkeit",
      set: "Position setzen",
      setting: "Wird gesetzt…",
      applied: "Die Position ist gesetzt.",
      failed: "Die Position konnte nicht gesetzt werden.",
      route: "Die Route",
      addPoint: "Diesen Punkt hinzufügen",
      removePoint: "Den letzten entfernen",
      clearPoints: "Route leeren",
      play: "Abspielen",
      stop: "Stoppen",
      playing: "Wird abgespielt",
      step: "Schritt",
      points: "Punkte",
      noPoints:
        "Die Route ist leer. Fügen Sie einen Punkt hinzu, um zu beginnen.",
      enable: "Provider aktivieren",
      disable: "Provider entfernen",
      enabled: "Der Provider wurde entfernt.",
      needsAndroid12:
        "Der Standortdienst dieses Telefons hat keine Test-Provider. Dieser Befehl kam mit Android 12.",
      active:
        "Der vorgetäuschte Provider ist an. Jede App auf dem Telefon sieht ihn.",
      notEnabled: "Der vorgetäuschte Provider ist aus.",
    },
    injection: {
      heading: "Der Injektionsmodus",
      lead: "Die Hälfte der Sensorinjektion, die eine Shell erreichen kann.",
      package: "Das Paket, das injizieren wird",
      placeholder: "com.example.test",
      enable: "In den Injektionsmodus schalten",
      disable: "Zurück zu normal",
      applied: "Der Sensordienst wurde umgeschaltet.",
      failed: "Der Sensordienst hat es verweigert.",
      explain:
        "Dies versetzt die Sensor-Hardware für ein Paket in den Dateninjektionsmodus. Die Werte müssen trotzdem aus der eigenen App dieses Pakets kommen: Die Injektions-API ist eine App-seitige API, und kein Shell-Befehl erreicht sie. Der Modus ist der Schalter; die Werte sind Sache der App.",
    },
    shake: {
      heading: "Das Schütteln",
      lead: "Hier gibt es keine Schaltfläche, und dafür gibt es einen Grund.",
      unavailable: "Ein Schütteln lässt sich von hier aus nicht simulieren.",
      reason:
        "Einen Wert in das Beschleunigungsmessgerät oder das Gyroskop zu injizieren bedeutet, eine API aufzurufen, die nur eine App auf dem Telefon aufrufen kann. Ein Browser kann sie nicht aufrufen, und die Shell hat auch keinen Befehl dafür. Der Emulator kann es über seine eigene Konsole — aber diese Konsole ist kein USB-Gerät, daher kann webadb sie nicht erreichen.",
      alternative:
        "Was Sie tun können, ist den Dienst in den Injektionsmodus zu schalten und eine Test-App auf dem Telefon die Werte erzeugen zu lassen. Der Bereich oben erledigt die erste Hälfte.",
    },
    limits: {
      heading: "Was dieses Werkzeug kann und was nicht",
      lead: "Die Grenzen sind die der Plattform, und jede hat einen Grund.",
      items: [
        {
          title: "Simulierte Standorte brauchen Android 12",
          body:
            "Der Befehl, der einen Test-Provider erstellt, kam mit Android 12. Auf einem älteren Telefon gibt es keinen Weg, den Standortdienst von einer Shell aus nach einer Position zu fragen, die nicht echt ist.",
        },
        {
          title: "Die vorgetäuschte Position erreicht jede App",
          body:
            "Der Test-Provider ersetzt den echten für das ganze Telefon. Das ist das Design der Plattform: Ein simulierter Standort ist eine systemweite Lüge, und so funktionieren die Tests der Plattform selbst.",
        },
        {
          title: "Sensorwerte brauchen eine App",
          body:
            "Die Injektions-API gehört der App, nicht der Shell. Der Modus lässt sich von hier umschalten; die Zahlen nicht.",
        },
        {
          title: "Die Sensorkonsole des Emulators ist unerreichbar",
          body:
            "Ein Emulator beantwortet die Sensorbefehle von adb über seinen Konsolenport. webadb spricht mit einem Telefon über USB und mit einem Emulator über einen Socket, den es nicht öffnen kann.",
        },
      ],
    },
    faq: {
      heading: "Fragen",
      lead:
        "Was Menschen fragen, bevor sie ein Werkzeug über ihren Standort lügen lassen.",
      items: [
        {
          q: "Sehen meine anderen Apps die vorgetäuschte GPS-Position?",
          a:
            "Ja. Das ist der Sinn eines Test-Providers: Er ersetzt den echten für das ganze Telefon. Das Werkzeug entfernt ihn, wenn Sie ihn stoppen und wenn Sie die Seite verlassen.",
        },
        {
          q: "Kann ich ein Schütteln simulieren?",
          a:
            "Nicht aus einem Browser. Einen Wert in das Beschleunigungsmessgerät zu injizieren ist eine App-seitige API, und die Shell hat keinen Befehl dafür. Was das Werkzeug tun kann, ist den Sensordienst in den Injektionsmodus zu versetzen, damit eine Test-App auf dem Telefon es tun kann.",
        },
        {
          q: "Warum braucht simuliertes GPS Android 12?",
          a:
            "Der Befehl, der einen Test-Standort-Provider erstellt, wurde in Android 12 zum Standortdienst hinzugefügt. Davor gab es keinen Weg, ihn von einer Shell nach einer vorgetäuschten Position zu fragen.",
        },
        {
          q: "Weiß das Werkzeug, wo das Telefon wirklich ist?",
          a:
            "Nein. Das Werkzeug liest nie die echte Position — es setzt nur die vorgetäuschte und liest die Position zurück, um Ihnen zu zeigen, was der Dienst jetzt glaubt.",
        },
      ],
    },
    closing: {
      heading: "Probieren Sie es aus",
      body:
        "Lesen Sie die Bestandsaufnahme, setzen Sie eine Position und sehen Sie zu, wie das Telefon sie glaubt.",
      primary: "Werkzeug öffnen",
      secondary: "Alle Werkzeuge",
    },
  },
  mirror: {
    features: [
      "Telefonbildschirm in einem Browserfenster",
      "Vollbildvideo mit dem Ton des Telefons",
      "Funktioniert über USB ohne App auf dem Telefon",
      "Keine Installation, kein Konto und kein root",
    ],
    metaTitle:
      "Android-Bildschirm auf den PC spiegeln — Telefonvideo und -ton im Browser ansehen",
    metaDescription:
      "Spiegeln Sie einen Android-Telefonbildschirm im Browser auf einen Computer, mit Ton und Vollbildvideo. Nutzen Sie USB, installieren Sie nichts auf dem Telefon und brauchen Sie kein root.",
    title: "Bildschirmspiegelung",
    lead:
      "Bringen Sie den Bildschirm Ihres Telefons mit seinem Ton in ein Browserfenster auf dem Computer. Nutzen Sie es, um ein Video anzusehen, einem Stream zu folgen oder einen Telefonbildschirm im Vollbild zu zeigen — Bild und Ton kommen über dasselbe USB-Kabel.",
    badges: {
      live: "Live-Bild und -Ton",
      audio: "Im Browser abgespielt",
      browser: "Läuft in Chrome, Edge oder Opera",
    },
    warning: {
      heading: "Eine Live-Spiegelung, keine Aufnahme",
      body:
        "Der Telefonbildschirm und sein Ton laufen live in diesem Tab ab; nichts wird auf einen Server hochgeladen. Eine lange Sitzung beansprucht den Akku des Telefons und den USB-Anschluss.",
      items: [
        "Halten Sie das Telefon entsperrt und das USB-Kabel angeschlossen.",
        "Manche Apps blockieren die Bildschirmaufnahme und zeigen ein schwarzes Bild. Das ist die App, nicht der Browser.",
        "Ton braucht Android 11 oder neuer; ältere Telefone spiegeln das Bild ohne Ton.",
      ],
    },
    how: {
      heading: "So funktioniert es",
      lead:
        "Drei Schritte, und keine App, die auf dem Telefon installiert werden muss.",
      steps: [
        {
          title: "Über USB verbinden",
          body:
            "Schließen Sie das Telefon an, erlauben Sie USB-Debugging und wählen Sie es in der Geräteauswahl des Browsers aus. Die Seite spricht über WebUSB mit dem Telefon.",
        },
        {
          title: "Die Spiegelung starten",
          body:
            "Der Browser sendet einen kleinen Server auf das Telefon, startet ihn und öffnet einen Live-Video- und -Audiostream. Nichts wird als App installiert.",
        },
        {
          title: "Vollbild",
          body:
            "Nutzen Sie Vollbild, um das Display zu füllen, oder Browser füllen, um die Bühne den ganzen Tab einnehmen zu lassen. Danach stellen Sie mit dem Lautstärkeregler den Ton im Browser ein.",
        },
      ],
    },
    panel: {
      connect: "Telefon verbinden",
      connecting: "Warte auf das Telefon…",
      disconnect: "Trennen",
      start: "Spiegelung starten",
      starting: "Wird gestartet…",
      stop: "Stoppen",
      fullscreen: "Vollbild",
      exitFullscreen: "Vollbild beenden",
      fillBrowser: "Browser füllen",
      exitFill: "Füllen beenden",
      pip: "Bild-in-Bild",
      exitPip: "Bild-in-Bild beenden",
      mute: "Ton stumm schalten",
      unmute: "Ton einschalten",
      volume: "Browser-Lautstärke",
      quality: "Videoqualität",
      qualityHint:
        "Geringere Qualität verbraucht weniger Bandbreite und hält Ton und Bild synchron.",
      qualityNative: "Original",
      back: "Zurück",
      home: "Start",
      recents: "Zuletzt verwendet",
      rotate: "Drehen",
      screenOff: "Bildschirm aus",
      screenOn: "Bildschirm an",
      screenOffHint:
        "Schalten Sie den Telefonbildschirm aus, um Akku zu sparen. Spiegelung und Ton laufen weiter.",
      screenOnHint: "Schalten Sie den Telefonbildschirm wieder an.",
      keyboardPassthrough: "Tastatur/Maus-Weiterleitung",
      keyboardPassthroughHint:
        "Senden Sie jede Taste außer Esc direkt an das Telefon. Browser-Tastenkürzel werden unterdrückt. Drücken Sie Esc zum Verlassen.",
      gameAdvanced: "Erweiterter Modus",
      gameAdvancedHint:
        "Führen Sie das Spiel auf einem virtuellen Bildschirm aus, damit es nicht den Telefonbildschirm übernimmt. Erfordert Android 13 oder neuer.",
      gameVirtualDisplay: "Virtueller Bildschirm",
      gameApp: "Spiel- oder App-Paket",
      gameAppHint:
        "Wählen Sie eine installierte App oder geben Sie einen Paketnamen ein. Sie startet auf dem virtuellen Bildschirm.",
      gameAppPlaceholder: "com.example.game",
      gameLaunch: "Starten",
      gameLaunching: "Wird gestartet…",
      gameAppsLoading: "Apps werden geladen…",
      gameAppsEmpty: "Keine Drittanbieter-Apps gefunden",
      gameLaunchFailed: "Die App konnte nicht gestartet werden",
      gameResolution: "Auflösung",
      gameWidth: "Breite",
      gameHeight: "Höhe",
      gameDpi: "DPI",
      gameDpiLabel: "Dichte (DPI)",
      gameResolutionHint:
        "Größe des virtuellen Bildschirms in Pixeln und DPI. 1280×720 bei 240 DPI passt zu den meisten Spielen; senken Sie es, wenn der Stream ruckelt.",
      gameRealtime:
        "Echtzeit: 60 fps · 8 Mbps · Hardware-Dekodierung · 20 ms Audio-Vorlauf",
      screenSizeOriginal: "Original",
      screenSizeCustom: "Benutzerdefiniert…",
      gamepad: "Gamepad",
      gamepadHint:
        "Leiten Sie ein Gamepad weiter, das an diesen Computer angeschlossen ist (USB oder Bluetooth), an das Telefon. Im Modus mit virtuellem Bildschirm landet es auf dem virtuellen Bildschirm.",
      gamepadNone:
        "Kein Gamepad am Computer erkannt — drücken Sie eine Taste darauf",
      gamepadConnected: "Gamepad",
      gameResolutionTier: "Auflösungsstufe",
      gameAspectRatio: "Seitenverhältnis",
      ratioNative: "Telefonverhältnis",
      screenSizeCurrent: "Ihr Bildschirm",
      screenSizeRestore: "Auflösung wiederherstellen",
      screenSizeRestoreHint:
        "Machen Sie die letzte Änderung der Displaygröße rückgängig und kehren Sie zur eigenen Auflösung des Telefons zurück.",
      screenSizeReset: "WM-Reset",
      screenSizeResetHint:
        "Heben Sie die Überschreibung der Displaygröße vollständig auf und kehren Sie zur physischen Auflösung des Panels zurück.",
      ratioMonitor: "Computerbildschirm",
      computerScreen: "Dieses Display",
      done: "Fertig",
      close: "Schließen",
      keyMap: "Tastatur/Maus-Zuordnung",
      keyMapHint:
        "Verwandeln Sie Tastatureingaben in Berührungen an Punkten Ihrer Wahl. Gehen Sie ins Vollbild, aktivieren Sie dies und ziehen Sie dann jede Taste dorthin, wo die Schaltfläche des Spiels ist.",
      keyMapEdit: "Markierungen zeigen",
      keyMapEditHint:
        "Zeigen Sie die Markierungen, um sie hinzuzufügen, zu verschieben oder zu löschen. Zugeordnete Tasten funktionieren auch während der Bearbeitung.",
      keyMapAdd: "Taste hinzufügen",
      keyMapCapturing:
        "Drücken Sie eine Taste, eine Gamepad-Taste oder eine Maustaste…",
      keyMapClear: "Leeren",
      keyMapDelete: "Taste löschen",
      keyMapPreset: "Startlayouts",
      keyMapPresetHint:
        "Laden Sie ein typisches Layout für dieses Spielgenre und ziehen Sie dann die Tasten passend zu Ihrem Spiel. Es ersetzt die aktuellen Tasten.",
      keyMapPresetMoba: "MOBA (Honor of Kings)",
      keyMapPresetFps: "Shooter (PUBG Mobile)",
      keyMapPresetAction: "Action-RPG (Genshin-ähnlich)",
      keyMapPresetFps3: "Shooter · 3 Finger (PUBG Mobile)",
      keyMapPresetFps4: "Shooter · 4 Finger (PUBG Mobile)",
      keyMapPresetTft: "Auto-Chess (Golden Spatula)",
      keyMapPresetHonkai: "Action mit Ausweichen (Honkai-ähnlich)",
      keyMapKits: "Meine Kits",
      keyMapSaveKit: "Als Kit speichern",
      keyMapKitName: "Kit-Name",
      keyMapSave: "Speichern",
      keyMapCancel: "Abbrechen",
      keyMapKitDelete: "Kit löschen",
      mouseLook: "Mausblick",
      mouseLookHint:
        "Für Shooter: Klicken Sie auf das Bild, um die Maus zu sperren, und drehen Sie die Kamera durch Bewegen. Linke/rechte Maustaste werden auf Markierungen abgebildet, die in der Tastaturzuordnung platziert sind (Taste hinzufügen und auf das Bild klicken).",
      mouseLookLocked: "Maus gesperrt · Enter oder Esc zum Freigeben",
      mouseLookClick:
        "Auf das Bild klicken zum Sperren · Enter schaltet den Mausblick um",
      keyMapAddLook: "Blickpunkt hinzufügen",
      gamepadMap: "Gamepad-Zuordnung",
      gamepadPassthrough: "Gamepad-Weiterleitung",
      gamepadMapHint:
        "Ordnen Sie Gamepad-Tasten und den linken Stick Berührungspunkten auf dem Bild zu. Schalten Sie die Gamepad-Zuordnung ein, um sie zu injizieren; Gamepad-Weiterleitung und Zuordnung schließen sich gegenseitig aus.",
      gamepadAddHint:
        "Drücken Sie Taste hinzufügen und dann eine Gamepad-Taste oder den linken Stick.",
      keyMapDialogHint:
        "Ordnen Sie Tastaturtasten, Maustasten und den Blick Berührungspunkten zu. Schalten Sie die Tastatur/Maus-Zuordnung in der Werkzeugleiste ein, um sie zu injizieren; Weiterleitung und Zuordnung schließen sich gegenseitig aus.",
      mouseSensitivity: "Mausempfindlichkeit",
      mouseSensitivityMin: "Min.",
      mouseSensitivityMax: "Max.",
      keyMapExport: "Exportieren",
      keyMapImport: "Importieren",
      keyMapImportDone: "{n} Tasten importiert (Auflösung {res}).",
      keyMapImportError:
        "Diese Konfigurationsdatei konnte nicht gelesen werden.",
      displaySettings: "Anzeige",
      soundSettings: "Ton",
      phoneControl: "Telefonsteuerung",
      menuBack: "Zurück",
      joystickCenter: "Joystick-Mitte",
      gamepadPreset: "Controller-Voreinstellung",
      gamepadReady: "Controller verbunden",
      gamepadPressToWake:
        "Kein Controller erkannt — drücken Sie eine beliebige Taste darauf (Bluetooth-Pads brauchen einen Druck, bevor der Browser sie sieht)",
      gamepadNowPressed: "Gedrückt",
      joystickCenterHint:
        "Setzen Sie diesen Punkt auf den virtuellen Stick; W/A/S/D und die vier Diagonalen ziehen dann ab der Mitte, statt zu tippen.",
      mappingMouseButtons: "Maustasten",
      mappingKeys: "Tastaturtasten",
      mappingGamepad: "Gamepad-Tasten & Stick",
      mappingPresets: "Voreinstellungen & Kits",
      mouseLeft: "Linke Taste",
      mouseRight: "Rechte Taste",
      mouseMiddle: "Mittlere Taste",
      mouseButtonHint:
        "Drücken Sie Taste hinzufügen und klicken Sie mit der Maustaste, die Sie binden möchten, auf das Bild.",
      keyMapEmptyHint: "Noch nichts zugeordnet.",
      keyMapSettings: "Einstellungen",
      mappingBallLabel: "Karte",
      keyMapAddCombo: "Kombination hinzufügen",
      keyMapCapturingCombo: "Tasten halten, dann loslassen…",
      keyMapComboHint:
        "Halten Sie mehrere Tasten gleichzeitig (z. B. W + D) und lassen Sie sie los, um eine diagonale Zuordnung zu erstellen. Enter schaltet den Mausblick im Spiel ein und aus.",
      connected: "Verbunden",
      notConnected: "Kein Telefon verbunden",
      connectFailed: "Die Verbindung ist fehlgeschlagen",
      unsupported:
        "Dieser Browser kann den Bildschirm nicht spiegeln. Verwenden Sie ein aktuelles Chrome, Edge oder Opera auf einem Desktop.",
      fullscreenUnavailable: "Vollbild ist in diesem Browser nicht verfügbar.",
      hint:
        "Das Telefon muss entsperrt sein und USB-Debugging aktiviert haben. Wenn eine USB-Debugging-Abfrage erscheint, tippen Sie auf dem Telefon auf Zulassen. Nichts wird auf dem Telefon installiert.",
      steps: {
        fetching: "Der Spiegelungsserver wird geladen",
        pushing: "Der Server wird auf das Telefon gesendet",
        starting: "Der Streaming-Server wird gestartet",
        config: "Die Videokonfiguration wird empfangen",
        firstFrame: "Warte auf das erste Bild",
        playing: "Wird abgespielt",
      },
    },
    limits: {
      heading: "Was dieses Werkzeug kann und was nicht",
      lead: "Der Browser und die USB-Verbindung setzen die Grenzen.",
      items: [
        {
          title: "USB, nicht das Internet",
          body:
            "Das Telefon spricht über das USB-Kabel mit dem Browser. Es ist eine lokale Spiegelung, kein Remote-Stream, und braucht weder Konto noch Server.",
        },
        {
          title: "Standardmäßig nur Zusehen",
          body:
            "Diese Seite sieht nur den Bildschirm an und spielt den Ton ab. Wenn Sie tippen oder Kürzel nutzen möchten, schalten Sie die Tastatur-Weiterleitung in der Werkzeugleiste ein; andernfalls tippt, schreibt oder ändert sie nichts auf dem Telefon.",
        },
        {
          title: "Manche Apps verweigern die Aufnahme",
          body:
            "Banking-, Video- und geschützte Apps können die Bildschirmaufnahme blockieren. Die Spiegelung zeigt ein schwarzes Bild, bis Sie die App verlassen.",
        },
        {
          title: "Ton hängt von Android ab",
          body:
            "Geräteaudio beginnt mit Android 11. Auf älteren Telefonen wird das Bild weiter gespiegelt, aber der Browser empfängt keinen Ton.",
        },
      ],
    },
    faq: {
      heading: "Fragen",
      lead:
        "Was Menschen fragen, bevor sie ein Telefon auf einen Computer spiegeln.",
      items: [
        {
          q:
            "Wie spiegle ich mein Android-Telefon ohne Installation einer App auf meinen Computer?",
          a:
            "Verbinden Sie das Telefon per USB, öffnen Sie diese Seite in Chrome, Edge oder Opera, erlauben Sie USB-Debugging und drücken Sie Spiegelung starten. Der Browser sendet einen temporären Server über ADB; auf dem Telefon wird keine App installiert.",
        },
        {
          q: "Kann ich ein Video auf meinem Telefon mit Ton am PC ansehen?",
          a:
            "Ja. Die Seite spielt Bildschirm und Audio des Telefons im Browser ab. Nutzen Sie Vollbild oder Browser füllen und den Lautstärkeregler. Audio braucht Android 11 oder neuer.",
        },
        {
          q: "Nutzt die Bildschirmspiegelung das Internet?",
          a:
            "Nein. Video und Audio reisen über das USB-Kabel zwischen Telefon und Browser. Die Seite lädt den Bildschirm nicht auf einen Server hoch.",
        },
        {
          q: "Warum ist der gespiegelte Bildschirm schwarz?",
          a:
            "Manche Apps blockieren die Bildschirmaufnahme aus Datenschutz- oder DRM-Gründen. Verlassen Sie die geschützte App oder spiegeln Sie den Startbildschirm, und das Bild kommt zurück.",
        },
      ],
    },
    closing: {
      heading: "Sehen Sie das Telefon auf dem großen Bildschirm",
      body:
        "Schließen Sie das Kabel an und starten Sie die Spiegelung. Sie läuft im Browser, ohne App auf dem Telefon.",
      primary: "Spiegelung öffnen",
      secondary: "Alle Werkzeuge",
    },
  },
  game: {
    features: [
      "Telefonspiele in einem Browserfenster",
      "Virtueller Bildschirm und App-Starter",
      "Tastatur-Weiterleitung und Maussteuerung",
      "Funktioniert über USB ohne App auf dem Telefon",
    ],
    metaTitle:
      "Android-Spiele auf den PC spiegeln — virtueller Bildschirm, Tastatur-Weiterleitung und Maus im Browser",
    metaDescription:
      "Spielen Sie ein Android-Spiel in einem Browserfenster auf dem Computer. Der erweiterte Modus führt das Spiel auf einem virtuellen Bildschirm aus und startet dort eine App; die Tastatur-Weiterleitung sendet Spieltasten direkt über USB an das Telefon.",
    title: "Spielspiegelung",
    lead:
      "Spielen Sie ein Telefonspiel in einem Browserfenster auf dem Computer. Der erweiterte Modus öffnet einen virtuellen Bildschirm und startet dort eine App, sodass der Telefonbildschirm frei bleibt, und die Tastatur-Weiterleitung sendet Spieltasten direkt durch.",
    badges: {
      live: "Live-Bild und -Ton",
      audio: "Im Browser abgespielt",
      browser: "Läuft in Chrome, Edge oder Opera",
    },
    warning: {
      heading: "Ein Live-Spielbild, keine Aufnahme",
      body:
        "Spielbild und -ton laufen live in diesem Tab ab; nichts wird auf einen Server hochgeladen. Der Modus mit virtuellem Bildschirm braucht Android 13 oder neuer, und eine lange Sitzung beansprucht den Akku des Telefons.",
      items: [
        "Halten Sie das Telefon entsperrt und das USB-Kabel angeschlossen.",
        "Manche Apps blockieren die Bildschirmaufnahme und zeigen ein schwarzes Bild. Das ist die App, nicht der Browser.",
        "Ton braucht Android 11 oder neuer; ältere Telefone spiegeln das Bild ohne Ton.",
      ],
    },
    how: {
      heading: "So funktioniert es",
      lead: "Verbinden, ein Spiel wählen und spielen.",
      steps: [
        {
          title: "Über USB verbinden",
          body:
            "Schließen Sie das Telefon an, erlauben Sie USB-Debugging und wählen Sie es in der Geräteauswahl des Browsers aus. Die Seite spricht über WebUSB mit dem Telefon.",
        },
        {
          title: "Spielspiegelung starten",
          body:
            "Der Browser startet den scrcpy-Server. Schalten Sie den erweiterten Modus ein, um einen virtuellen Bildschirm für das Spiel zu erstellen; andernfalls wird der eigene Bildschirm des Telefons gespiegelt. Nichts wird als App installiert.",
        },
        {
          title: "Starten und spielen",
          body:
            "Wählen Sie im erweiterten Modus eine installierte App und drücken Sie Starten. Nutzen Sie die Tastatur-Weiterleitung, um alle Tasten außer Esc an das Spiel zu senden, und klicken oder ziehen Sie auf der Bühne für die Zeigersteuerung.",
        },
      ],
    },
    panel: {
      connect: "Telefon verbinden",
      connecting: "Warte auf das Telefon…",
      disconnect: "Trennen",
      start: "Spielspiegelung starten",
      starting: "Wird gestartet…",
      stop: "Stoppen",
      fullscreen: "Vollbild",
      exitFullscreen: "Vollbild beenden",
      fillBrowser: "Browser füllen",
      exitFill: "Füllen beenden",
      pip: "Bild-in-Bild",
      exitPip: "Bild-in-Bild beenden",
      mute: "Ton stumm schalten",
      unmute: "Ton einschalten",
      volume: "Browser-Lautstärke",
      quality: "Videoqualität",
      qualityHint:
        "Geringere Qualität verbraucht weniger Bandbreite und hält Ton und Bild synchron.",
      qualityNative: "Original",
      back: "Zurück",
      home: "Start",
      recents: "Zuletzt verwendet",
      rotate: "Drehen",
      screenOff: "Bildschirm aus",
      screenOn: "Bildschirm an",
      screenOffHint:
        "Schalten Sie den Telefonbildschirm aus, um Akku zu sparen. Spiegelung und Ton laufen weiter.",
      screenOnHint: "Schalten Sie den Telefonbildschirm wieder an.",
      keyboardPassthrough: "Tastatur/Maus-Weiterleitung",
      keyboardPassthroughHint:
        "Senden Sie jede Taste außer Esc direkt an das Telefon. Browser-Tastenkürzel werden unterdrückt. Drücken Sie Esc zum Verlassen.",
      gameAdvanced: "Erweiterter Modus",
      gameAdvancedHint:
        "Führen Sie das Spiel auf einem virtuellen Bildschirm aus, damit es nicht den Telefonbildschirm übernimmt. Erfordert Android 13 oder neuer.",
      gameVirtualDisplay: "Virtueller Bildschirm",
      gameApp: "Spiel- oder App-Paket",
      gameAppHint:
        "Wählen Sie eine installierte App oder geben Sie einen Paketnamen ein. Sie startet auf dem virtuellen Bildschirm.",
      gameAppPlaceholder: "com.example.game",
      gameLaunch: "Starten",
      gameLaunching: "Wird gestartet…",
      gameAppsLoading: "Apps werden geladen…",
      gameAppsEmpty: "Keine Drittanbieter-Apps gefunden",
      gameLaunchFailed: "Die App konnte nicht gestartet werden",
      gameResolution: "Auflösung",
      gameWidth: "Breite",
      gameHeight: "Höhe",
      gameDpi: "DPI",
      gameDpiLabel: "Dichte (DPI)",
      gameResolutionHint:
        "Größe des virtuellen Bildschirms in Pixeln und DPI. 1280×720 bei 240 DPI passt zu den meisten Spielen; senken Sie es, wenn der Stream ruckelt.",
      gameRealtime:
        "Echtzeit: 60 fps · 8 Mbps · Hardware-Dekodierung · 20 ms Audio-Vorlauf",
      screenSizeOriginal: "Original",
      screenSizeCustom: "Benutzerdefiniert…",
      gamepad: "Gamepad",
      gamepadHint:
        "Leiten Sie ein Gamepad weiter, das an diesen Computer angeschlossen ist (USB oder Bluetooth), an das Telefon. Im Modus mit virtuellem Bildschirm landet es auf dem virtuellen Bildschirm.",
      gamepadNone:
        "Kein Gamepad am Computer erkannt — drücken Sie eine Taste darauf",
      gamepadConnected: "Gamepad",
      gameResolutionTier: "Auflösungsstufe",
      gameAspectRatio: "Seitenverhältnis",
      ratioNative: "Telefonverhältnis",
      screenSizeCurrent: "Ihr Bildschirm",
      screenSizeRestore: "Auflösung wiederherstellen",
      screenSizeRestoreHint:
        "Machen Sie die letzte Änderung der Displaygröße rückgängig und kehren Sie zur eigenen Auflösung des Telefons zurück.",
      screenSizeReset: "WM-Reset",
      screenSizeResetHint:
        "Heben Sie die Überschreibung der Displaygröße vollständig auf und kehren Sie zur physischen Auflösung des Panels zurück.",
      ratioMonitor: "Computerbildschirm",
      computerScreen: "Dieses Display",
      done: "Fertig",
      close: "Schließen",
      keyMap: "Tastatur/Maus-Zuordnung",
      keyMapHint:
        "Verwandeln Sie Tastatureingaben in Berührungen an Punkten Ihrer Wahl. Gehen Sie ins Vollbild, aktivieren Sie dies und ziehen Sie dann jede Taste dorthin, wo die Schaltfläche des Spiels ist.",
      keyMapEdit: "Markierungen zeigen",
      keyMapEditHint:
        "Zeigen Sie die Markierungen, um sie hinzuzufügen, zu verschieben oder zu löschen. Zugeordnete Tasten funktionieren auch während der Bearbeitung.",
      keyMapAdd: "Taste hinzufügen",
      keyMapCapturing:
        "Drücken Sie eine Taste, eine Gamepad-Taste oder eine Maustaste…",
      keyMapClear: "Leeren",
      keyMapDelete: "Taste löschen",
      keyMapPreset: "Startlayouts",
      keyMapPresetHint:
        "Laden Sie ein typisches Layout für dieses Spielgenre und ziehen Sie dann die Tasten passend zu Ihrem Spiel. Es ersetzt die aktuellen Tasten.",
      keyMapPresetMoba: "MOBA (Honor of Kings)",
      keyMapPresetFps: "Shooter (PUBG Mobile)",
      keyMapPresetAction: "Action-RPG (Genshin-ähnlich)",
      keyMapPresetFps3: "Shooter · 3 Finger (PUBG Mobile)",
      keyMapPresetFps4: "Shooter · 4 Finger (PUBG Mobile)",
      keyMapPresetTft: "Auto-Chess (Golden Spatula)",
      keyMapPresetHonkai: "Action mit Ausweichen (Honkai-ähnlich)",
      keyMapKits: "Meine Kits",
      keyMapSaveKit: "Als Kit speichern",
      keyMapKitName: "Kit-Name",
      keyMapSave: "Speichern",
      keyMapCancel: "Abbrechen",
      keyMapKitDelete: "Kit löschen",
      mouseLook: "Mausblick",
      mouseLookHint:
        "Für Shooter: Klicken Sie auf das Bild, um die Maus zu sperren, und drehen Sie die Kamera durch Bewegen. Linke/rechte Maustaste werden auf Markierungen abgebildet, die in der Tastaturzuordnung platziert sind (Taste hinzufügen und auf das Bild klicken).",
      mouseLookLocked: "Maus gesperrt · Enter oder Esc zum Freigeben",
      mouseLookClick:
        "Auf das Bild klicken zum Sperren · Enter schaltet den Mausblick um",
      keyMapAddLook: "Blickpunkt hinzufügen",
      gamepadMap: "Gamepad-Zuordnung",
      gamepadPassthrough: "Gamepad-Weiterleitung",
      gamepadMapHint:
        "Ordnen Sie Gamepad-Tasten und den linken Stick Berührungspunkten auf dem Bild zu. Schalten Sie die Gamepad-Zuordnung ein, um sie zu injizieren; Gamepad-Weiterleitung und Zuordnung schließen sich gegenseitig aus.",
      gamepadAddHint:
        "Drücken Sie Taste hinzufügen und dann eine Gamepad-Taste oder den linken Stick.",
      keyMapDialogHint:
        "Ordnen Sie Tastaturtasten, Maustasten und den Blick Berührungspunkten zu. Schalten Sie die Tastatur/Maus-Zuordnung in der Werkzeugleiste ein, um sie zu injizieren; Weiterleitung und Zuordnung schließen sich gegenseitig aus.",
      mouseSensitivity: "Mausempfindlichkeit",
      mouseSensitivityMin: "Min.",
      mouseSensitivityMax: "Max.",
      keyMapExport: "Exportieren",
      keyMapImport: "Importieren",
      keyMapImportDone: "{n} Tasten importiert (Auflösung {res}).",
      keyMapImportError:
        "Diese Konfigurationsdatei konnte nicht gelesen werden.",
      displaySettings: "Anzeige",
      soundSettings: "Ton",
      phoneControl: "Telefonsteuerung",
      menuBack: "Zurück",
      joystickCenter: "Joystick-Mitte",
      gamepadPreset: "Controller-Voreinstellung",
      gamepadReady: "Controller verbunden",
      gamepadPressToWake:
        "Kein Controller erkannt — drücken Sie eine beliebige Taste darauf (Bluetooth-Pads brauchen einen Druck, bevor der Browser sie sieht)",
      gamepadNowPressed: "Gedrückt",
      joystickCenterHint:
        "Setzen Sie diesen Punkt auf den virtuellen Stick; W/A/S/D und die vier Diagonalen ziehen dann ab der Mitte, statt zu tippen.",
      mappingMouseButtons: "Maustasten",
      mappingKeys: "Tastaturtasten",
      mappingGamepad: "Gamepad-Tasten & Stick",
      mappingPresets: "Voreinstellungen & Kits",
      mouseLeft: "Linke Taste",
      mouseRight: "Rechte Taste",
      mouseMiddle: "Mittlere Taste",
      mouseButtonHint:
        "Drücken Sie Taste hinzufügen und klicken Sie mit der Maustaste, die Sie binden möchten, auf das Bild.",
      keyMapEmptyHint: "Noch nichts zugeordnet.",
      keyMapSettings: "Einstellungen",
      mappingBallLabel: "Karte",
      keyMapAddCombo: "Kombination hinzufügen",
      keyMapCapturingCombo: "Tasten halten, dann loslassen…",
      keyMapComboHint:
        "Halten Sie mehrere Tasten gleichzeitig (z. B. W + D) und lassen Sie sie los, um eine diagonale Zuordnung zu erstellen. Enter schaltet den Mausblick im Spiel ein und aus.",
      connected: "Verbunden",
      notConnected: "Kein Telefon verbunden",
      connectFailed: "Die Verbindung ist fehlgeschlagen",
      unsupported:
        "Dieser Browser kann den Bildschirm nicht spiegeln. Verwenden Sie ein aktuelles Chrome, Edge oder Opera auf einem Desktop.",
      fullscreenUnavailable: "Vollbild ist in diesem Browser nicht verfügbar.",
      hint:
        "Das Telefon muss entsperrt sein und USB-Debugging aktiviert haben. Schalten Sie den erweiterten Modus ein, um ein Spiel auf einem virtuellen Bildschirm auszuführen. Wenn eine USB-Debugging-Abfrage erscheint, tippen Sie auf dem Telefon auf Zulassen. Nichts wird auf dem Telefon installiert.",
      steps: {
        fetching: "Der Spiegelungsserver wird geladen",
        pushing: "Der Server wird auf das Telefon gesendet",
        starting: "Der Streaming-Server wird gestartet",
        config: "Die Videokonfiguration wird empfangen",
        firstFrame: "Warte auf das erste Bild",
        playing: "Wird abgespielt",
      },
    },
    limits: {
      heading: "Was dieses Werkzeug kann und was nicht",
      lead: "Der Browser und die USB-Verbindung setzen die Grenzen.",
      items: [
        {
          title: "USB, nicht das Internet",
          body:
            "Das Telefon spricht über das USB-Kabel mit dem Browser. Es ist eine lokale Spiegelung, kein Remote-Stream, und braucht weder Konto noch Server.",
        },
        {
          title: "Steuerung mit Maus und Tastatur",
          body:
            "Klicken und ziehen Sie auf der Bühne, um das Spiel zu steuern. Schalten Sie die Tastatur-Weiterleitung ein, um Tasten zu senden; der erweiterte Modus führt das Spiel auf einem virtuellen Bildschirm aus und kann eine App für Sie starten.",
        },
        {
          title: "Manche Apps verweigern die Aufnahme",
          body:
            "Banking-, Video- und geschützte Apps können die Bildschirmaufnahme blockieren. Die Spiegelung zeigt ein schwarzes Bild, bis Sie die App verlassen.",
        },
        {
          title: "Ton hängt von Android ab",
          body:
            "Geräteaudio beginnt mit Android 11. Auf älteren Telefonen wird das Bild weiter gespiegelt, aber der Browser empfängt keinen Ton.",
        },
      ],
    },
    faq: {
      heading: "Fragen",
      lead:
        "Was Menschen fragen, bevor sie ein Telefon auf einen Computer spiegeln.",
      items: [
        {
          q: "Wie verbinde ich das Telefon zum ersten Mal?",
          a:
            "Verwenden Sie ein USB-Datenkabel (kein reines Ladekabel). Aktivieren Sie auf dem Telefon die Entwickleroptionen und USB-Debugging und schließen Sie es dann an. Das Telefon zeigt einen Dialog „USB-Debugging zulassen?“ mit einem RSA-Fingerprint — tippen Sie auf Zulassen, am besten mit „Immer von diesem Computer zulassen“. Auf dem Telefon wird nichts installiert: Der Browser schiebt einen temporären Server über ADB hinauf. Erscheint kein Dialog, entsperren Sie das Telefon, versuchen Sie ein anderes Kabel oder einen anderen Anschluss oder widerrufen Sie die USB-Debugging-Autorisierungen in den Entwickleroptionen und verbinden Sie erneut.",
        },
        {
          q: "Was macht der erweiterte Modus?",
          a:
            "Er erstellt einen virtuellen Bildschirm auf dem Telefon und lässt Sie dort ein installiertes Spiel starten, sodass das Spiel den eigenen Bildschirm des Telefons nicht übernimmt. Er braucht Android 13 oder neuer. Nutzen Sie nach dem Start den App-Starter im Bereich Telefonsteuerung des Bedienfelds, um ein Spiel auf diesem virtuellen Bildschirm zu starten.",
        },
        {
          q:
            "Wo sind all die Schaltflächen, nachdem ich auf Starten gedrückt habe?",
          a:
            "Alles, was nur im laufenden Betrieb Sinn ergibt, ist im Bedienfeld: Tippen Sie auf dem Bild auf die schwebende Karte-Kugel. Sie öffnet einen verschiebbaren Dialog mit einer Kategorieleiste links — Anzeige, Ton, Telefonsteuerung, Gamepad, Tastatur & Maus — und den passenden Steuerelementen rechts. Spiegelung stoppen steht unten in der Leiste. Browser füllen und Vollbild bleiben ebenfalls in der Werkzeugleiste.",
        },
        {
          q: "Wie richte ich die Tastaturzuordnung ein?",
          a:
            "Öffnen Sie das Bedienfeld, wählen Sie Tastatur & Maus, setzen Sie das Häkchen für die Zuordnung und wählen Sie dann eine Voreinstellung (MOBA, FPS, TFT und weitere) oder eines Ihrer gespeicherten Kits. Jede Markierung auf dem Bild lässt sich verschieben. Nutzen Sie Taste hinzufügen, um eine neue Taste zu binden: Drücken Sie die Taste (oder zwei Tasten zusammen für eine Kombination wie W+D) und ziehen Sie die neue Markierung an ihren Platz. Jede Voreinstellung enthält bereits den linken Block: 1-6, QWERTY, ASDFGH, ZXCVB, Tab, Caps, Ctrl, Shift, Alt, Leertaste und die Pfeiltasten sowie die vier WASD-Diagonalen (W+A, W+D, S+A, S+D).",
        },
        {
          q: "Wofür ist die Tastatur-Weiterleitung?",
          a:
            "Wenn Sie die Tastatur-Weiterleitung einschalten, werden alle Tasten außer Esc direkt als Tastenereignisse an das Telefon gesendet, ohne Browser-Tastenkürzel — nützlich für Texteingabe oder Spiele, die rohe Tasten bevorzugen. Esc verlässt die Weiterleitung. Tastatur-Weiterleitung und Tastaturzuordnung schließen sich gegenseitig aus; einige vom Browser reservierte Kürzel wie Strg+W kann eine Webseite nicht abfangen.",
        },
        {
          q: "Wie funktioniert der Mausblick, und was macht Enter?",
          a:
            "Schalten Sie Mausblick ein und klicken Sie einmal auf das Bild, um den Zeiger zu sperren. Mausbewegungen drehen dann die Kamera, und die LMB/RMB/MMB-Markierungen werden zu Maustasten (links, rechts, Mitte), solange der Zeiger gesperrt ist. Drücken Sie Enter (bei eingeschalteter Tastatur/Maus-Zuordnung), um zwischen Blickmodus und normalem Mausmodus umzuschalten: Im normalen Modus ist der Zeiger sichtbar und ein Linksklick ist ein Tippen an dieser Stelle auf dem Bild — er löst die zugeordnete LMB-Markierung nicht aus. Die Empfindlichkeit hat einen Regler plus Min./Max.-Felder, sodass Sie den Bereich erweitern können.",
        },
        {
          q: "Wie funktioniert die Joystick-Mitte?",
          a:
            "Fügen Sie in Tastatur & Maus eine Markierung Joystick-Mitte (◎) hinzu und ziehen Sie sie auf den virtuellen Stick im Spiel. Ab dann gehen W, A, S, D, die Pfeiltasten und die vier Diagonalen in der Mitte nieder und ziehen zum Richtungspunkt, statt an ihrer eigenen Position zu tippen — ein echter Joystick-Zug, sodass Sie eine Richtung halten können. Entfernen Sie die Mittelmarkierung, um wieder zu einfachen Tasten zu kommen.",
        },
        {
          q: "Klicks sind im Vollbild versetzt, oder es gibt schwarze Balken.",
          a:
            "Das Bild wird mit Seitenverhältnis-Anpassung skaliert, sodass Letterbox-Balken auftreten können. Berührungskoordinaten werden gegen die tatsächliche Bildfläche zugeordnet, nicht gegen das Browserfenster, sodass Tippen und Ziehen im Vollbild und im Modus Browser füllen richtig landen. Nutzen Sie Browser füllen, um die Balken abzuschneiden, oder wählen Sie Auflösung und Seitenverhältnis vor dem Start im Auflösungsdialog; die eigene Größe im Hoch-/Querformat und das Monitorverhältnis werden dort angezeigt.",
        },
        {
          q: "Kann ich ein Gamepad nutzen, USB oder Bluetooth?",
          a:
            "Ja. Die Gamepad-Zuordnung bindet Controller-Tasten, das D-Pad und die linken Stickrichtungen an Markierungen auf dem Bild; die Gamepad-Weiterleitung sendet den Controller als Tastenereignisse an Android. Voreinstellungen gibt es für Xbox-, PlayStation- und Switch-Layouts. Das Bedienfeld zeigt eine Live-Anzeige gedrückter Tasten und hebt die passende Markierung hervor. Browser verbergen Bluetooth-Pads, bis eine Taste gedrückt wird, drücken Sie also zuerst eine beliebige Taste, falls es nicht erkannt wird; Zuordnung und Weiterleitung für denselben Controller schließen sich gegenseitig aus.",
        },
        {
          q: "Können Tastatur- und Gamepad-Zuordnung gleichzeitig an sein?",
          a:
            "Ja. Tastatur/Maus-Zuordnung und Gamepad-Zuordnung haben getrennte Kontrollkästchen und arbeiten unabhängig — beide an, nur eine oder keine. Wenn eine zugeordnete Taste oder Schaltfläche nichts tut, prüfen Sie, ob ihr Kontrollkästchen gesetzt ist, ob nicht noch eine Markierungsaufnahme auf eine Taste wartet (das Schließen des Bedienfelds bricht sie ab) und ob das Spiel den Fokus hat. Ein Ring erscheint an der Markierung, sobald eine zugeordnete Taste, Gamepad-Taste oder Maustaste auslöst.",
        },
        {
          q: "Wie teile ich eine Zuordnung mit jemand anderem?",
          a:
            "Nutzen Sie Exportieren im Bereich Tastatur & Maus: Es lädt eine JSON-Konfiguration herunter (Zuordnungen, Kombinationen, Maus- und Gamepad-Bindungen, Empfindlichkeit, Auflösung) und einen PNG-Screenshot des aktuellen Bildes mit allen Markierungen an ihrer Position. Importieren liest die JSON zurück. Der Dateiname enthält die Auflösung, prüfen Sie also das Seitenverhältnis, bevor Sie das Layout eines anderen anwenden.",
        },
        {
          q: "Ton, Bildschirm aus und Bild-in-Bild",
          a:
            "Geräteaudio beginnt mit Android 11; unter Ton gibt es Stummschaltung und einen Lautstärkeregler. Bildschirm aus schaltet das Display des Telefons aus, während die Spiegelung weiterläuft. Bild-in-Bild holt das Bild in ein kleines Fenster, das immer oben liegt und das Sie in der Größe ändern und überall auf dem Desktop außerhalb des Browserfensters verschieben können. Manche Apps blockieren die Bildschirmaufnahme und zeigen Schwarz — verlassen Sie die App, und das Bild kommt zurück.",
        },
      ],
    },
    closing: {
      heading: "Spielen Sie das Telefonspiel auf dem großen Bildschirm",
      body:
        "Schließen Sie das Kabel an, schalten Sie den erweiterten Modus ein und starten Sie Ihr Spiel im Browser.",
      primary: "Spielspiegelung öffnen",
      secondary: "Alle Werkzeuge",
    },
  },
  control: {
    features: [
      "Tippen, schreiben und scrollen vom Computer",
      "Vollbildansicht mit dem Ton des Telefons",
      "Schaltflächen für Zurück, Start, Zuletzt verwendet und Drehen",
      "Nur USB, ohne App auf dem Telefon",
    ],
    metaTitle: "Ihr Android-Telefon im Browser von einem Computer aus steuern",
    metaDescription:
      "Steuern Sie ein Android-Telefon aus einem PC-Browser: Maus, Tastatur, Scrollen, Zurück, Start und Zuletzt verwendet, mit Bildschirm und Ton des Telefons. Über USB, ohne App auf dem Telefon und ohne root.",
    title: "Telefonsteuerung",
    lead:
      "Nutzen Sie das Telefon vom Computer aus: klicken, ziehen, scrollen und tippen Sie auf dem gespiegelten Bildschirm und hören Sie den Ton des Telefons. Der Browser sendet die Eingabe über dasselbe USB-Kabel, über das das Bild ankommt.",
    badges: {
      live: "Live-Bild und -Ton",
      audio: "Im Browser abgespielt",
      browser: "Läuft in Chrome, Edge oder Opera",
    },
    warning: {
      heading: "Ihre Maus und Tastatur steuern das Telefon",
      body:
        "Jeder Klick und jeder Tastendruck wird an das Telefon gesendet, sodass das Telefon Apps öffnen, eine Nachricht senden oder eine Einstellung ändern kann. Beobachten Sie den gespiegelten Bildschirm, bevor Sie tippen. Die Seite hat keine Schaltfläche zum Rückgängigmachen.",
      items: [
        "Halten Sie das Telefon entsperrt und das USB-Kabel angeschlossen.",
        "Die Tastatur sendet Text an das Feld, das auf dem Telefon den Fokus hat. Klicken Sie zuerst auf das Feld in der Spiegelung.",
        "Ton braucht Android 11 oder neuer; ältere Telefone werden ohne Ton gesteuert.",
      ],
    },
    how: {
      heading: "So funktioniert es",
      lead:
        "Verbinden, starten und dann das Telefon nutzen, als läge es auf dem Tisch.",
      steps: [
        {
          title: "Über USB verbinden",
          body:
            "Schließen Sie das Telefon an, erlauben Sie USB-Debugging und wählen Sie es in der Geräteauswahl des Browsers aus. Die Seite spricht über WebUSB mit dem Telefon.",
        },
        {
          title: "Die Sitzung starten",
          body:
            "Der Browser sendet einen kleinen Server auf das Telefon und öffnet die Video-, Audio- und Steuerströme. Nichts wird als App installiert.",
        },
        {
          title: "Klicken und tippen",
          body:
            "Klicken Sie auf die Spiegelung, um sie zu fokussieren. Tippen, ziehen und scrollen Sie mit der Maus; tippen Sie mit der Tastatur; nutzen Sie Zurück, Start und Zuletzt verwendet in der Werkzeugleiste.",
        },
      ],
    },
    panel: {
      connect: "Telefon verbinden",
      connecting: "Warte auf das Telefon…",
      disconnect: "Trennen",
      start: "Steuerung starten",
      starting: "Wird gestartet…",
      stop: "Stoppen",
      fullscreen: "Vollbild",
      exitFullscreen: "Vollbild beenden",
      fillBrowser: "Browser füllen",
      exitFill: "Füllen beenden",
      pip: "Bild-in-Bild",
      exitPip: "Bild-in-Bild beenden",
      mute: "Ton stumm schalten",
      unmute: "Ton einschalten",
      volume: "Browser-Lautstärke",
      quality: "Videoqualität",
      qualityHint:
        "Geringere Qualität verbraucht weniger Bandbreite und hält Ton und Bild synchron.",
      qualityNative: "Original",
      back: "Zurück",
      home: "Start",
      recents: "Zuletzt verwendet",
      rotate: "Drehen",
      screenOff: "Bildschirm aus",
      screenOn: "Bildschirm an",
      screenOffHint:
        "Schalten Sie den Telefonbildschirm aus, um Akku zu sparen. Spiegelung und Ton laufen weiter.",
      screenOnHint: "Schalten Sie den Telefonbildschirm wieder an.",
      keyboardPassthrough: "Tastatur/Maus-Weiterleitung",
      keyboardPassthroughHint:
        "Senden Sie jede Taste außer Esc direkt an das Telefon. Browser-Tastenkürzel werden unterdrückt. Drücken Sie Esc zum Verlassen.",
      gameAdvanced: "Erweiterter Modus",
      gameAdvancedHint:
        "Führen Sie das Spiel auf einem virtuellen Bildschirm aus, damit es nicht den Telefonbildschirm übernimmt. Erfordert Android 13 oder neuer.",
      gameVirtualDisplay: "Virtueller Bildschirm",
      gameApp: "Spiel- oder App-Paket",
      gameAppHint:
        "Wählen Sie eine installierte App oder geben Sie einen Paketnamen ein. Sie startet auf dem virtuellen Bildschirm.",
      gameAppPlaceholder: "com.example.game",
      gameLaunch: "Starten",
      gameLaunching: "Wird gestartet…",
      gameAppsLoading: "Apps werden geladen…",
      gameAppsEmpty: "Keine Drittanbieter-Apps gefunden",
      gameLaunchFailed: "Die App konnte nicht gestartet werden",
      gameResolution: "Auflösung",
      gameWidth: "Breite",
      gameHeight: "Höhe",
      gameDpi: "DPI",
      gameDpiLabel: "Dichte (DPI)",
      gameResolutionHint:
        "Größe des virtuellen Bildschirms in Pixeln und DPI. 1280×720 bei 240 DPI passt zu den meisten Spielen; senken Sie es, wenn der Stream ruckelt.",
      gameRealtime:
        "Echtzeit: 60 fps · 8 Mbps · Hardware-Dekodierung · 20 ms Audio-Vorlauf",
      screenSizeOriginal: "Original",
      screenSizeCustom: "Benutzerdefiniert…",
      gamepad: "Gamepad",
      gamepadHint:
        "Leiten Sie ein Gamepad weiter, das an diesen Computer angeschlossen ist (USB oder Bluetooth), an das Telefon. Im Modus mit virtuellem Bildschirm landet es auf dem virtuellen Bildschirm.",
      gamepadNone:
        "Kein Gamepad am Computer erkannt — drücken Sie eine Taste darauf",
      gamepadConnected: "Gamepad",
      gameResolutionTier: "Auflösungsstufe",
      gameAspectRatio: "Seitenverhältnis",
      ratioNative: "Telefonverhältnis",
      screenSizeCurrent: "Ihr Bildschirm",
      screenSizeRestore: "Auflösung wiederherstellen",
      screenSizeRestoreHint:
        "Machen Sie die letzte Änderung der Displaygröße rückgängig und kehren Sie zur eigenen Auflösung des Telefons zurück.",
      screenSizeReset: "WM-Reset",
      screenSizeResetHint:
        "Heben Sie die Überschreibung der Displaygröße vollständig auf und kehren Sie zur physischen Auflösung des Panels zurück.",
      ratioMonitor: "Computerbildschirm",
      computerScreen: "Dieses Display",
      done: "Fertig",
      close: "Schließen",
      keyMap: "Tastatur/Maus-Zuordnung",
      keyMapHint:
        "Verwandeln Sie Tastatureingaben in Berührungen an Punkten Ihrer Wahl. Gehen Sie ins Vollbild, aktivieren Sie dies und ziehen Sie dann jede Taste dorthin, wo die Schaltfläche des Spiels ist.",
      keyMapEdit: "Markierungen zeigen",
      keyMapEditHint:
        "Zeigen Sie die Markierungen, um sie hinzuzufügen, zu verschieben oder zu löschen. Zugeordnete Tasten funktionieren auch während der Bearbeitung.",
      keyMapAdd: "Taste hinzufügen",
      keyMapCapturing:
        "Drücken Sie eine Taste, eine Gamepad-Taste oder eine Maustaste…",
      keyMapClear: "Leeren",
      keyMapDelete: "Taste löschen",
      keyMapPreset: "Startlayouts",
      keyMapPresetHint:
        "Laden Sie ein typisches Layout für dieses Spielgenre und ziehen Sie dann die Tasten passend zu Ihrem Spiel. Es ersetzt die aktuellen Tasten.",
      keyMapPresetMoba: "MOBA (Honor of Kings)",
      keyMapPresetFps: "Shooter (PUBG Mobile)",
      keyMapPresetAction: "Action-RPG (Genshin-ähnlich)",
      keyMapPresetFps3: "Shooter · 3 Finger (PUBG Mobile)",
      keyMapPresetFps4: "Shooter · 4 Finger (PUBG Mobile)",
      keyMapPresetTft: "Auto-Chess (Golden Spatula)",
      keyMapPresetHonkai: "Action mit Ausweichen (Honkai-ähnlich)",
      keyMapKits: "Meine Kits",
      keyMapSaveKit: "Als Kit speichern",
      keyMapKitName: "Kit-Name",
      keyMapSave: "Speichern",
      keyMapCancel: "Abbrechen",
      keyMapKitDelete: "Kit löschen",
      mouseLook: "Mausblick",
      mouseLookHint:
        "Für Shooter: Klicken Sie auf das Bild, um die Maus zu sperren, und drehen Sie die Kamera durch Bewegen. Linke/rechte Maustaste werden auf Markierungen abgebildet, die in der Tastaturzuordnung platziert sind (Taste hinzufügen und auf das Bild klicken).",
      mouseLookLocked: "Maus gesperrt · Enter oder Esc zum Freigeben",
      mouseLookClick:
        "Auf das Bild klicken zum Sperren · Enter schaltet den Mausblick um",
      keyMapAddLook: "Blickpunkt hinzufügen",
      gamepadMap: "Gamepad-Zuordnung",
      gamepadPassthrough: "Gamepad-Weiterleitung",
      gamepadMapHint:
        "Ordnen Sie Gamepad-Tasten und den linken Stick Berührungspunkten auf dem Bild zu. Schalten Sie die Gamepad-Zuordnung ein, um sie zu injizieren; Gamepad-Weiterleitung und Zuordnung schließen sich gegenseitig aus.",
      gamepadAddHint:
        "Drücken Sie Taste hinzufügen und dann eine Gamepad-Taste oder den linken Stick.",
      keyMapDialogHint:
        "Ordnen Sie Tastaturtasten, Maustasten und den Blick Berührungspunkten zu. Schalten Sie die Tastatur/Maus-Zuordnung in der Werkzeugleiste ein, um sie zu injizieren; Weiterleitung und Zuordnung schließen sich gegenseitig aus.",
      mouseSensitivity: "Mausempfindlichkeit",
      mouseSensitivityMin: "Min.",
      mouseSensitivityMax: "Max.",
      keyMapExport: "Exportieren",
      keyMapImport: "Importieren",
      keyMapImportDone: "{n} Tasten importiert (Auflösung {res}).",
      keyMapImportError:
        "Diese Konfigurationsdatei konnte nicht gelesen werden.",
      displaySettings: "Anzeige",
      soundSettings: "Ton",
      phoneControl: "Telefonsteuerung",
      menuBack: "Zurück",
      joystickCenter: "Joystick-Mitte",
      gamepadPreset: "Controller-Voreinstellung",
      gamepadReady: "Controller verbunden",
      gamepadPressToWake:
        "Kein Controller erkannt — drücken Sie eine beliebige Taste darauf (Bluetooth-Pads brauchen einen Druck, bevor der Browser sie sieht)",
      gamepadNowPressed: "Gedrückt",
      joystickCenterHint:
        "Setzen Sie diesen Punkt auf den virtuellen Stick; W/A/S/D und die vier Diagonalen ziehen dann ab der Mitte, statt zu tippen.",
      mappingMouseButtons: "Maustasten",
      mappingKeys: "Tastaturtasten",
      mappingGamepad: "Gamepad-Tasten & Stick",
      mappingPresets: "Voreinstellungen & Kits",
      mouseLeft: "Linke Taste",
      mouseRight: "Rechte Taste",
      mouseMiddle: "Mittlere Taste",
      mouseButtonHint:
        "Drücken Sie Taste hinzufügen und klicken Sie mit der Maustaste, die Sie binden möchten, auf das Bild.",
      keyMapEmptyHint: "Noch nichts zugeordnet.",
      keyMapSettings: "Einstellungen",
      mappingBallLabel: "Karte",
      keyMapAddCombo: "Kombination hinzufügen",
      keyMapCapturingCombo: "Tasten halten, dann loslassen…",
      keyMapComboHint:
        "Halten Sie mehrere Tasten gleichzeitig (z. B. W + D) und lassen Sie sie los, um eine diagonale Zuordnung zu erstellen. Enter schaltet den Mausblick im Spiel ein und aus.",
      connected: "Verbunden",
      notConnected: "Kein Telefon verbunden",
      connectFailed: "Die Verbindung ist fehlgeschlagen",
      unsupported:
        "Dieser Browser kann das Telefon nicht steuern. Verwenden Sie ein aktuelles Chrome, Edge oder Opera auf einem Desktop.",
      fullscreenUnavailable: "Vollbild ist in diesem Browser nicht verfügbar.",
      hint:
        "Klicken Sie zuerst in die Spiegelung; die Tastatur geht dann an das Telefon. Wenn eine USB-Debugging-Abfrage erscheint, tippen Sie auf dem Telefon auf Zulassen. Nichts wird auf dem Telefon installiert.",
      steps: {
        fetching: "Der Steuerungsserver wird geladen",
        pushing: "Der Server wird auf das Telefon gesendet",
        starting: "Der Streaming-Server wird gestartet",
        config: "Die Videokonfiguration wird empfangen",
        firstFrame: "Warte auf das erste Bild",
        playing: "Wird abgespielt",
      },
    },
    limits: {
      heading: "Was dieses Werkzeug kann und was nicht",
      lead: "Der Browser und die USB-Verbindung setzen die Grenzen.",
      items: [
        {
          title: "USB, nicht das Internet",
          body:
            "Das Telefon spricht über das USB-Kabel mit dem Browser. Es ist kein Fernsteuerungsdienst über das Internet und braucht weder Konto noch Server.",
        },
        {
          title: "Ein Telefon zur Zeit",
          body:
            "WebUSB verbindet sich jeweils mit einem Gerät. Trennen Sie das aktuelle Telefon, bevor Sie ein anderes verbinden.",
        },
        {
          title: "Manche Apps blockieren die Aufnahme",
          body:
            "Banking-, Video- und geschützte Apps können die Bildschirmaufnahme blockieren. Die Spiegelung zeigt ein schwarzes Bild, und die blinde Steuerung sollte nicht genutzt werden.",
        },
        {
          title: "Ton hängt von Android ab",
          body:
            "Geräteaudio beginnt mit Android 11. Auf älteren Telefonen funktionieren Bildschirm und Steuerung weiterhin, aber der Browser empfängt keinen Ton.",
        },
      ],
    },
    faq: {
      heading: "Fragen",
      lead:
        "Was Menschen fragen, bevor sie ein Telefon von einem Computer aus steuern.",
      items: [
        {
          q:
            "Wie kann ich mein Android-Telefon ohne Installation einer App von meinem Computer aus steuern?",
          a:
            "Verbinden Sie das Telefon per USB, öffnen Sie diese Seite in Chrome, Edge oder Opera, erlauben Sie USB-Debugging und drücken Sie Steuerung starten. Der Browser sendet einen temporären Server über ADB; auf dem Telefon wird keine App installiert.",
        },
        {
          q: "Kann ich eine Maus und Tastatur am Telefon vom PC aus nutzen?",
          a:
            "Ja. Klicken Sie in die Spiegelung, um sie zu fokussieren, und klicken, ziehen, scrollen und tippen Sie dann. Die Bildschirmtastatur des Telefons wird nicht geöffnet; die Computer-Tastatur sendet den Text.",
        },
        {
          q: "Funktioniert das über das Internet?",
          a:
            "Nein. Die Verbindung läuft über das USB-Kabel zwischen Telefon und Browser. Es gibt keinen Remote-Server und kein Konto.",
        },
        {
          q: "Gehört zur Telefonsteuerung auch Ton?",
          a:
            "Ja, ab Android 11. Das Audio des Telefons wird im Browser abgespielt und kann stummgeschaltet oder mit dem Lautstärkeregler eingestellt werden. Ältere Telefone zeigen den Bildschirm ohne Ton.",
        },
      ],
    },
    closing: {
      heading: "Telefon in der Hand behalten, auf dem Desktop nutzen",
      body:
        "Schließen Sie das Kabel an, starten Sie die Sitzung und nutzen Sie Tastatur und Maus am Telefon.",
      primary: "Telefonsteuerung öffnen",
      secondary: "Alle Werkzeuge",
    },
  },
  common: {
    breadcrumbHome: "WebADB",
    breadcrumbTools: "Werkzeuge",
    backToApp: "Zurück zu WebADB",
    blog: "Blog",
    language: "Sprache",
    themeDark: "Zu dunklem Design wechseln",
    themeLight: "Zu hellem Design wechseln",
    risk: { safe: "Sicher", caution: "Vorsicht", danger: "Gefährlich" },
    root: {
      label: "Root",
      off: "root aus",
      on: "root an",
      asking: "fragt das Telefon…",
      unavailable: "dieses Telefon kann root nicht gewähren",
    },
    sectionName: "WebADB Tools",
    related: {
      heading: "Passt oft dazu",
      lead: "Das sind die Werkzeuge, die häufig zusammen mit diesem auftauchen.",
    },
  },
};
