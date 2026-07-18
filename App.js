import React, { useState, useEffect, useCallback, useRef } from 'react';
import { View, Text, Pressable, StyleSheet, TextInput, SafeAreaView } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import AsyncStorage from '@react-native-async-storage/async-storage';
import DriveScreen from './src/DriveScreen';
import ProgramScreen from './src/ProgramScreen';
import SettingsScreen, { HOME_IP_KEY } from './src/SettingsScreen';
import { DEFAULT_IP, MDNS_HOST, ping, scanForRobot } from './src/api';
import { COLORS } from './src/theme';

export default function App() {
  const [tab, setTab] = useState('drive');
  const [ip, setIp] = useState(DEFAULT_IP);
  const [homeIp, setHomeIp] = useState(null);
  const [online, setOnline] = useState(null);
  const [searching, setSearching] = useState(false);
  const checking = useRef(false);
  const failCount = useRef(0);
  const lastScan = useRef(0);

  // Load the last known home-wifi IP of the robot
  useEffect(() => {
    AsyncStorage.getItem(HOME_IP_KEY).then((v) => v && setHomeIp(v));
  }, []);

  // Ping the current IP; if it fails, automatically try the other candidates
  // (AP address + saved home address) so the app "finds" the robot wherever it is.
  const checkOnline = useCallback(async () => {
    if (checking.current) return;
    checking.current = true;
    try {
      if (await ping(ip)) { failCount.current = 0; setOnline(true); return; }

      // Known addresses first: AP address, remembered home address, fixed mDNS name
      const candidates = [DEFAULT_IP, homeIp, MDNS_HOST].filter(Boolean).filter((c) => c !== ip);
      for (const c of candidates) {
        if (await ping(c)) {
          setIp(c);
          failCount.current = 0;
          setOnline(true);
          return;
        }
      }

      // Don't flip to "offline" on a single slow/missed ping (e.g. while the
      // video stream is hogging the robot) - require 2 consecutive failures.
      failCount.current += 1;
      if (failCount.current < 2) return;
      setOnline(false);

      // Last resort: scan the whole subnet for the robot (at most once per 30s)
      if (Date.now() - lastScan.current > 30000) {
        lastScan.current = Date.now();
        setSearching(true);
        try {
          const found = await scanForRobot();
          if (found) {
            setIp(found);
            failCount.current = 0;
            setOnline(true);
            if (found !== DEFAULT_IP) {
              setHomeIp(found);
              AsyncStorage.setItem(HOME_IP_KEY, found).catch(() => {});
            }
          }
        } finally {
          setSearching(false);
        }
      }
    } finally {
      checking.current = false;
    }
  }, [ip, homeIp]);

  useEffect(() => {
    checkOnline();
    const t = setInterval(checkOnline, 10000);
    return () => clearInterval(t);
  }, [checkOnline]);

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style="light" />
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>🤖 Kian Robot</Text>
        <View style={styles.headerRight}>
          <View style={[styles.dot, { backgroundColor: searching ? COLORS.orange : online == null ? COLORS.grey : online ? COLORS.green : COLORS.red }]} />
          <Text style={styles.statusText}>
            {searching ? '🔍 Zoeken...' : online == null ? 'checken...' : online ? 'Verbonden!' : 'Geen robot'}
          </Text>
          <TextInput
            style={styles.ipInput}
            value={ip}
            onChangeText={setIp}
            onEndEditing={checkOnline}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="numbers-and-punctuation"
          />
        </View>
      </View>

      {/* Tabs */}
      <View style={styles.tabs}>
        <Pressable style={[styles.tab, tab === 'drive' && styles.tabActive]} onPress={() => setTab('drive')}>
          <Text style={[styles.tabText, tab === 'drive' && styles.tabTextActive]}>🎮 Besturen</Text>
        </Pressable>
        <Pressable style={[styles.tab, tab === 'program' && styles.tabActive]} onPress={() => setTab('program')}>
          <Text style={[styles.tabText, tab === 'program' && styles.tabTextActive]}>🧩 Programmeren</Text>
        </Pressable>
        <Pressable style={[styles.tab, tab === 'settings' && styles.tabActive]} onPress={() => setTab('settings')}>
          <Text style={[styles.tabText, tab === 'settings' && styles.tabTextActive]}>⚙️ Instellingen</Text>
        </Pressable>
      </View>

      {/* Offline hint */}
      {online === false && (
        <View style={styles.offlineBar}>
          <Text style={styles.offlineText}>
            📶 Geen robot gevonden. Check: robot aan? Tablet op "Kian_Robot"-wifi (robot1234) óf op je thuis-wifi als de robot daar ook op zit?
          </Text>
        </View>
      )}

      {tab === 'drive' && <DriveScreen ip={ip} />}
      {tab === 'program' && <ProgramScreen ip={ip} />}
      {tab === 'settings' && (
        <SettingsScreen ip={ip} onHomeIpFound={(hip) => setHomeIp(hip)} />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  header: { backgroundColor: COLORS.navy, flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12, flexWrap: 'wrap', gap: 8 },
  headerTitle: { color: '#fff', fontSize: 22, fontWeight: 'bold' },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 14, height: 14, borderRadius: 7 },
  statusText: { color: '#cdd9e5', fontSize: 13 },
  ipInput: { backgroundColor: '#ffffff22', color: '#fff', borderRadius: 8, paddingHorizontal: 10,
    paddingVertical: 6, fontSize: 13, minWidth: 120 },
  tabs: { flexDirection: 'row', backgroundColor: '#fff' },
  tab: { flex: 1, paddingVertical: 14, alignItems: 'center', borderBottomWidth: 4,
    borderBottomColor: 'transparent' },
  tabActive: { borderBottomColor: COLORS.orange },
  tabText: { fontSize: 16, fontWeight: 'bold', color: COLORS.subtext },
  tabTextActive: { color: COLORS.orange },
  offlineBar: { backgroundColor: COLORS.yellow, padding: 8 },
  offlineText: { textAlign: 'center', color: '#553', fontWeight: '600', fontSize: 13 },
});
