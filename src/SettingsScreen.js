import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, Pressable, StyleSheet, ScrollView, TextInput, Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import { getWifiStatus, setHomeWifi, wifiReset, reboot } from './api';
import { COLORS, RADIUS } from './theme';

export const HOME_IP_KEY = 'kian_home_ip_v1';

function buzz() { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); }

export default function SettingsScreen({ ip, onHomeIpFound }) {
  const [status, setStatus] = useState(null);
  const [ssid, setSsid] = useState('');
  const [pass, setPass] = useState('');
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const s = await getWifiStatus(ip);
      setStatus(s);
      if (s.sta_connected && s.sta_ip) {
        await AsyncStorage.setItem(HOME_IP_KEY, s.sta_ip);
        onHomeIpFound && onHomeIpFound(s.sta_ip);
      }
    } catch (e) {
      setStatus(null);
    }
  }, [ip]);

  useEffect(() => {
    refresh();
    const t = setInterval(refresh, 5000);
    return () => clearInterval(t);
  }, [refresh]);

  async function send() {
    if (!ssid.trim()) { Alert.alert('Oeps', 'Vul eerst de naam van je thuis-wifi in.'); return; }
    buzz();
    setBusy(true);
    try {
      await setHomeWifi(ip, ssid.trim(), pass);
      Alert.alert('📡 Verstuurd!',
        'De robot probeert nu met je thuis-wifi te verbinden. Kijk hieronder bij status — ' +
        'zodra er een groen vinkje staat zie je het nieuwe adres van de robot.');
    } catch (e) {
      Alert.alert('Niet gelukt', 'Kon de instellingen niet versturen. Is de robot bereikbaar?');
    } finally {
      setBusy(false);
    }
  }

  function confirmReset() {
    Alert.alert('Thuis-wifi vergeten?',
      'De robot vergeet je thuis-wifi en herstart. Daarna werkt alleen het eigen "Kian_Robot" netwerk weer.',
      [
        { text: 'Annuleer', style: 'cancel' },
        { text: 'Ja, vergeet & herstart', style: 'destructive',
          onPress: () => { buzz(); wifiReset(ip); } },
      ]);
  }

  function confirmReboot() {
    Alert.alert('Robot herstarten?', 'De robot start opnieuw op. Duurt ongeveer 15 seconden.',
      [
        { text: 'Annuleer', style: 'cancel' },
        { text: 'Ja, herstart', onPress: () => { buzz(); reboot(ip); } },
      ]);
  }

  return (
    <ScrollView contentContainerStyle={styles.wrap}>
      <Text style={styles.title}>⚙️ Robot-instellingen</Text>

      {/* Status */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>📡 Wifi-status</Text>
        {status == null ? (
          <Text style={styles.dim}>Robot niet bereikbaar op {ip}...</Text>
        ) : (
          <View style={{ gap: 6 }}>
            <Text style={styles.line}>🤖 Eigen netwerk: altijd aan — <Text style={styles.mono}>Kian_Robot</Text> ({status.ap_ip})</Text>
            <Text style={styles.line}>
              🏠 Thuis-wifi: {status.saved_ssid
                ? <Text style={styles.mono}>{status.saved_ssid}</Text>
                : <Text style={styles.dim}>nog niet ingesteld</Text>}
            </Text>
            {status.saved_ssid ? (
              status.sta_connected ? (
                <Text style={[styles.line, { color: COLORS.green, fontWeight: 'bold' }]}>
                  ✅ Verbonden! Robot-adres thuis: {status.sta_ip}
                </Text>
              ) : (
                <Text style={[styles.line, { color: COLORS.orange, fontWeight: 'bold' }]}>
                  ⏳ Nog niet verbonden (bezig of wifi niet gevonden)
                </Text>
              )
            ) : null}
          </View>
        )}
      </View>

      {/* Thuis-wifi instellen */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>🏠 Rijd door het hele huis!</Text>
        <Text style={styles.hint}>
          Geef de robot je thuis-wifi. Dan hoeft je tablet niet meer op het robot-netwerk
          en werkt de robot overal waar je wifi hebt. Het eigen "Kian_Robot" netwerk blijft
          altijd bestaan als reserve.
        </Text>
        <TextInput style={styles.input} placeholder="Naam van je thuis-wifi (SSID)"
          value={ssid} onChangeText={setSsid} autoCapitalize="none" autoCorrect={false} />
        <TextInput style={styles.input} placeholder="Wifi-wachtwoord"
          value={pass} onChangeText={setPass} autoCapitalize="none" autoCorrect={false} secureTextEntry />
        <Pressable style={[styles.btn, { backgroundColor: COLORS.green, opacity: busy ? 0.6 : 1 }]}
          disabled={busy} onPress={send}>
          <Text style={styles.btnText}>📡 Verstuur naar robot</Text>
        </Pressable>
        <Text style={styles.hintSmall}>
          Let op: alleen 2.4GHz wifi werkt (de robot kan geen 5GHz zien). Na het verbinden:
          zet je tablet weer op je thuis-wifi — de app vindt de robot dan vanzelf op het nieuwe adres.
        </Text>
      </View>

      {/* Reset / herstart */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>🔧 Als er iets raars gebeurt</Text>
        <View style={styles.btnRow}>
          <Pressable style={[styles.btn, { backgroundColor: COLORS.blue }]} onPress={confirmReboot}>
            <Text style={styles.btnText}>🔄 Herstart robot</Text>
          </Pressable>
          <Pressable style={[styles.btn, { backgroundColor: COLORS.red }]} onPress={confirmReset}>
            <Text style={styles.btnText}>🧹 Vergeet thuis-wifi</Text>
          </Pressable>
        </View>
        <Text style={styles.hintSmall}>
          "Vergeet thuis-wifi" zet alles terug naar het begin: alleen het eigen
          "Kian_Robot" netwerk (adres 192.168.4.1). Handig als de wifi-naam of het
          wachtwoord verkeerd was.
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: 14, paddingBottom: 60, gap: 12 },
  title: { fontSize: 20, fontWeight: 'bold', color: COLORS.navy, textAlign: 'center' },
  card: { backgroundColor: '#fff', borderRadius: RADIUS, padding: 14, gap: 8 },
  cardTitle: { fontSize: 17, fontWeight: 'bold', color: COLORS.navy },
  line: { fontSize: 14.5, color: COLORS.text },
  mono: { fontFamily: 'Courier', fontWeight: 'bold', color: COLORS.blue },
  dim: { color: COLORS.subtext },
  hint: { fontSize: 13.5, color: COLORS.subtext, lineHeight: 19 },
  hintSmall: { fontSize: 12, color: COLORS.subtext, lineHeight: 17 },
  input: { backgroundColor: COLORS.lightgrey, borderRadius: 10, paddingHorizontal: 12,
    paddingVertical: 11, fontSize: 15 },
  btn: { borderRadius: RADIUS, paddingVertical: 13, paddingHorizontal: 16, alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: 'bold', fontSize: 15 },
  btnRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
});
