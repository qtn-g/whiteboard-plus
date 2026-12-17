const twoDigits = (value: number): string => String(value).padStart(2, '0');

/** A file name's date and time, in local time, sorted as text sorts: 2026-12-17 14.30. */
export const fileStamp = (date: Date): string =>
  `${date.getFullYear()}-${twoDigits(date.getMonth() + 1)}-${twoDigits(date.getDate())} ${twoDigits(date.getHours())}.${twoDigits(date.getMinutes())}`;

/**
 * Saves a canvas as a PNG file, in the browser's downloads: nothing leaves the Mac. Synchronous on purpose: Safari
 * downloads only from within the tap that asked, which an asynchronous `toBlob` would have left.
 */
export const downloadCanvas = (canvas: HTMLCanvasElement, fileName: string): void => {
  const link = document.createElement('a');
  link.href = canvas.toDataURL('image/png');
  link.download = fileName;
  link.click();
};
