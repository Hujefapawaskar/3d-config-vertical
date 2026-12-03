import type { LengthUnit } from '@/lib/units';

/** Number-field settings for lengths shown in the customer's unit (values are stored in mm). */
export const LENGTH_FIELD: Record<LengthUnit, { step: number; precision: number; suffix: string }> = {
  in: { step: 0.1, precision: 1, suffix: 'in' },
  cm: { step: 0.5, precision: 1, suffix: 'cm' },
};
