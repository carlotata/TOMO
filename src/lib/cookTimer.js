// One shared cooking timer that survives closing the recipe drawer and page
// reloads. Stores an end time so it stays correct if the tab was sleeping.

import { useEffect, useState } from 'react';
import {
  cancelNativeTimer,
  notifyNow,
  requestNotificationPermission,
  scheduleNativeTimer,
} from './reminders.js';
import { isNativeApp } from './platform.js';

const KEY = 'tomo:cook-timer';
const listeners = new Set();
let state = readTimer();
let ticker = null;
let audioCtx = null;
let alarmLoop = null;
let alarmStopTimeout = null;

function getAudioContext() {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) audioCtx = new Ctx();
  return audioCtx;
}

function unlockAudio() {
  try {
    const ctx = getAudioContext();
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
  } catch {
    // Audio is optional.
  }
}

// Plays one classic iOS/Android-style 4-beep digital kitchen timer burst.
function playAlarmBurst() {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    const now = ctx.currentTime;
    for (let i = 0; i < 4; i += 1) {
      const start = now + i * 0.14;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(2200, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.18, start + 0.01);
      gain.gain.setValueAtTime(0.18, start + 0.075);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.1);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.11);
    }
  } catch {
    // Audio playback optional.
  }
  try {
    navigator.vibrate?.([180, 90, 180, 90, 180]);
  } catch {
    // Vibration optional.
  }
}

export function stopTimerSound() {
  if (alarmLoop) {
    window.clearInterval(alarmLoop);
    alarmLoop = null;
  }
  if (alarmStopTimeout) {
    window.clearTimeout(alarmStopTimeout);
    alarmStopTimeout = null;
  }
  try {
    navigator.vibrate?.(0);
  } catch {
    // Ignore vibration cancel failure.
  }
}

export function playTimerSound() {
  stopTimerSound();
  playAlarmBurst();
  // Repeat every 1.15s like a real phone timer until dismissed (60s safety cap).
  alarmLoop = window.setInterval(playAlarmBurst, 1150);
  alarmStopTimeout = window.setTimeout(stopTimerSound, 60_000);
}

function readTimer() {
  try {
    const raw = JSON.parse(window.localStorage.getItem(KEY) || 'null');
    if (!raw || typeof raw !== 'object') return null;
    const total = Number(raw.total) || 0;
    if (!total) return null;
    return {
      recipeId: String(raw.recipeId || ''),
      title: String(raw.title || 'Cooking timer'),
      stepLabel: String(raw.stepLabel || ''),
      stepIndex: Number.isInteger(Number(raw.stepIndex)) ? Number(raw.stepIndex) : -1,
      subIndex: Number.isInteger(Number(raw.subIndex)) ? Number(raw.subIndex) : 0,
      total,
      remaining: Number.isFinite(Number(raw.remaining)) ? Math.max(0, Number(raw.remaining)) : total,
      endAt: Number(raw.endAt) || 0,
      running: Boolean(raw.running),
      done: Boolean(raw.done),
    };
  } catch {
    return null;
  }
}

function save(next) {
  state = next;
  try {
    if (next) window.localStorage.setItem(KEY, JSON.stringify(next));
    else window.localStorage.removeItem(KEY);
  } catch {
    // Storage blocked; the timer still runs for this visit.
  }
  listeners.forEach((fn) => fn(state));
}

export function getCookTimer() {
  return state;
}

export function subscribeCookTimer(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function stopTicker() {
  if (ticker) {
    window.clearInterval(ticker);
    ticker = null;
  }
}

function ensureTicker() {
  if (ticker) return;
  ticker = window.setInterval(tick, 500);
}

function finish(current) {
  stopTicker();
  const next = { ...current, running: false, remaining: 0, endAt: 0, done: true };
  save(next);
  playTimerSound();
  try {
    navigator.vibrate?.([200, 100, 200]);
  } catch {
    // Vibration optional.
  }
  if (!isNativeApp()) {
    const label = current.stepLabel ? `${current.title} (${current.stepLabel})` : current.title;
    notifyNow('Timer finished', `${label} is ready.`, 'tomo-cook-timer');
  }
}

function tick() {
  if (!state || !state.running) return;
  const remaining = Math.max(0, Math.ceil((state.endAt - Date.now()) / 1000));
  if (remaining <= 0) {
    finish(state);
    return;
  }
  if (remaining !== state.remaining) {
    save({ ...state, remaining });
  }
}

// Called once when the app boots. Resumes a running timer or marks an
// overdue one as finished.
export function resumeCookTimer() {
  if (!state) return;
  if (state.running) {
    if (state.endAt && state.endAt <= Date.now()) finish(state);
    else {
      ensureTicker();
      scheduleNativeTimer({
        id: 'cook',
        seconds: Math.max(1, Math.ceil((state.endAt - Date.now()) / 1000)),
        title: 'Timer finished',
        body: `${state.title} is ready.`,
      });
    }
  }
}

export async function startCookTimer({
  recipeId,
  title,
  minutes,
  seconds,
  stepLabel = '',
  stepIndex = -1,
  subIndex = 0,
}) {
  stopTicker();
  stopTimerSound();
  unlockAudio();
  const total =
    Number.isFinite(Number(seconds)) && Number(seconds) > 0
      ? Math.max(1, Math.round(Number(seconds)))
      : Math.max(1, Math.round(Number(minutes) || 1)) * 60;
  const endAt = Date.now() + total * 1000;
  save({
    recipeId: String(recipeId || ''),
    title: String(title || 'Cooking timer'),
    stepLabel: String(stepLabel || ''),
    stepIndex: Number.isInteger(stepIndex) ? stepIndex : -1,
    subIndex: Number.isInteger(subIndex) ? subIndex : 0,
    total,
    remaining: total,
    endAt,
    running: true,
    done: false,
  });
  requestNotificationPermission().catch(() => {});
  ensureTicker();
  const body = stepLabel
    ? `${title || 'Your dish'} — ${stepLabel} is done.`
    : `${title || 'Your dish'} is ready.`;
  await scheduleNativeTimer({
    id: 'cook',
    seconds: total,
    title: 'Timer finished',
    body,
  });
}

export function pauseCookTimer() {
  if (!state || !state.running) return;
  stopTicker();
  const remaining = Math.max(0, Math.ceil((state.endAt - Date.now()) / 1000));
  save({ ...state, running: false, remaining, endAt: 0 });
  cancelNativeTimer('cook');
}

export async function resumePausedCookTimer() {
  if (!state || state.running || state.done || state.remaining <= 0) return;
  unlockAudio();
  const endAt = Date.now() + state.remaining * 1000;
  save({ ...state, running: true, endAt, done: false });
  ensureTicker();
  await scheduleNativeTimer({
    id: 'cook',
    seconds: state.remaining,
    title: 'Timer finished',
    body: `${state.title} is ready.`,
  });
}

export function addCookTimerMinute() {
  if (!state) return;
  if (state.running) {
    const endAt = state.endAt + 60_000;
    save({ ...state, endAt, remaining: state.remaining + 60, total: state.total + 60 });
    scheduleNativeTimer({
      id: 'cook',
      seconds: Math.max(1, Math.ceil((endAt - Date.now()) / 1000)),
      title: 'Timer finished',
      body: `${state.title} is ready.`,
    });
  } else {
    save({
      ...state,
      remaining: state.remaining + 60,
      total: state.total + 60,
      done: false,
    });
  }
}

export function resetCookTimer() {
  stopTicker();
  stopTimerSound();
  save(null);
  cancelNativeTimer('cook');
}

// Extracts all durations mentioned in a method step in order (e.g.
// "Heat oil 1 minute, then saute 2 mins" -> [1 min, 2 min]).
export function extractStepDurations(step) {
  const regex =
    /\b(\d+(?:\.\d+)?)(?:\s*(?:-|–|to)\s*(\d+(?:\.\d+)?))?\s*(hours?|hrs?|minutes?|mins?|seconds?|secs?)\b/gi;
  const results = [];
  for (const match of String(step || '').matchAll(regex)) {
    const low = Number(match[1]);
    const high = match[2] ? Number(match[2]) : low;
    const amount = Number.isFinite(high) && high > 0 ? high : low;
    if (!Number.isFinite(amount) || amount <= 0) continue;
    const unit = match[3].toLowerCase();
    const display = Number.isInteger(amount) ? String(amount) : String(amount);
    if (unit.startsWith('h')) {
      results.push({ seconds: Math.round(amount * 3600), label: `${display} hr` });
    } else if (unit.startsWith('s')) {
      results.push({ seconds: Math.round(amount), label: `${display} sec` });
    } else {
      results.push({ seconds: Math.round(amount * 60), label: `${display} min` });
    }
  }
  return results;
}

export function formatClock(totalSeconds) {
  const safe = Math.max(0, Math.ceil(totalSeconds || 0));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

export function useCookTimer() {
  const [value, setValue] = useState(getCookTimer);
  useEffect(() => subscribeCookTimer(setValue), []);
  return value;
}
