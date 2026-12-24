// All communication with the robot (RobotBuddy firmware 5, or 6.1_ESP32_Car).
import * as Network from 'expo-network';

export const DEFAULT_IP = '192.168.4.1';
export const MDNS_HOST = 'kianrobot.local';   // fixed name broadcast by the robot

// Fire-and-forget request, for example cmd(ip, 'go') or cmd(ip, 'emotion/1').
export function cmd(ip, path) {
  return fetch(`http://${ip}/${path}?t=${Date.now()}`).catch(() => {});
}

// Check if the robot is reachable. Uses /wifi_status because that endpoint has
// NO side effects (never use /stop here - it would halt the robot every ping!).
export async function ping(ip) {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);
    const res = await fetch(`http://${ip}/wifi_status?t=${Date.now()}`, { signal: controller.signal });
    clearTimeout(timer);
    return res.ok;
  } catch (e) {
    return false;
  }
}

// What the robot is and can do. Null when it answers without telling (older
// firmware), throws when it does not answer at all.
export async function getStatus(ip) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3000);
  try {
    const res = await fetch(`http://${ip}/status?t=${Date.now()}`, { signal: controller.signal });
    if (!res.ok) return null;
    return await res.json().catch(() => null);
  } finally {
    clearTimeout(timer);
  }
}

// Upload a compiled block-program (array of bytes, 3 per instruction) as a raw
// binary POST body. Uses XMLHttpRequest because React Native's XHR reliably
// supports ArrayBuffer bodies on both iOS and Android.
export function uploadProgram(ip, bytes) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `http://${ip}/upload_program`);
    xhr.setRequestHeader('Content-Type', 'application/octet-stream');   // Android sends no bytes without it
    xhr.timeout = 6000;
    xhr.onload = () => (xhr.status === 200 ? resolve() : reject(new Error('HTTP ' + xhr.status)));
    xhr.onerror = () => reject(new Error('network'));
    xhr.ontimeout = () => reject(new Error('timeout'));
    xhr.send(new Uint8Array(bytes).buffer);
  });
}

export function streamUrl(ip) {
  return `http://${ip}:81/stream`;
}

// Strict check: is this host really OUR robot? (verifies the /wifi_status JSON signature)
export async function isRobot(host, timeoutMs = 800) {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const res = await fetch(`http://${host}/wifi_status?t=${Date.now()}`, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) return false;
    const j = await res.json();
    return typeof j.ap_ip === 'string';   // only our firmware answers like this
  } catch (e) {
    return false;
  }
}

// Last-resort discovery: scan the tablet's own /24 subnet for the robot.
// Runs in batches of 16 parallel probes; typically finds the robot in a few seconds.
export async function scanForRobot() {
  try {
    const myIp = await Network.getIpAddressAsync();
    if (!myIp || myIp === '0.0.0.0') return null;
    const prefix = myIp.split('.').slice(0, 3).join('.');
    for (let start = 1; start <= 254; start += 16) {
      const batch = [];
      for (let i = start; i < Math.min(start + 16, 255); i++) {
        const host = `${prefix}.${i}`;
        batch.push(isRobot(host, 700).then((ok) => (ok ? host : null)));
      }
      const hit = (await Promise.all(batch)).find(Boolean);
      if (hit) return hit;
    }
    return null;
  } catch (e) {
    return null;
  }
}

// ---- wifi settings (Ouders) ----

export async function getWifiStatus(ip) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3000);
  try {
    const res = await fetch(`http://${ip}/wifi_status?t=${Date.now()}`, { signal: controller.signal });
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

export function setHomeWifi(ip, ssid, pass) {
  return fetch(`http://${ip}/wifi_config?ssid=${encodeURIComponent(ssid)}&pass=${encodeURIComponent(pass)}`);
}

export function wifiReset(ip) {
  return fetch(`http://${ip}/wifi_reset`).catch(() => {}); // robot reboots, so errors are normal
}

export function reboot(ip) {
  return fetch(`http://${ip}/reboot`).catch(() => {});
}
