import { PERCENT } from '../shared.constants';

/** The split as the teacher reads it, left then right, in whole percents: 0.42 gives "42 / 58". */
export const ratioLabel = (ratio: number): string => {
  const start = Math.round(ratio * PERCENT);
  return `${start} / ${PERCENT - start}`;
};

/** The ratio a step away, in whole percents: steps of 0.05 add up without drifting to 0.6000000001. */
export const stepRatio = ({ ratio, step }: { readonly ratio: number; readonly step: number }): number =>
  Math.round((ratio + step) * PERCENT) / PERCENT;
