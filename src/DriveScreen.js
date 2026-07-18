import React, { useState, useEffect, useRef } from 'react';
import { View, Text, Pressable, StyleSheet, ScrollView, Image } from 'react-native';
import { WebView } from 'react-native-webview';
import * as Haptics from 'expo-haptics';
import { cmd, streamUrl } from './api';
import { COLORS, RADIUS } from './theme';

function buzz() {
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
}

// Hold-to-drive button: sends the command on press, 'stop' on release.
function HoldButton({ ip, path, children, style }) {
  return (
    <Pressable
      style={({ pressed }) => [styles.holdBtn, style, pressed && styles.pressed]}
      onPressIn={() => { buzz(); cmd(ip, path); }}
      onPressOut={() => cmd(ip, 'stop')}
    >
      <Text style={styles.holdBtnText}>{children}</Text>
    </Pressable>
  );
}

function ModeCard({ ip, path, color, emoji, title, desc, active, onSelect }) {
  return (
    <Pressable
      style={[styles.modeCard, { backgroundColor: color }, active && styles.modeActive]}
      onPress={() => { buzz(); cmd(ip, path); onSelect(); }}
    >
      <Text style={styles.modeEmoji}>{emoji}</Text>
      <Text style={styles.modeTitle}>{title}</Text>
      <Text style={styles.modeDesc}>{desc}</Text>
    </Pressable>
  );
}

// Photo mode: rapidly polls /capture for a new JPEG. More robust than the MJPEG
// stream inside a WebView, and works on every tablet. ~2-3 photos per second.
function SnapshotView({ ip }) {
  const [uri, setUri] = useState(`http://${ip}/capture?t=${Date.now()}`);
  const timerRef = useRef(null);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; clearTimeout(timerRef.current); };
  }, []);

  const nextFrame = () => {
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      if (alive.current) setUri(`http://${ip}/capture?t=${Date.now()}`);
    }, 350);
  };

  return (
    <Image
      source={{ uri, cache: 'reload' }}
      style={styles.snapshot}
      onLoad={nextFrame}
      onError={nextFrame}
    />
  );
}

export default function DriveScreen({ ip }) {
  const [mode, setMode] = useState('model1');
  const [camMode, setCamMode] = useState('stream'); // 'stream' | 'photo'
  const [streamKey, setStreamKey] = useState(0);    // bump to force a fresh stream socket

  const streamHtml = `
    <html><head><meta name="viewport" content="width=device-width, initial-scale=1"></head>
    <body style="margin:0;background:#1f2a44;display:flex;align-items:center;justify-content:center;height:100%;">
      <img src="${streamUrl(ip)}?t=${streamKey}-${Date.now()}" style="width:100%;transform:rotate(180deg);"
           onerror="document.body.innerHTML='<p style=color:white;text-align:center;font-family:sans-serif>Geen beeld... druk op Herlaad</p>'" />
    </body></html>`;

  return (
    <ScrollView contentContainerStyle={styles.wrap}>
      <View style={styles.row}>
        {/* Camera */}
        <View style={styles.cameraBox}>
          {camMode === 'stream' ? (
            <WebView
              key={`stream-${ip}-${streamKey}`}
              source={{ html: streamHtml, baseUrl: `http://${ip}` }}
              originWhitelist={['*']}
              style={styles.webview}
              scrollEnabled={false}
              javaScriptEnabled
              domStorageEnabled={false}
              cacheEnabled={false}
              incognito
              mixedContentMode="always"
              allowsInlineMediaPlayback
              mediaPlaybackRequiresUserAction={false}
              onError={() => setCamMode('photo')}
            />
          ) : (
            <SnapshotView key={`photo-${ip}`} ip={ip} />
          )}
          <View style={styles.cameraBar}>
            <Text style={styles.cameraLabel}>📷 Robot-ogen</Text>
            <Pressable style={styles.camBtn}
              onPress={() => { buzz(); setStreamKey((k) => k + 1); }}>
              <Text style={styles.camBtnText}>🔄 Herlaad</Text>
            </Pressable>
            <Pressable style={styles.camBtn}
              onPress={() => { buzz(); setCamMode(camMode === 'stream' ? 'photo' : 'stream'); setStreamKey((k) => k + 1); }}>
              <Text style={styles.camBtnText}>{camMode === 'stream' ? '📸 Foto-modus' : '🎥 Video-modus'}</Text>
            </Pressable>
          </View>
        </View>

        {/* D-pad */}
        <View style={styles.dpad}>
          <View style={styles.dpadRow}>
            <HoldButton ip={ip} path="leftup">↖️</HoldButton>
            <HoldButton ip={ip} path="go">⬆️</HoldButton>
            <HoldButton ip={ip} path="rightup">↗️</HoldButton>
          </View>
          <View style={styles.dpadRow}>
            <HoldButton ip={ip} path="left">⬅️</HoldButton>
            <HoldButton ip={ip} path="clockwise">🔄</HoldButton>
            <HoldButton ip={ip} path="right">➡️</HoldButton>
          </View>
          <View style={styles.dpadRow}>
            <HoldButton ip={ip} path="leftdown">↙️</HoldButton>
            <HoldButton ip={ip} path="back">⬇️</HoldButton>
            <HoldButton ip={ip} path="rightdown">↘️</HoldButton>
          </View>
          <View style={styles.dpadRow}>
            <HoldButton ip={ip} path="motorleft" style={styles.smallBtn}>📷⬅️</HoldButton>
            <HoldButton ip={ip} path="motorright" style={styles.smallBtn}>📷➡️</HoldButton>
          </View>
        </View>
      </View>

      {/* Super-krachten */}
      <Text style={styles.sectionTitle}>⚡ Super-krachten</Text>
      <View style={styles.modeRow}>
        <ModeCard ip={ip} path="model1" color={COLORS.blue} emoji="🎮" title="Vrij rijden"
          desc="Zelf sturen met de pijlen" active={mode === 'model1'} onSelect={() => setMode('model1')} />
        <ModeCard ip={ip} path="model2" color={COLORS.green} emoji="🛡️" title="Ontwijken"
          desc="Botst nergens tegenaan" active={mode === 'model2'} onSelect={() => setMode('model2')} />
        <ModeCard ip={ip} path="model3" color={COLORS.purple} emoji="👀" title="Volgen"
          desc="Rijdt achter je hand aan" active={mode === 'model3'} onSelect={() => setMode('model3')} />
        <ModeCard ip={ip} path="model4" color={COLORS.orange} emoji="🛣️" title="Lijn volgen"
          desc="Volgt een tape-weg" active={mode === 'model4'} onSelect={() => setMode('model4')} />
      </View>

      {/* Licht + stop */}
      <View style={styles.bottomRow}>
        <Pressable style={[styles.bigBtn, { backgroundColor: COLORS.yellow }]}
          onPress={() => { buzz(); cmd(ip, 'ledon'); }}>
          <Text style={styles.bigBtnTextDark}>💡 Licht aan</Text>
        </Pressable>
        <Pressable style={[styles.bigBtn, styles.stopBtn]}
          onPress={() => { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {}); cmd(ip, 'stop'); cmd(ip, 'model1'); setMode('model1'); }}>
          <Text style={styles.bigBtnText}>🛑 STOP</Text>
        </Pressable>
        <Pressable style={[styles.bigBtn, { backgroundColor: COLORS.yellow }]}
          onPress={() => { buzz(); cmd(ip, 'ledoff'); }}>
          <Text style={styles.bigBtnTextDark}>💡 Licht uit</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: 12, paddingBottom: 40 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'center' },
  cameraBox: { flexGrow: 1, minWidth: 300, maxWidth: 520, backgroundColor: COLORS.navy,
    borderRadius: RADIUS, overflow: 'hidden' },
  webview: { height: 240, backgroundColor: COLORS.navy },
  snapshot: { height: 240, width: '100%', backgroundColor: COLORS.navy, resizeMode: 'contain',
    transform: [{ rotate: '180deg' }] },
  cameraBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 8, paddingVertical: 5, gap: 6 },
  cameraLabel: { color: '#fff', fontWeight: 'bold' },
  camBtn: { backgroundColor: '#ffffff26', borderRadius: 8, paddingVertical: 5, paddingHorizontal: 10 },
  camBtnText: { color: '#fff', fontWeight: 'bold', fontSize: 12.5 },
  dpad: { alignItems: 'center', justifyContent: 'center', gap: 8 },
  dpadRow: { flexDirection: 'row', gap: 8 },
  holdBtn: { backgroundColor: COLORS.blue, width: 76, height: 64, borderRadius: RADIUS,
    alignItems: 'center', justifyContent: 'center', elevation: 3,
    shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 3, shadowOffset: { width: 0, height: 2 } },
  smallBtn: { width: 118, height: 48, backgroundColor: COLORS.purple },
  pressed: { transform: [{ scale: 0.93 }], opacity: 0.85 },
  holdBtnText: { fontSize: 26, color: '#fff' },
  sectionTitle: { fontSize: 20, fontWeight: 'bold', color: COLORS.navy, marginTop: 18, marginBottom: 8,
    textAlign: 'center' },
  modeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'center' },
  modeCard: { width: 160, borderRadius: RADIUS, padding: 12, alignItems: 'center' },
  modeActive: { borderWidth: 4, borderColor: COLORS.navy },
  modeEmoji: { fontSize: 30 },
  modeTitle: { color: '#fff', fontWeight: 'bold', fontSize: 16, marginTop: 4 },
  modeDesc: { color: '#ffffffcc', fontSize: 12, textAlign: 'center', marginTop: 2 },
  bottomRow: { flexDirection: 'row', gap: 10, justifyContent: 'center', marginTop: 18, flexWrap: 'wrap' },
  bigBtn: { borderRadius: RADIUS, paddingVertical: 16, paddingHorizontal: 22, minWidth: 130,
    alignItems: 'center' },
  stopBtn: { backgroundColor: COLORS.red, minWidth: 170 },
  bigBtnText: { color: '#fff', fontWeight: 'bold', fontSize: 18 },
  bigBtnTextDark: { color: '#553', fontWeight: 'bold', fontSize: 16 },
});
