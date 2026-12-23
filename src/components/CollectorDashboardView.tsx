import { useState } from 'react';
import {
  Truck,
  MapPin,
  CheckCircle2,
  ArrowRight,
  Clock,
  ExternalLink,
} from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import type { DonationRecord, UserProfile, VolunteerTaskRecord } from '../lib/types.ts';
import { IndiaRouteMap, type MapMarker } from './IndiaRouteMap.tsx';
import { formatDateTimeIN, humanizeLabel, safeExternalUrl } from '../lib/utils.ts';

const WORKFLOW_ORDER = [
  'available',
  'assigned',
  'accepted',
  'arrived',
  'collected',
  'delivered',
  'verified',
];

const NEXT_ACTION: Record<string, { status: string; label: string } | undefined> = {
  available: { status: 'accepted', label: 'Accept Pickup' },
  assigned: { status: 'accepted', label: 'Accept Pickup' },
  accepted: { status: 'arrived', label: 'Mark Arrived' },
  arrived: { status: 'collected', label: 'Confirm Collected' },
  collected: { status: 'delivered', label: 'Confirm Delivered' },
  delivered: { status: 'verified', label: 'Verify Receipt' },
};

export function CollectorDashboardView({
  user,
  tasks,
  donations,
  isSignedIn,
  onRequireSignIn,
  onRefresh,
  onToast,
}: {
  user: UserProfile | null;
  tasks: VolunteerTaskRecord[];
  donations: DonationRecord[];
  isSignedIn: boolean;
  onRequireSignIn: () => void;
  onRefresh: () => void;
  onToast: (title: string, message?: string, tone?: 'success' | 'error' | 'info') => void;
}) {
  const [tab, setTab] = useState<'active' | 'available' | 'completed'>('active');
  const [selectedTaskId, setSelectedTaskId] = useState<number>(tasks[0]?.id ?? 0);
  const [proofNote, setProofNote] = useState('');
  const [busyId, setBusyId] = useState<number | null>(null);
  const [isOnDuty, setIsOnDuty] = useState(user?.isAvailable ?? true);

  const collectorName =
    user?.role === 'volunteer'
      ? user.fullName
      : 'Kiran Kumar (Demo Collector)';
  const vehicleInfo =
    user?.vehicleType || 'Electric Cargo Van (AP 39 EV 2048)';

  const availableTasks = tasks.filter((t) => t.status === 'available' || t.status === 'assigned');
  const activeTasks = tasks.filter((t) =>
    ['accepted', 'arrived', 'collected', 'delivered'].includes(t.status)
  );
  const completedTasks = tasks.filter((t) => t.status === 'verified');

  const shownTasks =
    tab === 'available' ? availableTasks : tab === 'completed' ? completedTasks : activeTasks;
  const displayList = shownTasks.length > 0 ? shownTasks : tasks;
  const selectedTask = tasks.find((t) => t.id === selectedTaskId) ?? displayList[0];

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
              ? proofNote.trim() || 'Delivered safely and signed by receiving NGO.'
              : undefined,
          locationNote:
            nextStatus === 'arrived'
              ? 'Collector checked in at pickup gate'
              : nextStatus === 'collected'
                ? 'Sealed crates loaded — heading to NGO drop-off'
                : nextStatus === 'delivered'
                  ? 'Handed over at NGO receiving desk'
                  : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setProofNote('');
      onToast('Pickup Updated', `${task.taskCode} is now ${humanizeLabel(nextStatus)}.`, 'success');
      onRefresh();
    } catch (err: unknown) {
      onToast('Update Failed', err instanceof Error ? err.message : 'Try again.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const markers: MapMarker[] = [];
  if (linkedDon && selectedTask) {
    markers.push({
      id: 'pickup',
      label: `Pickup · ${linkedDon.city}`,
      sublabel: selectedTask.pickupAddress,
      lat: linkedDon.latitude ?? 17.0052,
      lng: linkedDon.longitude ?? 81.7809,
      kind: 'donor',
    });
    markers.push({
      id: 'ngo',
      label: 'NGO Drop-off',
      sublabel: selectedTask.deliveryAddress,
      lat: (linkedDon.latitude ?? 17.0052) - 0.009,
      lng: (linkedDon.longitude ?? 81.7809) + 0.015,
      kind: 'ngo',
    });
  }

  return (
    <div className="space-y-6">
      {/* Collector Header */}
      <div className="bg-white border border-[#E2E8E3] rounded-2xl p-4 sm:p-6 flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-4 sm:gap-5">
        <div className="min-w-0">
          <p className="text-xs font-medium text-[#16865B]">
            Collecting Person / Volunteer Dashboard · {user?.city || 'Rajahmundry'}
          </p>
          <h1 className="text-xl sm:text-2xl font-bold text-[#123D2C] mt-1 break-words">{collectorName}</h1>
          <p className="text-xs text-[#55635A] mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="inline-flex items-center gap-1">
              <Truck className="w-3.5 h-3.5 text-[#16865B] shrink-0" />
              {vehicleInfo}
            </span>
            <span aria-hidden="true">·</span>
            <span>Skills: Cold-Chain Handling, Event Support</span>
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setIsOnDuty((v) => !v);
            onToast(
              !isOnDuty ? 'Marked Available for Pickups' : 'Marked Off Duty',
              !isOnDuty ? 'You will see nearby pickup assignments.' : 'Paused new pickup alerts.',
              'info'
            );
          }}
          className={`w-full sm:w-auto min-h-[42px] px-4 py-2.5 text-xs font-semibold rounded-xl border transition-colors whitespace-nowrap shrink-0 text-center ${
            isOnDuty
              ? 'bg-[#EEF9F2] text-[#123D2C] border-[#16865B]/40'
              : 'bg-white text-[#55635A] border-[#E2E8E3]'
          }`}
        >
          {isOnDuty ? 'Status: Available for Pickups' : 'Status: Off Duty'}
        </button>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {[
          { label: 'Available Pickups', value: availableTasks.length },
          { label: 'My Active Collections', value: activeTasks.length },
          { label: 'Completed Deliveries', value: completedTasks.length },
          { label: 'Total Assigned Stops', value: tasks.length },
        ].map((kpi) => (
          <div key={kpi.label} className="bg-white border border-[#E2E8E3] rounded-2xl p-4 sm:p-5">
            <p className="text-xs text-[#55635A]">{kpi.label}</p>
            <p className="text-xl sm:text-2xl font-bold text-[#123D2C] mt-1.5 tabular-nums">{kpi.value}</p>
          </div>
        ))}
      </div>

      {/* Filter tabs */}
      <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-2.5 sm:gap-3">
        <div className="max-w-full overflow-x-auto">
          <div className="inline-flex items-center gap-1 p-1 bg-white border border-[#E2E8E3] rounded-xl">
            {[
              { id: 'active' as const, label: `Active (${activeTasks.length})` },
              { id: 'available' as const, label: `Available (${availableTasks.length})` },
              { id: 'completed' as const, label: `Completed (${completedTasks.length})` },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`min-h-[36px] px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  tab === item.id
                    ? 'bg-[#123D2C] text-white'
                    : 'text-[#55635A] hover:text-[#123D2C]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
        <p className="text-xs text-[#55635A]">
          Workflow: Accepted → Arrived → Collected → Delivered → Verified
        </p>
      </div>

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-6 space-y-4">
          {displayList.map((task) => {
            const next = NEXT_ACTION[task.status];
            const stepIndex = WORKFLOW_ORDER.indexOf(task.status);
            const selected = selectedTask?.id === task.id;
            const navUrl = `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(
              task.pickupAddress
            )}&destination=${encodeURIComponent(task.deliveryAddress)}`;
            return (
              <div
                key={task.id}
                onClick={() => setSelectedTaskId(task.id)}
                className={`bg-white border rounded-2xl p-4 sm:p-5 cursor-pointer transition-colors ${
                  selected ? 'border-[#123D2C]' : 'border-[#E2E8E3] hover:border-[#16865B]'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-mono text-[#55635A]">
                      {task.taskCode} · {task.distanceKm ?? 0} km · {humanizeLabel(task.taskType)}
                    </p>
                    <h3 className="text-base font-bold text-[#123D2C] mt-1">
                      {task.foodName || task.donationCode || 'Food Pickup'}
                    </h3>
                  </div>
                  <span className="text-xs font-semibold text-[#16865B] shrink-0">
                    {humanizeLabel(task.status)}
                  </span>
                </div>

                <div className="mt-3 space-y-1.5 text-xs text-[#55635A]">
                  <p className="flex items-start gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#123D2C] shrink-0 mt-0.5" />
                    <span>
                      <strong className="text-[#202923]">Collect from:</strong> {task.pickupAddress}
                    </span>
                  </p>
                  <p className="flex items-start gap-1.5">
                    <Truck className="w-3.5 h-3.5 text-[#16865B] shrink-0 mt-0.5" />
                    <span>
                      <strong className="text-[#202923]">Deliver to:</strong> {task.deliveryAddress}
                    </span>
                  </p>
                  <p className="flex items-center gap-1.5 tabular-nums">
                    <Clock className="w-3.5 h-3.5 shrink-0" />
                    Scheduled: {formatDateTimeIN(task.scheduledTime)}
                  </p>
                </div>

                <div className="mt-4 grid grid-cols-7 gap-1">
                  {WORKFLOW_ORDER.map((s, idx) => (
                    <div
                      key={s}
                      className={`h-1.5 rounded-full ${
                        idx <= stepIndex ? 'bg-[#16865B]' : 'bg-[#E2E8E3]'
                      }`}
                    />
                  ))}
                </div>

                {task.proofNote && (
                  <p className="mt-3 text-xs text-[#123D2C] bg-[#EEF9F2] rounded-lg px-3 py-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#16865B] inline mr-1.5" />
                    {task.proofNote}
                  </p>
                )}

                <div className="mt-4 pt-3.5 border-t border-[#E2E8E3] flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2">
                  <a
                    href={safeExternalUrl(navUrl)}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="w-full sm:w-auto min-h-[40px] inline-flex items-center justify-center gap-1 px-3 py-2 text-xs font-medium text-[#123D2C] bg-[#F8FAF7] border border-[#E2E8E3] rounded-lg hover:bg-[#EEF9F2]"
                  >
                    Directions <ExternalLink className="w-3 h-3" />
                  </a>

                  {next && (next.status === 'delivered' || next.status === 'verified') && (
                    <input
                      type="text"
                      onClick={(e) => e.stopPropagation()}
                      value={proofNote}
                      onChange={(e) => setProofNote(e.target.value)}
                      placeholder="Receiver name / receipt #"
                      className="w-full sm:flex-1 sm:min-w-[140px] min-h-[40px] px-3 py-2 text-sm sm:text-xs bg-[#F8FAF7] border border-[#DCE6DF] rounded-lg"
                    />
                  )}

                  {next && (
                    <button
                      type="button"
                      disabled={busyId === task.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        advance(task, next.status);
                      }}
                      className="w-full sm:w-auto sm:ml-auto min-h-[40px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#123D2C] rounded-lg hover:bg-[#16865B] transition-colors whitespace-nowrap shrink-0"
                    >
                      {busyId === task.id ? 'Updating...' : next.label}
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="lg:col-span-6 space-y-4">
          <IndiaRouteMap
            markers={markers}
            title={selectedTask ? `Pickup Route · ${selectedTask.taskCode}` : 'Pickup Route Overview'}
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
          <div className="bg-white border border-[#E2E8E3] rounded-2xl p-5 text-xs text-[#55635A] space-y-2">
            <p className="text-sm font-semibold text-[#123D2C]">Collecting Person Checklist</p>
            <p>1. Inspect thermal container seal and record pickup time.</p>
            <p>2. Keep hot food insulated during transit; do not mix veg and non-veg crates.</p>
            <p>3. Confirm handover with receiver name or receipt number at the NGO desk.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
