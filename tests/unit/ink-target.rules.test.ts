import { describe, expect, it } from 'vitest';

import { rememberColor, shownRecentColors } from '../../src/services/ink-target/ink-target.rules';

describe('shownRecentColors', () => {
  it('shows the colours used last, never the one chosen, two at most', () => {
    expect(shownRecentColors({ chosen: 'red', recent: ['red', 'green'] })).toEqual(['green']);
    expect(shownRecentColors({ chosen: 'black', recent: undefined })).toEqual(['blue', 'red']);
    expect(shownRecentColors({ chosen: 'blue', recent: undefined })).toEqual(['black', 'red']);
  });
});

describe('rememberColor', () => {
  it('puts the colour given up first, takes out the one chosen, and forgets the oldest', () => {
    expect(rememberColor({ from: 'black', recent: ['blue', 'red'], to: 'green' })).toEqual(['black', 'blue']);
    expect(rememberColor({ from: 'black', recent: ['blue', 'red'], to: 'red' })).toEqual(['black', 'blue']);
  });

  it('changes nothing for the colour already chosen', () => {
    expect(rememberColor({ from: 'red', recent: ['blue'], to: 'red' })).toEqual(['blue']);
  });
});
