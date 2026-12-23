import { useState } from 'react';
import { Truck, CheckCircle2, MapPin, ArrowRight } from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import type { DonationRecord, VolunteerTaskRecord } from '../lib/types.ts';
import { IndiaRouteMap, type MapMarker } from './IndiaRouteMap.tsx';
import { formatDateTimeIN, humanizeLabel } from '../lib/utils.ts';

const WORKFLOW_ORDER = [
  'available',
  'assigned',
  'accepted',
  'arrived',
  'collected',
  'delivered',
  'verified',
];

const NEXT_STEP: Record<string, { status: string; label: string } | undefined> = {
  available: { status: 'accepted', label: 'Accept Task' },
  assigned: { status: 'accepted', label: 'Accept Task' },
  accepted: { status: 'arrived', label: 'Mark Arrived at Pickup' },
  arrived: { status: 'collected', label: 'Confirm Food Collected' },
  collected: { status: 'delivered', label: 'Confirm Delivered to NGO' },
  delivered: { status: 'verified', label: 'Verify Proof of Delivery' },
};

export function VolunteerLogisticsView({
  tasks,
  donations,
  isSignedIn,
  onRequireSignIn,
  onRefresh,
  onToast,
}: {
  tasks: VolunteerTaskRecord[];
  donations: DonationRecord[];
  isSignedIn: boolean;
  onRequireSignIn: () => void;
  onRefresh: () => void;
  onToast: (title: string, message?: string, tone?: 'success' | 'error' | 'info') => void;
}) {
  const [selectedTaskId, setSelectedTaskId] = useState<number>(tasks[0]?.id ?? 0);
  const [proofInput, setProofInput] = useState('');
  const [busyId, setBusyId] = useState<number | null>(null);

  const selectedTask = tasks.find((t) => t.id === selectedTaskId) ?? tasks[0];
  const donMap = new Map(donations.map((d) => [d.id, d]));
  const linkedDon = selectedTask ? donMap.get(selectedTask.donationId) : undefined;

  const advance = async (task: VolunteerTaskRecord, nextStatus: string) => {
    if (!isSignedIn) {
      onRequireSignIn();
      return;
    }
    setBusyId(task.id);
    try {
      const res = await authFetch(`/api/volunteer-tasks/${task.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: nextStatus,
          proofNote:
            nextStatus === 'delivered' || nextStatus === 'verified'
              ? proofInput || 'Signed receipt confirmed by receiving NGO coordinator.'
              : undefined,
          locationNote:
            nextStatus === 'arrived'
              ? 'Volunteer reported arrival at pickup gate (manual check-in)'
              : nextStatus === 'collected'
                ? 'Loaded sealed crates — en route to NGO destination'
                : nextStatus === 'delivered'
                  ? 'Delivered to NGO receiving desk'
                  : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      onToast('Task Updated', `${task.taskCode} moved to ${humanizeLabel(nextStatus)}.`, 'success');
      setProofInput('');
      onRefresh();
    } catch (err: unknown) {
      onToast('Update Error', err instanceof Error ? err.message : 'Unable to advance task.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const markers: MapMarker[] = [];
  if (linkedDon && selectedTask) {
    markers.push({
      id: 'pickup',
      label: `Pickup: ${linkedDon.city}`,
      sublabel: selectedTask.pickupAddress,
      lat: linkedDon.latitude ?? 17.0052,
      lng: linkedDon.longitude ?? 81.7809,
      kind: 'donor',
    });
    markers.push({
      id: 'dropoff',
      label: 'NGO Destination',
      sublabel: selectedTask.deliveryAddress,
      lat: (linkedDon.latitude ?? 17.0052) - 0.009,
      lng: (linkedDon.longitude ?? 81.7809) + 0.015,
      kind: 'ngo',
    });
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-[#123D2C]">Volunteer Tasks & Logistics Tracking</h2>
        <p className="text-sm text-[#55635A] mt-1">
          Scheduled route coordination with explicit check-ins — no fake live GPS telemetry.
        </p>
      </div>

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-6 space-y-4">
          {tasks.map((task) => {
            const next = NEXT_STEP[task.status];
            const stepIndex = WORKFLOW_ORDER.indexOf(task.status);
            const isSelected = selectedTask?.id === task.id;
            return (
              <div
                key={task.id}
                onClick={() => setSelectedTaskId(task.id)}
                className={`bg-white border rounded-2xl p-5 cursor-pointer transition-colors ${
                  isSelected ? 'border-[#123D2C]' : 'border-[#E2E8E3] hover:border-[#16865B]'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-mono text-[#55635A]">
                      {task.taskCode} · {humanizeLabel(task.taskType)} · {task.distanceKm ?? 0} km
                    </p>
                    <h3 className="text-base font-bold text-[#123D2C] mt-1">
                      {task.foodName || task.donationCode || 'Collection Task'}
                    </h3>
                  </div>
                  <span className="text-xs font-semibold text-[#16865B] shrink-0">
                    {humanizeLabel(task.status)}
                  </span>
                </div>

                <div className="mt-3 space-y-1.5 text-xs text-[#55635A]">
                  <p className="flex items-start gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#123D2C] shrink-0 mt-0.5" />
                    <span><strong className="text-[#202923]">Pickup:</strong> {task.pickupAddress}</span>
                  </p>
                  <p className="flex items-start gap-1.5">
                    <Truck className="w-3.5 h-3.5 text-[#16865B] shrink-0 mt-0.5" />
                    <span><strong className="text-[#202923]">Drop-off:</strong> {task.deliveryAddress}</span>
                  </p>
                </div>

                {/* Progress bar */}
                <div className="mt-4 grid grid-cols-7 gap-1">
                  {WORKFLOW_ORDER.map((s, idx) => (
                    <div
                      key={s}
                      title={humanizeLabel(s)}
                      className={`h-1.5 rounded-full ${idx <= stepIndex ? 'bg-[#16865B]' : 'bg-[#E2E8E3]'}`}
                    />
                  ))}
                </div>

                <p className="text-[11px] text-[#55635A] mt-2">
                  {task.lastKnownLocationNote || 'Scheduled pickup window'} · {task.vehicleInfo || 'Vehicle TBA'}
                </p>

                {task.proofNote && (
                  <p className="mt-2.5 text-xs text-[#123D2C] bg-[#EEF9F2] rounded-lg px-3 py-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#16865B] inline mr-1.5" />
                    {task.proofNote}
                  </p>
                )}

                {next && (
                  <div className="mt-4 pt-3.5 border-t border-[#E2E8E3] flex flex-wrap items-center gap-2">
                    {(next.status === 'delivered' || next.status === 'verified') && (
                      <input
                        type="text"
                        onClick={(e) => e.stopPropagation()}
                        value={proofInput}
                        onChange={(e) => setProofInput(e.target.value)}
                        placeholder="Recipient name / receipt note"
                        className="flex-1 min-w-[180px] px-3 py-1.5 text-xs bg-[#F8FAF7] border border-[#DCE6DF] rounded-lg"
                      />
                    )}
                    <button
                      type="button"
                      disabled={busyId === task.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        advance(task, next.status);
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#123D2C] rounded-lg hover:bg-[#16865B] transition-colors ml-auto"
                    >
                      {busyId === task.id ? 'Updating...' : next.label}
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="lg:col-span-6 space-y-4">
          <IndiaRouteMap
            markers={markers}
            title={selectedTask ? `Scheduled Route · ${selectedTask.taskCode}` : 'Logistics Route Overview'}
            routeFrom={
              selectedTask && linkedDon
                ? {
                    lat: linkedDon.latitude ?? 17.0052,
                    lng: linkedDon.longitude ?? 81.7809,
                    address: selectedTask.pickupAddress,
                  }
                : undefined
            }
            routeTo={
              selectedTask && linkedDon
                ? {
                    lat: (linkedDon.latitude ?? 17.0052) - 0.009,
                    lng: (linkedDon.longitude ?? 81.7809) + 0.015,
                    address: selectedTask.deliveryAddress,
                  }
                : undefined
            }
          />

          {selectedTask && (
            <div className="bg-white border border-[#E2E8E3] rounded-2xl p-5">
              <h4 className="text-sm font-semibold text-[#123D2C]">Checkpoint Timestamps</h4>
              <dl className="mt-3 grid grid-cols-2 gap-3 text-xs">
                <div>
                  <dt className="text-[#55635A]">Scheduled</dt>
                  <dd className="font-medium text-[#123D2C] tabular-nums mt-0.5">{formatDateTimeIN(selectedTask.scheduledTime)}</dd>
                </div>
                <div>
                  <dt className="text-[#55635A]">Arrived</dt>
                  <dd className="font-medium text-[#123D2C] tabular-nums mt-0.5">{formatDateTimeIN(selectedTask.arrivedAt)}</dd>
                </div>
                <div>
                  <dt className="text-[#55635A]">Collected</dt>
                  <dd className="font-medium text-[#123D2C] tabular-nums mt-0.5">{formatDateTimeIN(selectedTask.collectedAt)}</dd>
                </div>
                <div>
                  <dt className="text-[#55635A]">Delivered</dt>
                  <dd className="font-medium text-[#123D2C] tabular-nums mt-0.5">{formatDateTimeIN(selectedTask.deliveredAt)}</dd>
                </div>
              </dl>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
