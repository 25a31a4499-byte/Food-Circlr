import { eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { safetyRules } from '../db/schema.ts';

export interface SafetyEvaluationInput {
  foodCategory: string;
  preparedAt: Date;
  storageCondition: string;
  temperatureCelsius?: number | null;
  allergens?: string | null;
  packagingAvailable: boolean;
  collectionDeadline: Date;
}

export interface SafetyEvaluationResult {
  safetyStatus: 'pending_review' | 'flagged';
  flags: string[];
  recommendedAction: string;
}

export async function getActiveSafetyRules() {
  const rows = await db.select().from(safetyRules).where(eq(safetyRules.isActive, true));
  return rows;
}

export async function evaluateDonationSafety(
  input: SafetyEvaluationInput
): Promise<SafetyEvaluationResult> {
  const flags: string[] = [];
  const rules = await getActiveSafetyRules();
  const categoryKey = input.foodCategory.toLowerCase().includes('cooked') ||
    input.foodCategory.toLowerCase().includes('meal') ||
    input.foodCategory.toLowerCase().includes('biryani')
    ? 'cooked_meals'
    : input.foodCategory.toLowerCase().includes('dairy') ||
        input.foodCategory.toLowerCase().includes('sweet')
      ? 'dairy_sweets'
      : input.foodCategory.toLowerCase().includes('bakery')
        ? 'bakery'
        : 'cooked_meals';

  const rule =
    rules.find((r) => r.ruleKey === categoryKey) ??
    rules[0] ?? {
      maxHoursSincePrep: 4,
      minHotTempC: 60,
      maxColdTempC: 5,
      requireAllergens: true,
      requirePackaging: true,
    };

  const now = new Date();
  const hoursSincePrep = (now.getTime() - input.preparedAt.getTime()) / (1000 * 60 * 60);
  const hoursUntilDeadline =
    (input.collectionDeadline.getTime() - input.preparedAt.getTime()) / (1000 * 60 * 60);

  if (hoursSincePrep > rule.maxHoursSincePrep) {
    flags.push(
      `Prepared ${hoursSincePrep.toFixed(1)}h ago (exceeds ${rule.maxHoursSincePrep}h window for ${categoryKey.replace('_', ' ')}).`
    );
  }

  if (hoursUntilDeadline > rule.maxHoursSincePrep + 2) {
    flags.push(
      `Collection window spans ${hoursUntilDeadline.toFixed(1)}h from preparation — verify holding temperature.`
    );
  }

  const storageLower = input.storageCondition.toLowerCase();
  if (typeof input.temperatureCelsius === 'number' && !Number.isNaN(input.temperatureCelsius)) {
    if (
      storageLower.includes('hot') &&
      typeof rule.minHotTempC === 'number' &&
      input.temperatureCelsius < rule.minHotTempC
    ) {
      flags.push(
        `Hot-holding temperature ${input.temperatureCelsius}°C is below recommended ${rule.minHotTempC}°C threshold.`
      );
    }
    if (
      (storageLower.includes('cold') || storageLower.includes('refrigerat') || storageLower.includes('chilled')) &&
      typeof rule.maxColdTempC === 'number' &&
      input.temperatureCelsius > rule.maxColdTempC
    ) {
      flags.push(
        `Cold-holding temperature ${input.temperatureCelsius}°C exceeds recommended ${rule.maxColdTempC}°C threshold.`
      );
    }
  } else if (storageLower.includes('room') || storageLower.includes('ambient')) {
    if (categoryKey === 'cooked_meals' || categoryKey === 'dairy_sweets') {
      flags.push('Ambient storage reported for perishable food — temperature reading required before dispatch.');
    }
  }

  if (rule.requirePackaging && !input.packagingAvailable) {
    flags.push('Food-grade sealed packaging not confirmed — volunteers must bring insulated crates.');
  }

  if (rule.requireAllergens && (!input.allergens || input.allergens.trim().length === 0)) {
    flags.push('Allergen declaration is missing — confirm dairy, nuts, gluten, or soy status.');
  }

  // NEVER automatically mark a donation "approved" — human FSSAI inspection is mandatory.
  return {
    safetyStatus: flags.length > 0 ? 'flagged' : 'pending_review',
    flags,
    recommendedAction:
      flags.length > 0
        ? 'Requires mandatory Food Safety Officer inspection before pickup dispatch.'
        : 'Awaiting standard human FSSAI-aligned receiving inspection.',
  };
}
