// The window with programs: examples, what is kept on the tablet, a new one.
import React, { useEffect, useState } from 'react';
import { Alert, ScrollView, TextInput, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { BLOCK_DEFS, fromRows, GROUPS } from './blocks';
import { C } from './theme';
import { Btn, Icon, ICONS, Title, Txt } from './ui';

const STORE_KEY = 'kian_saved_programs_v1';      // { name: program }, the same as in version 1

export const EXAMPLES = [
  { name: 'Bal pakken', program: [
    { type: 'ifsee', what: 25, then: [{ type: 'take', what: 10 }, { type: 'face', what: 1 }], else: [{ type: 'face', what: 2 }] }, { type: 'move', what: 0 }] },
  { name: 'Dansfeest', program: [
    { type: 'face', what: 1 }, { type: 'repeat', count: 3, children: [{ type: 'move', what: 1 }, { type: 'note', what: 5, long: 4 }] }, { type: 'move', what: 2 }] },
  { name: 'Rondje', program: [
    { type: 'repeat', count: 4, children: [{ type: 'if', threshold: 20, then: [{ type: 'right', dur: 1 }], else: [{ type: 'forward', dur: 2 }] }] }] },
];

export default function Programs({ rows, name, robot, onClose, onOpen, onSaved }) {
  const [saved, setSaved] = useState({});
  const [title, setTitle] = useState(EXAMPLES.some((e) => e.name === name) ? '' : name);
  useEffect(() => { AsyncStorage.getItem(STORE_KEY).then((raw) => raw && setSaved(JSON.parse(raw))).catch(() => {}); }, []);

  const names = Object.keys(saved);
  function free() {
    let n = names.length + 1;
    while (saved[`Programma ${n}`]) n++;
    return `Programma ${n}`;
  }
  async function keep(next) {
    await AsyncStorage.setItem(STORE_KEY, JSON.stringify(next));
    setSaved(next);
  }
  async function save() {
    const as = title.trim() || free();
    try { await keep({ ...saved, [as]: fromRows(rows) }); onSaved(as); }
    catch (e) { Alert.alert('Niet gelukt', 'De tablet kon het programma niet bewaren.'); }
  }
  function forget(key) {
    Alert.alert(`${key} weggooien?`, 'Dit programma is dan echt weg.', [
      { text: 'Nee', style: 'cancel' },
      { text: 'Ja, gooi weg', style: 'destructive', onPress: () => { const { [key]: gone, ...rest } = saved; keep(rest).catch(() => {}); } },
    ]);
  }

  return (
    <View style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, zIndex: 10, elevation: 10, backgroundColor: 'rgba(20,33,61,0.6)', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
      <View accessibilityViewIsModal style={{ width: 820, maxHeight: '100%', padding: 28, borderRadius: 40, backgroundColor: C.bg, gap: 18 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Title size={28}>Mijn programma's</Title>
          <Btn label="Sluit" icon={ICONS.close} radius={30} onPress={onClose} style={{ width: 60, height: 60, paddingHorizontal: 0 }} />
        </View>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <TextInput value={title} onChangeText={setTitle} placeholder={`Naam, bijvoorbeeld ${free()}`} placeholderTextColor={C.grey} maxLength={24} allowFontScaling={false} accessibilityLabel="Naam van je programma"
            style={{ flex: 1, height: 64, borderRadius: 22, paddingHorizontal: 20, backgroundColor: C.white, fontSize: 20, fontWeight: '600', color: C.ink }} />
          <Btn row on color={C.green} icon={ICONS.save} size={20} radius={22} disabled={!rows.length} onPress={save} style={{ height: 64, paddingHorizontal: 24 }}>Bewaar</Btn>
        </View>
        <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16 }}>
          <Tile title="Nieuw" icon={ICONS.plus} color={C.blue} onPress={() => onOpen([], 'Nieuw programma')} />
          {names.map((n) => <Tile key={`s${n}`} title={n} {...picture(saved[n])} onPress={() => onOpen(saved[n], n)} onDelete={() => forget(n)} />)}
          {EXAMPLES.map((e) => <Tile key={`e${e.name}`} title={e.name} {...picture(e.program)} note="voorbeeld" onPress={() => onOpen(e.program, e.name)} />)}
          {!!robot.online && <Tile title="Speel wat in de robot zit" icon={ICONS.robot} color={C.ink} onPress={() => { robot.send('runsaved'); onClose(); }} />}
        </ScrollView>
      </View>
    </View>
  );
}

function picture(program) {
  const def = program[0] && BLOCK_DEFS[program[0].type];
  return def ? { icon: def.icon, color: GROUPS[def.group] } : { icon: ICONS.folder, color: C.blue };
}

function Tile({ title, icon, color, note, onPress, onDelete }) {
  return (
    <View style={{ width: 244 }}>
      <Btn label={title} radius={28} onPress={onPress} style={{ height: 140 }}>
        <Icon d={icon} size={48} color={color} />
        <Txt size={19} numberOfLines={2} style={{ textAlign: 'center' }}>{title}</Txt>
        {note && <Txt size={14} color={C.soft}>{note}</Txt>}
      </Btn>
      {onDelete && <Btn label={`Gooi ${title} weg`} icon={ICONS.bin} iconSize={22} rest={C.bg} fg={C.red} radius={22} onPress={onDelete} style={{ position: 'absolute', right: 8, top: 8, width: 44, height: 44, paddingHorizontal: 0 }} />}
    </View>
  );
}
