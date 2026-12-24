# 🤖 Kian Robot — tablet-app (React Native / Expo)

App om een RobotBuddy (mensrobot, zespoot, auto of eigen robot) te besturen en te
programmeren met blokjes. Getekend voor een iPad of Android-tablet die op zijn kant
ligt, voor kinderen van ongeveer 6 tot 10 jaar. De oude TSCINBUNY ZYC0076 robot-auto
werkt ook nog, met alleen de knoppen en blokjes die hij kent.

## Wat kan de app?

- **Robot**: kunstjes, een bal pakken, een gezicht kiezen. De robot op het scherm
  doet mee en zegt wat hij ziet.
- **Lopen** (of Rijden): camerabeeld, stuurknuppel, opzij kijken, volgen, nergens
  tegenaan en voor de auto een lijn volgen.
- **Bouwen**: blokjes slepen of aantikken. Het blokje waar de robot mee bezig is licht
  op. Met **Oefenen** speelt het programma op de tablet, zonder robot. Programma's
  blijven bewaard op de tablet, ook die uit de vorige versie van de app.
- **Ouders**, achter een som: wifi, soort robot, camerabeeld, gewrichten recht zetten.
- **STOP** staat altijd links onder. De robot stopt ook vanzelf als de verbinding
  wegvalt (vanaf RobotBuddy firmware 5).

De app vraagt aan de robot wat hij kan en laat alleen die knoppen en blokjes zien.
Een nieuw blokje is een paar regels in `src/blocks.js`.

## Vereisten

1. **Op je computer:** Node.js (LTS) — https://nodejs.org
2. **Op de tablet:** de gratis app **Expo Go** (App Store / Play Store) —
   installeer die THUIS, want het robot-wifi heeft geen internet!
3. Op de robot staat RobotBuddy firmware 5, of voor de oude auto de aangepaste
   firmware 6.1_ESP32_Car en 6.2_Arduino_UNO. Het blokje dat oplicht werkt alleen
   met een firmware die `step` meestuurt in `/status`.

## Starten (ontwikkelmodus)

```bash
cd projecten/kian_robot
npm install
npx expo start
```

Belangrijk bij het testen mét de robot:
1. Zet de robot aan.
2. Verbind **je computer én je tablet allebei** met wifi **"Kian_Robot"**
   (wachtwoord `robot1234`). Beide krijgen dan een 192.168.4.x adres,
   dus Expo Go kan je computer gewoon vinden.
3. Scan de QR-code uit de terminal met Expo Go (Android) of de Camera-app (iPad).
4. De app opent. De robot op het scherm wordt wakker zodra de echte robot antwoordt.

Zonder robot slaapt hij. Bouwen en oefenen werkt dan gewoon.

## Echte app bouwen & delen (EAS Build)

Alles staat al klaar (`eas.json` + plugins). Eenmalig:

```bash
npm install                     # haalt ook expo-build-properties binnen
npm install -g eas-cli
eas login                       # gratis account op https://expo.dev
eas build:configure             # koppelt het project aan je account
```

### Android APK (om te delen met iedereen)

```bash
eas build -p android --profile apk
```

Na ~10-15 min krijg je een downloadlink + QR-code. Die link kun je gewoon
appen/mailen: op de Android-tablet openen, APK downloaden en installeren
("onbekende bronnen toestaan" als daarom gevraagd wordt). Klaar — geen
Play Store nodig.

### iOS test-app

Apple staat losse app-bestanden niet toe; je hebt een Apple Developer
account nodig (99 dollar/jaar). Daarmee:

```bash
eas device:create               # registreer de iPad (QR-code op de iPad openen)
eas build -p ios --profile ios-test
```

De buildlink kan daarna direct op de geregistreerde iPad geïnstalleerd worden.
Nette route voor meer testers: `eas build -p ios --profile production` +
`eas submit -p ios` → TestFlight, waarmee je tot 100 testers uitnodigt.

**Geen Apple Developer account?** Dan blijft **Expo Go** de gratis iOS-route
(zie "Starten" hierboven) — zelfde app, alleen zonder eigen icoontje.

Alle rechten staan al goed in `app.json`: cleartext HTTP voor Android, en
voor iOS de lokaal-netwerk-toestemming (`NSLocalNetworkUsageDescription` +
Bonjour voor kianrobot.local) — zonder die laatste mag een echte iOS-app
niet eens met de robot praten.

## Structuur

```
App.js                  menu links, STOP, past de schermen aan elke tablet aan
src/useRobot.js         vindt de robot, WebSocket of HTTP, commando's
src/useActor.js         wat de robot op het scherm doet en zegt
src/api.js              losse HTTP-aanvragen
src/robots.js           wat elke robot kan (namen en nummers van de firmware)
src/blocks.js           de blokjes, en van blokjes naar bytes voor de robot
src/practice.js         speelt een programma op de tablet
src/RobotScreen.js      Robot
src/DriveScreen.js      Lopen of Rijden
src/BuildScreen.js      Bouwen
src/Programs.js         venster met bewaarde programma's
src/ParentsScreen.js    Ouders
src/RobotFigure.js      de getekende robot en zijn gezichten
src/ui.js, src/theme.js knoppen, iconen, kleuren
```

De schermen zijn getekend op 1180 bij 820 punten. `App.js` schaalt dat.

De firmware en de tests staan in de repository robotbuddy. Daar controleert
`sh firmware/test/run.sh <map van deze app>` of de app en de robot elkaar begrijpen.
