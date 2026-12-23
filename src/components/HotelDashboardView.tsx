import {
  PlusCircle,
  MessageSquare,
  Code2,
  ArrowRight,
  Copy,
  Check,
  ShieldCheck,
  ShieldAlert,
  Clock,
} from 'lucide-react';
import { useState } from 'react';
import type {
  AllocationRecord,
  AppView,
  DonationRecord,
  UserProfile,
  UserRole,
} from '../lib/types.ts';
import { formatDateTimeIN, formatINR, formatNumberIN, humanizeLabel } from '../lib/utils.ts';

export function HotelDashboardView({
  user,
  activeRole = 'hotel_donor',
  donations,
  allocations,
  onNavigate,
  onSelectMatch,
  onToast,
}: {
  user: UserProfile | null;
  activeRole?: UserRole;
  donations: DonationRecord[];
  allocations: AllocationRecord[];
  onNavigate: (view: AppView) => void;
  onSelectMatch: (donationId: number) => void;
  onToast: (title: string, message?: string, tone?: 'success' | 'error' | 'info') => void;
}) {
  const [copied, setCopied] = useState(false);
  const isBusiness = activeRole === 'supermarket_donor';

  const hotelName = isBusiness
    ? user?.role === 'supermarket_donor'
      ? user.organizationName || user.fullName
      : 'FreshBasket Retail Mart (Demo)'
    : user?.role === 'hotel_donor'
      ? user.organizationName || user.fullName
      : 'Hotel Godavari Palace (Demo)';
  const hotelId = user?.hotelPublicId || 'godavari-palace-rjy';
  const hotelCity = user?.city || 'Rajahmundry';
  const domain = typeof window !== 'undefined' ? window.location.origin : '';
  const snippet = `<script src="${domain}/widget.js" data-hotel-id="${hotelId}" defer></script>`;

  // Prioritize hotel/restaurant/supermarket donations
  const hotelDonations = donations.filter(
    (d) =>
      d.source === 'hotel_widget' ||
      d.source === 'ai_chat' ||
      d.source === 'dashboard' ||
      d.donorId === user?.id
  );
  const shownDonations = hotelDonations.length > 0 ? hotelDonations : donations;

  const activeCount = shownDonations.filter(
    (d) => !['verified', 'delivered', 'cancelled'].includes(d.status)
  ).length;
  const completedCount = shownDonations.filter(
    (d) => d.status === 'verified' || d.status === 'delivered'
  ).length;
  const pendingResponses = allocations.filter((a) => a.status === 'proposed').length;
  const totalValue = shownDonations.reduce((s, d) => s + (d.estimatedValueInr || 0), 0);

  const copySnippet = () => {
    navigator.clipboard?.writeText(snippet);
    setCopied(true);
    onToast('Widget Script Copied', 'Embed it on your hotel website to receive surplus chats.', 'success');
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="space-y-6">
      {/* Donor Header */}
      <div className="bg-white border border-[#E2E8E3] rounded-2xl p-4 sm:p-6 flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-4 sm:gap-5">
        <div className="min-w-0">
          <p className="text-xs font-medium text-[#16865B]">
            {isBusiness ? 'Supermarket & Business Dashboard' : 'Hotel & Restaurant Dashboard'} · {hotelCity}
          </p>
          <h1 className="text-xl sm:text-2xl font-bold text-[#123D2C] mt-1 break-words">{hotelName}</h1>
          <p className="text-xs text-[#55635A] mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
            <span>FSSAI Ref: <span className="font-mono text-[#123D2C]">{user?.fssaiLicense || '10124003000412'}</span></span>
            {!isBusiness && (
              <>
                <span aria-hidden="true">·</span>
                <span>Widget ID: <span className="font-mono text-[#123D2C] break-all">{hotelId}</span></span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span>Status: <span className="font-semibold text-[#16865B]">Verified Partner</span></span>
          </p>
        </div>

        <div className="w-full sm:w-auto flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('ai-assistant')}
            className="w-full sm:w-auto min-h-[42px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-[#123D2C] bg-[#EEF9F2] rounded-xl hover:bg-[#DDF4E7] transition-colors whitespace-nowrap shrink-0"
          >
            <MessageSquare className="w-4 h-4 text-[#16865B]" />
            Log via AI Chat
          </button>
          <button
            type="button"
            onClick={() => onNavigate('create-donation')}
            className="w-full sm:w-auto min-h-[42px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white bg-[#123D2C] rounded-xl hover:bg-[#16865B] transition-colors whitespace-nowrap shrink-0"
          >
            <PlusCircle className="w-4 h-4" />
            {isBusiness ? 'Log Bulk Surplus Batch' : 'New Surplus Donation'}
          </button>
        </div>
      </div>

      {/* Hotel KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {[
          { label: 'Active Kitchen Pickups', value: formatNumberIN(activeCount) },
          { label: 'Pending NGO Responses', value: formatNumberIN(pendingResponses) },
          { label: 'Completed Handovers', value: formatNumberIN(completedCount) },
          { label: 'Rescued Food Value', value: formatINR(totalValue) },
        ].map((kpi) => (
          <div key={kpi.label} className="bg-white border border-[#E2E8E3] rounded-2xl p-4 sm:p-5">
            <p className="text-xs text-[#55635A]">{kpi.label}</p>
            <p className="text-xl sm:text-2xl font-bold text-[#123D2C] mt-1.5 tabular-nums">{kpi.value}</p>
          </div>
        ))}
      </div>

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Hotel Donation Queue */}
        <div className="lg:col-span-8 bg-white border border-[#E2E8E3] rounded-2xl overflow-hidden">
          <div className="px-4 sm:px-6 py-4 border-b border-[#E2E8E3] flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-[#123D2C]">Hotel Surplus & Pickup Schedule</h2>
              <p className="text-xs text-[#55635A] mt-0.5">
                Track preparation time, safety sign-off, and assigned NGO pickups
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('my-donations')}
              className="text-xs font-semibold text-[#16865B] hover:text-[#123D2C] whitespace-nowrap shrink-0"
            >
              View full ledger →
            </button>
          </div>

          <div className="divide-y divide-[#E2E8E3]">
            {shownDonations.slice(0, 6).map((d) => (
              <div
                key={d.id}
                className="px-4 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 hover:bg-[#F8FAF7]/70 transition-colors"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-mono text-[#55635A] break-words">
                    {d.donationCode} · {humanizeLabel(d.source)} · {d.quantity} {d.unit}
                  </p>
                  <p className="text-sm font-semibold text-[#123D2C] mt-0.5 break-words sm:truncate">
                    {d.foodName}
                  </p>
                  <p className="text-xs text-[#55635A] mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Clock className="w-3 h-3 shrink-0" />
                      Deadline {formatDateTimeIN(d.collectionDeadline)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={`inline-flex items-center gap-1 font-medium ${
                        d.safetyStatus === 'approved'
                          ? 'text-[#16865B]'
                          : d.safetyStatus === 'flagged'
                            ? 'text-[#B45309]'
                            : 'text-[#55635A]'
                      }`}
                    >
                      {d.safetyStatus === 'approved' ? (
                        <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                      ) : (
                        <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                      )}
                      {humanizeLabel(d.safetyStatus)}
                    </span>
                  </p>
                </div>

                <div className="w-full sm:w-auto flex items-center justify-between sm:justify-end gap-3 shrink-0 pt-1 sm:pt-0">
                  <span className="text-xs font-medium text-[#202923]">
                    {humanizeLabel(d.status)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onSelectMatch(d.id)}
                    className="min-h-[38px] inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-[#123D2C] bg-[#EEF9F2] rounded-lg hover:bg-[#DDF4E7] whitespace-nowrap shrink-0"
                  >
                    Match NGOs <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right rail: Website Widget for Hotels, Split Matching Guide for Supermarkets */}
        <div className="lg:col-span-4 space-y-5">
          {isBusiness ? (
            <div className="bg-white border border-[#E2E8E3] rounded-2xl p-5 space-y-3.5">
              <h3 className="text-sm font-bold text-[#123D2C]">Multi-NGO Split Allocation</h3>
              <p className="text-xs text-[#55635A] leading-relaxed">
                Split large retail bakery, produce, or packaged surplus batches across multiple verified NGOs so nothing exceeds shelter capacity.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('ngo-matching')}
                className="w-full min-h-[40px] py-2 text-xs font-semibold text-white bg-[#123D2C] rounded-lg hover:bg-[#16865B]"
              >
                Open Split Matching
              </button>
            </div>
          ) : (
            <div className="bg-white border border-[#E2E8E3] rounded-2xl p-5 space-y-3.5">
              <div className="flex items-center gap-2 text-[#123D2C]">
                <Code2 className="w-4.5 h-4.5 text-[#16865B]" />
                <h3 className="text-sm font-bold">Your Hotel Website Widget</h3>
              </div>
              <p className="text-xs text-[#55635A] leading-relaxed">
                Kitchen managers can log surplus directly from your own website without logging into Food Circle.
              </p>
              <pre className="bg-[#123D2C] text-[#DDF4E7] rounded-xl p-3 text-[11px] font-mono overflow-x-auto leading-relaxed">
                {snippet}
              </pre>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={copySnippet}
                  className="flex-1 min-h-[38px] inline-flex items-center justify-center gap-1.5 py-2 text-xs font-semibold text-[#123D2C] bg-[#EEF9F2] rounded-lg hover:bg-[#DDF4E7]"
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? 'Copied' : 'Copy Code'}
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('widget-embed')}
                  className="flex-1 min-h-[38px] py-2 text-xs font-semibold text-white bg-[#123D2C] rounded-lg hover:bg-[#16865B]"
                >
                  Live Preview
                </button>
              </div>
            </div>
          )}

          <div className="bg-[#EEF9F2] border border-[#CFE7D8] rounded-2xl p-5">
            <h3 className="text-sm font-bold text-[#123D2C]">Before Collector Arrives</h3>
            <ul className="mt-3 space-y-2 text-xs text-[#202923]">
              <li>1. Record core temperature (hot ≥ 60°C, cold ≤ 5°C).</li>
              <li>2. Seal trays or insulated steel drums cleanly.</li>
              <li>3. Label vegetarian / non-veg and major allergens.</li>
              <li>4. Keep service gate contact number reachable for pickup.</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
