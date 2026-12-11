/**
 * Android app (Capacitor) integration. In a normal browser everything here is a no-op:
 * the Capacitor plugins are only loaded (dynamic import) when running inside the native app.
 */
import { Capacitor } from '@capacitor/core';
import { bytesToBase64 } from '@cli/bytes.js';

export const IS_NATIVE_APP = Capacitor.isNativePlatform();

/**
 * `<a download>` does nothing in the Android WebView, so in the app the file is written to the
 * app cache and handed to the system share sheet (save to Files, a USB stick, a password manager…).
 * The cached copy is deleted afterwards. Returns false when not running in the native app.
 */
export async function saveFileNative(bytes: Uint8Array, filename: string, dialogTitle: string): Promise<boolean> {
  if (!IS_NATIVE_APP) return false;
  const [{ Directory, Filesystem }, { Share }] = await Promise.all([
    import('@capacitor/filesystem'),
    import('@capacitor/share'),
  ]);
  const { uri } = await Filesystem.writeFile({
    path: filename,
    data: bytesToBase64(bytes),
    directory: Directory.Cache,
  });
  try {
    await Share.share({ title: filename, files: [uri], dialogTitle });
  } finally {
    await Filesystem.deleteFile({ path: filename, directory: Directory.Cache }).catch(() => undefined);
  }
  return true;
}
