// The small parts every screen is made of.
import React, { useRef } from 'react';
import { PanResponder, Pressable, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import { C } from './theme';

export const buzz = () => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); };

export const ICONS = {
  robot: 'M5 8h14v11H5zM12 8V4M9.5 12.5v2M14.5 12.5v2',
  drive: 'M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3M12 3v18M3 12h18',
  build: 'M4 4h12v5H4zM8 9.5h12v5H8zM4 15h12v5H4z',
  lock: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3',
  follow: 'M4 12h11M11 7l5 5-5 5M20 5v14',
  wall: 'M3 6h18v12H3zM3 12h18M9 6v6M15 12v6',
  line: 'M4 20c0-8 8-4 8-10s6-3 8-6',
  lamp: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c1 1 1 1.5 1 2.5h6c0-1 0-1.5 1-2.5A6 6 0 0 0 12 3',
  folder: 'M3 6h7l2 3h9v11H3z',
  undo: 'M5 9h9a5 5 0 0 1 0 10h-3M9 5L5 9l4 4',
  bin: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5',
  close: 'M6 6l12 12M18 6L6 18',
  plus: 'M12 5v14M5 12h14',
  save: 'M5 4h11l3 3v13H5zM8 4v5h7V4M8 20v-6h8v6',
  reload: 'M20 12a8 8 0 1 1-2.5-5.8M20 4v5h-5',
  play: 'M7 4l13 8-13 8z',
  stop: 'M6 6h12v12H6z',
};
// One picture per move, same order as MOVES.
export const MOVE_ICONS = [
  'M11 3a2 2 0 1 0 0 4a2 2 0 0 0 0-4M5 15l4-5h4l5-6M11 10v6M11 16l-3 5M11 16l3 5',
  'M12 3a2 2 0 1 0 0 4a2 2 0 0 0 0-4M5 6l4 4h6l4-4M12 10v5M12 15l-4 6M12 15l4 6',
  'M18 7a2 2 0 1 0 0 4a2 2 0 0 0 0-4M14 9H8v6M13 9v5M8 15v6M8 15l-2 6',
  'M12 3a2 2 0 1 0 0 4a2 2 0 0 0 0-4M4 10h16M12 10v4M12 14l-5 1.5 1 5.5M12 14l5 1.5-1 5.5',
  'M12 2a2 2 0 1 0 0 4a2 2 0 0 0 0-4M5 9h14M12 9v12M12 14h5l-1 4',
  'M6 14h12v7H6zM12 3v8M8 8l4 4 4-4',
  'M3 15h7v6H3zM14 15h7v6h-7zM6.5 3v9M3.5 9l3 3 3-3M17.5 3v9M14.5 9l3 3 3-3',
];

export function Icon({ d, size = 28, color = C.ink, width = 2, filled }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d={d} fill={filled ? color : 'none'} stroke={filled ? 'none' : color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function Txt({ size = 18, bold, color = C.ink, style, ...rest }) {
  return <Text {...rest} allowFontScaling={false} style={[{ fontSize: size, fontWeight: bold ? '700' : '600', color }, style]} />;
}
export const Title = (p) => <Txt size={22} bold accessibilityRole="header" {...p} />;

// A big soft button. on: lit up. icon above the text, or beside it with row.
export function Btn({ onPress, children, icon, iconSize = 28, row, on, color = C.blue, rest = C.white, fg, size = 18, radius = 24, disabled, label, style, ring }) {
  const text = fg || (on ? C.white : C.ink);
  return (
    <Pressable onPress={() => { buzz(); onPress(); }} disabled={disabled} accessibilityRole="button" accessibilityLabel={label}
      accessibilityState={{ selected: !!on, disabled: !!disabled }}
      style={({ pressed }) => [{
        backgroundColor: on ? color : rest, borderRadius: radius, alignItems: 'center', justifyContent: 'center', flexDirection: row ? 'row' : 'column',
        gap: row ? 12 : 8, paddingHorizontal: 10, opacity: disabled ? 0.4 : pressed ? 0.75 : 1,
      }, ring && { borderWidth: 5, borderColor: C.orange }, style]}>
      {icon && <Icon d={icon} size={iconSize} color={text} />}
      {typeof children === 'string' ? <Txt size={size} color={text} style={{ textAlign: 'center' }}>{children}</Txt> : children}
    </Pressable>
  );
}

export const Card = ({ style, ...p }) => <View {...p} style={[{ backgroundColor: C.white, borderRadius: 30, padding: 24, gap: 14 }, style]} />;

// Something to tap or to drag. Gets the finger in page coordinates. onDrop gets
// null when the system took the touch away.
export function Draggable({ onTap, onDrag, onDrop, label, selected, style, children }) {
  const now = useRef({}), moved = useRef(false);
  now.current = { onTap, onDrag, onDrop };
  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onPanResponderTerminationRequest: () => false,
    onShouldBlockNativeResponder: () => true,
    onPanResponderGrant: () => { moved.current = false; },
    onPanResponderMove: (e, g) => {
      if (!moved.current && Math.hypot(g.dx, g.dy) < 10) return;
      moved.current = true;
      now.current.onDrag(g.moveX, g.moveY);
    },
    onPanResponderRelease: (e, g) => {
      if (moved.current) now.current.onDrop(g.moveX, g.moveY);
      else { buzz(); now.current.onTap(); }
    },
    onPanResponderTerminate: () => { if (moved.current) now.current.onDrop(null); },
  })).current;
  return (
    <View {...pan.panHandlers} style={style} accessible accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: !!selected }}
      accessibilityActions={[{ name: 'activate' }]} onAccessibilityAction={() => now.current.onTap()}>
      {children}
    </View>
  );
}
