import React, { useState, useEffect } from 'react';
import { View, Text, Pressable, StyleSheet, ScrollView, TextInput, Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import { BLOCK_DEFS, GROUPS, branchesOf, compile, copyProgram, countInstructions, makeBlock, problemWith, walk } from './blocks';
import { cmd, getStatus, uploadProgram } from './api';
import { COLORS, RADIUS } from './theme';

const STORE_KEY = 'kian_saved_programs_v1';

function buzz() { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); }
function party() { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}); }

// ---------- kleine hulpcomponenten ----------

function Stepper({ value, onChange, min = 1, max = 10, step = 1, unit }) {
  return (
    <View style={styles.stepper}>
      <Pressable style={styles.stepBtn} onPress={() => { buzz(); onChange(Math.max(min, value - step)); }}>
        <Text style={styles.stepBtnText}>−</Text>
      </Pressable>
      <Text style={styles.stepValue}>{value} {unit}</Text>
      <Pressable style={styles.stepBtn} onPress={() => { buzz(); onChange(Math.min(max, value + step)); }}>
        <Text style={styles.stepBtnText}>+</Text>
      </Pressable>
    </View>
  );
}

// Laat de keuze zien. Tik erop en alle mogelijkheden klappen open.
function Choice({ value, options, color, open, onToggle }) {
  const current = options.find(([v]) => v === value) || options[0];
  return (
    <Pressable style={[styles.choice, { borderColor: color }]} onPress={() => { buzz(); onToggle(); }}>
      <Text style={styles.choiceText}>{current[1]} {open ? '▴' : '▾'}</Text>
    </Pressable>
  );
}

// ---------- het programma als boom renderen ----------

const BRANCH_LABELS = { then: 'DAN:', else: 'ANDERS:' };

function BlockRow({ node, depth, onDelete, onParam }) {
  const def = BLOCK_DEFS[node.type];
  const indent = depth * 22;
  const [openKey, setOpenKey] = useState(null);
  const openField = def.fields.find((f) => f.key === openKey);

  return (
    <View>
      <View style={[styles.block, { marginLeft: indent, borderLeftColor: def.color }]}>
        <Text style={styles.blockText}>{def.emoji} {def.title || def.label}</Text>
        {def.fields.map((f) => (f.options ? (
          <Choice key={f.key} value={node[f.key]} options={f.options} color={def.color} open={openKey === f.key}
            onToggle={() => setOpenKey(openKey === f.key ? null : f.key)} />
        ) : (
          <Stepper key={f.key} value={node[f.key]} min={f.min} max={f.max} step={f.step} unit={f.unit}
            onChange={(v) => onParam(node.id, f.key, v)} />
        )))}
        <DeleteBtn onPress={() => onDelete(node.id)} />
        {openField && (
          <View style={styles.options}>
            {openField.options.map(([v, label]) => (
              <Pressable key={v} style={[styles.option, v === node[openField.key] && { backgroundColor: def.color }]}
                onPress={() => { buzz(); onParam(node.id, openField.key, v); setOpenKey(null); }}>
                <Text style={[styles.optionText, v === node[openField.key] && styles.optionTextOn]}>{label}</Text>
              </Pressable>
            ))}
          </View>
        )}
      </View>
      {(def.branches || []).map((b) => (
        <View key={b}>
          {BRANCH_LABELS[b] && <Text style={[styles.branchLabel, { marginLeft: indent + 12 }]}>{BRANCH_LABELS[b]}</Text>}
          <BlockList list={node[b]} depth={depth + 1} onDelete={onDelete} onParam={onParam} />
        </View>
      ))}
      {def.branches && (
        <Text style={[styles.endLabel, { marginLeft: indent }]}>{def.emoji} einde {node.type === 'repeat' ? 'herhaal' : 'als'}</Text>
      )}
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
    for (const frame of stack) list = frame.node[frame.branch];
    return list;
  }

  function refresh() { setProgram([...program]); }

  function add(type) {
    buzz();
    const block = makeBlock(type);
    currentList().push(block);
    const inside = BLOCK_DEFS[type].branches;
    if (inside) setStack([...stack, { node: block, branch: inside[0] }]);
    refresh();
  }

  function switchToElse() {
    const top = stack[stack.length - 1];
    if (top && top.branch === 'then') {
      setStack([...stack.slice(0, -1), { node: top.node, branch: 'else' }]);
    }
  }

  function closeContainer() { setStack(stack.slice(0, -1)); }

  function removeById(id, list) {
    for (let i = 0; i < list.length; i++) {
      const n = list[i];
      if (n.id === id) { list.splice(i, 1); return true; }
      if (branchesOf(n).some((l) => removeById(id, l))) return true;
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
    walk(program, (n) => { if (n.id === id) n[key] = value; });
    refresh();
  }

  async function send() {
    const bytes = compile(program);
    if (bytes.length === 0) { Alert.alert('Oeps', 'Voeg eerst een paar blokjes toe!'); return; }
    if (bytes.length / 3 > 60) { Alert.alert('Te lang', 'Maximaal 60 blokjes — haal er een paar weg.'); return; }
    try {
      // Alleen bij nieuwe blokjes vragen wat de robot kan, een oudere robot kent die vraag niet.
      const problem = problemWith(program, null) && problemWith(program, await getStatus(ip));
      if (problem) { Alert.alert('Dat gaat nog niet', problem); return; }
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
    setProgram(copyProgram(saved[key]));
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
    : `in ${BLOCK_DEFS[top.node.type].emoji} ${top.branch === 'then' ? 'DAN' : 'ANDERS'}-deel`;

  return (
    <ScrollView contentContainerStyle={styles.wrap}>
      <Text style={styles.title}>🧩 Bouw je programma</Text>

      {/* Palet */}
      {GROUPS.map((group) => (
        <View key={group}>
          <Text style={styles.groupLabel}>{group}</Text>
          <View style={styles.palette}>
            {Object.entries(BLOCK_DEFS).filter(([, def]) => def.group === group).map(([type, def]) => (
              <Pressable key={type} style={[styles.pill, { backgroundColor: def.color }]}
                onPress={() => add(type)}>
                <Text style={styles.pillText}>{def.emoji} {def.label}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      ))}

      {/* Waar ben je aan het bouwen */}
      <Text style={styles.where}>Je bouwt nu: <Text style={styles.whereBold}>{where}</Text></Text>
      <View style={styles.navRow}>
        {top && top.branch === 'then' && (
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
  groupLabel: { textAlign: 'center', color: COLORS.subtext, fontWeight: 'bold', fontSize: 13, marginTop: 8, marginBottom: 4 },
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
  choice: { borderWidth: 2, borderRadius: 17, paddingVertical: 6, paddingHorizontal: 12, backgroundColor: '#fff' },
  choiceText: { fontSize: 14, fontWeight: 'bold', color: COLORS.navy },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, width: '100%', paddingTop: 4 },
  option: { backgroundColor: COLORS.lightgrey, borderRadius: 17, paddingVertical: 8, paddingHorizontal: 12 },
  optionText: { fontSize: 14, fontWeight: '600', color: COLORS.navy },
  optionTextOn: { color: '#fff' },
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
