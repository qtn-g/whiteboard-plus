type At = readonly [number, number];

/** A finger, or the board's pointer: down, along some points with its button pressed, up. */
export const pointer = (target: Element, { id = 1, primary = true }: { id?: number; primary?: boolean } = {}) => {
  const fire = (type: string, { at: [clientX, clientY], buttons }: { at: At; buttons: number }): void => {
    target.dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        button: 0,
        buttons,
        clientX,
        clientY,
        isPrimary: primary,
        pointerId: id,
      }),
    );
  };
  return {
    cancel: (at: At) => fire('pointercancel', { at, buttons: 0 }),
    down: (at: At) => fire('pointerdown', { at, buttons: 1 }),
    /** The pointer moves with no button pressed: it came up where the target could not see it. */
    hover: (at: At) => fire('pointermove', { at, buttons: 0 }),
    /** The browser took the pointer's capture away, without a pointerup. */
    lose: (at: At) => fire('lostpointercapture', { at, buttons: 0 }),
    move: (...points: readonly At[]) => {
      points.forEach((at) => {
        fire('pointermove', { at, buttons: 1 });
      });
    },
    up: (at: At) => fire('pointerup', { at, buttons: 0 }),
  };
};
