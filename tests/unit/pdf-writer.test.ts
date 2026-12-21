import { degrees, PDFDict, PDFDocument, PDFName, PDFNumber, StandardFonts } from 'pdf-lib';
import { describe, expect, it } from 'vitest';

import { INK_COLORS } from '../../src/ink/ink.constants';
import { writeInkedPdf } from '../../src/services/pdf/pdf-writer';

import type { PDFPage } from 'pdf-lib';
import type { Stroke } from '../../src/types/ink.types';

const A4: [number, number] = [595, 842];

const stroke = (tool: Stroke['tool']): Stroke => ({
  color: INK_COLORS.red,
  points: [
    [100, 100],
    [200, 120],
    [300, 160],
  ],
  size: 6,
  tool,
});

/** A worksheet of three pages with text: the second landscape, its file turning it a quarter. */
const worksheetBytes = async (): Promise<ArrayBuffer> => {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const sizes: [number, number][] = [A4, [842, 595], A4];
  sizes.forEach((size, index) => {
    const page = pdf.addPage(size);
    page.drawText(`Fiche ${index + 1} / 3`, { font, size: 24, x: 72, y: 500 });
  });
  pdf.getPage(1).setRotation(degrees(90));
  const bytes = await pdf.save();
  return bytes.slice().buffer;
};

/** The opacities a page's ink is painted with, from its graphics states. */
const opacitiesOf = (page: PDFPage): number[] => {
  const states = page.node.Resources()?.lookupMaybe(PDFName.of('ExtGState'), PDFDict);
  return (states?.values() ?? []).flatMap((state) => {
    const opacity = page.doc.context.lookupMaybe(state, PDFDict)?.lookupMaybe(PDFName.of('ca'), PDFNumber);
    return opacity ? [opacity.asNumber()] : [];
  });
};

describe('writeInkedPdf', () => {
  it('gives back every page of the file, in order, at its size, each page’s ink over it', async () => {
    const written = await writeInkedPdf({ bytes: await worksheetBytes(), pages: [[stroke('pen')], []] });
    if (!written.ok) {
      throw new Error(`Not written: ${written.error}`);
    }

    expect(new TextDecoder().decode(written.value.slice(0, 5))).toBe('%PDF-');
    const pdf = await PDFDocument.load(written.value);
    expect(pdf.getPages().map((page) => [page.getWidth(), page.getHeight(), page.getRotation().angle])).toEqual([
      [595, 842, 0],
      [842, 595, 90],
      [595, 842, 0],
    ]);
    expect(pdf.getPages().map(opacitiesOf)).toEqual([[1], [], []]);
  });

  it('paints the highlighter translucent, as on the board, and the pen opaque', async () => {
    const written = await writeInkedPdf({
      bytes: await worksheetBytes(),
      pages: [[], [stroke('highlighter')], [stroke('pen')]],
    });
    if (!written.ok) {
      throw new Error(`Not written: ${written.error}`);
    }

    const pdf = await PDFDocument.load(written.value);
    expect(pdf.getPages().map(opacitiesOf)).toEqual([[], [0.4], [1]]);
  });

  it('says a file it cannot read is damaged', async () => {
    const bytes = new TextEncoder().encode('%PDF-1.7\nnot a worksheet').buffer;

    expect(await writeInkedPdf({ bytes, pages: [] })).toEqual({ error: 'damaged', ok: false });
  });
});
