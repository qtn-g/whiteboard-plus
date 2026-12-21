import { STROKE_SHAPE } from '../../ink/ink.constants';
import { BOARD_BACKGROUNDS } from '../../shared.constants';
import { isKeyOf, isRecord, isTime } from '../storage/settings.guards';
import { WORKSHEET_MAX_BYTES } from '../storage/storage.constants';

import type { BackupManifest, BackupManifestWorksheet } from '../../types/backup.types';
import type { InkPoint, Stroke } from '../../types/ink.types';
import type { Board, Worksheet } from '../../types/storage.types';

// What a backup file holds is checked whole before anything of it is written: it may come from anywhere, be cut short,
// or have been changed by hand. One record that does not read refuses the file.

const isArrayOf = <T>(value: unknown, isItem: (item: unknown) => item is T): value is readonly T[] =>
  Array.isArray(value) && value.every(isItem);

const isId = (value: unknown): value is string => typeof value === 'string' && value.length > 0;

const isInkPoint = (value: unknown): value is InkPoint =>
  Array.isArray(value) && value.length === 2 && value.every(isTime);

/** A stroke the ink draws: a tool that leaves one, a colour, a size, and at least one point. */
const isStroke = (value: unknown): value is Stroke =>
  isRecord(value) &&
  isKeyOf(STROKE_SHAPE, value.tool) &&
  typeof value.color === 'string' &&
  isTime(value.size) &&
  value.size > 0 &&
  isArrayOf(value.points, isInkPoint) &&
  value.points.length > 0;

const isStrokes = (value: unknown): value is readonly Stroke[] => isArrayOf(value, isStroke);

/** None, on a board kept before boards had one; else one the app offers. */
const isBackground = (value: unknown): value is Board['background'] =>
  value === undefined || BOARD_BACKGROUNDS.some((background) => background === value);

const isBoard = (value: unknown): value is Board =>
  isRecord(value) &&
  isId(value.id) &&
  isTime(value.createdAt) &&
  isTime(value.updatedAt) &&
  isStrokes(value.strokes) &&
  isBackground(value.background);

const isPageCount = (value: unknown): value is number => Number.isInteger(value) && Number(value) >= 1;

/** A worksheet with as many pages of ink as it has pages, shown on one of them. */
const isWorksheet = (value: unknown): value is Worksheet =>
  isRecord(value) &&
  isId(value.id) &&
  typeof value.name === 'string' &&
  isPageCount(value.pageCount) &&
  isArrayOf(value.pages, isStrokes) &&
  value.pages.length === value.pageCount &&
  typeof value.picture === 'string' &&
  isPageCount(value.pageShown) &&
  value.pageShown <= value.pageCount &&
  isTime(value.createdAt) &&
  isTime(value.updatedAt);

/** A PDF's size as a worksheet may have it: the size limit included. */
const isFileSize = (value: unknown): value is number =>
  Number.isInteger(value) && Number(value) >= 0 && Number(value) <= WORKSHEET_MAX_BYTES;

const isManifestWorksheet = (value: unknown): value is BackupManifestWorksheet =>
  isRecord(value) && isWorksheet(value.worksheet) && isFileSize(value.fileSize);

/** Each id once: a file that names one board twice would leave which one wins to chance. */
const hasUniqueIds = (ids: readonly string[]): boolean => new Set(ids).size === ids.length;

export const isBackupManifest = (value: unknown): value is BackupManifest =>
  isRecord(value) &&
  isTime(value.savedAt) &&
  isArrayOf(value.boards, isBoard) &&
  isArrayOf(value.worksheets, isManifestWorksheet) &&
  hasUniqueIds(value.boards.map((board) => board.id)) &&
  hasUniqueIds(value.worksheets.map(({ worksheet }) => worksheet.id));
