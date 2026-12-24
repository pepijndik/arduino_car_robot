// Behind a sum: connection, kind of robot, camera, and setting the joints straight.
import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, TextInput, View } from 'react-native';
import { getWifiStatus, reboot, setHomeWifi, wifiReset } from './api';
import { CUSTOM, HUMANOID, JOINTS, MAX_TRIM, ROBOTS, US_PER_DEGREE } from './robots';
import { C } from './theme';
import { Btn, Card, Title, Txt } from './ui';

export default function ParentsScreen({ open, unlock, lock, ...rest }) {
  return open ? <Settings lock={lock} {...rest} /> : <Gate unlock={unlock} />;
}

const newSum = () => {
  const a = 6 + Math.floor(Math.random() * 4), b = 6 + Math.floor(Math.random() * 4);
  const answers = [a * b, a * b + a, a * b - b, a * b + 1 + Math.floor(Math.random() * 3)];
  return { a, b, answers: [...new Set(answers)].sort((x, y) => x - y) };
};

function Gate({ unlock }) {
  const [sum, setSum] = useState(newSum);
  const [wrong, setWrong] = useState(false);
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 28 }}>
      <Title size={32}>Alleen voor ouders</Title>
      <Txt size={56} bold>{sum.a} × {sum.b} = ?</Txt>
      <View style={{ flexDirection: 'row', gap: 16 }}>
        {sum.answers.map((n) => (
          <Btn key={n} radius={28} size={32} onPress={() => { if (n === sum.a * sum.b) unlock(); else { setWrong(true); setSum(newSum()); } }} style={{ width: 120, height: 96 }}>{String(n)}</Btn>
        ))}
      </View>
      <Txt size={20} accessibilityLiveRegion="polite" style={{ minHeight: 28 }}>{wrong ? 'Dat klopt niet. Vraag het aan een ouder.' : ''}</Txt>
    </View>
  );
}

const Note = (p) => <Txt size={16} color={C.soft} {...p} style={[{ fontWeight: '400', lineHeight: 23 }, p.style]} />;
const Input = (p) => (
  <TextInput autoCapitalize="none" autoCorrect={false} allowFontScaling={false} placeholderTextColor={C.grey} {...p}
    style={{ height: 54, borderRadius: 16, paddingHorizontal: 16, backgroundColor: C.bg, fontSize: 17, color: C.ink }} />
);

function Settings({ lock, robot, can, prefs, change }) {
  return (
    <ScrollView automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, padding: 28, gap: 20 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Title size={30}>Instellingen</Title>
        <Btn on color={C.ink} radius={28} onPress={lock} style={{ height: 56, paddingHorizontal: 28 }}>Klaar, weer op slot</Btn>
      </View>
      <View style={{ flexDirection: 'row', gap: 20, alignItems: 'flex-start' }}>
        <View style={{ flex: 1, gap: 20 }}>
          <Connection robot={robot} />
          <Camera prefs={prefs} change={change} />
        </View>
        <View style={{ flex: 1, gap: 20 }}>
          <Kind robot={robot} can={can} change={change} />
          {!robot.old && can.type !== CUSTOM && <Straight robot={robot} type={can.type} />}
        </View>
      </View>
    </ScrollView>
  );
}

function Connection({ robot }) {
  const { ip, setHomeIp, online } = robot;
  const [wifi, setWifi] = useState(null);
  const [home, setHome] = useState(null);          // null: follow the robot, else what the parent tapped
  const [ssid, setSsid] = useState('');
  const [pass, setPass] = useState('');
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const w = await getWifiStatus(ip);
      setWifi(w);
      if (w.sta_connected && w.sta_ip) setHomeIp(w.sta_ip);
    } catch (e) { setWifi(null); }
  }, [ip, setHomeIp]);
  useEffect(() => {
    refresh();
    const t = setInterval(refresh, 5000);
    return () => clearInterval(t);
  }, [refresh]);

  async function send() {
    if (!ssid.trim()) { Alert.alert('Nog niet klaar', 'Vul eerst de naam van je wifi in.'); return; }
    setBusy(true);
    try {
      const answer = await setHomeWifi(ip, ssid.trim(), pass);
      if (!answer.ok) throw new Error('refused');
      setPass('');
      Alert.alert('Verstuurd', 'De robot probeert nu verbinding te maken. Hieronder zie je of het lukt.');
    } catch (e) {
      Alert.alert('Niet gelukt', 'De robot heeft de wifi-gegevens niet gekregen. Is hij bereikbaar?');
    } finally { setBusy(false); }
  }
  const forget = () => Alert.alert('Wifi thuis vergeten?', 'De robot vergeet jullie wifi en start opnieuw. Daarna werkt alleen zijn eigen wifi Kian_Robot.', [
    { text: 'Annuleer', style: 'cancel' }, { text: 'Vergeet en herstart', style: 'destructive', onPress: () => wifiReset(ip) }]);
  const restart = () => Alert.alert('Robot opnieuw starten?', 'Houd de robot vast, want hij laat even los. Het duurt ongeveer 15 seconden.', [
    { text: 'Annuleer', style: 'cancel' }, { text: 'Start opnieuw', onPress: () => reboot(ip) }]);

  const atHome = home === null ? !!(wifi && wifi.saved_ssid) : home;
  return (
    <Card>
      <Title>Verbinding</Title>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Btn radius={20} rest={C.bg} on={!atHome} onPress={() => setHome(false)} style={{ flex: 1, height: 60 }}>Van de robot</Btn>
        <Btn radius={20} rest={C.bg} on={atHome} onPress={() => setHome(true)} style={{ flex: 1, height: 60 }}>Wifi thuis</Btn>
      </View>
      {!atHome && <Note>Zet de tablet op wifi Kian_Robot (wachtwoord robot1234, als je dat niet veranderd hebt). Werkt overal, ook buiten.</Note>}
      {atHome && <Note>De robot komt op jullie eigen wifi. De tablet houdt dan ook internet. Alleen wifi op 2,4 GHz werkt.</Note>}
      {atHome && <Input placeholder="Naam van de wifi" value={ssid} onChangeText={setSsid} accessibilityLabel="Naam van de wifi" />}
      {atHome && <Input placeholder="Wachtwoord" value={pass} onChangeText={setPass} secureTextEntry accessibilityLabel="Wachtwoord van de wifi" />}
      {atHome && <Btn on color={C.green} radius={20} disabled={busy || !online} onPress={send} style={{ height: 56 }}>Verstuur naar de robot</Btn>}
      {atHome && wifi && !!wifi.saved_ssid && (
        <Txt size={16} color={wifi.sta_connected ? C.green : '#A9480C'}>
          {wifi.sta_connected ? `Verbonden met ${wifi.saved_ssid}. Zet de tablet nu ook op die wifi.` : `Nog niet verbonden met ${wifi.saved_ssid}.`}
        </Txt>
      )}
      <Address robot={robot} />
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Btn size={16} radius={18} rest={C.bg} disabled={!online} onPress={restart} style={{ flex: 1, height: 52 }}>Start robot opnieuw</Btn>
        {wifi && !!wifi.saved_ssid && <Btn size={16} radius={18} rest={C.bg} disabled={!online} onPress={forget} style={{ flex: 1, height: 52 }}>Vergeet wifi thuis</Btn>}
      </View>
    </Card>
  );
}

function Address({ robot }) {
  const [text, setText] = useState(robot.ip);
  useEffect(() => setText(robot.ip), [robot.ip]);
  const word = robot.searching ? 'zoeken...' : robot.online ? 'gevonden' : robot.online === false ? 'geen antwoord' : 'even kijken...';
  return (
    <View style={{ gap: 6 }}>
      <Txt size={16}>Adres van de robot: {word}</Txt>
      <Input value={text} onChangeText={setText} onEndEditing={() => { if (text.trim()) robot.setIp(text.trim()); }} keyboardType="numbers-and-punctuation" accessibilityLabel="Adres van de robot" />
    </View>
  );
}

function Kind({ robot, can, change }) {
  function choose(type) {
    if (!robot.online) { change({ type }); return; }
    Alert.alert(`Is dit echt een ${ROBOTS[type].name.toLowerCase()}?`, 'De robot gaat zijn motoren anders gebruiken. Klopt het niet, dan kan hij vallen of vastlopen. Houd hem vast.', [
      { text: 'Annuleer', style: 'cancel' }, { text: 'Ja', onPress: () => robot.send(`type ${type}`) }]);
  }
  return (
    <Card>
      <Title>Welke robot is het?</Title>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {ROBOTS.map((r, i) => (
          <Btn key={r.name} radius={20} rest={C.bg} on={can.type === i} disabled={robot.old || can.type === i && !!robot.online} onPress={() => choose(i)} style={{ flexGrow: 1, flexBasis: '45%', height: 56, opacity: robot.old && can.type !== i ? 0.4 : 1 }}>{r.name}</Btn>
        ))}
      </View>
      <Note>{robot.old ? 'Deze robot heeft oudere software en kan alleen rijden. Zet er RobotBuddy 5 op voor de rest.'
        : 'De app vraagt dit zelf aan de robot. Kinderen zien alleen knoppen en blokjes die deze robot kan.'}</Note>
    </Card>
  );
}

function Camera({ prefs, change }) {
  return (
    <Card>
      <Title>Camera</Title>
      <Switch on={prefs.video} onPress={() => change({ video: !prefs.video })}>Laat het camerabeeld op de tablet zien</Switch>
      <Switch on={prefs.see} onPress={() => change({ see: !prefs.see })}>Reageer op gezichten, handen en ballen, en laat camerablokjes zien</Switch>
      <Note>Herkennen gebeurt in de robot zelf. Beelden gaan niet naar internet.</Note>
    </Card>
  );
}

function Switch({ on, onPress, children }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="switch" accessibilityState={{ checked: on }} accessibilityLabel={children}
      style={{ minHeight: 60, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
      <Txt style={{ flex: 1, lineHeight: 25 }}>{children}</Txt>
      <View style={{ width: 76, height: 44, padding: 5, borderRadius: 22, backgroundColor: on ? C.green : C.grey, alignItems: on ? 'flex-end' : 'flex-start' }}>
        <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: C.white }} />
      </View>
    </Pressable>
  );
}

// The robot moves at once, so one sees when a joint is straight. It keeps the
// value itself, three seconds after the last tap.
function Straight({ robot, type }) {
  const { send, status, online } = robot;
  const human = type === HUMANOID;
  const [side, setSide] = useState(0);
  const [joint, setJoint] = useState(1);
  const [mine, setMine] = useState({});            // what was set here, the robot reports it a bit later
  const names = human ? JOINTS : Array.from({ length: type === 1 ? 12 : 4 }, (_, i) => `Motor ${i + 1}`);
  const at = Math.min(joint, names.length - 1), channel = human ? (at === 8 ? 16 + side : 8 * side + at) : at;
  const us = mine[channel] !== undefined ? mine[channel] : (status.trim || [])[channel] || 0;
  const degrees = Math.round(us / US_PER_DEGREE);
  const turn = (d) => {
    const next = Math.max(-MAX_TRIM, Math.min(MAX_TRIM, Math.round((degrees + d) * US_PER_DEGREE)));
    setMine({ ...mine, [channel]: next });
    send(`trim ${channel} ${next}`);
  };
  const level = () => Alert.alert('Balans op nul zetten?', 'Zet de robot rechtop op een vlakke tafel en raak hem niet aan. Blij gezicht: gelukt. Verward gezicht: probeer het nog een keer.', [
    { text: 'Annuleer', style: 'cancel' }, { text: 'Hij staat klaar', onPress: () => send('level') }]);
  const off = !online || !status.fw;
  return (
    <Card>
      <Title>Recht zetten</Title>
      {human && (
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {['Links', 'Rechts'].map((n, i) => <Btn key={n} radius={16} rest={C.bg} on={side === i} onPress={() => setSide(i)} style={{ flex: 1, height: 48 }}>{n}</Btn>)}
        </View>
      )}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {names.map((n, i) => <Btn key={n} size={16} radius={16} rest={C.bg} on={at === i} onPress={() => setJoint(i)} style={{ flexGrow: 1, flexBasis: '30%', height: 48, paddingHorizontal: 4 }}>{n}</Btn>)}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Btn on size={34} radius={22} label="Een graad terug" disabled={off || us <= -MAX_TRIM} onPress={() => turn(-1)} style={{ width: 76, height: 64 }}>−</Btn>
        <Txt size={30} bold accessibilityLiveRegion="polite">{degrees}°</Txt>
        <Btn on size={34} radius={22} label="Een graad verder" disabled={off || us >= MAX_TRIM} onPress={() => turn(1)} style={{ width: 76, height: 64 }}>+</Btn>
      </View>
      {human && <Btn size={16} radius={18} rest={C.bg} disabled={off} onPress={level} style={{ height: 52 }}>Balans op nul</Btn>}
      {off && <Note>Dit kan pas als de robot aan staat.</Note>}
    </Card>
  );
}
