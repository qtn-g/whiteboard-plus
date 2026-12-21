import { openPdf } from '../../services/pdf/pdf.service';
import { PDF_PICTURE_WIDTH } from './pdf.constants';
import { checkWorksheetFile, createWorksheet, hasPdfSignature } from './pdf.rules';

import type { OpenWorksheet, WorksheetImportError, WorksheetOpenError } from '../../types/pdf-app.types';
import type { Result } from '../../types/result.types';
import type { WorksheetId, WorksheetRepository } from '../../types/storage.types';

const readBytes = async (file: File): Promise<Result<ArrayBuffer, 'damaged'>> => {
  try {
    return { ok: true, value: await file.arrayBuffer() };
  } catch {
    return { error: 'damaged', ok: false };
  }
};

/**
 * Opens a file from the Finder as a new worksheet, and keeps it: checked by its type and size, then by its bytes, then
 * opened, its first page's picture made once. A file refused leaves nothing kept. A file of a name already kept is a
 * new worksheet all the same: worksheets are never merged, so no ink is written over.
 */
export const importWorksheet = async ({
  file,
  now,
  repository,
}: {
  readonly file: File;
  readonly now: number;
  readonly repository: Pick<WorksheetRepository, 'add'>;
}): Promise<Result<OpenWorksheet, WorksheetImportError>> => {
  const checked = checkWorksheetFile(file);
  if (!checked.ok) {
    return checked;
  }
  const bytes = await readBytes(file);
  if (!bytes.ok) {
    return bytes;
  }
  if (!hasPdfSignature(bytes.value)) {
    return { error: 'notPdf', ok: false };
  }
  const opened = await openPdf(bytes.value);
  if (!opened.ok) {
    return opened;
  }
  const document = opened.value;
  const picture = await document.pagePicture({ pageNumber: 1, width: PDF_PICTURE_WIDTH });
  if (!picture.ok) {
    document.close();
    return { error: 'damaged', ok: false };
  }
  const worksheet = createWorksheet({
    id: crypto.randomUUID(),
    name: file.name,
    now,
    pageCount: document.pageCount,
    picture: picture.value,
  });
  const added = await repository.add({ file: { bytes: bytes.value, id: worksheet.id }, worksheet });
  if (!added.ok) {
    document.close();
    return { error: added.error === 'tooLarge' ? 'tooLarge' : 'notKept', ok: false };
  }
  return { ok: true, value: { bytes: bytes.value, document, worksheet } };
};

/** Opens a worksheet kept on the Mac again: its record and its file, read together, then its PDF. */
export const openKeptWorksheet = async ({
  id,
  repository,
}: {
  readonly id: WorksheetId;
  readonly repository: Pick<WorksheetRepository, 'get' | 'file'>;
}): Promise<Result<OpenWorksheet, WorksheetOpenError>> => {
  const [record, file] = await Promise.all([repository.get(id), repository.file(id)]);
  if (!(record.ok && file.ok)) {
    return { error: 'unavailable', ok: false };
  }
  const worksheet = record.value;
  const bytes = file.value;
  if (!(worksheet && bytes)) {
    return { error: 'missing', ok: false };
  }
  const opened = await openPdf(bytes);
  if (!opened.ok) {
    return { error: opened.error === 'notLoaded' ? 'notLoaded' : 'damaged', ok: false };
  }
  return { ok: true, value: { bytes, document: opened.value, worksheet } };
};
