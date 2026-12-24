// The robot itself: moves, taking a ball, faces.
import React from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import RobotFigure, { Face } from './RobotFigure';
import { BALLS, FACES, HUMANOID, MOVES, ROBOTS } from './robots';
import { C } from './theme';
import { Btn, buzz, ICONS, MOVE_ICONS, Title, Txt } from './ui';

const PICK = [1, 3, 8, 4, 5];                    // faces to choose from

export default function RobotScreen({ robot, actor, can, prefs, low }) {
  const { send, status, old } = robot;
  const off = actor.away || actor.fallen || !robot.known;
  const moves = old ? [] : ROBOTS[can.type].moves;
  const grab = !old && can.type === HUMANOID && prefs.see;

  function tickle() {
    if (off || old) return;
    buzz();
    send('emotion 6');
    send('note 13 200');
    actor.tell('Hihi, dat kietelt!');
    setTimeout(() => send('emotion 1'), 2400);
  }
  function face(n) { send(`emotion ${actor.mood === n ? 0 : n}`); }
  function take(n) {
    if (!status.head) { actor.tell('Ik zie niets. Mijn camera doet het niet.'); return; }
    send(`take ${n} 0`);
    actor.perform(5, { ms: 3000, say: `Ik zoek de bal: ${BALLS[n].name.toLowerCase()}.` });
  }

  return (
    <View style={{ flex: 1, padding: 24, gap: 24, flexDirection: 'row' }}>
      <View style={{ width: low ? 380 : 456, borderRadius: 36, backgroundColor: C.sky, alignItems: 'center', justifyContent: 'space-between' }}>
        <View accessibilityLiveRegion="polite" style={{ marginTop: 24, minHeight: 60, maxWidth: 390, paddingVertical: 14, paddingHorizontal: 24, borderRadius: 30, backgroundColor: C.white, justifyContent: 'center', zIndex: 1 }}>
          <Txt size={22} style={{ textAlign: 'center' }}>{actor.say}</Txt>
        </View>
        <Pressable onPress={tickle} accessibilityRole="button" accessibilityLabel="Kietel de robot" style={{ height: low ? 420 : 620, justifyContent: 'flex-end' }}>
          <View style={{ height: 620, transformOrigin: 'bottom', transform: [{ scale: low ? 0.66 : 1 }] }}>
            <RobotFigure pose={actor.pose} emotion={actor.emotion} look={actor.look} dim={actor.away} />
          </View>
        </Pressable>
        {actor.away && (
          <Btn onPress={robot.search} disabled={robot.searching} on size={22} radius={36} style={{ position: 'absolute', bottom: 28, height: 72, paddingHorizontal: 36 }}>
            {robot.searching ? 'Ik zoek...' : 'Zoek opnieuw'}
          </Btn>
        )}
      </View>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, gap: 14 }}>
        {moves.length > 0 && <Title size={28} style={{ marginTop: 4 }}>Wat zal ik doen?</Title>}
        {moves.length > 0 && (
          <View style={{ flex: 1, gap: 14 }}>
            {[moves.slice(0, 3), moves.slice(3)].filter((row) => row.length).map((row) => (
              <View key={row[0]} style={{ flex: 1, flexDirection: 'row', gap: 14 }}>
                {row.map((m) => (
                  <Btn key={m} icon={MOVE_ICONS[m]} iconSize={64} size={20} radius={28} on={actor.move === m && !status.taking} disabled={off}
                    onPress={() => { send(MOVES[m].cmd); actor.perform(m); }} style={{ flex: 1, minHeight: 130 }}>{MOVES[m].name}</Btn>
                ))}
              </View>
            ))}
          </View>
        )}
        {grab && <Title style={{ marginTop: 6 }}>Pak de bal</Title>}
        {grab && (
          <View style={{ flexDirection: 'row', gap: 12 }}>
            {BALLS.map((b, i) => (
              <Btn key={b.name} label={`Pak de bal: ${b.name}`} disabled={off} onPress={() => take(i)} radius={26} style={{ flex: 1, height: 100 }}>
                <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: b.color }} />
                <Txt>{b.name}</Txt>
              </Btn>
            ))}
          </View>
        )}
        {!old && <Title style={{ marginTop: 6 }}>Kies mijn gezicht</Title>}
        {!old && (
          <View style={{ flexDirection: 'row', gap: 12 }}>
            {PICK.map((n) => (
              <Btn key={n} label={FACES[n]} rest={C.screen} color={C.screen} on={actor.mood === n} ring={actor.mood === n} disabled={off} onPress={() => face(n)} style={{ flex: 1, height: 84, paddingHorizontal: 0 }}>
                <Face emotion={n} width={96} />
              </Btn>
            ))}
          </View>
        )}
        {can.type !== HUMANOID && <Title style={{ marginTop: 6 }}>Mijn lamp</Title>}
        {can.type !== HUMANOID && (
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <Btn icon={ICONS.lamp} iconSize={40} row size={20} disabled={off} onPress={() => send('ledon')} style={{ flex: 1, height: 100 }}>Lamp aan</Btn>
            <Btn row size={20} disabled={off} onPress={() => send('ledoff')} style={{ flex: 1, height: 100 }}>Lamp uit</Btn>
          </View>
        )}
      </ScrollView>
    </View>
  );
}
