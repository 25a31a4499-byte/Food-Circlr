import { useState, useEffect } from 'react';
import { Truck, ShieldCheck, ArrowRight } from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import type { AllocationRecord, DonationRecord, NgoMatchCandidate } from '../lib/types.ts';
import { IndiaRouteMap, type MapMarker } from './IndiaRouteMap.tsx';
import { humanizeLabel } from '../lib/utils.ts';

export function NgoMatchingView({
  donations,
  allocations,
  initialDonationId,
  isSignedIn,
  onRequireSignIn,
  onRefresh,
  onToast,
}: {
  donations: DonationRecord[];
  allocations: AllocationRecord[];
  initialDonationId?: number | null;
  isSignedIn: boolean;
  onRequireSignIn: () => void;
  onRefresh: () => void;
  onToast: (title: string, message?: string, tone?: 'success' | 'error' | 'info') => void;
}) {
  const [selectedDonationId, setSelectedDonationId] = useState<number>(
    initialDonationId ?? donations[0]?.id ?? 0
  );
  const [matches, setMatches] = useState<NgoMatchCandidate[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedNgoId, setSelectedNgoId] = useState<string | null>(null);
  const [qtyInputs, setQtyInputs] = useState<Record<number, string>>({});
  const [allocatingId, setAllocatingId] = useState<number | null>(null);

  const selectedDonation = donations.find((d) => d.id === selectedDonationId) ?? donations[0];
  const linkedAllocs = allocations.filter((a) => a.donationId === selectedDonation?.id);
  const remainingQty = selectedDonation
    ? Math.max(0, selectedDonation.quantity - selectedDonation.allocatedQuantity)
    : 0;

  useEffect(() => {
    if (!selectedDonation?.id) return;
    setLoading(true);
    fetch(`/api/donations/${selectedDonation.id}/matches`)
      .then((r) => r.json())
      .then((d) => {
        const list: NgoMatchCandidate[] = d.matches || [];
        setMatches(list);
        const defaults: Record<number, string> = {};
        for (const m of list) {
          defaults[m.ngoId] = String(
            Math.max(10, Math.min(remainingQty || m.availableCapacity, m.availableCapacity, Math.ceil((remainingQty || 50) / 2)))
          );
        }
        setQtyInputs(defaults);
      })
      .catch(() => setMatches([]))
      .finally(() => setLoading(false));
  }, [selectedDonation?.id, remainingQty]);

  const handleAllocate = async (ngo: NgoMatchCandidate) => {
    if (!selectedDonation) return;
    if (!isSignedIn) {
      onRequireSignIn();
      return;
    }
    const qty = Number(qtyInputs[ngo.ngoId] || 0);
    if (!Number.isInteger(qty) || qty <= 0) {
      onToast('Invalid quantity', 'Enter a positive integer quantity to allocate.', 'error');
      return;
    }
    setAllocatingId(ngo.ngoId);
    try {
      const res = await authFetch(`/api/donations/${selectedDonation.id}/allocate`, {
        method: 'POST',
        body: JSON.stringify({ ngoId: ngo.ngoId, quantityAllocated: qty }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      onToast(
        'NGO Portion Allocated',
        `${qty} ${selectedDonation.unit} proposed to ${ngo.organizationName}.`,
        'success'
      );
      onRefresh();
    } catch (err: unknown) {
      onToast('Allocation Error', err instanceof Error ? err.message : 'Try again.', 'error');
    } finally {
      setAllocatingId(null);
    }
  };

  const markers: MapMarker[] = [];
  if (selectedDonation) {
    markers.push({
      id: `don-${selectedDonation.id}`,
      label: selectedDonation.donorName || selectedDonation.donationCode,
      sublabel: selectedDonation.pickupAddress,
      lat: selectedDonation.latitude ?? 17.0005,
      lng: selectedDonation.longitude ?? 81.804,
      kind: selectedDonation.isUrgentRescue ? 'event' : 'donor',
    });
  }
  for (const m of matches) {
    markers.push({
      id: `ngo-${m.ngoId}`,
      label: m.organizationName,
      sublabel: `${m.distanceKm} km · ${m.availableCapacity} cap`,
      lat: m.latitude,
      lng: m.longitude,
      kind: 'ngo',
      distanceKm: m.distanceKm,
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-[#123D2C]">Smart NGO Matching & Split Allocation</h2>
          <p className="text-sm text-[#55635A] mt-1">
            Rule-based ranking by distance, dietary fit, capacity, verification, and transport. Allocate one donation across multiple NGOs.
          </p>
        </div>
        <select
          value={selectedDonation?.id ?? ''}
          onChange={(e) => setSelectedDonationId(Number(e.target.value))}
          className="px-4 py-2.5 text-sm bg-white border border-[#DCE6DF] rounded-xl text-[#123D2C] font-medium min-w-[260px]"
        >
          {donations.map((d) => (
            <option key={d.id} value={d.id}>
              {d.donationCode} — {d.foodName.slice(0, 28)} ({d.quantity - d.allocatedQuantity} left)
            </option>
          ))}
        </select>
      </div>

      {selectedDonation && (
        <div className="bg-white border border-[#E2E8E3] rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-mono text-[#55635A]">
              {selectedDonation.donationCode} · {selectedDonation.city} · {humanizeLabel(selectedDonation.dietType)}
            </p>
            <h3 className="text-base font-bold text-[#123D2C] mt-0.5">{selectedDonation.foodName}</h3>
          </div>
          <div className="flex items-center gap-6 text-sm">
            <div>
              <p className="text-xs text-[#55635A]">Total</p>
              <p className="font-bold text-[#123D2C] tabular-nums">{selectedDonation.quantity} {selectedDonation.unit}</p>
            </div>
            <div>
              <p className="text-xs text-[#55635A]">Allocated</p>
              <p className="font-bold text-[#16865B] tabular-nums">{selectedDonation.allocatedQuantity} {selectedDonation.unit}</p>
            </div>
            <div>
              <p className="text-xs text-[#55635A]">Remaining</p>
              <p className="font-bold text-[#F49A43] tabular-nums">{remainingQty} {selectedDonation.unit}</p>
            </div>
          </div>
        </div>
      )}

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-6 space-y-4">
          <IndiaRouteMap
            markers={markers}
            selectedId={selectedNgoId}
            onSelect={setSelectedNgoId}
            title="Nearby Verified NGO Match Map"
          />

          {linkedAllocs.length > 0 && (
            <div className="bg-white border border-[#E2E8E3] rounded-2xl p-5">
              <h4 className="text-sm font-semibold text-[#123D2C] mb-3">
                Current Allocations for {selectedDonation?.donationCode}
              </h4>
              <div className="space-y-2.5 divide-y divide-[#E2E8E3]">
                {linkedAllocs.map((a) => (
                  <div key={a.id} className="pt-2.5 first:pt-0 flex items-center justify-between text-sm">
                    <div>
                      <p className="font-medium text-[#123D2C]">{a.ngoName}</p>
                      <p className="text-xs text-[#55635A] tabular-nums">
                        {a.distanceKm} km · Score {a.matchScore}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold text-[#123D2C] tabular-nums">{a.quantityAllocated} {selectedDonation?.unit}</p>
                      <p className="text-xs text-[#16865B]">{humanizeLabel(a.status)}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="lg:col-span-6 space-y-3.5">
          {loading && <p className="text-sm text-[#55635A]">Scoring nearby NGOs...</p>}
          {!loading &&
            matches.map((m) => (
              <div
                key={m.ngoId}
                onMouseEnter={() => setSelectedNgoId(`ngo-${m.ngoId}`)}
                className="bg-white border border-[#E2E8E3] hover:border-[#16865B] rounded-2xl p-5 transition-colors"
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-[#55635A]">
                      <span className="font-mono font-semibold text-[#16865B] tabular-nums">
                        Match {m.matchScore}/100
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{m.distanceKm} km away</span>
                      <span aria-hidden="true">·</span>
                      <span>{m.city}</span>
                    </div>
                    <h4 className="text-base font-bold text-[#123D2C] mt-1">{m.organizationName}</h4>
                    <p className="text-xs text-[#55635A] mt-0.5">{m.address}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-xs text-[#55635A]">Available cap</p>
                    <p className="text-base font-bold text-[#123D2C] tabular-nums">{m.availableCapacity}</p>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-xs text-[#55635A]">
                  {m.vehicleAvailable && (
                    <span className="inline-flex items-center gap-1 text-[#123D2C]">
                      <Truck className="w-3.5 h-3.5 text-[#16865B]" /> Vehicle ready
                    </span>
                  )}
                  {m.verificationStatus === 'verified' && (
                    <span className="inline-flex items-center gap-1 text-[#123D2C]">
                      <ShieldCheck className="w-3.5 h-3.5 text-[#16865B]" /> Verified NGO
                    </span>
                  )}
                  <span>{m.reasons.slice(0, 2).join(' · ')}</span>
                </div>

                <div className="mt-4 pt-3.5 border-t border-[#E2E8E3] flex items-center gap-2.5">
                  <input
                    type="number"
                    min={1}
                    max={Math.max(1, Math.min(remainingQty, m.availableCapacity))}
                    value={qtyInputs[m.ngoId] ?? ''}
                    onChange={(e) =>
                      setQtyInputs((prev) => ({ ...prev, [m.ngoId]: e.target.value }))
                    }
                    placeholder="Qty"
                    disabled={remainingQty <= 0}
                    className="w-24 px-3 py-2 text-sm bg-[#F8FAF7] border border-[#DCE6DF] rounded-lg tabular-nums disabled:opacity-50"
                  />
                  <button
                    type="button"
                    disabled={remainingQty <= 0 || allocatingId === m.ngoId}
                    onClick={() => handleAllocate(m)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 text-xs font-semibold text-white bg-[#123D2C] rounded-lg hover:bg-[#16865B] transition-colors disabled:opacity-40"
                  >
                    {remainingQty <= 0 ? 'Fully Allocated' : allocatingId === m.ngoId ? 'Allocating...' : 'Allocate Portion'}
                    {remainingQty > 0 && <ArrowRight className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>
            ))}
        </div>
      </div>
    </div>
  );
}
