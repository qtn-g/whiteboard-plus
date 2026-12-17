import { describe, expect, it } from 'vitest';

import { sourceOf } from '../../src/apps/screen/screen-source';
import { FakeTrack } from './support/fake-capture';

describe('sourceOf', () => {
  it('names the source by the title the browser gives', () => {
    expect(sourceOf(new FakeTrack({ label: ' Keynote — Les fractions ' }))).toEqual({
      kind: 'named',
      name: 'Keynote — Les fractions',
    });
  });

  it.each([
    ['window:1234:0', 'window', 'window'],
    ['screen:0:0', 'monitor', 'monitor'],
    ['web-contents-media-stream://12:3', 'browser', 'browser'],
    ['', 'monitor', 'monitor'],
  ])('names a source the browser labels %j by its kind, %s, as %s', (label, displaySurface, surface) => {
    expect(sourceOf(new FakeTrack({ displaySurface, label }))).toEqual({ kind: 'surface', surface });
  });

  it('calls a source of unknown kind a window, as the picker offers windows first', () => {
    expect(sourceOf(new FakeTrack({ displaySurface: 'application', label: '' }))).toEqual({
      kind: 'surface',
      surface: 'window',
    });
    expect(sourceOf(undefined)).toEqual({ kind: 'surface', surface: 'window' });
  });
});
