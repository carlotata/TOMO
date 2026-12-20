// Android-only notification bar for the offline model download. No-op on web.
import { registerPlugin } from '@capacitor/core';
import { isNativeApp } from './platform.js';

const TomoDownload = registerPlugin('TomoDownload');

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
