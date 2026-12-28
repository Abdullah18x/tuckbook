import { Directory, File, Paths } from 'expo-file-system';
import { shareAsync } from 'expo-sharing';
import { Platform } from 'react-native';

import { BackupError } from '@/backup/backup';

const MIME = 'application/json';
const LARGEST = 50 * 1024 * 1024;

/** Android can save into a folder or share. On iOS the share sheet does both. */
export const hasSeparateShare = Platform.OS === 'android';

const isCancelled = (error: unknown) =>
  error instanceof Error && /cancel/i.test(`${'code' in error ? error.code : ''} ${error.message}`);

/** Asks where to save the file. True only when it is known to have been saved. */
export async function saveBackupFile(name: string, text: string): Promise<boolean> {
  if (!hasSeparateShare) {
    await shareBackupFile(name, text);
    return false;
  }
  let folder: Directory;
  try {
    folder = await Directory.pickDirectoryAsync();
  } catch (error) {
    if (isCancelled(error)) return false;
    throw error;
  }
  await folder.createFile(name, MIME).write(text);
  return true;
}

export async function shareBackupFile(name: string, text: string): Promise<void> {
  // Another app may still be reading the file after this returns, so the last
  // copy is cleared here, the next time, instead of straight away.
  const folder = new Directory(Paths.cache, 'backups');
  if (folder.exists) folder.delete();
  folder.create();
  const file = new File(folder, name);
  await file.write(text);
  await shareAsync(file.uri, { mimeType: MIME, dialogTitle: 'Share backup' });
}

/** The text of the chosen file, or null if none was chosen. */
export async function pickBackupFile(): Promise<string | null> {
  // Any type, because apps that store files often lose track of what they are.
  const picked = await File.pickFileAsync({ mimeTypes: '*/*' });
  if (picked.canceled) return null;
  if (picked.result.size > LARGEST) throw new BackupError('This isn’t a Tuckbook backup file.');
  return picked.result.text();
}
