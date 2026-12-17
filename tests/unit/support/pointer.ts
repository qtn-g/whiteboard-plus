/** A finger, or the board's pointer: down, along some points, up. */
export const pointer = (target: Element, { id = 1, primary = true }: { id?: number; primary?: boolean } = {}) => {
  const fire = (type: string, [clientX, clientY]: readonly [number, number]): void => {
    target.dispatchEvent(
      new PointerEvent(type, { bubbles: true, button: 0, clientX, clientY, isPrimary: primary, pointerId: id }),
    );
  };
  return {
    cancel: (at: readonly [number, number]) => fire('pointercancel', at),
    down: (at: readonly [number, number]) => fire('pointerdown', at),
    move: (...points: readonly (readonly [number, number])[]) => {
      points.forEach((at) => {
        fire('pointermove', at);
      });
    },
    up: (at: readonly [number, number]) => fire('pointerup', at),
  };
};
