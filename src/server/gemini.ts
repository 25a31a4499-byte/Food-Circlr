import { GoogleGenAI } from '@google/genai';
import type { ChatMessage, DonationDraft } from '../lib/types.ts';

const REQUIRED_FIELDS: Array<keyof DonationDraft> = [
  'foodName',
  'dietType',
  'quantity',
  'unit',
  'preparedAt',
  'storageCondition',
  'pickupAddress',
  'pickupWindowStart',
  'collectionDeadline',
];

const FIELD_LABELS: Record<string, string> = {
  foodName: 'Food description',
  foodCategory: 'Food category',
  dietType: 'Vegetarian / Non-vegetarian type',
  quantity: 'Quantity',
  unit: 'Unit (meals, kg, trays, packs)',
  preparedAt: 'Preparation date & time',
  storageCondition: 'Storage conditions',
  temperatureCelsius: 'Current temperature (°C)',
  allergens: 'Allergen details',
  packagingAvailable: 'Packaging availability',
  pickupAddress: 'Pickup address',
  city: 'City',
  pickupWindowStart: 'Available pickup start time',
  collectionDeadline: 'Collection deadline',
  transportNeeded: 'Whether transport/volunteers are needed',
};

function getMissingFields(draft: DonationDraft): string[] {
  return REQUIRED_FIELDS.filter((field) => {
    const val = draft[field];
    if (val === undefined || val === null) return true;
    if (typeof val === 'string' && val.trim().length === 0) return true;
    if (typeof val === 'number' && (!Number.isFinite(val) || val <= 0)) return true;
    return false;
  }).map((f) => FIELD_LABELS[f] || f);
}

const TOOLS = [
  {
    type: 'function' as const,
    name: 'update_donation_draft',
    description:
      'Record structured surplus food donation fields extracted strictly from the user message. NEVER invent or guess fields the user has not explicitly provided.',
    parameters: {
      type: 'object',
      properties: {
        foodName: { type: 'string', description: 'Short descriptive name of the surplus food (e.g., Vegetarian Dal Rice & Sabzi Meals).' },
        foodCategory: { type: 'string', description: 'Category such as Cooked Meals, Bakery, Fresh Produce, Dairy & Sweets, Packaged Goods, or Event Banquet.' },
        dietType: { type: 'string', enum: ['veg', 'non_veg', 'vegan', 'jain'] },
        quantity: { type: 'number', description: 'Numeric quantity (must be positive).' },
        unit: { type: 'string', enum: ['meals', 'kg', 'trays', 'packs'] },
        preparedAt: { type: 'string', description: 'Preparation time in ISO 8601 format (IST or relative to current local time provided in system instructions).' },
        storageCondition: { type: 'string', description: 'Current storage condition, e.g., Hot-holding (insulated), Refrigerated (chilled), Frozen, or Ambient/room temperature.' },
        temperatureCelsius: { type: 'number', description: 'Numeric temperature observation in Celsius if explicitly stated by the user.' },
        allergens: { type: 'string', description: 'Allergens explicitly mentioned (e.g., Dairy, Nuts, Gluten, or None declared).' },
        packagingAvailable: { type: 'boolean', description: 'Whether food-grade sealed packaging is available.' },
        packagingNotes: { type: 'string', description: 'Packaging details (e.g., Aluminium trays, steel drums, kraft boxes).' },
        pickupAddress: { type: 'string', description: 'Complete pickup address or venue name.' },
        city: { type: 'string', description: 'Indian city name (e.g., Rajahmundry, Hyderabad, Vijayawada, Bengaluru).' },
        pickupWindowStart: { type: 'string', description: 'Earliest pickup time in ISO 8601 format.' },
        collectionDeadline: { type: 'string', description: 'Latest collection deadline in ISO 8601 format.' },
        transportNeeded: { type: 'boolean', description: 'True if donor needs volunteers or transport vehicle; false if donor can drop off.' },
        isUrgentRescue: { type: 'boolean', description: 'True if this is an unexpected Event Rescue surplus needing rapid dispatch.' },
      },
    },
  },
  {
    type: 'function' as const,
    name: 'flag_safety_notice',
    description:
      'Record a factual food-safety observation or reminder that human FSSAI inspection is required. NEVER approve or certify food safety.',
    parameters: {
      type: 'object',
      properties: {
        notice: { type: 'string', description: 'Clear neutral notice about missing temperature, long holding time, allergen check, or mandatory human verification.' },
      },
      required: ['notice'],
    },
  },
  {
    type: 'function' as const,
    name: 'prepare_donation_confirmation',
    description:
      'Signal that all required fields have been collected and the structured donation summary card should be displayed to the user for explicit confirmation before submission.',
    parameters: {
      type: 'object',
      properties: {
        summaryLine: { type: 'string', description: 'One concise summary line for the confirmation card.' },
      },
      required: ['summaryLine'],
    },
  },
];

function createGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env['GEMINI_API_KEY'];
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY' || apiKey.trim().length < 10) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

export interface ChatTurnResult {
  reply: string;
  draft: DonationDraft;
  missingFields: string[];
  safetyNotice?: string;
  readyToConfirm: boolean;
  previousInteractionId?: string;
  modelUsed: string;
}

export async function runDonationChatTurn(params: {
  userMessage: string;
  existingDraft: DonationDraft;
  history: ChatMessage[];
  previousInteractionId?: string | null;
  contextLabel?: string;
  defaultCity?: string;
  defaultAddress?: string;
  isEventRescue?: boolean;
}): Promise<ChatTurnResult> {
  const ai = createGeminiClient();
  if (!ai) {
    throw new Error(
      'GEMINI_API_KEY is not configured on the server. Please add your Gemini API key in Settings → Secrets to enable the AI Donation Assistant.'
    );
  }

  let draft: DonationDraft = { ...params.existingDraft };
  if (params.isEventRescue) {
    draft.isUrgentRescue = true;
  }

  let safetyNotice: string | undefined;
  let modelCalledConfirm = false;

  const nowIso = new Date().toISOString();
  const contextNote = params.contextLabel ? `Context: ${params.contextLabel}.` : '';
  const defaultLocNote =
    params.defaultAddress || params.defaultCity
      ? `Known partner location (use ONLY if the user confirms pickup is at their premises): ${[params.defaultAddress, params.defaultCity].filter(Boolean).join(', ')}.`
      : '';

  const systemInstruction = [
    'You are the Food Circle AI Donation Coordinator for India.',
    'Your role is to politely, efficiently, and naturally collect complete structured surplus food donation details through conversation.',
    `Current server timestamp (UTC ISO): ${nowIso}. Assume Indian Standard Time (IST, UTC+5:30) when users mention clock times like "today at 11 AM" or "between 2 PM and 4 PM".`,
    contextNote,
    defaultLocNote,
    `Current collected donation draft JSON: ${JSON.stringify(draft)}.`,
    `Currently missing required fields: ${JSON.stringify(getMissingFields(draft))}.`,
    'STRICT RULES:',
    '1. ALWAYS call update_donation_draft whenever the user shares ANY food, quantity, time, storage, temperature, packaging, allergen, address, city, or transport details.',
    '2. NEVER invent, fabricate, or assume food information, quantities, preparation times, temperatures, or addresses the user did not provide.',
    '3. NEVER approve food safety, declare food safe to eat, accept NGO requests, or assign volunteers. If food has been kept over 3 hours, at room temperature, or lacks a temperature reading, call flag_safety_notice reminding them that human FSSAI-aligned inspection is required before dispatch.',
    '4. Ask 1–2 concise, friendly follow-up questions to gather the remaining missing fields without overwhelming the user.',
    '5. When all required fields are collected, call prepare_donation_confirmation and invite the user to review the summary card and click "Confirm & Submit Donation".',
    '6. Keep responses crisp, professional, warm, and free of markdown clutter.',
  ]
    .filter(Boolean)
    .join('\n');

  const applyToolCalls = (steps: unknown[]) => {
    const resultSteps: Array<{
      type: 'function_result';
      call_id: string;
      name: string;
      result: string;
    }> = [];

    for (const rawStep of steps) {
      const step = rawStep as {
        type?: string;
        id?: string;
        name?: string;
        arguments?: Record<string, unknown>;
      };
      if (step.type !== 'function_call' || !step.id || !step.name) continue;

      const args = step.arguments ?? {};
      if (step.name === 'update_donation_draft') {
        const clean: Partial<DonationDraft> = {};
        if (typeof args.foodName === 'string' && args.foodName.trim()) clean.foodName = args.foodName.trim();
        if (typeof args.foodCategory === 'string' && args.foodCategory.trim()) clean.foodCategory = args.foodCategory.trim();
        if (typeof args.dietType === 'string' && ['veg', 'non_veg', 'vegan', 'jain'].includes(args.dietType)) {
          clean.dietType = args.dietType as DonationDraft['dietType'];
        }
        if (typeof args.quantity === 'number' && Number.isFinite(args.quantity) && args.quantity > 0) {
          clean.quantity = Math.round(args.quantity);
        }
        if (typeof args.unit === 'string' && ['meals', 'kg', 'trays', 'packs'].includes(args.unit)) {
          clean.unit = args.unit as DonationDraft['unit'];
        }
        if (typeof args.preparedAt === 'string' && !Number.isNaN(Date.parse(args.preparedAt))) {
          clean.preparedAt = args.preparedAt;
        }
        if (typeof args.storageCondition === 'string' && args.storageCondition.trim()) {
          clean.storageCondition = args.storageCondition.trim();
        }
        if (typeof args.temperatureCelsius === 'number' && Number.isFinite(args.temperatureCelsius)) {
          clean.temperatureCelsius = args.temperatureCelsius;
        }
        if (typeof args.allergens === 'string' && args.allergens.trim()) {
          clean.allergens = args.allergens.trim();
        }
        if (typeof args.packagingAvailable === 'boolean') {
          clean.packagingAvailable = args.packagingAvailable;
        }
        if (typeof args.packagingNotes === 'string' && args.packagingNotes.trim()) {
          clean.packagingNotes = args.packagingNotes.trim();
        }
        if (typeof args.pickupAddress === 'string' && args.pickupAddress.trim()) {
          clean.pickupAddress = args.pickupAddress.trim();
        }
        if (typeof args.city === 'string' && args.city.trim()) {
          clean.city = args.city.trim();
        }
        if (typeof args.pickupWindowStart === 'string' && !Number.isNaN(Date.parse(args.pickupWindowStart))) {
          clean.pickupWindowStart = args.pickupWindowStart;
        }
        if (typeof args.collectionDeadline === 'string' && !Number.isNaN(Date.parse(args.collectionDeadline))) {
          clean.collectionDeadline = args.collectionDeadline;
        }
        if (typeof args.transportNeeded === 'boolean') {
          clean.transportNeeded = args.transportNeeded;
        }
        if (typeof args.isUrgentRescue === 'boolean') {
          clean.isUrgentRescue = args.isUrgentRescue;
        }
        draft = { ...draft, ...clean };
        const missing = getMissingFields(draft);
        resultSteps.push({
          type: 'function_result',
          call_id: step.id,
          name: step.name,
          result: JSON.stringify({ status: 'draft_updated', draft, missingFields: missing }),
        });
      } else if (step.name === 'flag_safety_notice') {
        if (typeof args.notice === 'string' && args.notice.trim()) {
          safetyNotice = args.notice.trim();
        }
        resultSteps.push({
          type: 'function_result',
          call_id: step.id,
          name: step.name,
          result: JSON.stringify({ status: 'notice_recorded', humanReviewRequired: true }),
        });
      } else if (step.name === 'prepare_donation_confirmation') {
        const missing = getMissingFields(draft);
        if (missing.length === 0) {
          modelCalledConfirm = true;
          resultSteps.push({
            type: 'function_result',
            call_id: step.id,
            name: step.name,
            result: JSON.stringify({ status: 'ready_for_user_confirmation', draft }),
          });
        } else {
          resultSteps.push({
            type: 'function_result',
            call_id: step.id,
            name: step.name,
            result: JSON.stringify({
              status: 'incomplete_draft',
              missingFields: missing,
              instruction: 'Please ask the user for the missing fields before confirming.',
            }),
          });
        }
      }
    }

    return resultSteps;
  };

  let interaction = await ai.interactions.create({
    model: 'gemini-helium',
    input: params.userMessage,
    ...(params.previousInteractionId
      ? { previous_interaction_id: params.previousInteractionId }
      : {}),
    system_instruction: systemInstruction,
    tools: TOOLS,
  });

  // Handle up to 2 continuation rounds for function calls
  for (let round = 0; round < 2; round++) {
    const steps = (interaction.steps ?? []) as unknown[];
    const resultSteps = applyToolCalls(steps);
    if (resultSteps.length === 0) break;

    interaction = await ai.interactions.create({
      model: 'gemini-helium',
      previous_interaction_id: interaction.id,
      input: resultSteps,
      system_instruction: systemInstruction,
      tools: TOOLS,
    });
  }

  const missingFields = getMissingFields(draft);
  const readyToConfirm = missingFields.length === 0 || (modelCalledConfirm && missingFields.length === 0);
  const reply =
    interaction.output_text?.trim() ||
    (readyToConfirm
      ? 'I have captured all required details for your surplus donation. Please review the summary card below and click "Confirm & Submit Donation" to initiate NGO matching.'
      : `Thank you! To complete your donation request, could you please share: ${missingFields.slice(0, 2).join(' and ')}?`);

  return {
    reply,
    draft,
    missingFields,
    safetyNotice,
    readyToConfirm,
    previousInteractionId: interaction.id,
    modelUsed: 'gemini-helium',
  };
}
