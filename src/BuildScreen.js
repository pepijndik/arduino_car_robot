// Building a program: drag blocks from the left into the program, or tap them.
import React, { useEffect, useRef, useState } from 'react';
import { Alert, ScrollView, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { uploadProgram } from './api';
import { BLOCK_DEFS, GROUPS, compile, copyProgram, depths, describe, fits, fromRows, makeBlock, moveBlock, problemWith, span, tooMuch, toRows, valueName } from './blocks';
import Programs, { EXAMPLES } from './Programs';
import { PRETEND, step } from './practice';
import { Face } from './RobotFigure';
import { MOVES, ROBOTS } from './robots';
import { C } from './theme';
import { Btn, buzz, Draggable, Icon, ICONS, Title, Txt } from './ui';

export const newWork = () => ({ rows: toRows(copyProgram(EXAMPLES[0].program)), name: EXAMPLES[0].name, undo: [] });

const PAD = 20, HEAD = 48, RAIL = 20;            // sizes inside the white program area
const heightOf = (r) => (r.part === 'end' ? 26 : r.part === 'else' ? 44 : 58) + 2;
const topOf = (rows, i) => HEAD + rows.slice(0, i).reduce((h, r) => h + heightOf(r), 0);
const corners = { leaf: {}, open: { borderBottomLeftRadius: 0 }, else: { borderTopLeftRadius: 0, borderBottomLeftRadius: 0 }, end: { borderTopLeftRadius: 0 } };
const measure = (ref) => new Promise((done) => { if (ref.current) ref.current.measure((x, y, w, h, px, py) => done({ x: px, y: py, w, h })); });

export default function BuildScreen({ robot, actor, can, scale, low, work, setWork }) {
  const { status } = robot;
  const { rows, name } = work;
  const [group, setGroup] = useState('Rijden');
  const [chosen, setChosen] = useState(null);    // { id, part } of the block with its settings open
  const [drag, setDrag] = useState(null);        // { x, y, at, bin, id or type }
  const [dialog, setDialog] = useState(false);
  const [pretend, setPretend] = useState('face');
  const [practice, setPractice] = useState(null);   // { i, say, face } while playing on the tablet
  const [practising, setPractising] = useState(false);
  const sent = !!work.sent;                         // the robot is playing what is on the screen
  const setSent = (yes) => setWork((w) => ({ ...w, sent: yes }));       // kept when the child looks at another screen
  const [size, setSize] = useState({ h: 0, content: 0 });
  const root = useRef(null), area = useRef(null), side = useRef(null), scroller = useRef(null);
  const places = useRef(null), scrolled = useRef(0), pull = useRef(null), timer = useRef(null);

  const ready = !actor.away && !actor.fallen && robot.known;
  const onRobot = ready && !practising;
  const live = sent && !!status.program;
  const busy = practice !== null || sent;
  const lit = practice ? practice.i : live && status.step >= 0 ? status.step : -1;

  useEffect(() => () => { clearTimeout(timer.current); clearInterval(pull.current); }, []);

  // ---- changing the program ----
  const set = (next, more = {}) => {
    const why = tooMuch(next);
    if (why) { actor.tell(why); setNote(why); return false; }
    setNote('');
    setWork((w) => ({ ...w, rows: next, undo: [...w.undo.slice(-20), w.rows], ...more }));
    return true;
  };
  const [note, setNote] = useState('');
  function insert(type, at) {
    const block = makeBlock(type);
    const what = block.what;                       // a car cannot wave, start with what it can
    if (type === 'move' && !ROBOTS[can.type].moves.includes(what)) block.what = ROBOTS[can.type].moves[0];
    const piece = toRows([block]);
    if (set([...rows.slice(0, at), ...piece, ...rows.slice(at)])) setChosen({ id: block.id, part: piece[0].part });
  }
  function afterChosen() {
    const i = chosen ? rows.findIndex((r) => r.id === chosen.id && r.part === chosen.part) : -1;
    return i < 0 ? rows.length : i + 1;
  }
  function remove(id) {
    const [a, b] = span(rows, id);
    set([...rows.slice(0, a), ...rows.slice(b)]);
    setChosen(null);
  }
  const change = (id, key, v) => set(rows.map((r) => (r.id === id && key in r ? { ...r, [key]: v } : r)));

  // ---- dragging ----
  // The finger comes in page coordinates, the screen is drawn at another scale.
  function where(x, y) {
    const { origin, work: w, left } = places.current;
    let at = null;
    const wy = (y - w.y) / scale;
    if (x > w.x && x < w.x + size.w * scale && wy > -20 && wy < size.h + 20) {
      const line = wy + scrolled.current - PAD;
      at = rows.filter((r, i) => line > topOf(rows, i) + heightOf(r) / 2).length;
    }
    return { x: (x - origin.x) / scale - 30, y: (y - origin.y) / scale - 30, at, bin: x < left.x + 256 * scale, wy };
  }
  const latest = useRef({});
  latest.current = { where, size };
  async function onDrag(what, x, y) {
    if (busy) return;
    if (!places.current) {
      places.current = 'soon';
      const [origin, w, left] = await Promise.all([measure(root), measure(area), measure(side)]);
      if (places.current !== 'soon') return;                 // already let go
      places.current = { origin, work: w, left };
      setChosen(null);
    }
    if (places.current === 'soon') return;
    const spot = where(x, y);
    setDrag({ ...what, ...spot });
    // Near the top or bottom edge the program rolls along.
    clearInterval(pull.current);
    const way = spot.at === null ? 0 : spot.wy < 50 ? -1 : spot.wy > size.h - 50 ? 1 : 0;
    if (way) pull.current = setInterval(() => {
      const most = Math.max(0, latest.current.size.content - latest.current.size.h);
      const to = Math.max(0, Math.min(most, scrolled.current + way * 8));
      if (to === scrolled.current) return;
      scrolled.current = to;
      scroller.current.scrollTo({ y: to, animated: false });
      setDrag({ ...what, ...latest.current.where(x, y) });
    }, 30);
  }
  function onDrop(what, x, y) {
    clearInterval(pull.current);
    const known = places.current && places.current !== 'soon';
    const spot = known && x !== null ? where(x, y) : null;
    places.current = null;
    setDrag(null);
    if (!spot || busy) return;
    buzz();
    if (what.type) { if (spot.at !== null) insert(what.type, spot.at); return; }
    if (spot.bin) { remove(what.id); return; }
    const moved = spot.at !== null && moveBlock(rows, what.id, spot.at);
    if (moved) set(moved);
  }

  // Keep the lit or chosen block in view.
  const focus = lit >= 0 ? lit : chosen ? rows.findIndex((r) => r.id === chosen.id && r.part === chosen.part) : -1;
  useEffect(() => {
    if (focus < 0 || !size.h || !rows[focus]) return;
    const top = PAD + topOf(rows, focus), bottom = top + heightOf(rows[focus]);
    let to = scrolled.current;
    if (top < to + 10) to = top - 30; else if (bottom > to + size.h - 10) to = bottom - size.h + 30; else return;
    scroller.current.scrollTo({ y: Math.max(0, to), animated: true });
  }, [focus, size.h, rows.length]);

  // ---- playing ----
  function playHere() {
    const loops = [];
    let since = Date.now(), before = -1;
    const next = (i, face) => {
      if (i >= rows.length) {
        setPractice({ i: -1, say: 'Klaar!', face });
        timer.current = setTimeout(() => setPractice(null), 1500);
        return;
      }
      if (i !== before) { since = Date.now(); before = i; }
      const s = step(rows, i, loops, watched.current, Date.now() - since);
      const now = s.face === undefined ? face : s.face;
      setPractice({ i, face: now, say: s.move === undefined ? s.say : MOVES[s.move].say });
      timer.current = setTimeout(() => next(s.next, now), s.ms);
    };
    next(0, 0);
  }
  const watched = useRef(pretend);
  watched.current = pretend;

  async function play() {
    if (busy) { actor.halt(); return; }
    setChosen(null);
    setNote('');
    if (!onRobot) { playHere(); return; }
    const program = fromRows(rows);
    const problem = problemWith(program, status);
    if (problem) { Alert.alert('Dat gaat nog niet', problem); return; }
    setSent(true);
    try {
      await uploadProgram(robot.ip, compile(program));
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      if (robot.old) { setSent(false); setNote('Het programma zit in de robot!'); }   // that one never tells when it is done
    } catch (e) {
      setSent(false);
      Alert.alert('Niet gelukt', 'Het programma kwam niet aan bij de robot. Probeer het nog een keer.');
    }
  }
  // Done when the robot says so. Right after sending it may not have begun yet.
  const began = useRef(false);
  useEffect(() => {
    if (!sent) { began.current = false; return undefined; }
    if (status.program) { began.current = true; return undefined; }
    if (began.current || !ready) { setSent(false); if (ready) setNote('Klaar!'); return undefined; }
    const t = setTimeout(() => { setSent(false); setNote('Klaar!'); }, 2000);
    return () => clearTimeout(t);
  }, [sent, !!status.program, ready]);
  const halts = useRef(actor.halts);
  useEffect(() => {
    if (halts.current === actor.halts) return;
    halts.current = actor.halts;
    clearTimeout(timer.current);
    setPractice(null);
    setSent(false);
    setNote('');
  }, [actor.halts]);

  // ---- drawing ----
  const groups = Object.keys(GROUPS).filter((g) => Object.values(BLOCK_DEFS).some((d) => d.group === g && fits(d, can)));
  const shown = groups.includes(group) ? group : groups[0];
  const deep = depths(rows);
  const open = chosen && !busy && rows.find((r) => r.id === chosen.id && r.part !== 'else' && r.part !== 'end');
  const [from, to] = drag && drag.id ? span(rows, drag.id) : [-1, -1];
  const what = lit >= 0 && rows[lit] && rows[lit].part !== 'else' && rows[lit].part !== 'end' ? describe(rows[lit]) : 'Bezig...';
  const say = practice ? practice.say || 'Bezig...' : sent ? (live ? what : 'Ik stuur het op...') : note || (onRobot ? actor.say : 'We oefenen op de tablet.');
  const ghost = drag && BLOCK_DEFS[drag.type || rows.find((r) => r.id === drag.id).type];
  const full = `${rows.length} van 60 regels`;

  return (
    <View ref={root} collapsable={false} style={{ flex: 1, padding: 20, gap: 16, flexDirection: 'row' }}>
      <View ref={side} collapsable={false} style={{ width: 256, borderRadius: 30, backgroundColor: C.white, padding: 14 }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
          {groups.map((g) => (
            <Btn key={g} size={16} radius={18} rest={C.bg} color={GROUPS[g]} on={g === shown} onPress={() => setGroup(g)} style={{ width: 110, height: low ? 48 : 60, paddingHorizontal: 4 }}>
              {g === 'Rijden' ? ROBOTS[can.type].go : g}
            </Btn>
          ))}
        </View>
        <ScrollView scrollEnabled={!drag} contentContainerStyle={{ gap: low ? 6 : 10 }}>
          {Object.entries(BLOCK_DEFS).filter(([, d]) => d.group === shown && fits(d, can)).map(([type, d]) => (
            <Draggable key={type} label={`Blokje ${d.label}`} onTap={() => { if (!busy) insert(type, afterChosen()); }}
              onDrag={(x, y) => onDrag({ type }, x, y)} onDrop={(x, y) => onDrop({ type }, x, y)}
              style={{ minHeight: low ? 50 : 68, paddingVertical: 8, paddingHorizontal: 16, borderRadius: 18, flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: GROUPS[d.group], opacity: busy ? 0.4 : 1 }}>
              <Icon d={d.icon} size={34} color={C.white} />
              <Txt color={C.white} style={{ flexShrink: 1 }}>{d.label}</Txt>
            </Draggable>
          ))}
        </ScrollView>
        {drag && drag.id && (
          <View style={{ paddingVertical: 24, paddingHorizontal: 12, borderRadius: 18, backgroundColor: C.red, borderWidth: 5, borderColor: drag.bin ? C.ink : C.red }}>
            <Txt color={C.white} style={{ textAlign: 'center' }}>Laat hier los om weg te gooien</Txt>
          </View>
        )}
      </View>

      <View style={{ flex: 1, gap: 12 }}>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Btn label={`Mijn programma's. Nu open: ${name}`} radius={20} onPress={() => { if (busy) actor.halt(); setDialog(true); }}
            style={{ flex: 1, height: 60, flexDirection: 'row', justifyContent: 'flex-start', paddingHorizontal: 20, gap: 12 }}>
            <Icon d={ICONS.folder} color={C.blue} width={2.2} />
            <Txt size={20} bold numberOfLines={1} style={{ flex: 1 }}>{name}</Txt>
            {rows.length > 45 && <Txt size={15} color={C.soft}>{full}</Txt>}
          </Btn>
          <Btn label="Maak ongedaan" icon={ICONS.undo} iconSize={30} radius={20} disabled={!work.undo.length || busy} style={{ width: 60, height: 60, paddingHorizontal: 0 }}
            onPress={() => { setChosen(null); setWork((w) => ({ ...w, rows: w.undo[w.undo.length - 1], undo: w.undo.slice(0, -1) })); }} />
        </View>

        <View ref={area} collapsable={false} style={{ flex: 1, borderRadius: 30, backgroundColor: C.white, overflow: 'hidden' }}
          onLayout={({ nativeEvent: { layout } }) => setSize((s) => ({ ...s, w: layout.width, h: layout.height }))}>
          <ScrollView ref={scroller} scrollEnabled={!drag} scrollEventThrottle={16} onScroll={(e) => { scrolled.current = e.nativeEvent.contentOffset.y; }}
            onContentSizeChange={(w, h) => setSize((s) => ({ ...s, content: h }))} contentContainerStyle={{ padding: PAD, alignItems: 'flex-start' }}>
            <View style={{ height: HEAD, justifyContent: 'center', paddingHorizontal: 22, borderTopLeftRadius: 24, borderTopRightRadius: 24, borderBottomLeftRadius: 6, borderBottomRightRadius: 6, backgroundColor: C.ink }}>
              <Txt color={C.white}>Start</Txt>
            </View>
            {rows.map((r, i) => (
              <Row key={r.id + r.part} row={r} rails={railsAt(rows, i)} faded={i >= from && i < to} lit={lit === i} chosen={!!chosen && chosen.id === r.id && chosen.part === r.part}
                marker={drag && drag.at === i ? (deep[i] + (r.part === 'else' || r.part === 'end' ? 1 : 0)) * RAIL : null}
                onTap={() => { if (!busy) setChosen(chosen && chosen.id === r.id && chosen.part === r.part ? null : { id: r.id, part: r.part }); }}
                onDrag={(x, y) => onDrag({ id: r.id }, x, y)} onDrop={(x, y) => onDrop({ id: r.id }, x, y)} />
            ))}
            {drag && drag.at === rows.length && <View style={{ width: 250, height: 9, marginTop: 2, borderRadius: 5, backgroundColor: C.orange }} />}
            {!rows.length && !drag && <Txt size={20} style={{ marginTop: 20 }}>Sleep een blokje hierheen, of tik erop.</Txt>}
          </ScrollView>
        </View>

        {open && <Settings row={open} can={can} low={low} onChange={(key, v) => change(open.id, key, v)} onDelete={() => remove(open.id)} />}
      </View>

      <View style={{ width: 232, gap: 14 }}>
        {!low && (
          <View style={{ borderRadius: 30, backgroundColor: C.screen, paddingVertical: 18, alignItems: 'center' }}>
            <Face emotion={practice ? practice.face : onRobot ? actor.emotion : 0} look={onRobot && !practice ? actor.look : 0} width={196} />
          </View>
        )}
        <View accessibilityLiveRegion="polite" style={{ minHeight: 58, paddingVertical: 12, paddingHorizontal: 16, borderRadius: 22, backgroundColor: C.white, justifyContent: 'center' }}>
          <Txt style={{ textAlign: 'center' }}>{say}</Txt>
        </View>
        <Btn on color={busy ? C.red : C.green} radius={34} disabled={!rows.length} onPress={play} style={{ height: low ? 100 : 128 }}>
          <Icon d={busy ? ICONS.stop : ICONS.play} size={48} color={C.white} filled />
          <Txt size={24} bold color={C.white}>{busy ? 'Stop' : 'Speel af'}</Txt>
        </Btn>
        <View style={{ flex: 1, padding: 16, borderRadius: 30, backgroundColor: C.white, gap: 9 }}>
          {ready && (
            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 6 }}>
              <Btn size={16} radius={18} rest={C.bg} on={!practising} disabled={busy} onPress={() => setPractising(false)} style={{ flex: 1, height: 48, paddingHorizontal: 0 }}>Robot</Btn>
              <Btn size={16} radius={18} rest={C.bg} on={practising} disabled={busy} onPress={() => setPractising(true)} style={{ flex: 1, height: 48, paddingHorizontal: 0 }}>Oefenen</Btn>
            </View>
          )}
          {!onRobot && <Txt bold>Doe alsof ik dit zie</Txt>}
          {!onRobot && PRETEND.filter((p) => can.camera && !robot.old ? true : p.what === undefined).map((p) => (
            <Btn key={p.key} size={17} radius={18} rest={C.bg} on={pretend === p.key} onPress={() => setPretend(p.key)} style={{ flex: 1, maxHeight: 58, minHeight: low ? 34 : 46 }}>{p.name}</Btn>
          ))}
          {onRobot && <Txt size={17} color={C.soft} style={{ lineHeight: 24 }}>Speel af: de echte robot doet het. Zet hem eerst op de grond.</Txt>}
        </View>
      </View>

      {drag && (
        <View pointerEvents="none" style={{ position: 'absolute', zIndex: 9, elevation: 9, left: drag.x, top: drag.y, height: 60, paddingHorizontal: 20, borderRadius: 18, justifyContent: 'center', backgroundColor: GROUPS[ghost.group], transform: [{ rotate: '-3deg' }] }}>
          <Txt color={C.white}>{ghost.label}</Txt>
        </View>
      )}
      {dialog && (
        <Programs rows={rows} name={name} robot={robot} onClose={() => setDialog(false)}
          onOpen={(program, title) => { setChosen(null); setNote(''); setDialog(false); set(toRows(copyProgram(program)), { name: title }); }}
          onSaved={(title) => { setWork((w) => ({ ...w, name: title })); setDialog(false); setNote('Bewaard!'); }} />
      )}
    </View>
  );
}

// The colours of the blocks around row i, from outside in.
function railsAt(rows, i) {
  const rails = [];
  rows.slice(0, i).forEach((r) => {
    if (r.part === 'open') rails.push(GROUPS[BLOCK_DEFS[r.type].group]);
    if (r.part === 'end') rails.pop();
  });
  if (rows[i].part === 'else' || rows[i].part === 'end') rails.pop();
  return rails;
}

function Row({ row, rails, marker, faded, lit, chosen, onTap, onDrag, onDrop }) {
  const def = BLOCK_DEFS[row.type], own = row.part === 'leaf' || row.part === 'open';
  const name = own ? def.label : row.part === 'else' ? 'Anders' : '';
  return (
    <View style={{ height: heightOf(row), flexDirection: 'row', opacity: faded ? 0.35 : 1 }}>
      {rails.map((color, i) => <View key={i} style={{ width: RAIL, backgroundColor: color }} />)}
      <Draggable label={own ? describe(row) : name || `Einde van ${def.label}`} selected={chosen} onTap={onTap} onDrag={onDrag} onDrop={onDrop}
        style={[{ height: heightOf(row) - 2, marginTop: 2, minWidth: row.part === 'leaf' ? 0 : 230, paddingLeft: 12, paddingRight: 16, borderRadius: 18, flexDirection: 'row', alignItems: 'center', gap: 10,
          backgroundColor: GROUPS[def.group] }, corners[row.part], (lit || chosen) && { borderWidth: 5, borderColor: lit ? C.orange : C.ink, paddingLeft: 7, paddingRight: 11 }]}>
        {own && <Icon d={def.icon} color={C.white} />}
        {!!name && <Txt color={C.white} numberOfLines={1}>{name}</Txt>}
        {own && def.fields.map((f) => (
          <View key={f.key} style={{ paddingVertical: 5, paddingHorizontal: 12, borderRadius: 16, backgroundColor: C.white }}><Txt size={16} numberOfLines={1}>{valueName(f, row[f.key])}</Txt></View>
        ))}
      </Draggable>
      {marker !== null && <View pointerEvents="none" style={{ position: 'absolute', zIndex: 2, top: -4, left: marker, width: 250, height: 9, borderRadius: 5, backgroundColor: C.orange }} />}
    </View>
  );
}

function Settings({ row, can, low, onChange, onDelete }) {
  const def = BLOCK_DEFS[row.type], color = GROUPS[def.group];
  return (
    <View style={{ maxHeight: low ? 210 : 330, paddingVertical: 14, paddingHorizontal: 16, borderRadius: 30, backgroundColor: C.white, flexDirection: 'row', gap: 14, alignItems: 'flex-end' }}>
      <ScrollView style={{ flex: 1, alignSelf: 'stretch' }} contentContainerStyle={{ gap: 10 }}>
        {def.fields.map((f) => (f.step ? (
          <View key={f.key} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Title size={18} style={{ width: 90 }}>{f.name}</Title>
            <Btn on color={color} size={26} label={`${f.name} lager`} disabled={row[f.key] <= f.min} onPress={() => onChange(f.key, Math.max(f.min, row[f.key] - f.step))} style={{ width: 60, height: 48 }}>−</Btn>
            <Txt size={20} bold style={{ width: 64, textAlign: 'center' }}>{valueName(f, row[f.key])}</Txt>
            <Btn on color={color} size={26} label={`${f.name} hoger`} disabled={row[f.key] >= f.max} onPress={() => onChange(f.key, Math.min(f.max, row[f.key] + f.step))} style={{ width: 60, height: 48 }}>+</Btn>
          </View>
        ) : (
          <View key={f.key} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {valuesOf(f, row, can).map((v) => (
              <Btn key={v} size={16} radius={22} rest={C.bg} color={color} on={row[f.key] === v} onPress={() => onChange(f.key, v)} style={{ minWidth: 48, height: 44, paddingHorizontal: 12 }}>{valueName(f, v)}</Btn>
            ))}
          </View>
        )))}
      </ScrollView>
      <Btn on color={C.red} label="Gooi dit blokje weg" icon={ICONS.bin} radius={28} onPress={onDelete} style={{ width: 56, height: 56, paddingHorizontal: 0 }} />
    </View>
  );
}

// An older program can hold a value that has no button, so give it one.
function valuesOf(f, row, can) {
  if (f.options) return f.options.map(([v]) => v).filter((v) => row.type !== 'move' || v === row.what || ROBOTS[can.type].moves.includes(v));
  return [...new Set([...f.choices, row[f.key]])].sort((a, b) => a - b);
}
