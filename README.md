# 🤖 Kian Robot — tablet-app (React Native / Expo)

App voor de TSCINBUNY ZYC0076 robot-auto: besturen met live camerabeeld én
blokjes-programmeren (herhaal / als-anders), gemaakt voor iPad en Android-tablet.

## Wat kan de app?

- **🎮 Besturen** — D-pad met houd-ingedrukt-rijden (alle 8 richtingen + draaien),
  live camerabeeld, camera links/rechts kijken, licht aan/uit, grote STOP-knop,
  en de 4 "super-krachten" (vrij rijden, ontwijken, volgen, lijn volgen).
  Met trilfeedback bij elke druk.
- **🧩 Programmeren** — blokjes aantikken, getallen instellen met +/− knoppen,
  herhaal-lussen en ALS-obstakel/ANDERS-blokken (ook genest). Programma gaat
  met één knop naar de robot en blijft daar bewaard in het geheugen (EEPROM).
  Programma's kunnen ook mét naam op de tablet zelf bewaard worden.
- **Camera- en gezichtsblokjes** voor een robot met RobotBuddy firmware 5: als ik zie,
  wacht tot ik zie, volg, pak de bal, gezicht, beweging, grijper, toon en lamp.
  De app kijkt eerst of de robot het programma aankan en zegt anders wat er mist.
  Een nieuw blokje is één regel in `src/blocks.js`.
- Verbindings-indicator die elke 8 seconden checkt of de robot bereikbaar is,
  met kindvriendelijke hint als de wifi niet klopt.

## Vereisten

1. **Op je computer:** Node.js (LTS) — https://nodejs.org
2. **Op de tablet:** de gratis app **Expo Go** (App Store / Play Store) —
   installeer die THUIS, want het robot-wifi heeft geen internet!
3. De robot moet de aangepaste firmware draaien (6.1_ESP32_Car + 6.2_Arduino_UNO
   uit deze map, met access point "Kian_Robot" en de /upload_program functie).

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
4. De app opent; het bolletje wordt groen zodra de robot antwoordt.

Zonder robot testen kan ook gewoon op je thuis-wifi — je ziet dan de gele
hint-balk en een grijs/rood bolletje, maar alle schermen werken.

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
App.js                — header (IP + verbindingsstatus) en tabs
src/api.js            — alle robot-communicatie (GET-commando's, binaire upload)
src/blocks.js         — blokjes-model + compiler naar robot-bytecode
src/DriveScreen.js    — besturen: stream, D-pad, modi, licht, stop
src/ProgramScreen.js  — programmeren: palet, boom-weergave, opslaan, versturen
src/theme.js          — kleuren
```

De bytecode (3 bytes per instructie) is identiek aan wat de webpagina op de
robot zelf verstuurt, dus web en app kunnen door elkaar gebruikt worden.
# arduino_car_robot
