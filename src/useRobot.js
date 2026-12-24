// Finds the robot, keeps in touch with it and sends it commands.
//
// Firmware 5 talks over a WebSocket: it sends its status twice per second and
// stops by itself when the connection breaks. Older firmware only knows plain
// HTTP requests and tells nothing about itself.
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { DEFAULT_IP, MDNS_HOST, cmd, getStatus, ping, scanForRobot } from './api';

const HOME_IP_KEY = 'kian_home_ip_v1';
const SILENCE = 4000;          // ms without a status before the line counts as broken

export function useRobot() {
  const [ip, setIp] = useState(DEFAULT_IP);
  const [homeIp, setHome] = useState(undefined);   // undefined: still reading it, null: none
  const [online, setOnline] = useState(null);
  const [searching, setSearching] = useState(false);
  const [status, setStatus] = useState(null);      // null: not known yet, {}: older firmware
  const socket = useRef(null), checking = useRef(false), fails = useRef(0), lastScan = useRef(0), held = useRef(null);

  useEffect(() => { AsyncStorage.getItem(HOME_IP_KEY).then((v) => setHome(v || null), () => setHome(null)); }, []);

  const setHomeIp = useCallback((found) => {
    setHome(found);
    AsyncStorage.setItem(HOME_IP_KEY, found).catch(() => {});
  }, []);

  // Try the known addresses, then the whole network.
  const check = useCallback(async (force) => {
    if (checking.current || (socket.current && !force)) return;
    checking.current = true;
    try {
      // All known addresses at once, the first one that answers wins.
      const known = [...new Set([ip, DEFAULT_IP, homeIp, MDNS_HOST])].filter(Boolean);
      const first = await new Promise((done) => {
        let left = known.length;
        known.forEach((c) => ping(c).then((ok) => { if (ok) done(c); else if (--left === 0) done(null); }));
      });
      if (first) {
        fails.current = 0;
        setIp(first);
        setOnline(true);
        // Also remembers an address typed by hand, for the next time the app opens.
        if (first !== DEFAULT_IP && first !== MDNS_HOST && first !== homeIp) setHomeIp(first);
        return;
      }
      // One missed ping can happen while the video keeps the robot busy.
      fails.current += 1;
      if (fails.current < 2 && !force) return;
      setOnline(false);
      if (force || Date.now() - lastScan.current > 30000) {
        lastScan.current = Date.now();
        setSearching(true);
        const found = await scanForRobot();
        if (found) {
          fails.current = 0;
          setIp(found);
          setOnline(true);
          if (found !== DEFAULT_IP) setHomeIp(found);
        }
      }
    } finally {
      setSearching(false);
      checking.current = false;
    }
  }, [ip, homeIp, setHomeIp]);

  const latestCheck = useRef(check);
  latestCheck.current = check;
  useEffect(() => {
    if (homeIp === undefined) return undefined;
    latestCheck.current();
    const t = setInterval(() => latestCheck.current(), 10000);
    return () => clearInterval(t);
  }, [ip, homeIp === undefined]);

  useEffect(() => {
    if (!online) { setStatus(null); return undefined; }
    let over = false, timer, ws;
    const again = () => { if (!over) { clearTimeout(timer); timer = setTimeout(hello, 1500); } };
    const hello = async () => {
      const s = await getStatus(ip).catch(() => undefined);
      if (over) return;
      if (s === undefined) { again(); return; }
      setStatus(s || {});
      if (s && s.fw) listen();
    };
    const listen = () => {
      const mine = new WebSocket(`ws://${ip}/ws`);
      let watch, lost = false;
      const wait = () => { clearTimeout(watch); watch = setTimeout(end, SILENCE); };
      // A robot that is switched off never closes the line, so silence counts too.
      const end = () => {
        if (lost) return;
        lost = true;
        clearTimeout(watch);
        if (socket.current === mine) socket.current = null;
        mine.onopen = mine.onmessage = mine.onclose = mine.onerror = null;
        mine.close();
        if (over) return;
        fails.current = 1;
        latestCheck.current();
        again();
      };
      ws = { end };
      mine.onopen = () => { socket.current = mine; wait(); };
      mine.onmessage = (e) => { wait(); try { setStatus(JSON.parse(e.data)); } catch (err) { /* half a message */ } };
      mine.onclose = mine.onerror = end;
      wait();
    };
    hello();
    return () => { over = true; clearTimeout(timer); if (ws) ws.end(); };
  }, [ip, online]);

  // 'take 0 0' goes out as text, or as /take/0/0.
  const send = useCallback((text) => {
    if (socket.current && socket.current.readyState === 1) socket.current.send(text);
    else cmd(ip, text.replace(/ /g, '/'));
  }, [ip]);

  // Drive while a finger is down. Repeating it tells the robot we are still there.
  const release = useCallback(() => {
    if (!held.current) return;
    clearInterval(held.current.timer);
    held.current = null;
    send('stop');
  }, [send]);
  const hold = useCallback((text) => {
    if (held.current && held.current.text === text) return;
    if (held.current) clearInterval(held.current.timer);
    send(text);
    held.current = { text, timer: setInterval(() => { if (socket.current) send(text); }, 1000) };
  }, [send]);

  // The big red button takes every road there is.
  const stop = useCallback(() => {
    if (held.current) clearInterval(held.current.timer);
    held.current = null;
    if (socket.current && socket.current.readyState === 1) socket.current.send('stop');
    cmd(ip, 'stop');
    if (!status || !status.fw) cmd(ip, 'model1');
  }, [ip, status]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => { if (s !== 'active') release(); });
    return () => sub.remove();
  }, [release]);

  return {
    ip, setIp, setHomeIp, online, searching, search: () => check(true),
    status: status || {}, known: !!status, old: !!status && !status.fw,
    send, hold, release, stop,
  };
}
