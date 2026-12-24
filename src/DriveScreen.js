// Driving: what the camera sees, a stick, and the three things it does alone.
import React, { useEffect, useRef, useState } from 'react';
import { Image, PanResponder, Pressable, ScrollView, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { WebView } from 'react-native-webview';
import { Face } from './RobotFigure';
import { streamUrl } from './api';
import { BALLS, CAR, direction, GOING, HUMANOID } from './robots';
import { C } from './theme';
import { Btn, buzz, ICONS, Title, Txt } from './ui';

const MODES = {
  model3: { name: 'Volg mij', icon: ICONS.follow, say: 'Ik loop achter je aan.' },
  model2: { name: 'Nergens tegenaan', icon: ICONS.wall, say: 'Ik ga om dingen heen.' },
  model4: { name: 'Volg de lijn', icon: ICONS.line, say: 'Ik volg de lijn.' },
};
const VIEW = 420;                                // height of the camera picture, 4 wide and 3 high

export default function DriveScreen({ robot, actor, can, prefs, scale, show, low }) {
  const { status, send, old } = robot;
  const [mode, setMode] = useState(null);
  const [going, setGoing] = useState(null);
  const off = actor.away || actor.fallen || !robot.known;
  const camera = prefs.video && !actor.away && (old || !!status.head);
  const ball = prefs.see && status.see === 2 && !status.taking;
  const height = low ? 195 : VIEW;

  // STOP, a fall or a lost connection ends what it was doing by itself.
  useEffect(() => setMode(null), [actor.fallen, actor.away, actor.halts]);

  function choose(m) {
    if (mode === m) { robot.stop(); setMode(null); } else { send(m); setMode(m); }
  }
  function steer(d) {
    if (d) { setMode(null); robot.hold(d); } else robot.release();
    setGoing(d);
  }
  function take() {
    send(`take ${status.id} 0`);
    actor.perform(5, { ms: 3000, say: `Ik pak de ${BALLS[status.id].adj} bal!` });
    show();
  }

  return (
    <ScrollView scrollEnabled={low} contentContainerStyle={{ flexGrow: 1, padding: 24, gap: 20 }}>
      <View style={{ height, borderRadius: 36, overflow: 'hidden', backgroundColor: C.screen, alignItems: 'center', justifyContent: 'center' }}>
        {camera ? <Camera key={robot.ip} ip={robot.ip} turned={old} height={height} seen={prefs.see ? status : {}} />
          : (
            <View style={{ alignItems: 'center', gap: 12 }}>
              <Face emotion={actor.emotion} width={low ? 130 : 330} />
              <Txt size={24} color={C.white}>{actor.away || !robot.known ? 'Ik zie nog niets.' : prefs.video ? 'Mijn camera doet het niet.' : 'Het beeld staat uit. Vraag het aan een ouder.'}</Txt>
            </View>
          )}
        <View accessibilityLiveRegion="polite" style={{ position: 'absolute', left: 20, top: 20, maxWidth: 300, paddingVertical: 12, paddingHorizontal: 22, borderRadius: 26, backgroundColor: C.white }}>
          <Txt size={20}>{going ? GOING[going] : mode ? MODES[mode].say : actor.say}</Txt>
        </View>
        {ball && can.type === HUMANOID && !off && (
          <Btn on color={C.orange} fg={C.ink} size={24} radius={42} onPress={take} style={{ position: 'absolute', right: 24, bottom: 24, height: 84, paddingHorizontal: 32 }}>Pak de bal!</Btn>
        )}
      </View>

      <View style={{ flex: 1, flexDirection: 'row', gap: 24, alignItems: 'center' }}>
        <Stick onChange={steer} scale={scale} disabled={off} size={low ? 270 : 310} />
        <View style={{ flex: 1, gap: 12 }}>
          <Title>Waar kijk ik?</Title>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <Look name="Links" text="motorleft" robot={robot} off={off} />
            <Look name="Rechts" text="motorright" robot={robot} off={off} />
          </View>
          <Title style={{ marginTop: 10 }}>Ik doe het zelf</Title>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            {Object.keys(MODES).filter((m) => m !== 'model4' || can.type === CAR).map((m) => (
              <Btn key={m} row icon={MODES[m].icon} iconSize={40} size={can.type === CAR ? 18 : 20} on={mode === m} disabled={off} onPress={() => choose(m)} style={{ flex: 1, height: 100 }}>
                <Txt size={can.type === CAR ? 18 : 20} color={mode === m ? C.white : C.ink} style={{ flexShrink: 1 }}>{MODES[m].name}</Txt>
              </Btn>
            ))}
          </View>
        </View>
      </View>
    </ScrollView>
  );
}

// The eyes look aside for as long as the button is down.
function Look({ name, text, robot, off }) {
  const timer = useRef(null);
  const letGo = () => { clearInterval(timer.current); timer.current = null; };
  useEffect(() => letGo, []);
  return (
    <Pressable disabled={off} accessibilityRole="button" accessibilityLabel={`Kijk naar ${name.toLowerCase()}`}
      onPressIn={() => { buzz(); robot.send(text); timer.current = setInterval(() => { if (!robot.old) robot.send(text); }, 700); }}
      onPressOut={() => { letGo(); if (robot.old) robot.send('stop'); }}
      style={({ pressed }) => ({ flex: 1, height: 76, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? C.blue : C.white, opacity: off ? 0.4 : 1 })}>
      {({ pressed }) => <Txt size={20} color={pressed ? C.white : C.ink}>{name}</Txt>}
    </Pressable>
  );
}

const REACH = 88, KNOB = 130;
function Stick({ onChange, scale, disabled, size }) {
  const [at, setAt] = useState([0, 0]);
  const now = useRef({}), last = useRef(null);
  now.current = { onChange, scale, disabled, size };
  const to = (x, y) => {
    const far = Math.max(1, Math.hypot(x, y));
    setAt([x / far, y / far]);
    const d = direction(x / far, y / far);
    if (d === last.current) return;
    last.current = d;
    if (d) buzz();
    now.current.onChange(d);
  };
  const start = useRef([0, 0]);
  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => !now.current.disabled,
    onMoveShouldSetPanResponder: () => !now.current.disabled,
    onPanResponderTerminationRequest: () => false,
    onShouldBlockNativeResponder: () => true,
    onPanResponderGrant: (e) => {
      const { locationX, locationY } = e.nativeEvent;
      start.current = [(locationX - now.current.size / 2) / REACH, (locationY - now.current.size / 2) / REACH];
      to(...start.current);
    },
    onPanResponderMove: (e, g) => to(start.current[0] + g.dx / now.current.scale / REACH, start.current[1] + g.dy / now.current.scale / REACH),
    onPanResponderRelease: () => to(0, 0),
    onPanResponderTerminate: () => to(0, 0),
  })).current;
  useEffect(() => () => { if (last.current) now.current.onChange(null); }, []);      // never leave it driving
  useEffect(() => { if (disabled) to(0, 0); }, [disabled]);
  return (
    <View {...pan.panHandlers} accessible accessibilityLabel="Stuurknuppel" style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: C.sky, opacity: disabled ? 0.4 : 1 }}>
      <View pointerEvents="none" style={{ width: size, height: size }}>
        <Svg width={size} height={size} viewBox="0 0 310 310">
          <Path d="M137 38l18-18 18 18M137 272l18 18 18-18M38 137l-18 18 18 18M272 137l18 18-18 18" fill="none" stroke={C.blue} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
        <View style={{ position: 'absolute', left: (size - KNOB) / 2, top: (size - KNOB) / 2, width: KNOB, height: KNOB, borderRadius: KNOB / 2, borderWidth: 8, borderColor: C.white, backgroundColor: C.blue,
          transform: [{ translateX: at[0] * REACH }, { translateY: at[1] * REACH }] }} />
      </View>
    </View>
  );
}

// Video, and single pictures when that fails. turned: the camera of the older
// car hangs upside down. seen: /status, x and y from -100 to 100, y up.
function Camera({ ip, turned, height, seen }) {
  const [video, setVideo] = useState(true);
  const [round, setRound] = useState(0);
  const width = height * 4 / 3, flip = turned ? 180 : 0;
  const size = Math.max(24, (seen.size / 100) * width) + 20;
  const html = `<meta name="viewport" content="width=device-width, initial-scale=1"><body style="margin:0;background:${C.screen}">
    <img src="${streamUrl(ip)}?t=${round}" style="width:100vw;height:100vh;object-fit:contain;transform:rotate(${flip}deg)" onerror="window.ReactNativeWebView.postMessage('geen video')"></body>`;
  return (
    <View style={{ width, height }}>
      {video ? (
        <WebView key={round} source={{ html, baseUrl: `http://${ip}` }} originWhitelist={['*']} style={{ flex: 1, backgroundColor: C.screen }} scrollEnabled={false}
          cacheEnabled={false} incognito mixedContentMode="always" onMessage={() => setVideo(false)} onError={() => setVideo(false)} />
      ) : <Pictures ip={ip} style={{ flex: 1, transform: [{ rotate: `${flip}deg` }] }} />}
      {seen.see > 0 && (
        <View pointerEvents="none" style={{ position: 'absolute', width: size, height: size, left: width / 2 * (1 + seen.x / 100) - size / 2, top: height / 2 * (1 - seen.y / 100) - size / 2,
          borderWidth: 5, borderStyle: 'dashed', borderColor: C.white, borderRadius: 16 }} />
      )}
      <Btn label="Beeld opnieuw laden" icon={ICONS.reload} iconSize={26} onPress={() => { setVideo(true); setRound((n) => n + 1); }}
        style={{ position: 'absolute', right: 14, top: 14, width: 52, height: 52, paddingHorizontal: 0, opacity: 0.85 }} />
    </View>
  );
}

function Pictures({ ip, style }) {
  const [n, setN] = useState(0);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  const next = (ms) => () => { clearTimeout(timer.current); timer.current = setTimeout(() => setN((x) => x + 1), ms); };
  return <Image source={{ uri: `http://${ip}/capture?n=${n}`, cache: 'reload' }} style={[style, { resizeMode: 'contain' }]} fadeDuration={0} onLoad={next(350)} onError={next(1500)} />;
}
