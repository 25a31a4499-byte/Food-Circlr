import { useState } from 'react';
import {
  UserCircle,
  Menu,
  X,
  Home,
  ArrowLeftRight,
} from 'lucide-react';
import { BrandMark } from './ui/BrandMark.tsx';
import { getRoleConfig, getViewTitle } from '../lib/rbac.ts';
import type { AppView, UserProfile, UserRole } from '../lib/types.ts';
import { humanizeLabel } from '../lib/utils.ts';

export function DashboardShell({
  view,
  activeRole,
  onNavigate,
  onSwitchPortal,
  user,
  unreadCount,
  onSignIn,
  hasDemoData,
  children,
}: {
  view: AppView;
  activeRole: UserRole;
  onNavigate: (view: AppView) => void;
  onSwitchPortal?: () => void;
  user: UserProfile | null;
  unreadCount: number;
  onSignIn: () => void;
  hasDemoData: boolean;
  children: React.ReactNode;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const roleConfig = getRoleConfig(activeRole);
  const RoleIcon = roleConfig.icon;
  const headerTitle = getViewTitle(activeRole, view);

  const navContent = (
    <div className="flex flex-col h-full">
      <div className="h-16 px-5 border-b border-[#E2E8E3] flex items-center justify-between shrink-0">
        <button
          type="button"
          onClick={() => onNavigate('landing')}
          className="flex items-center gap-2.5 whitespace-nowrap shrink-0"
        >
          <BrandMark size={24} />
          <span className="font-display font-bold tracking-tight text-base text-[#123D2C]">
            FOOD CIRCLE
          </span>
        </button>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1 text-[#55635A]"
          aria-label="Close sidebar"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Active Role Portal Identity */}
      <div className="px-4 py-3 bg-[#F8FAF7] border-b border-[#E2E8E3] shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#EEF9F2] text-[#16865B] flex items-center justify-center shrink-0">
            <RoleIcon className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-[#123D2C] truncate">{roleConfig.portalTitle}</p>
            <p className="text-[11px] text-[#55635A] truncate">
              {user ? roleConfig.label : `Preview · ${roleConfig.shortLabel}`}
            </p>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {roleConfig.navGroups.map((group) => (
          <div key={group.label}>
            <p className="px-3 mb-1.5 text-[11px] font-semibold text-[#6F7E74]">
              {group.label}
            </p>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const active = view === item.id;
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onNavigate(item.id);
                      setMobileOpen(false);
                    }}
                    className={`w-full flex items-center gap-2.5 px-3 py-2.5 lg:py-2 text-sm rounded-xl transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[#123D2C] text-white font-semibold'
                        : 'text-[#202923] hover:bg-[#EEF9F2] hover:text-[#123D2C] font-medium'
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 shrink-0 ${active ? 'text-[#DDF4E7]' : 'text-[#16865B]'}`}
                    />
                    <span className="truncate">{item.label}</span>
                    {item.id === 'notifications' && unreadCount > 0 && (
                      <span
                        className={`ml-auto text-[11px] font-mono tabular-nums ${
                          active ? 'text-[#F49A43]' : 'text-[#16865B] font-semibold'
                        }`}
                      >
                        {unreadCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <div className="p-3 border-t border-[#E2E8E3] space-y-1 shrink-0">
        {!user && onSwitchPortal && (
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onSwitchPortal();
            }}
            className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold text-[#16865B] hover:bg-[#EEF9F2] rounded-xl"
          >
            <ArrowLeftRight className="w-3.5 h-3.5" />
            Switch Demo Role Portal
          </button>
        )}
        <button
          type="button"
          onClick={() => onNavigate('landing')}
          className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-[#55635A] hover:text-[#123D2C] hover:bg-[#F8FAF7] rounded-xl"
        >
          <Home className="w-3.5 h-3.5" />
          Back to Landing Page
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8FAF7] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-[252px] shrink-0 bg-white border-r border-[#E2E8E3] sticky top-0 h-screen flex-col">
        {navContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#0D2B1F]/40"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative w-[264px] max-w-[82vw] bg-white h-full border-r border-[#E2E8E3] z-10">
            {navContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-14 lg:h-16 bg-white/95 backdrop-blur-sm border-b border-[#E2E8E3] px-3.5 sm:px-6 lg:px-8 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 -ml-1 text-[#123D2C] rounded-lg hover:bg-[#EEF9F2] shrink-0"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <p className="text-sm font-bold text-[#123D2C] truncate">{headerTitle}</p>
              <p className="hidden sm:block text-[11px] text-[#55635A] truncate">
                {roleConfig.portalTitle}
                {hasDemoData && !user ? ' · Sample preview' : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <span className="hidden md:inline-flex items-center gap-1.5 text-xs font-medium text-[#16865B]">
              <RoleIcon className="w-3.5 h-3.5" />
              {roleConfig.label}
            </span>

            {user ? (
              <button
                type="button"
                onClick={() => onNavigate('profile')}
                className="flex items-center gap-2 px-2.5 sm:px-3 py-1.5 bg-[#F8FAF7] border border-[#E2E8E3] rounded-xl hover:border-[#16865B] transition-colors whitespace-nowrap shrink-0"
              >
                <div className="text-right hidden sm:block">
                  <p className="text-xs font-semibold text-[#123D2C] leading-tight max-w-[160px] truncate">
                    {user.organizationName || user.fullName}
                  </p>
                  <p className="text-[11px] text-[#55635A] leading-tight">
                    {humanizeLabel(user.role)}
                  </p>
                </div>
                <UserCircle className="w-5 h-5 text-[#123D2C]" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onSignIn}
                className="px-3 sm:px-4 py-1.5 sm:py-2 text-xs font-semibold text-white bg-[#123D2C] rounded-xl hover:bg-[#16865B] transition-colors whitespace-nowrap shrink-0"
              >
                Sign in
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 px-3.5 py-4 sm:p-6 lg:p-8 pb-28 lg:pb-10 max-w-[1440px] w-full mx-auto overflow-x-hidden">
          {children}
        </main>
      </div>

      {/* Role-scoped Mobile Bottom Navigation (h-[60px] keeps total sticky <= 14.5% of mobile viewport) */}
      <nav
        aria-label={`${roleConfig.label} mobile navigation`}
        className="lg:hidden fixed inset-x-0 bottom-0 z-40 h-[60px] bg-white/95 backdrop-blur-md border-t border-[#E2E8E3] grid grid-cols-5"
      >
        {roleConfig.mobileTabs.map((item) => {
          const active = view === item.id;
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition-colors ${
                active ? 'text-[#123D2C]' : 'text-[#55635A]'
              }`}
            >
              <Icon className={`w-4.5 h-4.5 ${active ? 'text-[#16865B]' : 'text-[#6F7E74]'}`} />
              <span className="truncate max-w-full px-0.5">{item.label}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className="flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold text-[#55635A]"
        >
          <Menu className="w-4.5 h-4.5 text-[#6F7E74]" />
          <span>More</span>
        </button>
      </nav>
    </div>
  );
}
