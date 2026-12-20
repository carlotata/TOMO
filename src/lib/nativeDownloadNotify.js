// Android-only notification bar for the offline model download. No-op on web.
import { registerPlugin } from '@capacitor/core';
import { isNativeApp } from './platform.js';

const TomoDownload = registerPlugin('TomoDownload');
const TomoReminders = registerPlugin('TomoReminders');

// Returns 'granted', 'denied' or 'unknown' for Android notifications.
export async function getDownloadNotificationPermission() {
  if (!isNativeApp()) return 'granted';
  try {
    const check = await TomoReminders.checkPermission();
    return check?.granted ? 'granted' : 'denied';
  } catch {
    return 'unknown';
  }
}

export async function requestDownloadNotificationPermission() {
  if (!isNativeApp()) return true;
  try {
    const check = await TomoReminders.checkPermission();
    if (check?.granted) return true;
    const req = await TomoReminders.requestPermission();
    return Boolean(req?.granted);
  } catch {
    return false;
  }
}

export async function openDownloadNotificationSettings() {
  if (!isNativeApp()) return false;
  try {
    await TomoReminders.openNotificationSettings();
    return true;
  } catch {
    return false;
  }
}

export function isNativeDownloadNotify() {
  return isNativeApp();
}

export async function showDownloadProgress(title, progress, indeterminate = false) {
  if (!isNativeApp()) return;
  try {
    await TomoDownload.showProgress({ title, progress, indeterminate });
  } catch {
    // Ignore; notification is best-effort.
  }
}

export async function showDownloadComplete(title, body) {
  if (!isNativeApp()) return;
  try {
    await TomoDownload.complete({ title, body });
  } catch {
    // Ignore.
  }
}

export async function dismissDownloadProgress() {
  if (!isNativeApp()) return;
  try {
    await TomoDownload.dismiss();
  } catch {
    // Ignore.
  }
}
