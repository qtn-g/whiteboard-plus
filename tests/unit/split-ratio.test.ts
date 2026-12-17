import { describe, expect, it } from 'vitest';

import { ratioLabel, stepRatio } from '../../src/shell/split-ratio';

describe('ratioLabel', () => {
  it('says the split in whole percents, left then right', () => {
    expect(ratioLabel(0.42)).toBe('42 / 58');
    expect(ratioLabel(0.304)).toBe('30 / 70');
  });
});

describe('stepRatio', () => {
  it('steps in whole percents, without drifting', () => {
    expect(stepRatio({ ratio: 0.55, step: 0.05 })).toBe(0.6);
    expect(stepRatio({ ratio: 0.15, step: -0.05 })).toBe(0.1);
  });
});
