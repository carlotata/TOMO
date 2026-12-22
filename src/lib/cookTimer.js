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

export function playTimerSound() {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    const now = ctx.currentTime;
    const notes = [880, 1108.73, 1318.51];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.18);
      gain.gain.setValueAtTime(0.0001, now + i * 0.18);
      gain.gain.exponentialRampToValueAtTime(0.22, now + i * 0.18 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.18 + 0.38);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.18);
      osc.stop(now + i * 0.18 + 0.4);
    });
  } catch {
    // Audio playback optional.
  }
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
}) {
  stopTicker();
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
  save(null);
  cancelNativeTimer('cook');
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
