import { hasPdfSignature } from '../../apps/pdf/pdf.rules';
import { i18n } from '../../i18n/i18n';
import { fileStamp } from '../../ink/ink-download';
import {
  BACKUP_EXTENSION,
  BACKUP_FILE_MARK,
  BACKUP_FORMAT_VERSION,
  BACKUP_HEADER_BYTES,
  BACKUP_MIME_TYPE,
  BACKUP_NUMBER_BYTES,
} from './backup.constants';
import { isBackupManifest } from './backup.guards';

import type {
  Backup,
  BackupHeader,
  BackupManifest,
  BackupRead,
  BackupReadError,
  BackupWorksheet,
} from '../../types/backup.types';
import type { Result } from '../../types/result.types';

// A backup file is, in order: its mark and two numbers (the format's, then the manifest's length), the manifest as
// JSON (every board, every worksheet's record and its PDF's size), then each worksheet's PDF as it is, one after the
// other. The PDFs are never encoded as text, and the file is only ever put together as a Blob of its parts.

const DAMAGED: Result<never, 'damaged'> = { error: 'damaged', ok: false };

const headerOf = (manifestLength: number): ArrayBuffer => {
  const header = new Uint8Array(BACKUP_HEADER_BYTES);
  header.set(new TextEncoder().encode(BACKUP_FILE_MARK));
  const numbers = new DataView(header.buffer, BACKUP_FILE_MARK.length);
  numbers.setUint32(0, BACKUP_FORMAT_VERSION, true);
  numbers.setUint32(BACKUP_NUMBER_BYTES, manifestLength, true);
  return header.buffer;
};

const manifestOf = (backup: Backup): BackupManifest => ({
  boards: backup.boards,
  savedAt: backup.savedAt,
  worksheets: backup.worksheets.map(({ file, worksheet }) => ({ fileSize: file.bytes.byteLength, worksheet })),
});

/** The backup as one file, its PDFs byte for byte. */
export const createBackupFile = (backup: Backup): Blob => {
  const manifest = new TextEncoder().encode(JSON.stringify(manifestOf(backup)));
  return new Blob([headerOf(manifest.byteLength), manifest, ...backup.worksheets.map(({ file }) => file.bytes)], {
    type: BACKUP_MIME_TYPE,
  });
};

/** A backup's file name, in the language shown, with the stamp of the PNGs: "Whiteboard+ sauvegarde 2026-12-17 14.30". */
export const backupFileName = (date: Date): string =>
  `${i18n.t('apps.launcher.backup.fileName', { stamp: fileStamp(date) })}${BACKUP_EXTENSION}`;

/** A part of the file: one the browser can no longer read, as a USB key pulled out, is damaged. */
const readPart = async ({
  blob,
  end,
  start,
}: {
  readonly blob: Blob;
  readonly start: number;
  readonly end: number;
}): Promise<Result<ArrayBuffer, 'damaged'>> => {
  try {
    return { ok: true, value: await blob.slice(start, end).arrayBuffer() };
  } catch {
    return DAMAGED;
  }
};

const markOf = (bytes: ArrayBuffer): string =>
  new TextDecoder('latin1').decode(bytes.slice(0, BACKUP_FILE_MARK.length));

const hasMark = (bytes: ArrayBuffer): boolean => markOf(bytes) === BACKUP_FILE_MARK;

/** A file that stops within the mark, as a copy interrupted at once: a backup cut short, not a file of another kind. */
const isCutInMark = (bytes: ArrayBuffer): boolean =>
  bytes.byteLength > 0 && bytes.byteLength < BACKUP_FILE_MARK.length && BACKUP_FILE_MARK.startsWith(markOf(bytes));

const readHeader = async (blob: Blob): Promise<Result<BackupHeader, BackupReadError>> => {
  const read = await readPart({ blob, end: BACKUP_HEADER_BYTES, start: 0 });
  if (!read.ok) {
    return read;
  }
  if (!hasMark(read.value)) {
    return isCutInMark(read.value) ? DAMAGED : { error: 'notBackup', ok: false };
  }
  if (read.value.byteLength < BACKUP_HEADER_BYTES) {
    return DAMAGED;
  }
  const numbers = new DataView(read.value, BACKUP_FILE_MARK.length);
  if (numbers.getUint32(0, true) > BACKUP_FORMAT_VERSION) {
    return { error: 'newer', ok: false };
  }
  return { ok: true, value: { manifestLength: numbers.getUint32(BACKUP_NUMBER_BYTES, true) } };
};

const parseJson = (bytes: ArrayBuffer): Result<unknown, 'damaged'> => {
  try {
    return { ok: true, value: JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)) };
  } catch {
    return DAMAGED;
  }
};

const readManifest = async (blob: Blob, manifestLength: number): Promise<Result<BackupManifest, 'damaged'>> => {
  const end = BACKUP_HEADER_BYTES + manifestLength;
  if (end > blob.size) {
    return DAMAGED;
  }
  const read = await readPart({ blob, end, start: BACKUP_HEADER_BYTES });
  if (!read.ok) {
    return read;
  }
  const parsed = parseJson(read.value);
  return parsed.ok && isBackupManifest(parsed.value) ? { ok: true, value: parsed.value } : DAMAGED;
};

const sumOf = (values: readonly number[]): number => values.reduce((total, value) => total + value, 0);

/** Where each worksheet's PDF starts in the file, right after the one before it, and where the last one ends. */
const filePlaces = (
  manifest: BackupManifest,
  start: number,
): { readonly starts: readonly number[]; readonly end: number } => {
  const sizes = manifest.worksheets.map(({ fileSize }) => fileSize);
  return { end: start + sumOf(sizes), starts: sizes.map((_, index) => start + sumOf(sizes.slice(0, index))) };
};

const readWorksheet = async ({
  blob,
  entry,
  start,
}: {
  readonly blob: Blob;
  readonly entry: BackupManifest['worksheets'][number];
  readonly start: number;
}): Promise<Result<BackupWorksheet, 'damaged'>> => {
  const read = await readPart({ blob, end: start + entry.fileSize, start });
  if (!(read.ok && hasPdfSignature(read.value))) {
    return DAMAGED;
  }
  return { ok: true, value: { file: { bytes: read.value, id: entry.worksheet.id }, worksheet: entry.worksheet } };
};

/** Each worksheet with its PDF, from the bytes after the manifest: they must fill the file to its end, no more. */
const readWorksheets = async ({
  blob,
  manifest,
  start,
}: {
  readonly blob: Blob;
  readonly manifest: BackupManifest;
  readonly start: number;
}): Promise<Result<readonly BackupWorksheet[], 'damaged'>> => {
  const { end, starts } = filePlaces(manifest, start);
  if (end !== blob.size) {
    return DAMAGED;
  }
  const read = await Promise.all(
    manifest.worksheets.map((entry, index) => readWorksheet({ blob, entry, start: starts[index] ?? start })),
  );
  const worksheets = read.flatMap((each) => (each.ok ? [each.value] : []));
  return worksheets.length === read.length ? { ok: true, value: worksheets } : DAMAGED;
};

/**
 * Reads a file the teacher picked, whole and checked, before anything of it is written: a file of another kind is not
 * a backup, one cut short or holding one record that does not read is damaged, one of a later format is newer.
 */
export const readBackupFile = async (blob: Blob): Promise<BackupRead> => {
  const header = await readHeader(blob);
  if (!header.ok) {
    return header;
  }
  const manifest = await readManifest(blob, header.value.manifestLength);
  if (!manifest.ok) {
    return manifest;
  }
  const { boards, savedAt } = manifest.value;
  const worksheets = await readWorksheets({
    blob,
    manifest: manifest.value,
    start: BACKUP_HEADER_BYTES + header.value.manifestLength,
  });
  return worksheets.ok ? { ok: true, value: { boards, savedAt, worksheets: worksheets.value } } : worksheets;
};
