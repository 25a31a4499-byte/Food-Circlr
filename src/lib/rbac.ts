import {
  LayoutDashboard,
  MessageSquare,
  PlusCircle,
  Package,
  CalendarHeart,
  AlertTriangle,
  GitFork,
  Inbox,
  Truck,
  ShieldCheck,
  Code2,
  BarChart3,
  Bell,
  Users,
  FileWarning,
  ScrollText,
  UserCircle,
  Building2,
  Store,
  HeartHandshake,
  Shield,
} from 'lucide-react';
import type { AppView, UserRole } from './types.ts';

export type NavIcon = React.ComponentType<{ className?: string }>;

export interface RoleNavItem {
  id: AppView;
  label: string;
  icon: NavIcon;
}

export interface RoleNavGroup {
  label: string;
  items: RoleNavItem[];
}

export interface RoleConfig {
  role: UserRole;
  label: string;
  shortLabel: string;
  portalTitle: string;
  description: string;
  icon: NavIcon;
  homeView: AppView;
  allowedViews: AppView[];
  navGroups: RoleNavGroup[];
  mobileTabs: RoleNavItem[];
}

const ALL_ADMIN_VIEWS: AppView[] = [
  'overview',
  'hotel-dashboard',
  'collector-dashboard',
  'ngo-requests',
  'events',
  'event-rescue',
  'ngo-matching',
  'volunteer-tasks',
  'food-safety',
  'widget-embed',
  'analytics',
  'notifications',
  'my-donations',
  'create-donation',
  'ai-assistant',
  'admin-users',
  'admin-complaints',
  'admin-audit',
  'profile',
  'auth',
];

export const ROLE_CONFIGS: Record<UserRole, RoleConfig> = {
  hotel_donor: {
    role: 'hotel_donor',
    label: 'Hotel / Restaurant',
    shortLabel: 'Hotel',
    portalTitle: 'Hotel Partner Portal',
    description: 'Daily kitchen surplus, AI intake, NGO matching & website widget.',
    icon: Building2,
    homeView: 'hotel-dashboard',
    allowedViews: [
      'hotel-dashboard',
      'ai-assistant',
      'create-donation',
      'my-donations',
      'ngo-matching',
      'widget-embed',
      'analytics',
      'notifications',
      'profile',
      'auth',
    ],
    navGroups: [
      {
        label: 'Hotel Kitchen',
        items: [
          { id: 'hotel-dashboard', label: 'Hotel Dashboard', icon: Building2 },
          { id: 'create-donation', label: 'Create Donation', icon: PlusCircle },
          { id: 'ai-assistant', label: 'AI Donation Assistant', icon: MessageSquare },
          { id: 'my-donations', label: 'My Donations', icon: Package },
        ],
      },
      {
        label: 'Matching & Embed',
        items: [
          { id: 'ngo-matching', label: 'Find NGOs', icon: GitFork },
          { id: 'widget-embed', label: 'Website Chat Button', icon: Code2 },
        ],
      },
      {
        label: 'Reports & Account',
        items: [
          { id: 'analytics', label: 'Impact Analytics', icon: BarChart3 },
          { id: 'notifications', label: 'Notifications', icon: Bell },
          { id: 'profile', label: 'Profile & Settings', icon: UserCircle },
        ],
      },
    ],
    mobileTabs: [
      { id: 'hotel-dashboard', label: 'Hotel', icon: Building2 },
      { id: 'create-donation', label: 'Donate', icon: PlusCircle },
      { id: 'ai-assistant', label: 'AI Chat', icon: MessageSquare },
      { id: 'widget-embed', label: 'Widget', icon: Code2 },
    ],
  },

  supermarket_donor: {
    role: 'supermarket_donor',
    label: 'Supermarket / Business',
    shortLabel: 'Business',
    portalTitle: 'Business Donor Portal',
    description: 'Bulk retail food batches split across verified local NGOs.',
    icon: Store,
    homeView: 'hotel-dashboard',
    allowedViews: [
      'hotel-dashboard',
      'ai-assistant',
      'create-donation',
      'my-donations',
      'ngo-matching',
      'analytics',
      'notifications',
      'profile',
      'auth',
    ],
    navGroups: [
      {
        label: 'Business Surplus',
        items: [
          { id: 'hotel-dashboard', label: 'Business Dashboard', icon: Store },
          { id: 'create-donation', label: 'Log Bulk Batch', icon: PlusCircle },
          { id: 'ai-assistant', label: 'AI Donation Assistant', icon: MessageSquare },
          { id: 'my-donations', label: 'Batch History', icon: Package },
        ],
      },
      {
        label: 'Distribution & Account',
        items: [
          { id: 'ngo-matching', label: 'Multi-NGO Split', icon: GitFork },
          { id: 'analytics', label: 'Impact Analytics', icon: BarChart3 },
          { id: 'notifications', label: 'Notifications', icon: Bell },
          { id: 'profile', label: 'Profile & Settings', icon: UserCircle },
        ],
      },
    ],
    mobileTabs: [
      { id: 'hotel-dashboard', label: 'Home', icon: Store },
      { id: 'create-donation', label: 'Batch', icon: PlusCircle },
      { id: 'ai-assistant', label: 'AI Chat', icon: MessageSquare },
      { id: 'ngo-matching', label: 'Split', icon: GitFork },
    ],
  },

  individual_donor: {
    role: 'individual_donor',
    label: 'Individual Donor',
    shortLabel: 'Donor',
    portalTitle: 'Personal Donor Portal',
    description: 'Share cooked or packaged food quickly via form or AI chat.',
    icon: HeartHandshake,
    homeView: 'my-donations',
    allowedViews: [
      'my-donations',
      'create-donation',
      'ai-assistant',
      'notifications',
      'profile',
      'auth',
    ],
    navGroups: [
      {
        label: 'My Donations',
        items: [
          { id: 'my-donations', label: 'My Donations', icon: Package },
          { id: 'create-donation', label: 'Donate Food', icon: PlusCircle },
          { id: 'ai-assistant', label: 'AI Donation Assistant', icon: MessageSquare },
        ],
      },
      {
        label: 'Account',
        items: [
          { id: 'notifications', label: 'Notifications', icon: Bell },
          { id: 'profile', label: 'Profile & Settings', icon: UserCircle },
        ],
      },
    ],
    mobileTabs: [
      { id: 'my-donations', label: 'My Food', icon: Package },
      { id: 'create-donation', label: 'Donate', icon: PlusCircle },
      { id: 'ai-assistant', label: 'AI Chat', icon: MessageSquare },
      { id: 'notifications', label: 'Alerts', icon: Bell },
    ],
  },

  event_organizer: {
    role: 'event_organizer',
    label: 'Event Organizer',
    shortLabel: 'Events',
    portalTitle: 'Event Organizer Portal',
    description: 'Wedding & banquet advance NGO pledges and Event Rescue.',
    icon: CalendarHeart,
    homeView: 'events',
    allowedViews: [
      'events',
      'event-rescue',
      'ai-assistant',
      'create-donation',
      'my-donations',
      'ngo-matching',
      'analytics',
      'notifications',
      'profile',
      'auth',
    ],
    navGroups: [
      {
        label: 'Events & Rescue',
        items: [
          { id: 'events', label: 'Event Management', icon: CalendarHeart },
          { id: 'event-rescue', label: 'Event Rescue', icon: AlertTriangle },
          { id: 'ai-assistant', label: 'AI Rescue Assistant', icon: MessageSquare },
        ],
      },
      {
        label: 'Surplus Dispatch',
        items: [
          { id: 'create-donation', label: 'Create Donation', icon: PlusCircle },
          { id: 'my-donations', label: 'Event Donations', icon: Package },
          { id: 'ngo-matching', label: 'Smart NGO Match', icon: GitFork },
        ],
      },
      {
        label: 'Reports & Account',
        items: [
          { id: 'analytics', label: 'Impact Analytics', icon: BarChart3 },
          { id: 'notifications', label: 'Notifications', icon: Bell },
          { id: 'profile', label: 'Profile & Settings', icon: UserCircle },
        ],
      },
    ],
    mobileTabs: [
      { id: 'events', label: 'Events', icon: CalendarHeart },
      { id: 'event-rescue', label: 'Rescue', icon: AlertTriangle },
      { id: 'ai-assistant', label: 'AI Chat', icon: MessageSquare },
      { id: 'my-donations', label: 'Batches', icon: Package },
    ],
  },

  ngo: {
    role: 'ngo',
    label: 'NGO Partner',
    shortLabel: 'NGO',
    portalTitle: 'NGO Partner Portal',
    description: 'Accept full/partial donations, verify food safety & track deliveries.',
    icon: Inbox,
    homeView: 'ngo-requests',
    allowedViews: [
      'ngo-requests',
      'ngo-matching',
      'events',
      'volunteer-tasks',
      'food-safety',
      'analytics',
      'notifications',
      'profile',
      'auth',
    ],
    navGroups: [
      {
        label: 'NGO Operations',
        items: [
          { id: 'ngo-requests', label: 'Incoming Requests', icon: Inbox },
          { id: 'food-safety', label: 'Safety Checks', icon: ShieldCheck },
          { id: 'events', label: 'Partner Events', icon: CalendarHeart },
          { id: 'volunteer-tasks', label: 'Incoming Pickups', icon: Truck },
        ],
      },
      {
        label: 'Matching & Account',
        items: [
          { id: 'ngo-matching', label: 'Allocation Overview', icon: GitFork },
          { id: 'analytics', label: 'Impact Analytics', icon: BarChart3 },
          { id: 'notifications', label: 'Notifications', icon: Bell },
          { id: 'profile', label: 'Profile & Capacity', icon: UserCircle },
        ],
      },
    ],
    mobileTabs: [
      { id: 'ngo-requests', label: 'Requests', icon: Inbox },
      { id: 'food-safety', label: 'Safety', icon: ShieldCheck },
      { id: 'volunteer-tasks', label: 'Pickups', icon: Truck },
      { id: 'events', label: 'Events', icon: CalendarHeart },
    ],
  },

  volunteer: {
    role: 'volunteer',
    label: 'Collecting Person',
    shortLabel: 'Collector',
    portalTitle: 'Collector Portal',
    description: 'Pickup queue, scheduled routes & handover verification.',
    icon: Truck,
    homeView: 'collector-dashboard',
    allowedViews: [
      'collector-dashboard',
      'volunteer-tasks',
      'notifications',
      'profile',
      'auth',
    ],
    navGroups: [
      {
        label: 'Pickup Field Ops',
        items: [
          { id: 'collector-dashboard', label: 'My Pickup Dashboard', icon: Truck },
          { id: 'volunteer-tasks', label: 'All Pickup Routes', icon: GitFork },
        ],
      },
      {
        label: 'Account',
        items: [
          { id: 'notifications', label: 'Notifications', icon: Bell },
          { id: 'profile', label: 'Vehicle & Profile', icon: UserCircle },
        ],
      },
    ],
    mobileTabs: [
      { id: 'collector-dashboard', label: 'Pickups', icon: Truck },
      { id: 'volunteer-tasks', label: 'Routes', icon: GitFork },
      { id: 'notifications', label: 'Alerts', icon: Bell },
      { id: 'profile', label: 'Profile', icon: UserCircle },
    ],
  },

  admin: {
    role: 'admin',
    label: 'Administrator',
    shortLabel: 'Admin',
    portalTitle: 'Admin Command Center',
    description: 'Platform approvals, safety governance, complaints & audit logs.',
    icon: Shield,
    homeView: 'overview',
    allowedViews: ALL_ADMIN_VIEWS,
    navGroups: [
      {
        label: 'Command Center',
        items: [
          { id: 'overview', label: 'Operations Overview', icon: LayoutDashboard },
          { id: 'analytics', label: 'Impact Analytics', icon: BarChart3 },
          { id: 'notifications', label: 'Notifications', icon: Bell },
        ],
      },
      {
        label: 'Operations Oversight',
        items: [
          { id: 'my-donations', label: 'All Donations', icon: Package },
          { id: 'food-safety', label: 'Safety Checks', icon: ShieldCheck },
          { id: 'ngo-requests', label: 'NGO Requests', icon: Inbox },
          { id: 'ngo-matching', label: 'NGO Matching', icon: GitFork },
          { id: 'events', label: 'Events', icon: CalendarHeart },
          { id: 'event-rescue', label: 'Event Rescue', icon: AlertTriangle },
          { id: 'volunteer-tasks', label: 'Pickups', icon: Truck },
        ],
      },
      {
        label: 'Governance',
        items: [
          { id: 'admin-users', label: 'Users & Approvals', icon: Users },
          { id: 'admin-complaints', label: 'Complaints', icon: FileWarning },
          { id: 'admin-audit', label: 'Audit Logs', icon: ScrollText },
          { id: 'widget-embed', label: 'Hotel Widget Config', icon: Code2 },
          { id: 'profile', label: 'Profile & Settings', icon: UserCircle },
        ],
      },
    ],
    mobileTabs: [
      { id: 'overview', label: 'Overview', icon: LayoutDashboard },
      { id: 'food-safety', label: 'Safety', icon: ShieldCheck },
      { id: 'admin-users', label: 'Users', icon: Users },
      { id: 'admin-complaints', label: 'Issues', icon: FileWarning },
    ],
  },
};

export const LANDING_PORTAL_ORDER: UserRole[] = [
  'hotel_donor',
  'volunteer',
  'ngo',
  'event_organizer',
  'supermarket_donor',
  'individual_donor',
  'admin',
];

export function getRoleConfig(role: UserRole): RoleConfig {
  return ROLE_CONFIGS[role] ?? ROLE_CONFIGS.hotel_donor;
}

export function canAccessView(role: UserRole, view: AppView): boolean {
  if (view === 'landing') return true;
  return getRoleConfig(role).allowedViews.includes(view);
}

export function getViewTitle(role: UserRole, view: AppView): string {
  if (view === 'hotel-dashboard') {
    return role === 'supermarket_donor'
      ? 'Supermarket & Business Dashboard'
      : 'Hotel & Restaurant Dashboard';
  }
  if (view === 'overview') {
    return role === 'admin' ? 'Admin Command Center' : 'Operations Overview';
  }
  const titles: Partial<Record<AppView, string>> = {
    'collector-dashboard': 'Collecting Person Dashboard',
    'ai-assistant': role === 'event_organizer' ? 'AI Rescue Assistant' : 'AI Donation Assistant',
    'create-donation': role === 'supermarket_donor' ? 'Log Bulk Surplus Batch' : 'Create Donation',
    'my-donations':
      role === 'admin'
        ? 'All Food Donations'
        : role === 'event_organizer'
          ? 'Event Donations'
          : 'My Donations',
    'widget-embed': 'Hotel Website Widget',
    events: role === 'ngo' ? 'Partner Events' : 'Event Management',
    'event-rescue': 'Event Rescue',
    'ngo-matching': 'Smart NGO Matching',
    'ngo-requests': 'Incoming NGO Requests',
    'volunteer-tasks': role === 'volunteer' ? 'All Pickup Routes' : 'Volunteer & Logistics',
    'food-safety': 'Food Safety (FSSAI)',
    analytics: 'Impact Analytics',
    notifications: 'Notifications',
    'admin-users': 'Users & Organizations',
    'admin-complaints': 'Complaints',
    'admin-audit': 'Audit Logs',
    profile: 'Profile & Settings',
    auth: 'Sign In',
  };
  return titles[view] || 'Food Circle';
}
