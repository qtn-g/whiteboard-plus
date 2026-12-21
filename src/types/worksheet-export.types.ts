import type { PdfWriteError } from './pdf-writer.types';
import type { Result } from './result.types';

/** What the dialog saves: the worksheet shown, its page shown as a picture, and its whole PDF with its ink. */
export interface WorksheetExportRequest {
  /** The worksheet's file name, as it was opened. */
  readonly name: string;
  readonly page: number;
  /** Downloads the page shown as a PNG. Synchronous: Safari downloads only within the tap. */
  readonly savePicture: () => void;
  /** Makes the PDF with every page's ink, as the dialog opens: Safari downloads only within the tap, with no wait. */
  readonly preparePdf: () => Promise<Result<Uint8Array, PdfWriteError>>;
}

/** Where the whole worksheet's PDF is: being made, ready to save, being saved, or not made. */
export type WorksheetExportView =
  | { readonly kind: 'preparing' }
  | { readonly kind: 'ready'; readonly bytes: Uint8Array }
  | { readonly kind: 'saving'; readonly bytes: Uint8Array }
  | { readonly kind: 'failed' };
