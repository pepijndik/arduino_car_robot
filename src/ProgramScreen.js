import React, { useState, useEffect } from 'react';
import { View, Text, Pressable, StyleSheet, ScrollView, TextInput, Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import { BLOCK_DEFS, makeBlock, compile, countInstructions } from './blocks';
import { cmd, uploadProgram } from './api';
import { COLORS, RADIUS } from './theme';

const STORE_KEY = 'kian_saved_programs_v1';

function buzz() { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); }
function party() { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}); }

// ---------- kleine hulpcomponenten ----------

function Stepper({ value, onChange, min = 1, max = 10, unit }) {
  return (
    <View style={styles.stepper}>
      <Pressable style={styles.stepBtn} onPress={() => { buzz(); onChange(Math.max(min, value - 1)); }}>
        <Text style={styles.stepBtnText}>−</Text>
      </Pressable>
      <Text style={styles.stepValue}>{value} {unit}</Text>
      <Pressable style={styles.stepBtn} onPress={() => { buzz(); onChange(Math.min(max, value + 1)); }}>
        <Text style={styles.stepBtnText}>+</Text>
      </Pressable>
    </View>
  );
}

// ---------- het programma als boom renderen ----------

function BlockRow({ node, depth, onDelete, onParam }) {
  const def = BLOCK_DEFS[node.type];
  const indent = depth * 22;

  if (node.type === 'repeat') {
    return (
      <View>
        <View style={[styles.block, { marginLeft: indent, borderLeftColor: COLORS.green }]}>
          <Text style={styles.blockText}>🔁 Herhaal</Text>
          <Stepper value={node.count} min={1} max={10} unit="x"
            onChange={(v) => onParam(node.id, 'count', v)} />
          <DeleteBtn onPress={() => onDelete(node.id)} />
        </View>
        <BlockList list={node.children} depth={depth + 1} onDelete={onDelete} onParam={onParam} />
        <Text style={[styles.endLabel, { marginLeft: indent }]}>🔁 einde herhaal</Text>
      </View>
    );
  }

  if (node.type === 'if') {
    return (
      <View>
        <View style={[styles.block, { marginLeft: indent, borderLeftColor: COLORS.purple }]}>
          <Text style={styles.blockText}>❓ ALS obstakel binnen</Text>
          <Stepper value={node.threshold} min={5} max={100} unit="cm"
            onChange={(v) => onParam(node.id, 'threshold', v)} />
          <DeleteBtn onPress={() => onDelete(node.id)} />
        </View>
        <Text style={[styles.branchLabel, { marginLeft: indent + 12 }]}>DAN:</Text>
        <BlockList list={node.then} depth={depth + 1} onDelete={onDelete} onParam={onParam} />
        <Text style={[styles.branchLabel, { marginLeft: indent + 12 }]}>ANDERS:</Text>
        <BlockList list={node.else} depth={depth + 1} onDelete={onDelete} onParam={onParam} />
        <Text style={[styles.endLabel, { marginLeft: indent }]}>❓ einde als</Text>
      </View>
    );
  }

  return (
    <View style={[styles.block, { marginLeft: indent, borderLeftColor: def.color }]}>
      <Text style={styles.blockText}>{def.emoji} {def.label}</Text>
      <Stepper value={node.dur} min={1} max={10} unit="sec"
        onChange={(v) => onParam(node.id, 'dur', v)} />
      <DeleteBtn onPress={() => onDelete(node.id)} />
    </View>
  );
}

function DeleteBtn({ onPress }) {
  return (
    <Pressable style={styles.delBtn} onPress={() => { buzz(); onPress(); }}>
      <Text style={styles.delBtnText}>✕</Text>
    </Pressable>
  );
}

function BlockList({ list, depth, onDelete, onParam }) {
  return (
    <View>
      {list.map((n) => (
        <BlockRow key={n.id} node={n} depth={depth} onDelete={onDelete} onParam={onParam} />
      ))}
    </View>
  );
}

// ---------- hoofdscherm ----------

export default function ProgramScreen({ ip }) {
  const [program, setProgram] = useState([]);
  // pad naar de lijst waarin nieuwe blokjes komen: array van {node, branch}
  const [stack, setStack] = useState([]);
  const [saved, setSaved] = useState({});
  const [name, setName] = useState('Mijn programma');

  useEffect(() => {
    AsyncStorage.getItem(STORE_KEY).then((raw) => raw && setSaved(JSON.parse(raw)));
  }, []);

  function currentList(root = program) {
    let list = root;
    for (const frame of stack) {
      list = frame.branch === 'then' ? frame.node.then
           : frame.branch === 'else' ? frame.node.else
           : frame.node.children;
    }
    return list;
  }

  function refresh() { setProgram([...program]); }

  function add(type) {
    buzz();
    const block = makeBlock(type);
    currentList().push(block);
    if (type === 'repeat') setStack([...stack, { node: block, branch: 'children' }]);
    else if (type === 'if') setStack([...stack, { node: block, branch: 'then' }]);
    else refresh();
    if (type === 'repeat' || type === 'if') refresh();
  }

  function switchToElse() {
    const top = stack[stack.length - 1];
    if (top && top.node.type === 'if' && top.branch === 'then') {
      setStack([...stack.slice(0, -1), { node: top.node, branch: 'else' }]);
    }
  }

  function closeContainer() { setStack(stack.slice(0, -1)); }

  function removeById(id, list) {
    for (let i = 0; i < list.length; i++) {
      const n = list[i];
      if (n.id === id) { list.splice(i, 1); return true; }
      if (n.type === 'repeat' && removeById(id, n.children)) return true;
      if (n.type === 'if' && (removeById(id, n.then) || removeById(id, n.else))) return true;
    }
    return false;
  }

  function onDelete(id) {
    // als een open container verwijderd wordt, stack resetten voor de zekerheid
    removeById(id, program);
    setStack([]);
    refresh();
  }

  function onParam(id, key, value) {
    (function walk(list) {
      for (const n of list) {
        if (n.id === id) { n[key] = value; return true; }
        if (n.type === 'repeat' && walk(n.children)) return true;
        if (n.type === 'if' && (walk(n.then) || walk(n.else))) return true;
      }
      return false;
    })(program);
    refresh();
  }

  async function send() {
    const bytes = compile(program);
    if (bytes.length === 0) { Alert.alert('Oeps', 'Voeg eerst een paar blokjes toe!'); return; }
    if (bytes.length / 3 > 60) { Alert.alert('Te lang', 'Maximaal 60 blokjes — haal er een paar weg.'); return; }
    try {
      await uploadProgram(ip, bytes);
      party();
      Alert.alert('🚀 Gelukt!', 'Je programma zit nu IN de robot en start meteen!');
    } catch (e) {
      Alert.alert('Niet gelukt', 'Kon het programma niet versturen. Is je tablet met het robot-wifi verbonden?');
    }
  }

  async function saveLocal() {
    const next = { ...saved, [name.trim() || 'Zonder naam']: program };
    setSaved(next);
    await AsyncStorage.setItem(STORE_KEY, JSON.stringify(next));
    party();
  }

  function loadLocal(key) {
    buzz();
    setProgram(JSON.parse(JSON.stringify(saved[key])));
    setStack([]);
    setName(key);
  }

  async function deleteLocal(key) {
    const next = { ...saved };
    delete next[key];
    setSaved(next);
    await AsyncStorage.setItem(STORE_KEY, JSON.stringify(next));
  }

  const top = stack[stack.length - 1];
  const where = !top ? 'Hoofdprogramma'
    : top.node.type === 'repeat' ? 'in 🔁 Herhaal'
    : top.branch === 'then' ? 'in ❓ DAN-deel' : 'in ❓ ANDERS-deel';

  return (
    <ScrollView contentContainerStyle={styles.wrap}>
      <Text style={styles.title}>🧩 Bouw je programma</Text>

      {/* Palet */}
      <View style={styles.palette}>
        {Object.entries(BLOCK_DEFS).map(([type, def]) => (
          <Pressable key={type} style={[styles.pill, { backgroundColor: def.color }]}
            onPress={() => add(type)}>
            <Text style={styles.pillText}>{def.emoji} {def.label}</Text>
          </Pressable>
        ))}
      </View>

      {/* Waar ben je aan het bouwen */}
      <Text style={styles.where}>Je bouwt nu: <Text style={styles.whereBold}>{where}</Text></Text>
      <View style={styles.navRow}>
        {top && top.node.type === 'if' && top.branch === 'then' && (
          <Pressable style={[styles.pill, { backgroundColor: COLORS.orange }]} onPress={switchToElse}>
            <Text style={styles.pillText}>⇄ Naar ANDERS</Text>
          </Pressable>
        )}
        {top && (
          <Pressable style={[styles.pill, { backgroundColor: COLORS.grey }]} onPress={closeContainer}>
            <Text style={styles.pillText}>◀ Klaar, ga terug</Text>
          </Pressable>
        )}
      </View>

      {/* Programma */}
      <View style={styles.progBox}>
        {program.length === 0
          ? <Text style={styles.empty}>Nog leeg... tik hierboven een blokje aan! 🎈</Text>
          : <BlockList list={program} depth={0} onDelete={onDelete} onParam={onParam} />}
      </View>
      <Text style={styles.counter}>📏 {countInstructions(program)} van 60 blokjes gebruikt</Text>

      {/* Acties */}
      <View style={styles.actionRow}>
        <Pressable style={[styles.actionBtn, { backgroundColor: COLORS.green }]} onPress={send}>
          <Text style={styles.actionText}>🚀 Naar robot & start!</Text>
        </Pressable>
        <Pressable style={[styles.actionBtn, { backgroundColor: COLORS.blue }]}
          onPress={() => { buzz(); cmd(ip, 'runsaved'); }}>
          <Text style={styles.actionText}>▶️ Speel robot-geheugen af</Text>
        </Pressable>
        <Pressable style={[styles.actionBtn, { backgroundColor: COLORS.red }]}
          onPress={() => { buzz(); cmd(ip, 'model1'); }}>
          <Text style={styles.actionText}>⏹ Stop programma</Text>
        </Pressable>
      </View>

      {/* Opslaan op de tablet */}
      <Text style={styles.title}>💾 Mijn verzameling</Text>
      <View style={styles.saveRow}>
        <TextInput style={styles.nameInput} value={name} onChangeText={setName}
          placeholder="Naam van je programma" />
        <Pressable style={[styles.actionBtn, { backgroundColor: COLORS.purple }]} onPress={saveLocal}>
          <Text style={styles.actionText}>💾 Bewaar</Text>
        </Pressable>
      </View>
      {Object.keys(saved).length === 0 && (
        <Text style={styles.empty}>Nog geen opgeslagen programma's.</Text>
      )}
      {Object.keys(saved).map((key) => (
        <View key={key} style={styles.savedRow}>
          <Text style={styles.savedName}>📦 {key}</Text>
          <Pressable style={[styles.miniBtn, { backgroundColor: COLORS.blue }]} onPress={() => loadLocal(key)}>
            <Text style={styles.miniBtnText}>Laad</Text>
          </Pressable>
          <Pressable style={[styles.miniBtn, { backgroundColor: COLORS.red }]} onPress={() => deleteLocal(key)}>
            <Text style={styles.miniBtnText}>✕</Text>
          </Pressable>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: 14, paddingBottom: 60 },
  title: { fontSize: 20, fontWeight: 'bold', color: COLORS.navy, textAlign: 'center', marginVertical: 10 },
  palette: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' },
  pill: { borderRadius: 22, paddingVertical: 10, paddingHorizontal: 14 },
  pillText: { color: '#fff', fontWeight: 'bold', fontSize: 14 },
  where: { textAlign: 'center', marginTop: 10, color: COLORS.subtext },
  whereBold: { fontWeight: 'bold', color: COLORS.purple },
  navRow: { flexDirection: 'row', gap: 8, justifyContent: 'center', marginVertical: 6 },
  progBox: { backgroundColor: '#f7f9fb', borderWidth: 2, borderStyle: 'dashed', borderColor: '#cdd9e5',
    borderRadius: RADIUS, padding: 10, minHeight: 110, marginTop: 6 },
  empty: { textAlign: 'center', color: '#9ab', padding: 14, fontSize: 15 },
  block: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderLeftWidth: 6,
    borderRadius: 10, padding: 8, marginVertical: 3, gap: 8, flexWrap: 'wrap' },
  blockText: { fontSize: 15, fontWeight: '600', color: COLORS.text },
  branchLabel: { fontSize: 12, fontWeight: 'bold', color: COLORS.purple, marginTop: 2 },
  endLabel: { fontSize: 11, color: '#9ab', marginBottom: 4 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  stepBtn: { backgroundColor: COLORS.lightgrey, width: 34, height: 34, borderRadius: 17,
    alignItems: 'center', justifyContent: 'center' },
  stepBtnText: { fontSize: 20, fontWeight: 'bold', color: COLORS.navy },
  stepValue: { fontSize: 14, fontWeight: 'bold', color: COLORS.navy, minWidth: 52, textAlign: 'center' },
  delBtn: { marginLeft: 'auto', backgroundColor: COLORS.red, width: 28, height: 28, borderRadius: 14,
    alignItems: 'center', justifyContent: 'center' },
  delBtnText: { color: '#fff', fontWeight: 'bold' },
  counter: { textAlign: 'center', color: COLORS.subtext, marginTop: 6 },
  actionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center', marginTop: 10 },
  actionBtn: { borderRadius: RADIUS, paddingVertical: 13, paddingHorizontal: 16 },
  actionText: { color: '#fff', fontWeight: 'bold', fontSize: 15 },
  saveRow: { flexDirection: 'row', gap: 8, justifyContent: 'center', alignItems: 'center' },
  nameInput: { backgroundColor: '#fff', borderRadius: 10, borderWidth: 1, borderColor: '#cdd9e5',
    paddingHorizontal: 12, paddingVertical: 10, minWidth: 220, fontSize: 15 },
  savedRow: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#fff',
    borderRadius: 10, padding: 10, marginTop: 6 },
  savedName: { flex: 1, fontSize: 15, fontWeight: '600', color: COLORS.text },
  miniBtn: { borderRadius: 8, paddingVertical: 8, paddingHorizontal: 14 },
  miniBtnText: { color: '#fff', fontWeight: 'bold' },
});
