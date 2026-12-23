import { useState, useRef, useEffect } from 'react';
import {
  Send,
  CheckCircle2,
  ShieldAlert,
  RotateCcw,
  Loader2,
  ArrowRight,
  X,
} from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import type { ChatMessage, DonationDraft, DonationRecord, NgoMatchCandidate } from '../lib/types.ts';
import { formatDateTimeIN, humanizeLabel } from '../lib/utils.ts';

const WELCOME_MSG: ChatMessage = {
  role: 'assistant',
  content:
    'Welcome to Food Circle! Do you have surplus food available for donation today? Tell me the food type, approximate quantity, and where it is located — I will collect the structured details step by step.',
  timestamp: new Date().toISOString(),
};

const QUICK_PROMPTS = [
  'I have 100 vegetarian meals from ABC Restaurant, Rajahmundry.',
  'Prepared today at 11 AM, kept hot at 65°C in sealed steel drums.',
  'Pickup between 2 PM and 4 PM. Need volunteer transport.',
];

export function AiChatPanel({
  channel = 'dashboard',
  eventId,
  eventTitle,
  isSignedIn,
  onRequireSignIn,
  onDonationConfirmed,
  compact = false,
  onClose,
}: {
  channel?: 'dashboard' | 'floating' | 'event_rescue';
  eventId?: number;
  eventTitle?: string;
  isSignedIn: boolean;
  onRequireSignIn: () => void;
  onDonationConfirmed: (donation: DonationRecord, matches: NgoMatchCandidate[]) => void;
  compact?: boolean;
  onClose?: () => void;
}) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    channel === 'event_rescue'
      ? {
          role: 'assistant',
          content: `Event Rescue mode is active${eventTitle ? ` for ${eventTitle}` : ''}. Please share the actual confirmed surplus meal count, food description, preparation time, current holding temperature, and pickup deadline.`,
          timestamp: new Date().toISOString(),
        }
      : WELCOME_MSG,
  ]);
  const [sessionKey, setSessionKey] = useState<string | null>(null);
  const [draft, setDraft] = useState<DonationDraft>(
    channel === 'event_rescue' ? { isUrgentRescue: true } : {}
  );
  const [missingFields, setMissingFields] = useState<string[]>([]);
  const [safetyNotice, setSafetyNotice] = useState<string | undefined>();
  const [readyToConfirm, setReadyToConfirm] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedDonation, setSubmittedDonation] = useState<DonationRecord | null>(null);
  const [mobileTab, setMobileTab] = useState<'chat' | 'summary'>('chat');

  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading, readyToConfirm]);

  const sendMessage = async (textOverride?: string) => {
    const text = (textOverride ?? input).trim();
    if (!text || loading) return;
    setError(null);
    setInput('');
    const userMsg: ChatMessage = {
      role: 'user',
      content: text,
      timestamp: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setLoading(true);

    try {
      const res = await authFetch('/api/ai/chat', {
        method: 'POST',
        body: JSON.stringify({
          sessionKey,
          message: text,
          channel,
          eventId,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not reach the AI Donation Assistant.');
      }
      if (data.sessionKey) setSessionKey(data.sessionKey);
      if (data.draft) setDraft(data.draft);
      if (Array.isArray(data.missingFields)) setMissingFields(data.missingFields);
      if (data.safetyNotice) setSafetyNotice(data.safetyNotice);
      setReadyToConfirm(Boolean(data.readyToConfirm));

      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: data.reply,
          timestamp: new Date().toISOString(),
          draftSnapshot: data.draft,
          missingFields: data.missingFields,
          safetyNotice: data.safetyNotice,
          readyToConfirm: data.readyToConfirm,
        },
      ]);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to send message.');
    } finally {
      setLoading(false);
    }
  };

  const handleConfirm = async () => {
    if (!sessionKey) return;
    if (!isSignedIn) {
      onRequireSignIn();
      return;
    }
    setConfirming(true);
    setError(null);
    try {
      const res = await authFetch('/api/ai/confirm', {
        method: 'POST',
        body: JSON.stringify({ sessionKey }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Submission failed.');
      setSubmittedDonation(data.donation);
      setReadyToConfirm(false);
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: `Confirmed! Donation ID ${data.donation.donationCode} has been saved to Food Circle. Food safety status is "${humanizeLabel(data.donation.safetyStatus)}" — human inspection is required before pickup dispatch.`,
          timestamp: new Date().toISOString(),
        },
      ]);
      onDonationConfirmed(data.donation, data.matches || []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not confirm donation.');
    } finally {
      setConfirming(false);
    }
  };

  const handleReset = () => {
    setSessionKey(null);
    setDraft(channel === 'event_rescue' ? { isUrgentRescue: true } : {});
    setMissingFields([]);
    setSafetyNotice(undefined);
    setReadyToConfirm(false);
    setSubmittedDonation(null);
    setError(null);
    setMessages([WELCOME_MSG]);
  };

  const hasDraftData = Object.keys(draft).some(
    (k) => draft[k as keyof DonationDraft] !== undefined && k !== 'isUrgentRescue'
  );

  const filledCount = [
    draft.foodName,
    draft.foodCategory,
    draft.dietType,
    draft.quantity,
    draft.preparedAt,
    draft.storageCondition,
    draft.temperatureCelsius,
    draft.allergens,
    draft.packagingAvailable,
    draft.pickupAddress,
    draft.city,
    draft.pickupWindowStart,
    draft.collectionDeadline,
    draft.transportNeeded,
  ].filter((v) => v !== undefined && v !== '').length;

  return (
    <div
      className={`bg-white border border-[#E2E8E3] flex flex-col overflow-hidden ${
        compact
          ? 'rounded-2xl h-[min(540px,calc(100dvh-145px))] shadow-[0_24px_60px_rgba(18,61,44,0.22)]'
          : 'rounded-2xl h-[calc(100dvh-185px)] lg:h-[calc(100vh-140px)] min-h-[480px] lg:min-h-[580px]'
      }`}
    >
      {/* Header */}
      <div className="px-4 sm:px-5 py-3 sm:py-3.5 bg-[#123D2C] text-white flex items-center justify-between gap-3 shrink-0">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold truncate">
            {channel === 'event_rescue' ? 'Event Rescue AI Coordinator' : 'Food Circle AI Assistant'}
          </h3>
          <p className="text-[11px] sm:text-xs text-[#DDF4E7]/85 mt-0.5 truncate">
            Tell us about your food · People always verify before pickup
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleReset}
            title="Start new conversation"
            className="p-1.5 text-[#DDF4E7] hover:text-white hover:bg-white/10 rounded-lg transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close assistant"
              className="p-1.5 text-[#DDF4E7] hover:text-white hover:bg-white/10 rounded-lg transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Mobile Chat / Extracted Details Toggle (full-page mode only) */}
      {!compact && (
        <div className="lg:hidden grid grid-cols-2 border-b border-[#E2E8E3] bg-white shrink-0">
          <button
            type="button"
            onClick={() => setMobileTab('chat')}
            className={`py-2.5 text-xs font-semibold transition-colors border-b-2 ${
              mobileTab === 'chat'
                ? 'border-[#123D2C] text-[#123D2C]'
                : 'border-transparent text-[#55635A]'
            }`}
          >
            Chat
          </button>
          <button
            type="button"
            onClick={() => setMobileTab('summary')}
            className={`py-2.5 text-xs font-semibold transition-colors border-b-2 tabular-nums ${
              mobileTab === 'summary'
                ? 'border-[#123D2C] text-[#123D2C]'
                : 'border-transparent text-[#55635A]'
            }`}
          >
            Details ({filledCount}/14)
          </button>
        </div>
      )}

      {/* Main split body on desktop full-page mode */}
      <div className={`flex-1 flex min-h-0 ${compact ? 'flex-col' : 'flex-col lg:flex-row'}`}>
        {/* Conversation stream */}
        <div
          className={`flex-1 flex-col min-h-0 min-w-0 ${
            !compact && mobileTab === 'summary' ? 'hidden lg:flex' : 'flex'
          }`}
        >
          <div className="flex-1 overflow-y-auto p-3.5 sm:p-5 bg-[#F8FAF7] space-y-3.5">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap ${
                    m.role === 'user'
                      ? 'bg-[#123D2C] text-white'
                      : 'bg-white border border-[#E2E8E3] text-[#202923]'
                  }`}
                >
                  {m.content}
                </div>
              </div>
            ))}

            {safetyNotice && (
              <div className="bg-[#FEF3E6] border border-[#F49A43]/40 rounded-xl p-3 flex items-start gap-2.5 text-xs text-[#7C4209]">
                <ShieldAlert className="w-4 h-4 text-[#F49A43] shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold">Human FSSAI Verification Required: </span>
                  {safetyNotice}
                </div>
              </div>
            )}

            {/* Inline Confirmation Summary Card (especially useful in compact floating drawer) */}
            {(readyToConfirm || (compact && hasDraftData && readyToConfirm)) && (
              <div className="bg-[#EEF9F2] border border-[#16865B]/30 rounded-2xl p-4">
                <div className="flex items-center gap-2 text-[#123D2C] font-semibold text-sm">
                  <CheckCircle2 className="w-4 h-4 text-[#16865B]" />
                  Donation Summary Ready for Confirmation
                </div>
                <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
                  <div>
                    <dt className="text-[#55635A]">Food</dt>
                    <dd className="font-medium text-[#123D2C]">{draft.foodName || '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-[#55635A]">Quantity</dt>
                    <dd className="font-medium text-[#123D2C] tabular-nums">
                      {draft.quantity} {draft.unit} ({humanizeLabel(draft.dietType)})
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#55635A]">Storage</dt>
                    <dd className="font-medium text-[#123D2C]">
                      {draft.storageCondition}
                      {draft.temperatureCelsius !== undefined ? ` · ${draft.temperatureCelsius}°C` : ''}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#55635A]">Pickup Deadline</dt>
                    <dd className="font-medium text-[#123D2C] tabular-nums">
                      {formatDateTimeIN(draft.collectionDeadline)}
                    </dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="text-[#55635A]">Address</dt>
                    <dd className="font-medium text-[#123D2C]">{draft.pickupAddress}</dd>
                  </div>
                </dl>
                <button
                  type="button"
                  onClick={handleConfirm}
                  disabled={confirming}
                  className="mt-4 w-full py-2.5 text-sm font-semibold text-white bg-[#16865B] rounded-xl hover:bg-[#123D2C] transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  {confirming ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" /> Submitting Donation...
                    </>
                  ) : isSignedIn ? (
                    <>
                      Confirm & Submit Donation <ArrowRight className="w-4 h-4" />
                    </>
                  ) : (
                    'Sign In to Confirm & Submit'
                  )}
                </button>
              </div>
            )}

            {submittedDonation && (
              <div className="bg-[#EEF9F2] border border-[#16865B]/40 rounded-2xl p-4 text-sm text-[#123D2C]">
                <p className="font-semibold">
                  Submission Complete · <span className="font-mono">{submittedDonation.donationCode}</span>
                </p>
                <p className="text-xs text-[#55635A] mt-1">
                  Safety status: {humanizeLabel(submittedDonation.safetyStatus)} · Status: {humanizeLabel(submittedDonation.status)}
                </p>
              </div>
            )}

            {loading && (
              <div className="flex items-center gap-2 text-xs text-[#55635A] px-2">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#16865B]" />
                Coordinating details with Food Circle AI...
              </div>
            )}

            {error && (
              <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-xs text-red-700">
                {error}
              </div>
            )}
            <div ref={endRef} />
          </div>

          {/* Quick prompts on first turn */}
          {messages.length <= 2 && !compact && (
            <div className="px-4 py-2.5 bg-white border-t border-[#E2E8E3] flex flex-wrap gap-2">
              {QUICK_PROMPTS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => sendMessage(q)}
                  className="text-xs text-[#123D2C] bg-[#F8FAF7] border border-[#E2E8E3] hover:border-[#16865B] rounded-lg px-2.5 py-1.5 transition-colors text-left"
                >
                  {q}
                </button>
              ))}
            </div>
          )}

          {/* Input composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="p-3 bg-white border-t border-[#E2E8E3] flex items-center gap-2 shrink-0"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="e.g., 80 veg meals prepared at 11 AM in Rajahmundry..."
              className="flex-1 min-w-0 min-h-[44px] bg-[#F8FAF7] border border-[#DCE6DF] rounded-xl px-3.5 py-2.5 text-base sm:text-sm text-[#202923] placeholder:text-[#78887D] focus:outline-none focus:border-[#16865B]"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              aria-label="Send message"
              className="min-w-[44px] min-h-[44px] px-4 py-2.5 bg-[#123D2C] text-white rounded-xl hover:bg-[#16865B] transition-colors disabled:opacity-45 shrink-0 inline-flex items-center justify-center"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>

        {/* Live Structured Extraction Panel (Full-page view) */}
        {!compact && (
          <aside
            className={`lg:w-[320px] xl:w-[360px] lg:border-l border-[#E2E8E3] bg-white p-4 sm:p-5 overflow-y-auto shrink-0 ${
              mobileTab === 'chat' ? 'hidden lg:block' : 'block flex-1 lg:flex-none'
            }`}
          >
            <h4 className="text-sm font-semibold text-[#123D2C]">Extracted Donation Record</h4>
            <p className="text-xs text-[#55635A] mt-0.5">
              Live structured fields captured from your conversation.
            </p>

            <dl className="mt-5 space-y-3 text-xs divide-y divide-[#E2E8E3]">
              {[
                ['Food Name', draft.foodName],
                ['Category', draft.foodCategory],
                ['Diet Type', draft.dietType ? humanizeLabel(draft.dietType) : undefined],
                [
                  'Quantity',
                  draft.quantity ? `${draft.quantity} ${draft.unit || 'meals'}` : undefined,
                ],
                ['Prepared At', draft.preparedAt ? formatDateTimeIN(draft.preparedAt) : undefined],
                ['Storage', draft.storageCondition],
                [
                  'Temperature',
                  draft.temperatureCelsius !== undefined ? `${draft.temperatureCelsius}°C` : undefined,
                ],
                ['Allergens', draft.allergens],
                [
                  'Packaging',
                  draft.packagingAvailable !== undefined
                    ? draft.packagingAvailable
                      ? `Available${draft.packagingNotes ? ` (${draft.packagingNotes})` : ''}`
                      : 'Needed from volunteer'
                    : undefined,
                ],
                ['Pickup Address', draft.pickupAddress],
                ['City', draft.city],
                [
                  'Pickup Window',
                  draft.pickupWindowStart ? formatDateTimeIN(draft.pickupWindowStart) : undefined,
                ],
                [
                  'Deadline',
                  draft.collectionDeadline ? formatDateTimeIN(draft.collectionDeadline) : undefined,
                ],
                [
                  'Transport',
                  draft.transportNeeded !== undefined
                    ? draft.transportNeeded
                      ? 'Volunteer/NGO transport requested'
                      : 'Donor can drop off'
                    : undefined,
                ],
              ].map(([label, value]) => (
                <div key={String(label)} className="pt-2.5 flex items-start justify-between gap-3">
                  <dt className="text-[#55635A] shrink-0">{label}</dt>
                  <dd className={`text-right font-medium ${value ? 'text-[#123D2C]' : 'text-[#9AA89F]'}`}>
                    {value || 'Pending'}
                  </dd>
                </div>
              ))}
            </dl>

            {missingFields.length > 0 && (
              <div className="mt-5 pt-4 border-t border-[#E2E8E3]">
                <p className="text-xs font-semibold text-[#123D2C]">Still needed</p>
                <p className="text-xs text-[#55635A] mt-1 leading-relaxed">
                  {missingFields.join(' · ')}
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={handleConfirm}
              disabled={!readyToConfirm || confirming}
              className="mt-6 w-full py-2.5 text-sm font-semibold text-white bg-[#16865B] rounded-xl hover:bg-[#123D2C] transition-colors disabled:opacity-40"
            >
              {confirming ? 'Submitting...' : isSignedIn ? 'Confirm & Submit Donation' : 'Sign In to Submit'}
            </button>
          </aside>
        )}
      </div>
    </div>
  );
}
