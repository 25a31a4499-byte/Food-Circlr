import { useState } from 'react';
import { ShieldAlert, ShieldCheck, XCircle } from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import type { DonationRecord, SafetyRuleRecord } from '../lib/types.ts';
import { formatDateTimeIN, humanizeLabel } from '../lib/utils.ts';

export function FoodSafetyView({
  donations,
  rules,
  isSignedIn,
  isAdmin,
  onRequireSignIn,
  onRefresh,
  onToast,
}: {
  donations: DonationRecord[];
  rules: SafetyRuleRecord[];
  isSignedIn: boolean;
  isAdmin: boolean;
  onRequireSignIn: () => void;
  onRefresh: () => void;
  onToast: (title: string, message?: string, tone?: 'success' | 'error' | 'info') => void;
}) {
  const [notes, setNotes] = useState<Record<number, string>>({});
  const [busyId, setBusyId] = useState<number | null>(null);

  const inspect = async (id: number, safetyStatus: 'approved' | 'rejected' | 'flagged') => {
    if (!isSignedIn) {
      onRequireSignIn();
      return;
    }
    setBusyId(id);
    try {
      const res = await authFetch(`/api/donations/${id}/safety`, {
        method: 'PATCH',
        body: JSON.stringify({
          safetyStatus,
          safetyNotes:
            notes[id]?.trim() ||
            (safetyStatus === 'approved'
              ? 'Verified by human safety officer per FSSAI surplus guidelines.'
              : 'Held following human safety inspection.'),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      onToast('Inspection Recorded', `Safety status updated to ${humanizeLabel(safetyStatus)}.`, 'success');
      onRefresh();
    } catch (err: unknown) {
      onToast('Update Error', err instanceof Error ? err.message : 'Unable to save inspection.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const updateRule = async (rule: SafetyRuleRecord, deltaHours: number) => {
    if (!isSignedIn || !isAdmin) {
      onToast('Admin Required', 'Only administrators can edit safety threshold rules.', 'info');
      return;
    }
    const nextHours = Math.max(1, Math.min(48, rule.maxHoursSincePrep + deltaHours));
    try {
      const res = await authFetch(`/api/admin/safety-rules/${rule.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ maxHoursSincePrep: nextHours }),
      });
      if (!res.ok) throw new Error('Rule update failed.');
      onToast('Safety Rule Updated', `${rule.label}: max ${nextHours}h holding window.`, 'success');
      onRefresh();
    } catch (err: unknown) {
      onToast('Rule Error', err instanceof Error ? err.message : 'Try again.', 'error');
    }
  };

  const parseFlags = (raw: string | null): string[] => {
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-[#123D2C]">Food Safety & FSSAI Compliance Queue</h2>
        <p className="text-sm text-[#55635A] mt-1">
          Human verification is mandatory. AI never approves food safety automatically.
        </p>
      </div>

      {/* Configurable Rules */}
      <div className="grid md:grid-cols-3 gap-4">
        {rules.map((r) => (
          <div key={r.id} className="bg-white border border-[#E2E8E3] rounded-2xl p-5">
            <h4 className="text-sm font-semibold text-[#123D2C]">{r.label}</h4>
            <dl className="mt-3 space-y-1.5 text-xs text-[#55635A]">
              <div className="flex justify-between">
                <dt>Max holding time</dt>
                <dd className="font-mono font-semibold text-[#123D2C] tabular-nums">{r.maxHoursSincePrep} hrs</dd>
              </div>
              {r.minHotTempC !== null && (
                <div className="flex justify-between">
                  <dt>Min hot-holding temp</dt>
                  <dd className="font-mono font-semibold text-[#123D2C] tabular-nums">{r.minHotTempC}°C</dd>
                </div>
              )}
              {r.maxColdTempC !== null && (
                <div className="flex justify-between">
                  <dt>Max cold-holding temp</dt>
                  <dd className="font-mono font-semibold text-[#123D2C] tabular-nums">{r.maxColdTempC}°C</dd>
                </div>
              )}
            </dl>
            {isAdmin && (
              <div className="mt-4 pt-3 border-t border-[#E2E8E3] flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => updateRule(r, -0.5)}
                  className="px-2.5 py-1 text-xs border border-[#E2E8E3] rounded-lg hover:bg-[#F8FAF7]"
                >
                  −0.5h
                </button>
                <button
                  type="button"
                  onClick={() => updateRule(r, 0.5)}
                  className="px-2.5 py-1 text-xs border border-[#E2E8E3] rounded-lg hover:bg-[#F8FAF7]"
                >
                  +0.5h
                </button>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Donation Inspection Queue */}
      <div className="space-y-4">
        {donations.map((don) => {
          const flags = parseFlags(don.safetyFlags);
          return (
            <div key={don.id} className="bg-white border border-[#E2E8E3] rounded-2xl p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-mono text-[#55635A]">
                    {don.donationCode} · {don.foodCategory} · Prepared {formatDateTimeIN(don.preparedAt)}
                  </p>
                  <h3 className="text-base font-bold text-[#123D2C] mt-1">{don.foodName}</h3>
                  <p className="text-xs text-[#55635A] mt-1">
                    Storage: {don.storageCondition}
                    {don.temperatureCelsius !== null ? ` · ${don.temperatureCelsius}°C` : ' · No temp logged'} · Allergens: {don.allergens || 'Missing'} · Packaging: {don.packagingAvailable ? 'Sealed' : 'Not confirmed'}
                  </p>
                </div>
                <span
                  className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                    don.safetyStatus === 'approved'
                      ? 'text-[#16865B]'
                      : don.safetyStatus === 'flagged'
                        ? 'text-[#B45309]'
                        : don.safetyStatus === 'rejected'
                          ? 'text-red-700'
                          : 'text-[#55635A]'
                  }`}
                >
                  {don.safetyStatus === 'approved' && <ShieldCheck className="w-4 h-4" />}
                  {don.safetyStatus === 'flagged' && <ShieldAlert className="w-4 h-4" />}
                  {don.safetyStatus === 'rejected' && <XCircle className="w-4 h-4" />}
                  {humanizeLabel(don.safetyStatus)}
                </span>
              </div>

              {flags.length > 0 && (
                <ul className="mt-3 bg-[#FEF3E6] border border-[#F49A43]/30 rounded-xl p-3.5 text-xs text-[#7C4209] space-y-1">
                  {flags.map((f, i) => (
                    <li key={i}>• {f}</li>
                  ))}
                </ul>
              )}

              <div className="mt-4 pt-4 border-t border-[#E2E8E3] flex flex-wrap items-center gap-2.5">
                <input
                  type="text"
                  value={notes[don.id] ?? ''}
                  onChange={(e) => setNotes((n) => ({ ...n, [don.id]: e.target.value }))}
                  placeholder="Inspector notes / thermometer reading..."
                  className="flex-1 min-w-[220px] px-3 py-2 text-xs bg-[#F8FAF7] border border-[#DCE6DF] rounded-lg"
                />
                <button
                  type="button"
                  disabled={busyId === don.id}
                  onClick={() => inspect(don.id, 'approved')}
                  className="px-3.5 py-2 text-xs font-semibold text-white bg-[#16865B] rounded-lg hover:bg-[#123D2C]"
                >
                  Approve Safe
                </button>
                <button
                  type="button"
                  disabled={busyId === don.id}
                  onClick={() => inspect(don.id, 'flagged')}
                  className="px-3.5 py-2 text-xs font-semibold text-[#B45309] bg-[#FEF3E6] rounded-lg hover:bg-[#fde6cc]"
                >
                  Flag Hold
                </button>
                <button
                  type="button"
                  disabled={busyId === don.id}
                  onClick={() => inspect(don.id, 'rejected')}
                  className="px-3.5 py-2 text-xs font-semibold text-red-700 border border-red-200 rounded-lg hover:bg-red-50"
                >
                  Reject
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
