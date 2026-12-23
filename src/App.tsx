import { useState, useEffect, useCallback } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import {
  MessageSquare,
  Search,
  ArrowRight,
  PlusCircle,
  Bell,
  CheckCheck,
  AlertTriangle,
  Lock,
} from 'lucide-react';
import { auth, authFetch, logOut, signInWithGoogle } from './lib/firebase.ts';
import { canAccessView, getRoleConfig } from './lib/rbac.ts';
import type {
  AllocationRecord,
  AppView,
  AuditLogRecord,
  ComplaintRecord,
  DonationRecord,
  EventPartnershipRecord,
  EventRecord,
  NotificationRecord,
  SafetyRuleRecord,
  UserProfile,
  UserRole,
  VolunteerTaskRecord,
} from './lib/types.ts';
import { formatDateTimeIN, formatINR, formatNumberIN, humanizeLabel } from './lib/utils.ts';
import { LandingPage } from './components/LandingPage.tsx';
import { DashboardShell } from './components/DashboardShell.tsx';
import { AiChatPanel } from './components/AiChatPanel.tsx';
import { DonationForm } from './components/DonationForm.tsx';
import { EventsView } from './components/EventsView.tsx';
import { NgoMatchingView } from './components/NgoMatchingView.tsx';
import { NgoRequestsView } from './components/NgoRequestsView.tsx';
import { VolunteerLogisticsView } from './components/VolunteerLogisticsView.tsx';
import { FoodSafetyView } from './components/FoodSafetyView.tsx';
import { WidgetEmbedView } from './components/WidgetEmbedView.tsx';
import { AnalyticsView } from './components/AnalyticsView.tsx';
import { AdminPanelView } from './components/AdminPanelView.tsx';
import { AuthAndProfileView } from './components/AuthAndProfileView.tsx';
import { HotelDashboardView } from './components/HotelDashboardView.tsx';
import { CollectorDashboardView } from './components/CollectorDashboardView.tsx';
import { ToastStack, type ToastItem } from './components/ui/Toast.tsx';

interface WorkspaceData {
  hasDemoData: boolean;
  user: UserProfile | null;
  donations: DonationRecord[];
  allocations: AllocationRecord[];
  events: EventRecord[];
  eventPartnerships: EventPartnershipRecord[];
  volunteerTasks: VolunteerTaskRecord[];
  ngos: Array<Partial<UserProfile>>;
  notifications: NotificationRecord[];
  safetyRules: SafetyRuleRecord[];
  complaints: ComplaintRecord[];
  auditLogs: AuditLogRecord[];
  allUsers: UserProfile[];
  analytics: {
    totalDonations: number;
    activeDonations: number;
    completedDonations: number;
    pendingSafetyReview: number;
    totalQuantity: number;
    distributedMeals: number;
    eventsSupported: number;
    activeHotels: number;
    activeNgos: number;
    activeVolunteers: number;
    estimatedValueInr: number;
    successRate: number;
    categoryBreakdown: Array<{ name: string; value: number }>;
    monthlyTrend: Array<{ month: string; meals: number; rescued: number }>;
  };
}

const EMPTY_ANALYTICS = {
  totalDonations: 0,
  activeDonations: 0,
  completedDonations: 0,
  pendingSafetyReview: 0,
  totalQuantity: 0,
  distributedMeals: 0,
  eventsSupported: 0,
  activeHotels: 0,
  activeNgos: 0,
  activeVolunteers: 0,
  estimatedValueInr: 0,
  successRate: 0,
  categoryBreakdown: [],
  monthlyTrend: [],
};

export default function App() {
  const [view, setView] = useState<AppView>('landing');
  const [previewRole, setPreviewRole] = useState<UserRole>('hotel_donor');
  const [data, setData] = useState<WorkspaceData>({
    hasDemoData: true,
    user: null,
    donations: [],
    allocations: [],
    events: [],
    eventPartnerships: [],
    volunteerTasks: [],
    ngos: [],
    notifications: [],
    safetyRules: [],
    complaints: [],
    auditLogs: [],
    allUsers: [],
    analytics: EMPTY_ANALYTICS,
  });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [floatingChatOpen, setFloatingChatOpen] = useState(false);
  const [matchDonationId, setMatchDonationId] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const pushToast = useCallback(
    (title: string, message?: string, tone: 'success' | 'error' | 'info' = 'info') => {
      const id = `${Date.now()}-${Math.random()}`;
      setToasts((prev) => [...prev, { id, title, message, tone }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4500);
    },
    []
  );

  const loadWorkspace = useCallback(async () => {
    try {
      setLoadError(null);
      const res = await authFetch('/api/workspace/bootstrap');
      const payload = await res.json();
      if (!res.ok) throw new Error(payload.error || 'Failed to load workspace.');
      setData(payload);
      return payload as WorkspaceData;
    } catch (err: unknown) {
      setLoadError(err instanceof Error ? err.message : 'Unable to connect to Food Circle server.');
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, () => {
      loadWorkspace();
    });
    return () => unsub();
  }, [loadWorkspace]);

  const activeRole: UserRole = data.user?.role ?? previewRole;
  const activeRoleConfig = getRoleConfig(activeRole);
  const canMatchNgos = canAccessView(activeRole, 'ngo-matching');
  const canUseAiChat = canAccessView(activeRole, 'ai-assistant');

  const navigateTo = useCallback((target: AppView) => {
    setView(target);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const openPortal = useCallback((role: UserRole, targetView?: AppView) => {
    if (data.user) {
      const cfg = getRoleConfig(data.user.role);
      const next = targetView && canAccessView(data.user.role, targetView) ? targetView : cfg.homeView;
      navigateTo(next);
      return;
    }
    setPreviewRole(role);
    const cfg = getRoleConfig(role);
    const next = targetView && canAccessView(role, targetView) ? targetView : cfg.homeView;
    navigateTo(next);
  }, [data.user, navigateTo]);

  const handleSignIn = async (redirectToHome = false) => {
    try {
      await signInWithGoogle();
      pushToast('Signed In', 'Welcome to Food Circle.', 'success');
      const loaded = await loadWorkspace();
      if (loaded?.user) {
        const cfg = getRoleConfig(loaded.user.role);
        if (redirectToHome || view === 'landing' || !canAccessView(loaded.user.role, view)) {
          navigateTo(cfg.homeView);
        }
      }
    } catch (err: unknown) {
      pushToast(
        'Sign-In Cancelled',
        err instanceof Error ? err.message : 'Please try Google Sign-In again.',
        'error'
      );
    }
  };

  const handleSignOut = async () => {
    await logOut();
    pushToast('Signed Out', 'You have returned to the Food Circle landing page.', 'info');
    setView('landing');
    await loadWorkspace();
  };

  const handleMarkNotificationsRead = async () => {
    if (!data.user) {
      handleSignIn();
      return;
    }
    const res = await authFetch('/api/notifications/mark-read', { method: 'POST' });
    if (res.ok) {
      pushToast('Notifications Cleared', 'All notifications marked as read.', 'success');
      loadWorkspace();
    }
  };

  const scopedNotifications = data.notifications.filter((n) => {
    if (activeRole === 'admin') return true;
    if (!n.targetRole) return true;
    return n.targetRole === activeRole;
  });
  const unreadCount = scopedNotifications.filter((n) => !n.isRead).length;
  const isSignedIn = Boolean(data.user);
  const isAdmin = data.user?.role === 'admin';

  const filteredDonations = data.donations.filter((d) => {
    const matchesSearch =
      !searchQuery.trim() ||
      d.foodName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      d.donationCode.toLowerCase().includes(searchQuery.toLowerCase()) ||
      d.city.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (d.donorName || '').toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = statusFilter === 'all' || d.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const renderDonationsTable = (compact = false) => (
    <div className="bg-white border border-[#E2E8E3] rounded-2xl overflow-hidden">
      <div className="px-4 sm:px-6 py-4 border-b border-[#E2E8E3] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-[#123D2C]">
            {compact ? 'Recent Surplus Donations' : 'All Food Donations'}
          </h3>
          <p className="text-xs text-[#55635A] mt-0.5">
            {filteredDonations.length} records
            {canMatchNgos ? ' · Tap Match to view NGO scores & split allocations' : ' · Track live status updates'}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-2 w-full sm:w-auto">
          <div className="relative flex-1 sm:flex-initial">
            <Search className="w-3.5 h-3.5 text-[#78887D] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search food, ID, city..."
              className="pl-8 pr-3 py-2 sm:py-1.5 text-xs bg-[#F8FAF7] border border-[#DCE6DF] rounded-lg w-full sm:w-48 focus:outline-none focus:border-[#16865B]"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 sm:py-1.5 text-xs bg-[#F8FAF7] border border-[#DCE6DF] rounded-lg w-full sm:w-auto"
          >
            <option value="all">All Statuses</option>
            <option value="pending_match">Pending Match</option>
            <option value="matched">Matched</option>
            <option value="allocated">Allocated</option>
            <option value="pickup_scheduled">Pickup Scheduled</option>
            <option value="collected">Collected</option>
            <option value="verified">Verified</option>
          </select>
        </div>
      </div>

      {/* Mobile Card List */}
      <div className="md:hidden divide-y divide-[#E2E8E3]">
        {(compact ? filteredDonations.slice(0, 5) : filteredDonations).map((d) => (
          <div key={d.id} className="p-4 space-y-2.5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-mono text-[#55635A]">
                  {d.donationCode} · {d.city}
                </p>
                <p className="text-sm font-semibold text-[#123D2C] mt-0.5 leading-snug">
                  {d.foodName}
                </p>
              </div>
              <span className="text-xs font-bold text-[#123D2C] tabular-nums shrink-0">
                {d.quantity} {d.unit}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#55635A]">
              <span>{humanizeLabel(d.source)}</span>
              <span aria-hidden="true">·</span>
              <span
                className={`font-semibold ${
                  d.safetyStatus === 'approved'
                    ? 'text-[#16865B]'
                    : d.safetyStatus === 'flagged'
                      ? 'text-[#B45309]'
                      : d.safetyStatus === 'rejected'
                        ? 'text-red-700'
                        : 'text-[#55635A]'
                }`}
              >
                {humanizeLabel(d.safetyStatus)}
              </span>
              <span aria-hidden="true">·</span>
              <span>{humanizeLabel(d.status)}</span>
            </div>
            {canMatchNgos && (
              <button
                type="button"
                onClick={() => {
                  setMatchDonationId(d.id);
                  navigateTo('ngo-matching');
                }}
                className="w-full min-h-[40px] inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-[#123D2C] bg-[#EEF9F2] rounded-xl hover:bg-[#DDF4E7]"
              >
                Match NGOs <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        ))}
      </div>

      {/* Desktop Table */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs text-[#55635A] bg-[#F8FAF7] border-b border-[#E2E8E3]">
              <th className="py-3 px-6 font-medium">Donation</th>
              <th className="py-3 px-4 font-medium">City & Source</th>
              <th className="py-3 px-4 font-medium text-right">Quantity</th>
              <th className="py-3 px-4 font-medium">Safety</th>
              <th className="py-3 px-4 font-medium">Status</th>
              {canMatchNgos && <th className="py-3 px-6 font-medium text-right">Action</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8E3]">
            {(compact ? filteredDonations.slice(0, 5) : filteredDonations).map((d) => (
              <tr key={d.id} className="hover:bg-[#F8FAF7]/70 transition-colors">
                <td className="py-3.5 px-6">
                  <p className="font-semibold text-[#123D2C] leading-snug">{d.foodName}</p>
                  <p className="text-xs text-[#55635A] mt-0.5 font-mono">
                    {d.donationCode} · {d.donorName}
                    {d.isUrgentRescue ? ' · Event Rescue' : ''}
                  </p>
                </td>
                <td className="py-3.5 px-4 text-xs text-[#55635A] whitespace-nowrap">
                  <p className="text-[#202923] font-medium">{d.city}</p>
                  <p>{humanizeLabel(d.source)}</p>
                </td>
                <td className="py-3.5 px-4 text-right tabular-nums whitespace-nowrap">
                  <p className="font-semibold text-[#123D2C]">
                    {d.quantity} {d.unit}
                  </p>
                  <p className="text-xs text-[#55635A]">
                    {d.allocatedQuantity} alloc
                  </p>
                </td>
                <td className="py-3.5 px-4 text-xs whitespace-nowrap">
                  <span
                    className={`font-semibold ${
                      d.safetyStatus === 'approved'
                        ? 'text-[#16865B]'
                        : d.safetyStatus === 'flagged'
                          ? 'text-[#B45309]'
                          : d.safetyStatus === 'rejected'
                            ? 'text-red-700'
                            : 'text-[#55635A]'
                    }`}
                  >
                    {humanizeLabel(d.safetyStatus)}
                  </span>
                </td>
                <td className="py-3.5 px-4 text-xs text-[#202923] whitespace-nowrap">
                  {humanizeLabel(d.status)}
                </td>
                {canMatchNgos && (
                  <td className="py-3.5 px-6 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => {
                        setMatchDonationId(d.id);
                        navigateTo('ngo-matching');
                      }}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#16865B] hover:text-[#123D2C]"
                    >
                      Match NGOs <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );

  const renderContent = () => {
    if (loading) {
      return (
        <div className="space-y-4 animate-pulse">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-24 bg-white border border-[#E2E8E3] rounded-2xl" />
            ))}
          </div>
          <div className="h-72 bg-white border border-[#E2E8E3] rounded-2xl" />
        </div>
      );
    }

    if (loadError) {
      return (
        <div className="bg-red-50 border border-red-200 rounded-2xl p-6 text-sm text-red-800">
          <p className="font-semibold">Unable to load Food Circle workspace</p>
          <p className="mt-1">{loadError}</p>
          <button
            type="button"
            onClick={loadWorkspace}
            className="mt-3 px-4 py-2 text-xs font-semibold bg-red-700 text-white rounded-lg"
          >
            Retry
          </button>
        </div>
      );
    }

    if (!canAccessView(activeRole, view)) {
      return (
        <div className="bg-white border border-[#E2E8E3] rounded-2xl p-8 sm:p-10 text-center max-w-lg mx-auto">
          <Lock className="w-8 h-8 text-[#123D2C] mx-auto" />
          <h3 className="text-lg font-bold text-[#123D2C] mt-3">
            Not available in {activeRoleConfig.portalTitle}
          </h3>
          <p className="text-sm text-[#55635A] mt-2 leading-relaxed">
            Each Food Circle account only displays the views assigned to its role. Return to your dashboard to continue.
          </p>
          <button
            type="button"
            onClick={() => navigateTo(activeRoleConfig.homeView)}
            className="mt-5 px-5 py-2.5 text-sm font-semibold text-white bg-[#123D2C] rounded-xl hover:bg-[#16865B]"
          >
            Go to {activeRoleConfig.shortLabel} Dashboard
          </button>
        </div>
      );
    }

    switch (view) {
      case 'overview':
        return (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-end justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-[#16865B]">Administrator Oversight</p>
                <h1 className="text-2xl font-bold text-[#123D2C] mt-0.5">
                  Admin Command Center
                </h1>
                <p className="text-sm text-[#55635A] mt-1">
                  Monitor platform-wide donations, FSSAI safety reviews, partner approvals, and complaints.
                </p>
              </div>
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() => navigateTo('food-safety')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#123D2C] bg-[#FEF3E6] border border-[#F49A43]/40 rounded-xl hover:bg-[#fde7cc]"
                >
                  <AlertTriangle className="w-3.5 h-3.5 text-[#F49A43]" /> Safety Review Queue
                </button>
                <button
                  type="button"
                  onClick={() => navigateTo('admin-users')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#123D2C] rounded-xl hover:bg-[#16865B]"
                >
                  Manage Approvals
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
              {[
                { label: 'Total Donations', value: formatNumberIN(data.analytics.totalDonations) },
                { label: 'Active Donations', value: formatNumberIN(data.analytics.activeDonations) },
                { label: 'Completed', value: formatNumberIN(data.analytics.completedDonations) },
                { label: 'Safety Review Queue', value: formatNumberIN(data.analytics.pendingSafetyReview) },
                { label: 'Estimated Value', value: formatINR(data.analytics.estimatedValueInr) },
              ].map((stat) => (
                <div key={stat.label} className="bg-white border border-[#E2E8E3] rounded-2xl p-4 sm:p-5">
                  <p className="text-xs text-[#55635A]">{stat.label}</p>
                  <p className="text-xl sm:text-2xl font-bold text-[#123D2C] mt-1.5 tabular-nums">{stat.value}</p>
                </div>
              ))}
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { label: 'Users & Approvals', desc: 'Verify hotels, NGOs & volunteers', target: 'admin-users' as AppView },
                { label: 'Food Safety (FSSAI)', desc: `${data.analytics.pendingSafetyReview} pending human review`, target: 'food-safety' as AppView },
                { label: 'Complaints', desc: 'Resolve donor or NGO reports', target: 'admin-complaints' as AppView },
                { label: 'Audit Logs', desc: 'Review platform activity trail', target: 'admin-audit' as AppView },
              ].map((card) => (
                <button
                  key={card.label}
                  type="button"
                  onClick={() => navigateTo(card.target)}
                  className="text-left bg-[#EEF9F2] border border-[#CFE7D8] rounded-2xl p-4 hover:border-[#16865B] transition-colors"
                >
                  <p className="text-sm font-bold text-[#123D2C]">{card.label}</p>
                  <p className="text-xs text-[#55635A] mt-1">{card.desc}</p>
                </button>
              ))}
            </div>

            {renderDonationsTable(true)}
          </div>
        );

      case 'hotel-dashboard':
        return (
          <HotelDashboardView
            user={data.user}
            activeRole={activeRole}
            donations={data.donations}
            allocations={data.allocations}
            onNavigate={navigateTo}
            onSelectMatch={(donationId) => {
              setMatchDonationId(donationId);
              navigateTo('ngo-matching');
            }}
            onToast={pushToast}
          />
        );

      case 'collector-dashboard':
        return (
          <CollectorDashboardView
            user={data.user}
            tasks={data.volunteerTasks}
            donations={data.donations}
            isSignedIn={isSignedIn}
            onRequireSignIn={handleSignIn}
            onRefresh={loadWorkspace}
            onToast={pushToast}
          />
        );

      case 'ai-assistant':
        return (
          <AiChatPanel
            channel="dashboard"
            isSignedIn={isSignedIn}
            onRequireSignIn={handleSignIn}
            onDonationConfirmed={(don) => {
              pushToast('Donation Submitted', `${don.donationCode} routed to NGO matching.`, 'success');
              loadWorkspace();
            }}
          />
        );

      case 'create-donation':
        return (
          <DonationForm
            user={data.user}
            isSignedIn={isSignedIn}
            onRequireSignIn={handleSignIn}
            onCreated={(don) => {
              pushToast('Donation Created', `${don.donationCode} is ready for matching.`, 'success');
              setMatchDonationId(don.id);
              loadWorkspace();
            }}
          />
        );

      case 'my-donations':
        return (
          <div className="space-y-5">
            {activeRole === 'individual_donor' && (
              <div className="bg-white border border-[#E2E8E3] rounded-2xl p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-medium text-[#16865B]">Personal Donor Dashboard</p>
                  <h1 className="text-xl sm:text-2xl font-bold text-[#123D2C] mt-0.5">
                    {data.user ? `Hello, ${data.user.fullName}` : 'Share Surplus Food Nearby'}
                  </h1>
                  <p className="text-xs text-[#55635A] mt-1">
                    Submit cooked or packaged meals through our quick form or AI chat and track handover status here.
                  </p>
                </div>
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <button
                    type="button"
                    onClick={() => navigateTo('ai-assistant')}
                    className="w-full sm:w-auto min-h-[42px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#123D2C] bg-[#EEF9F2] rounded-xl hover:bg-[#DDF4E7]"
                  >
                    <MessageSquare className="w-4 h-4 text-[#16865B]" /> AI Donation Chat
                  </button>
                  <button
                    type="button"
                    onClick={() => navigateTo('create-donation')}
                    className="w-full sm:w-auto min-h-[42px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#123D2C] rounded-xl hover:bg-[#16865B]"
                  >
                    <PlusCircle className="w-4 h-4" /> Donate Food
                  </button>
                </div>
              </div>
            )}
            {renderDonationsTable(false)}
          </div>
        );

      case 'events':
        return (
          <EventsView
            events={data.events}
            partnerships={data.eventPartnerships}
            ngos={data.ngos}
            isSignedIn={isSignedIn}
            onRequireSignIn={handleSignIn}
            onRefresh={loadWorkspace}
            onToast={pushToast}
          />
        );

      case 'event-rescue':
        return (
          <EventsView
            events={data.events}
            partnerships={data.eventPartnerships}
            ngos={data.ngos}
            isRescueMode
            isSignedIn={isSignedIn}
            onRequireSignIn={handleSignIn}
            onRefresh={loadWorkspace}
            onToast={pushToast}
          />
        );

      case 'ngo-matching':
        return (
          <NgoMatchingView
            donations={data.donations}
            allocations={data.allocations}
            initialDonationId={matchDonationId}
            isSignedIn={isSignedIn}
            onRequireSignIn={handleSignIn}
            onRefresh={loadWorkspace}
            onToast={pushToast}
          />
        );

      case 'ngo-requests':
        return (
          <NgoRequestsView
            allocations={data.allocations}
            donations={data.donations}
            ngos={data.ngos}
            isSignedIn={isSignedIn}
            onRequireSignIn={handleSignIn}
            onRefresh={loadWorkspace}
            onToast={pushToast}
          />
        );

      case 'volunteer-tasks':
        return (
          <VolunteerLogisticsView
            tasks={data.volunteerTasks}
            donations={data.donations}
            isSignedIn={isSignedIn}
            onRequireSignIn={handleSignIn}
            onRefresh={loadWorkspace}
            onToast={pushToast}
          />
        );

      case 'food-safety':
        return (
          <FoodSafetyView
            donations={data.donations}
            rules={data.safetyRules}
            isSignedIn={isSignedIn}
            isAdmin={isAdmin}
            onRequireSignIn={handleSignIn}
            onRefresh={loadWorkspace}
            onToast={pushToast}
          />
        );

      case 'widget-embed':
        return <WidgetEmbedView user={data.user} onToast={pushToast} />;

      case 'analytics':
        return <AnalyticsView analytics={data.analytics} hasDemoData={data.hasDemoData} />;

      case 'notifications':
        return (
          <div className="max-w-3xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-bold text-[#123D2C]">Notifications</h2>
              <button
                type="button"
                onClick={handleMarkNotificationsRead}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#123D2C] bg-white border border-[#DCE6DF] rounded-xl hover:bg-[#EEF9F2]"
              >
                <CheckCheck className="w-3.5 h-3.5 text-[#16865B]" /> Mark all read
              </button>
            </div>
            <div className="space-y-2.5">
              {scopedNotifications.map((n) => (
                <div
                  key={n.id}
                  onClick={() => {
                    if (n.linkView && canAccessView(activeRole, n.linkView as AppView)) {
                      navigateTo(n.linkView as AppView);
                    }
                  }}
                  className={`bg-white border rounded-2xl p-4 transition-colors flex items-start gap-3 ${
                    n.linkView && canAccessView(activeRole, n.linkView as AppView)
                      ? 'cursor-pointer hover:border-[#16865B]'
                      : ''
                  } ${
                    n.isRead ? 'border-[#E2E8E3] opacity-75' : 'border-[#16865B]/40'
                  }`}
                >
                  <Bell className="w-4 h-4 text-[#16865B] shrink-0 mt-0.5" />
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-[#123D2C]">{n.title}</p>
                      <span className="text-[11px] text-[#55635A] tabular-nums shrink-0">
                        {formatDateTimeIN(n.createdAt)}
                      </span>
                    </div>
                    <p className="text-xs text-[#55635A] mt-0.5">{n.message}</p>
                  </div>
                </div>
              ))}
              {scopedNotifications.length === 0 && (
                <div className="bg-white border border-[#E2E8E3] rounded-2xl p-8 text-center text-sm text-[#55635A]">
                  No notifications for {activeRoleConfig.label} right now.
                </div>
              )}
            </div>
          </div>
        );

      case 'admin-users':
        return (
          <AdminPanelView
            mode="users"
            isAdmin={isAdmin}
            users={data.allUsers}
            complaints={data.complaints}
            auditLogs={data.auditLogs}
            onRequireSignIn={handleSignIn}
            onRefresh={loadWorkspace}
            onToast={pushToast}
          />
        );

      case 'admin-complaints':
        return (
          <AdminPanelView
            mode="complaints"
            isAdmin={isAdmin}
            users={data.allUsers}
            complaints={data.complaints}
            auditLogs={data.auditLogs}
            onRequireSignIn={handleSignIn}
            onRefresh={loadWorkspace}
            onToast={pushToast}
          />
        );

      case 'admin-audit':
        return (
          <AdminPanelView
            mode="audit"
            isAdmin={isAdmin}
            users={data.allUsers}
            complaints={data.complaints}
            auditLogs={data.auditLogs}
            onRequireSignIn={handleSignIn}
            onRefresh={loadWorkspace}
            onToast={pushToast}
          />
        );

      case 'profile':
      case 'auth':
        return (
          <AuthAndProfileView
            user={data.user}
            onSignIn={() => handleSignIn(false)}
            onSignOut={handleSignOut}
            onUpdated={(updated) => {
              setData((prev) => ({ ...prev, user: updated }));
              const nextCfg = getRoleConfig(updated.role);
              if (!canAccessView(updated.role, view)) {
                navigateTo(nextCfg.homeView);
              }
            }}
            onToast={pushToast}
          />
        );

      default:
        return null;
    }
  };

  return (
    <>
      {view === 'landing' ? (
        <LandingPage
          stats={{
            totalDonations: data.analytics.totalDonations,
            distributedMeals: data.analytics.distributedMeals,
            activeNgos: data.analytics.activeNgos,
            activeVolunteers: data.analytics.activeVolunteers,
            eventsSupported: data.analytics.eventsSupported,
            estimatedValueInr: data.analytics.estimatedValueInr,
          }}
          onOpenPortal={openPortal}
          onOpenChat={() => setFloatingChatOpen(true)}
          onSignIn={() => handleSignIn(true)}
        />
      ) : (
        <DashboardShell
          view={view}
          activeRole={activeRole}
          onNavigate={navigateTo}
          onSwitchPortal={() => {
            setView('landing');
            setTimeout(() => {
              document.getElementById('portals')?.scrollIntoView({ behavior: 'smooth' });
            }, 60);
          }}
          user={data.user}
          unreadCount={unreadCount}
          onSignIn={() => handleSignIn(false)}
          hasDemoData={data.hasDemoData}
        >
          {renderContent()}
        </DashboardShell>
      )}

      {/* Floating Gemini AI Donation Chatbot (shown on landing or for donor/event/admin roles) */}
      {view !== 'ai-assistant' && (view === 'landing' || canUseAiChat) && (
        <div
          className={`fixed right-3.5 lg:right-5 z-50 flex flex-col items-end gap-2.5 ${
            view === 'landing' ? 'bottom-4 lg:bottom-5' : 'bottom-[72px] lg:bottom-5'
          }`}
        >
          {floatingChatOpen && (
            <div className="w-[calc(100vw-28px)] sm:w-[390px]">
              <AiChatPanel
                compact
                channel="floating"
                isSignedIn={isSignedIn}
                onRequireSignIn={handleSignIn}
                onClose={() => setFloatingChatOpen(false)}
                onDonationConfirmed={(don) => {
                  pushToast('Donation Submitted', `${don.donationCode} created via AI Assistant.`, 'success');
                  loadWorkspace();
                }}
              />
            </div>
          )}
          <button
            type="button"
            onClick={() => setFloatingChatOpen((v) => !v)}
            className="inline-flex items-center gap-2 px-4 sm:px-5 py-2.5 sm:py-3 text-xs sm:text-sm font-semibold text-white bg-[#123D2C] rounded-full shadow-[0_12px_30px_rgba(18,61,44,0.28)] hover:bg-[#16865B] transition-colors"
          >
            <MessageSquare className="w-4 h-4 text-[#DDF4E7]" />
            <span>{floatingChatOpen ? 'Close' : 'AI Donate Chat'}</span>
          </button>
        </div>
      )}

      <ToastStack
        items={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </>
  );
}
