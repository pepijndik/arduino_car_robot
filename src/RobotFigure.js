// The robot on the screen: a face that is also used on its own, and a body with
// a few poses per move.
import React, { useEffect, useRef } from 'react';
import { Animated, View } from 'react-native';
import Svg, { G, Path } from 'react-native-svg';
import { C } from './theme';

const box = (x, y, w, h, r) => `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${2 * r - w}a${r} ${r} 0 0 1 ${-r} ${-r}v${2 * r - h}a${r} ${r} 0 0 1 ${r} ${-r}z`;
const heart = (c) => `M${c} 94C${c - 54} 62 ${c - 26} 26 ${c} 52C${c + 26} 26 ${c + 54} 62 ${c} 94z`;
// Index = emotion, see FACES in robots.js. [filled, drawn as a line]
const DRAWN = [
  (d) => [box(54 + d, 34, 44, 58, 20) + box(154 + d, 34, 44, 58, 20), 'M100 118q26 14 52 0'],
  () => ['', 'M52 76q24 -40 48 0M152 76q24 -40 48 0M92 110q34 32 68 0'],
  () => [box(56, 50, 40, 44, 18) + box(156, 50, 40, 44, 18), 'M50 38l44 -16M202 38l-44 -16M100 130q26 -22 52 0'],
  () => [box(48, 24, 56, 68, 28) + box(148, 24, 56, 68, 28), 'M126 110a12 14 0 1 0 0.1 0'],
  () => [box(56, 52, 40, 38, 16) + box(156, 52, 40, 38, 16), 'M50 24l48 18M202 24l-48 18M102 124h48'],
  () => ['', 'M52 68q24 12 48 0M152 68q24 12 48 0M116 118h20'],
  () => [box(154, 34, 44, 58, 20), 'M52 66q24 14 48 0M96 114q30 22 60 0'],
  () => [box(54, 34, 44, 58, 20), 'M152 66q24 14 48 0M96 114q30 22 60 0'],
  () => [heart(76) + heart(176), 'M92 114q34 28 68 0'],
  () => [box(48, 28, 54, 66, 26) + box(160, 48, 34, 38, 16), 'M96 120q10 -12 20 0t20 0t20 0'],
];

// look: -1 left to 1 right, for the calm face.
export function Face({ emotion = 0, look = 0, width = 252 }) {
  const [filled, line] = (DRAWN[emotion] || DRAWN[0])(Math.round(look * 14));
  return (
    <Svg width={width} height={width * 162 / 252} viewBox="0 0 252 162">
      <G>
        {!!filled && <Path d={filled} fill={C.glow} />}
        <Path d={line} fill="none" stroke={C.glow} strokeWidth={width < 150 ? 13 : 10} strokeLinecap="round" strokeLinejoin="round" />
      </G>
    </Svg>
  );
}

// Arms in degrees, the rest in points. Frames of one move follow each other.
const REST = { armL: 8, armR: -8, body: 0, head: 0, tilt: 0, side: 0, lift: 0 };
export const POSES = [
  [{ armR: -155 }, { armR: -120 }],
  [{ armL: 120, armR: -30, tilt: -5 }, { armL: 30, armR: -120, tilt: 5 }],
  [{ head: 34, armL: -14, armR: 14 }],
  [{ body: 46, armL: 60, armR: -60 }, { armL: 60, armR: -60 }],
  [{ armL: 80, armR: -80, lift: -46 }],
  [{ body: 46, armL: -24, armR: 24 }, { armL: -24, armR: 24 }],
  [{ head: 34, body: 30, armL: 10, armR: -10 }, { armL: 10, armR: -10 }],
];
export const FALLEN = { armL: 50, armR: -30, tilt: -13, side: 62, head: 10 };

const at = (left, top, width, height, borderRadius, backgroundColor) => ({ position: 'absolute', left, top, width, height, borderRadius, backgroundColor });
const deg = (v) => v.interpolate({ inputRange: [-360, 360], outputRange: ['-360deg', '360deg'] });

function Arm({ left, turn }) {
  return (
    <Animated.View style={[at(left, 268, 40, 162), { transformOrigin: '20px 20px', transform: [{ rotate: deg(turn) }] }]}>
      <View style={at(0, 114, 13, 48, 6.5, C.orange)} />
      <View style={at(27, 114, 13, 48, 6.5, C.orange)} />
      <View style={at(0, 0, 40, 124, 20, C.limb)} />
    </Animated.View>
  );
}

export default function RobotFigure({ pose, emotion, look, dim }) {
  const v = useRef(Object.fromEntries(Object.entries(REST).map(([k, x]) => [k, new Animated.Value(x)]))).current;
  useEffect(() => {
    const to = { ...REST, ...pose };
    Animated.parallel(Object.keys(REST).map((k) => Animated.timing(v[k], { toValue: to[k], duration: 300, useNativeDriver: true }))).start();
  }, [pose]);
  return (
    <View style={{ width: 440, height: 620, opacity: dim ? 0.5 : 1 }} pointerEvents="none">
      <View style={at(70, 572, 300, 32, 16, '#9DB8E2')} />
      <Animated.View style={[at(0, 0, 440, 620), { transformOrigin: '220px 580px', transform: [{ translateX: v.side }, { rotate: deg(v.tilt) }] }]}>
        <View style={at(150, 410, 54, 150, 14, C.limb)} />
        <View style={at(134, 548, 78, 32, 14, C.orange)} />
        <Animated.View style={[at(228, 410, 78, 170), { transform: [{ translateY: v.lift }] }]}>
          <View style={at(8, 0, 54, 150, 14, C.limb)} />
          <View style={at(0, 138, 78, 32, 14, C.orange)} />
        </Animated.View>
        <Animated.View style={[at(0, 0, 440, 480), { transform: [{ translateY: v.body }] }]}>
          <Arm left={92} turn={v.armL} />
          <Arm left={308} turn={v.armR} />
          <View style={at(196, 226, 48, 40, 0, C.limb)} />
          <View style={at(132, 252, 176, 180, 34, C.white)} />
          <View style={at(172, 300, 96, 60, 16, C.bg)} />
          <View style={at(187, 321, 18, 18, 9, C.orange)} />
          <View style={at(235, 321, 18, 18, 9, C.blue)} />
          <Animated.View style={[at(0, 0, 440, 240), { transform: [{ translateY: v.head }] }]}>
            <View style={at(52, 96, 40, 68, 12, C.orange)} />
            <View style={at(348, 96, 40, 68, 12, C.orange)} />
            <View style={at(70, 24, 300, 212, 50, C.white)} />
            <View style={[at(94, 48, 252, 164, 32, C.screen), { overflow: 'hidden' }]}><Face emotion={emotion} look={look} /></View>
          </Animated.View>
        </Animated.View>
      </Animated.View>
    </View>
  );
}
