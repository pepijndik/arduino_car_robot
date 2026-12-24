import React, { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, SafeAreaView, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import AsyncStorage from '@react-native-async-storage/async-storage';
import BuildScreen, { newWork } from './src/BuildScreen';
import DriveScreen from './src/DriveScreen';
import ParentsScreen from './src/ParentsScreen';
import RobotScreen from './src/RobotScreen';
import { ROBOTS, CAR, CUSTOM } from './src/robots';
import { useRobot } from './src/useRobot';
import { useActor } from './src/useActor';
import { C, DESIGN } from './src/theme';
import { Icon, ICONS, Txt } from './src/ui';

const PREFS_KEY = 'kian_prefs_v1';

export default function App() {
  const robot = useRobot();
  const actor = useActor(robot);
  const [tab, setTab] = useState('robot');
  const [open, setOpen] = useState(false);                                   // the parents' part
  const [prefs, setPrefs] = useState({ type: 0, video: true, see: true });   // type: the robot we saw last
  const [work, setWork] = useState(newWork);                                 // the program being built
  const [box, setBox] = useState(null);
  const tallest = useRef({ width: 0, height: 0 });

  useEffect(() => {
    AsyncStorage.getItem(PREFS_KEY).then((v) => v && setPrefs((p) => ({ ...p, ...JSON.parse(v) }))).catch(() => {});
  }, []);
  const change = (part) => setPrefs((p) => {
    const next = { ...p, ...part };
    AsyncStorage.setItem(PREFS_KEY, JSON.stringify(next)).catch(() => {});
    return next;
  });

  useEffect(() => { if (tab !== 'parents') setOpen(false); }, [tab]);         // locks itself behind you

  const { status, known, old, send } = robot;
  useEffect(() => { if (status.fw && ROBOTS[status.type] && status.type !== prefs.type) change({ type: status.type }); }, [status.type]);
  // The robot forgets this one when it is switched off.
  useEffect(() => { if (status.fw) send(`reactions ${prefs.see ? 1 : 0}`); }, [status.fw, prefs.see]);

  const type = old ? CAR : status.fw && ROBOTS[status.type] ? status.type : prefs.type;
  const can = { type, old, camera: prefs.see };
  const shown = tab === 'drive' && type === CUSTOM ? 'robot' : tab;          // that one cannot drive

  // The screens are drawn for one size of tablet, this makes them fit any other.
  // On Android an open keyboard makes the box lower, but should not make the letters smaller.
  function measure({ nativeEvent: { layout: { width, height } } }) {
    if (Platform.OS === 'ios' || tallest.current.width !== width) tallest.current = { width, height };
    tallest.current.height = Math.max(tallest.current.height, height);
    setBox({ width, height, scale: Math.max(0.7, Math.min(width / DESIGN.width, tallest.current.height / DESIGN.height)) });
  }
  const scale = box ? box.scale : 1;

  const props = { robot, actor, can, prefs, change, scale, low: !!box && tallest.current.height / scale < 700 };
  const tabs = [['robot', 'Robot', ICONS.robot], ROBOTS[type].go && ['drive', ROBOTS[type].go, ICONS.drive], ['build', 'Bouwen', ICONS.build]].filter(Boolean);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.ink }}>
      <StatusBar hidden />
      <View style={{ flex: 1, overflow: 'hidden' }} onLayout={measure}>
        {box && (
          <View style={{ position: 'absolute', left: 0, top: 0, width: box.width / scale, height: box.height / scale, flexDirection: 'row',
            backgroundColor: C.bg, transformOrigin: 'top left', transform: [{ scale }] }}>
            <View style={{ width: 112, paddingVertical: 20, paddingHorizontal: 12, gap: 12, backgroundColor: C.ink }}>
              {tabs.map(([id, name, icon]) => (
                <Tab key={id} name={name} icon={icon} on={shown === id} height={92} onPress={() => setTab(id)} />
              ))}
              <View style={{ flex: 1 }} />
              {/* As soon as a finger touches it. onPress is for screen readers. */}
              <Pressable accessibilityRole="button" accessibilityLabel="Stop" onPressIn={actor.halt} onPress={actor.halt}
                style={({ pressed }) => ({ height: 88, borderRadius: 44, backgroundColor: C.red, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.75 : 1 })}>
                <Txt size={20} bold color={C.white}>STOP</Txt>
              </Pressable>
              <Tab name="Ouders" icon={ICONS.lock} on={shown === 'parents'} height={72} small onPress={() => setTab('parents')} />
            </View>
            <View style={{ flex: 1 }}>
              {shown === 'robot' && <RobotScreen {...props} />}
              {shown === 'drive' && <DriveScreen {...props} show={() => setTab('robot')} />}
              {shown === 'build' && <BuildScreen {...props} work={work} setWork={setWork} />}
              {shown === 'parents' && <ParentsScreen {...props} known={known} open={open} unlock={() => setOpen(true)} lock={() => setTab('robot')} />}
            </View>
          </View>
        )}
      </View>
    </SafeAreaView>
  );
}

function Tab({ name, icon, on, height, small, onPress }) {
  const color = on ? C.ink : C.white;
  return (
    <Pressable onPress={onPress} accessibilityRole="tab" accessibilityLabel={name} accessibilityState={{ selected: on }}
      style={{ height, borderRadius: 22, alignItems: 'center', justifyContent: 'center', gap: small ? 4 : 6, backgroundColor: on ? C.orange : 'transparent' }}>
      <Icon d={icon} size={small ? 26 : 36} color={color} />
      <Txt size={small ? 14 : 16} color={color}>{name}</Txt>
    </Pressable>
  );
}
