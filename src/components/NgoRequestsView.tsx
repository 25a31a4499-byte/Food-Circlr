import { useState } from 'react';
import { CheckCircle2, XCircle, HelpCircle } from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import type { AllocationRecord, DonationRecord, UserProfile } from '../lib/types.ts';
import { formatDateTimeIN, humanizeLabel } from '../lib/utils.ts';

export function NgoRequestsView({
  allocations,
  donations,
  ngos,
  isSignedIn,
  onRequireSignIn,
  onRefresh,
  onToast,
}: {
  allocations: AllocationRecord[];
  donations: DonationRecord[];
  ngos: Array<Partial<UserProfile>>;
  isSignedIn: boolean;
  onRequireSignIn: () => void;
  onRefresh: () => void;
  onToast: (title: string, message?: string, tone?: 'success' | 'error' | 'info') => void;
}) {
  const [filter, setFilter] = useState<'all' | 'proposed' | 'accepted' | 'rejected'>('all');
  const [busyId, setBusyId] = useState<number | null>(null);
  const [partialValues, setPartialValues] = useState<Record<number, string>>({});

  const donMap = new Map(donations.map((d) => [d.id, d]));

  const filtered = allocations.filter((a) => {
    if (filter === 'all') return true;
    return a.status === filter;
  });

  const respond = async (
    id: number,
    action: 'accept' | 'reject' | 'clarify' | 'partial',
    reason?: string,
    partialQuantity?: number
  ) => {
    if (!isSignedIn) {
      onRequireSignIn();
      return;
    }
    setBusyId(id);
    try {
      const res = await authFetch(`/api/allocations/${id}/respond`, {
        method: 'PATCH',
        body: JSON.stringify({ action, reason, partialQuantity }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      onToast('Response Recorded', `Allocation status updated to ${humanizeLabel(data.status)}.`, 'success');
      onRefresh();
    } catch (err: unknown) {
      onToast('Action Failed', err instanceof Error ? err.message : 'Unable to respond.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-[#123D2C]">NGO Incoming Donation Requests</h2>
          <p className="text-sm text-[#55635A] mt-1">
            Review safety context, packaging, and receiving capacity before accepting full or partial allocations.
          </p>
        </div>
        <div className="max-w-full overflow-x-auto">
          <div className="inline-flex items-center gap-1 p-1 bg-white border border-[#E2E8E3] rounded-xl">
            {(['all', 'proposed', 'accepted', 'rejected'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`min-h-[36px] px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  filter === tab
                    ? 'bg-[#123D2C] text-white'
                    : 'text-[#55635A] hover:text-[#123D2C]'
                }`}
              >
                {humanizeLabel(tab)}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* NGO Capacity Summary */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {ngos.map((n) => (
          <div key={n.id} className="bg-white border border-[#E2E8E3] rounded-2xl p-4">
            <p className="text-sm font-semibold text-[#123D2C] truncate">{n.organizationName}</p>
            <p className="text-xs text-[#55635A] mt-0.5">{n.city}</p>
            <div className="mt-3 flex items-baseline justify-between text-xs">
              <span className="text-[#55635A]">Available capacity</span>
              <span className="font-bold text-[#16865B] tabular-nums">
                {n.availableCapacity} / {n.receivingCapacity}
              </span>
            </div>
            <div className="mt-1.5 h-1.5 bg-[#EEF9F2] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#16865B] rounded-full"
                style={{
                  width: `${Math.min(100, ((n.availableCapacity || 0) / Math.max(1, n.receivingCapacity || 1)) * 100)}%`,
                }}
              />
            </div>
          </div>
        ))}
      </div>

      {/* Request Cards */}
      <div className="space-y-4">
        {filtered.map((alloc) => {
          const don = donMap.get(alloc.donationId);
          return (
            <div key={alloc.id} className="bg-white border border-[#E2E8E3] rounded-2xl p-4 sm:p-6">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 sm:gap-4">
                <div className="min-w-0">
                  <p className="text-xs font-mono text-[#55635A] break-words">
                    {alloc.donationCode || don?.donationCode} · {alloc.ngoName} · {alloc.distanceKm} km
                  </p>
                  <h3 className="text-base sm:text-lg font-bold text-[#123D2C] mt-1 break-words">
                    {alloc.foodName || don?.foodName || 'Surplus Donation'}
                  </h3>
                  {don && (
                    <p className="text-xs text-[#55635A] mt-1.5">
                      {humanizeLabel(don.dietType)} · {don.storageCondition}
                      {don.temperatureCelsius !== null ? ` (${don.temperatureCelsius}°C)` : ''} · Deadline {formatDateTimeIN(don.collectionDeadline)}
                    </p>
                  )}
                </div>
                <div className="text-left sm:text-right shrink-0">
                  <p className="text-xs text-[#55635A]">Proposed Quantity</p>
                  <p className="text-xl sm:text-2xl font-bold text-[#123D2C] tabular-nums">
                    {alloc.quantityAllocated} {don?.unit || 'meals'}
                  </p>
                  <p className="text-xs font-semibold text-[#16865B] mt-0.5">{humanizeLabel(alloc.status)}</p>
                </div>
              </div>

              {alloc.status === 'proposed' && (
                <div className="mt-4 sm:mt-5 pt-4 border-t border-[#E2E8E3] flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={busyId === alloc.id}
                    onClick={() => respond(alloc.id, 'accept')}
                    className="flex-1 sm:flex-none min-h-[40px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#123D2C] rounded-lg hover:bg-[#16865B] whitespace-nowrap"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> Accept Full
                  </button>

                  <div className="w-full sm:w-auto flex items-center gap-1.5">
                    <input
                      type="number"
                      min={1}
                      max={alloc.quantityAllocated - 1}
                      placeholder={String(Math.max(1, Math.floor(alloc.quantityAllocated / 2)))}
                      value={partialValues[alloc.id] ?? ''}
                      onChange={(e) =>
                        setPartialValues((p) => ({ ...p, [alloc.id]: e.target.value }))
                      }
                      className="w-24 sm:w-20 min-h-[40px] px-2.5 py-1.5 text-sm sm:text-xs bg-[#F8FAF7] border border-[#DCE6DF] rounded-lg tabular-nums"
                    />
                    <button
                      type="button"
                      disabled={busyId === alloc.id}
                      onClick={() =>
                        respond(
                          alloc.id,
                          'partial',
                          undefined,
                          Number(partialValues[alloc.id] || Math.floor(alloc.quantityAllocated / 2))
                        )
                      }
                      className="flex-1 sm:flex-none min-h-[40px] px-3.5 py-2 text-xs font-semibold text-[#123D2C] bg-[#EEF9F2] rounded-lg hover:bg-[#DDF4E7] whitespace-nowrap"
                    >
                      Accept Partial
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled={busyId === alloc.id}
                    onClick={() =>
                      respond(alloc.id, 'clarify', 'Please confirm packaging seal and allergen details.')
                    }
                    className="flex-1 sm:flex-none min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#202923] border border-[#E2E8E3] rounded-lg hover:bg-[#F8FAF7] whitespace-nowrap"
                  >
                    <HelpCircle className="w-3.5 h-3.5" /> Clarify
                  </button>

                  <button
                    type="button"
                    disabled={busyId === alloc.id}
                    onClick={() => respond(alloc.id, 'reject', 'Receiving capacity temporarily full')}
                    className="flex-1 sm:flex-none sm:ml-auto min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium text-red-700 border border-red-200 rounded-lg hover:bg-red-50 whitespace-nowrap"
                  >
                    <XCircle className="w-3.5 h-3.5" /> Reject
                  </button>
                </div>
              )}
            </div>
          );
        })}

        {filtered.length === 0 && (
          <div className="bg-white border border-[#E2E8E3] rounded-2xl p-10 text-center text-sm text-[#55635A]">
            No NGO allocation requests match this filter.
          </div>
        )}
      </div>
    </div>
  );
}
