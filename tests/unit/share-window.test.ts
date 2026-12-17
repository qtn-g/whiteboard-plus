import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SCREEN_APP_ID } from '../../src/apps/screen/screen.constants';
import { createInitialLayout } from '../../src/services/layout/layout.rules';
import { createLayoutService } from '../../src/services/layout/layout.service';
import { createScreenShareService } from '../../src/services/screen-share/screen-share.service';
import { LAUNCHER_APP_ID } from '../../src/shared.constants';
import { stopShareWithItsWindow } from '../../src/shell/share-window';
import { fakeDevices, sharing } from './support/fake-capture';

const WHITEBOARD = 'whiteboard';

/** The whiteboard on the left, the shared screen on the right, focused. */
const sharedBeside = async () => {
  const layout = createLayoutService(createInitialLayout());
  const screenShare = createScreenShareService(() => fakeDevices(sharing));
  layout.openApp(WHITEBOARD);
  layout.split(SCREEN_APP_ID);
  await screenShare.start();
  const [board, screen] = layout.current().panes.map((pane) => pane.id);
  return { board: board ?? '', layout, screen: screen ?? '', screenShare };
};

const follow = ({ layout, screenShare }: Awaited<ReturnType<typeof sharedBeside>>, signal: AbortSignal) => {
  const onStopped = vi.fn();
  stopShareWithItsWindow({ layout, onStopped, screenShare, signal });
  return onStopped;
};

describe('stopShareWithItsWindow', () => {
  let controller = new AbortController();

  beforeEach(() => {
    controller = new AbortController();
  });

  afterEach(() => controller.abort());

  it('stops the capture once the screen pane is closed, the other pane taking the board', async () => {
    const shared = await sharedBeside();
    const stream = shared.screenShare.current();
    const onStopped = follow(shared, controller.signal);

    shared.layout.unsplit(shared.board);

    expect(shared.screenShare.current()).toBeUndefined();
    expect(stream?.track.isStopped).toBe(true);
    expect(onStopped).toHaveBeenCalledOnce();
  });

  it('says nothing once the browser ended the share before its window closed', async () => {
    const shared = await sharedBeside();
    const onStopped = follow(shared, controller.signal);

    shared.screenShare.stop();
    shared.layout.unsplit(shared.board);

    expect(onStopped).not.toHaveBeenCalled();
  });

  it('stops the capture once the screen pane shows another app', async () => {
    const shared = await sharedBeside();
    follow(shared, controller.signal);

    shared.layout.openApp(LAUNCHER_APP_ID, shared.screen);

    expect(shared.screenShare.current()).toBeUndefined();
  });

  it('keeps sharing while a pane still shows the screen: swapped, resized, focused, or kept alone', async () => {
    const shared = await sharedBeside();
    const onStopped = follow(shared, controller.signal);

    shared.layout.swap();
    shared.layout.setRatio(0.3);
    shared.layout.focus(shared.board);
    shared.layout.unsplit(shared.screen);

    expect(shared.screenShare.current()).toBeDefined();
    expect(onStopped).not.toHaveBeenCalled();
  });

  it('keeps sharing while the other pane shows the screen too', async () => {
    const shared = await sharedBeside();
    follow(shared, controller.signal);

    shared.layout.openApp(SCREEN_APP_ID, shared.board);
    shared.layout.unsplit(shared.board);

    expect(shared.screenShare.current()).toBeDefined();
  });

  it('follows the layout no more once its signal aborts', async () => {
    const shared = await sharedBeside();
    follow(shared, controller.signal);

    controller.abort();
    shared.layout.unsplit(shared.board);

    expect(shared.screenShare.current()).toBeDefined();
  });
});
