import { DOWNLOAD_URL_LIFETIME } from './ink.constants';

const twoDigits = (value: number): string => String(value).padStart(2, '0');

/** A file name's date and time, in local time, sorted as text sorts: 2026-12-17 14.30. */
export const fileStamp = (date: Date): string =>
  `${date.getFullYear()}-${twoDigits(date.getMonth() + 1)}-${twoDigits(date.getDate())} ${twoDigits(date.getHours())}.${twoDigits(date.getMinutes())}`;

/** Saves a blob as a file, in the browser's downloads: nothing leaves the Mac. */
export const downloadBlob = (blob: Blob, fileName: string): void => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), DOWNLOAD_URL_LIFETIME);
};
