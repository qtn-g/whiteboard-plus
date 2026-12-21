import { FILE_DOWNLOAD_URL_LIFETIME_MS } from './file-save.constants';

/**
 * Puts a file in the browser's downloads: nothing leaves the Mac. Synchronous on purpose: Safari downloads only from
 * within the tap that asked. Its address lives on a while, as Safari reads it after the tap.
 */
export const downloadBlob = (blob: Blob, name: string): void => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), FILE_DOWNLOAD_URL_LIFETIME_MS);
};
