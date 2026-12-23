import { ShieldCheck, Lock } from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import type { AuditLogRecord, ComplaintRecord, UserProfile } from '../lib/types.ts';
import { formatDateTimeIN, humanizeLabel } from '../lib/utils.ts';

export function AdminPanelView({
  mode,
  isAdmin,
  users,
  complaints,
  auditLogs,
  onRequireSignIn,
  onRefresh,
  onToast,
}: {
  mode: 'users' | 'complaints' | 'audit';
  isAdmin: boolean;
  users: UserProfile[];
  complaints: ComplaintRecord[];
  auditLogs: AuditLogRecord[];
  onRequireSignIn: () => void;
  onRefresh: () => void;
  onToast: (title: string, message?: string, tone?: 'success' | 'error' | 'info') => void;
}) {
  if (!isAdmin) {
    return (
      <div className="bg-white border border-[#E2E8E3] rounded-2xl p-10 text-center max-w-lg mx-auto">
        <Lock className="w-8 h-8 text-[#123D2C] mx-auto" />
        <h3 className="text-lg font-bold text-[#123D2C] mt-3">Administrator Sign-In Required</h3>
        <p className="text-sm text-[#55635A] mt-2">
          Sign in with the verified Food Circle administrator account to manage organization approvals, complaints, and audit logs.
        </p>
        <button
          type="button"
          onClick={onRequireSignIn}
          className="mt-5 px-5 py-2.5 text-sm font-semibold text-white bg-[#123D2C] rounded-xl hover:bg-[#16865B]"
        >
          Sign in with Google
        </button>
      </div>
    );
  }

  const setVerification = async (id: number, verificationStatus: string) => {
    try {
      const res = await authFetch(`/api/admin/users/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ verificationStatus }),
      });
      if (!res.ok) throw new Error('Update failed.');
      onToast('Verification Updated', `Account set to ${humanizeLabel(verificationStatus)}.`, 'success');
      onRefresh();
    } catch (err: unknown) {
      onToast('Error', err instanceof Error ? err.message : 'Try again.', 'error');
    }
  };

  const resolveComplaint = async (id: number) => {
    try {
      const res = await authFetch(`/api/admin/complaints/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: 'resolved',
          resolutionNotes: 'Reviewed and resolved by Food Circle administrator.',
        }),
      });
      if (!res.ok) throw new Error('Resolve failed.');
      onToast('Complaint Resolved', 'Resolution saved to audit log.', 'success');
      onRefresh();
    } catch (err: unknown) {
      onToast('Error', err instanceof Error ? err.message : 'Try again.', 'error');
    }
  };

  if (mode === 'users') {
    return (
      <div className="bg-white border border-[#E2E8E3] rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E2E8E3]">
          <h2 className="text-lg font-bold text-[#123D2C]">Organization & User Verification</h2>
          <p className="text-xs text-[#55635A] mt-0.5">Approve NGOs, hotels, event organizers, and volunteer accounts.</p>
        </div>
        {/* Mobile cards */}
        <div className="md:hidden divide-y divide-[#E2E8E3]">
          {users.map((u) => (
            <div key={u.id} className="p-4 space-y-2.5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#123D2C] truncate">{u.organizationName || u.fullName}</p>
                  <p className="text-xs text-[#55635A] truncate">{u.email}</p>
                </div>
                <span className="text-xs font-semibold text-[#16865B] shrink-0">
                  {humanizeLabel(u.verificationStatus)}
                </span>
              </div>
              <p className="text-xs text-[#55635A]">
                {humanizeLabel(u.role)} · {u.city || '—'}
              </p>
              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setVerification(u.id, 'verified')}
                  className="flex-1 py-2 text-xs font-semibold text-white bg-[#16865B] rounded-lg"
                >
                  Verify
                </button>
                <button
                  type="button"
                  onClick={() => setVerification(u.id, 'suspended')}
                  className="flex-1 py-2 text-xs font-semibold text-red-700 border border-red-200 rounded-lg"
                >
                  Suspend
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Desktop table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-[#55635A] bg-[#F8FAF7] border-b border-[#E2E8E3]">
                <th className="py-3 px-6 font-medium">Organization / Name</th>
                <th className="py-3 px-4 font-medium">Role</th>
                <th className="py-3 px-4 font-medium">City</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-6 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8E3]">
              {users.map((u) => (
                <tr key={u.id} className="hover:bg-[#F8FAF7]/60">
                  <td className="py-3.5 px-6">
                    <p className="font-semibold text-[#123D2C]">{u.organizationName || u.fullName}</p>
                    <p className="text-xs text-[#55635A]">{u.email}</p>
                  </td>
                  <td className="py-3.5 px-4 text-xs text-[#202923]">{humanizeLabel(u.role)}</td>
                  <td className="py-3.5 px-4 text-xs text-[#55635A]">{u.city || '—'}</td>
                  <td className="py-3.5 px-4 text-xs font-semibold text-[#16865B]">
                    {humanizeLabel(u.verificationStatus)}
                  </td>
                  <td className="py-3.5 px-6 text-right space-x-2 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => setVerification(u.id, 'verified')}
                      className="text-xs font-semibold text-[#16865B] hover:underline"
                    >
                      Verify
                    </button>
                    <button
                      type="button"
                      onClick={() => setVerification(u.id, 'suspended')}
                      className="text-xs font-semibold text-red-700 hover:underline"
                    >
                      Suspend
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (mode === 'complaints') {
    return (
      <div className="space-y-4">
        <div>
          <h2 className="text-2xl font-bold text-[#123D2C]">Complaints & Incidents</h2>
          <p className="text-sm text-[#55635A] mt-1">Track packaging, timing, or allergen reports.</p>
        </div>
        {complaints.map((c) => (
          <div key={c.id} className="bg-white border border-[#E2E8E3] rounded-2xl p-5 flex flex-wrap justify-between gap-4">
            <div>
              <p className="text-xs text-[#55635A]">
                {c.reporterName} · Priority {humanizeLabel(c.priority)} · {humanizeLabel(c.status)}
              </p>
              <h3 className="text-base font-bold text-[#123D2C] mt-1">{c.subject}</h3>
              <p className="text-sm text-[#55635A] mt-1">{c.description}</p>
            </div>
            {c.status !== 'resolved' && (
              <button
                type="button"
                onClick={() => resolveComplaint(c.id)}
                className="self-start inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#123D2C] rounded-lg hover:bg-[#16865B]"
              >
                <ShieldCheck className="w-3.5 h-3.5" /> Mark Resolved
              </button>
            )}
          </div>
        ))}
        {complaints.length === 0 && (
          <p className="text-sm text-[#55635A] bg-white border border-[#E2E8E3] rounded-2xl p-8 text-center">
            No open complaints.
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="bg-white border border-[#E2E8E3] rounded-2xl overflow-hidden">
      <div className="px-6 py-4 border-b border-[#E2E8E3]">
        <h2 className="text-lg font-bold text-[#123D2C]">System Audit Logs</h2>
        <p className="text-xs text-[#55635A] mt-0.5">Complete record of donations, safety checks, and account approvals.</p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="text-left text-[#55635A] bg-[#F8FAF7] border-b border-[#E2E8E3]">
              <th className="py-3 px-6 font-medium">Time</th>
              <th className="py-3 px-4 font-medium">Action</th>
              <th className="py-3 px-4 font-medium">Actor</th>
              <th className="py-3 px-6 font-medium">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8E3]">
            {auditLogs.map((log) => (
              <tr key={log.id}>
                <td className="py-3 px-6 font-mono text-[#55635A] whitespace-nowrap tabular-nums">
                  {formatDateTimeIN(log.createdAt)}
                </td>
                <td className="py-3 px-4 font-mono font-semibold text-[#123D2C] whitespace-nowrap">
                  {log.action}
                </td>
                <td className="py-3 px-4 text-[#55635A]">{log.actorEmail}</td>
                <td className="py-3 px-6 text-[#202923]">{log.details}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
