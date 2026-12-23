export type UserRole =
  | 'admin'
  | 'hotel_donor'
  | 'event_organizer'
  | 'supermarket_donor'
  | 'individual_donor'
  | 'ngo'
  | 'volunteer';

export type VerificationStatus = 'verified' | 'pending' | 'rejected' | 'suspended';

export interface UserProfile {
  id: number;
  uid: string;
  email: string;
  fullName: string;
  phone: string | null;
  role: UserRole;
  organizationName: string | null;
  city: string | null;
  state: string | null;
  address: string | null;
  pincode: string | null;
  latitude: number | null;
  longitude: number | null;
  verificationStatus: VerificationStatus;
  fssaiLicense: string | null;
  darpanId: string | null;
  receivingCapacity: number;
  availableCapacity: number;
  dietaryPreferences: string | null;
  vehicleAvailable: boolean;
  vehicleType: string | null;
  skills: string | null;
  isAvailable: boolean;
  hotelPublicId: string | null;
  widgetAllowedOrigins: string | null;
  isDemo: boolean;
  createdAt: string;
}

export interface DonationRecord {
  id: number;
  donationCode: string;
  donorId: number | null;
  donorName: string | null;
  eventId: number | null;
  source: string;
  foodName: string;
  foodCategory: string;
  dietType: string;
  quantity: number;
  allocatedQuantity: number;
  unit: string;
  preparedAt: string;
  storageCondition: string;
  temperatureCelsius: number | null;
  allergens: string | null;
  packagingAvailable: boolean;
  packagingNotes: string | null;
  pickupAddress: string;
  city: string;
  latitude: number | null;
  longitude: number | null;
  pickupWindowStart: string;
  collectionDeadline: string;
  transportNeeded: boolean;
  imageUrl: string | null;
  safetyStatus: string;
  safetyFlags: string | null;
  safetyNotes: string | null;
  inspectedAt: string | null;
  status: string;
  estimatedValueInr: number;
  isUrgentRescue: boolean;
  isDemo: boolean;
  createdAt: string;
}

export interface AllocationRecord {
  id: number;
  donationId: number;
  ngoId: number;
  ngoName?: string;
  ngoCity?: string;
  ngoPhone?: string;
  donationCode?: string;
  foodName?: string;
  quantityAllocated: number;
  status: string;
  rejectReason: string | null;
  clarificationNote: string | null;
  matchScore: number;
  distanceKm: number | null;
  acceptedAt: string | null;
  createdAt: string;
}

export interface EventRecord {
  id: number;
  eventCode: string;
  organizerId: number | null;
  eventName: string;
  eventType: string;
  organizerName: string;
  eventDate: string;
  city: string;
  venueAddress: string;
  latitude: number | null;
  longitude: number | null;
  expectedGuests: number;
  cateringCompany: string | null;
  foodCategories: string | null;
  expectedMeals: number;
  estimatedSurplus: number;
  actualSurplusConfirmed: number;
  foodAvailabilityTime: string | null;
  packagingArrangements: string | null;
  transportAvailable: boolean;
  contactPhone: string | null;
  status: string;
  isDemo: boolean;
  createdAt: string;
}

export interface EventPartnershipRecord {
  id: number;
  eventId: number;
  ngoId: number;
  ngoName?: string;
  ngoCity?: string;
  ngoPhone?: string;
  pledgedCapacity: number;
  status: string;
  notes: string | null;
  createdAt: string;
}

export interface VolunteerTaskRecord {
  id: number;
  taskCode: string;
  allocationId: number | null;
  donationId: number;
  donationCode?: string;
  foodName?: string;
  volunteerId: number | null;
  volunteerName?: string;
  taskType: string;
  status: string;
  pickupAddress: string;
  deliveryAddress: string;
  distanceKm: number | null;
  scheduledTime: string | null;
  vehicleInfo: string | null;
  arrivedAt: string | null;
  collectedAt: string | null;
  deliveredAt: string | null;
  verifiedAt: string | null;
  proofNote: string | null;
  lastKnownLocationNote: string | null;
  isDemo: boolean;
  createdAt: string;
}

export interface NotificationRecord {
  id: number;
  targetRole: string | null;
  title: string;
  message: string;
  category: string;
  isRead: boolean;
  linkView: string | null;
  createdAt: string;
}

export interface ComplaintRecord {
  id: number;
  reporterName: string | null;
  donationId: number | null;
  subject: string;
  description: string;
  priority: string;
  status: string;
  resolutionNotes: string | null;
  createdAt: string;
  resolvedAt: string | null;
}

export interface AuditLogRecord {
  id: number;
  actorEmail: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId: string | null;
  details: string | null;
  createdAt: string;
}

export interface SafetyRuleRecord {
  id: number;
  ruleKey: string;
  label: string;
  maxHoursSincePrep: number;
  minHotTempC: number | null;
  maxColdTempC: number | null;
  requireAllergens: boolean;
  requirePackaging: boolean;
  isActive: boolean;
}

export interface NgoMatchCandidate {
  ngoId: number;
  organizationName: string;
  city: string;
  address: string;
  phone: string;
  distanceKm: number;
  availableCapacity: number;
  receivingCapacity: number;
  dietaryPreferences: string;
  vehicleAvailable: boolean;
  verificationStatus: string;
  matchScore: number;
  latitude: number;
  longitude: number;
  reasons: string[];
}

export interface DonationDraft {
  foodName?: string;
  foodCategory?: string;
  dietType?: 'veg' | 'non_veg' | 'vegan' | 'jain';
  quantity?: number;
  unit?: 'meals' | 'kg' | 'trays' | 'packs';
  preparedAt?: string;
  storageCondition?: string;
  temperatureCelsius?: number;
  allergens?: string;
  packagingAvailable?: boolean;
  packagingNotes?: string;
  pickupAddress?: string;
  city?: string;
  pickupWindowStart?: string;
  collectionDeadline?: string;
  transportNeeded?: boolean;
  isUrgentRescue?: boolean;
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  draftSnapshot?: DonationDraft;
  missingFields?: string[];
  safetyNotice?: string;
  readyToConfirm?: boolean;
}

export type AppView =
  | 'landing'
  | 'auth'
  | 'overview'
  | 'hotel-dashboard'
  | 'collector-dashboard'
  | 'ai-assistant'
  | 'create-donation'
  | 'my-donations'
  | 'events'
  | 'event-rescue'
  | 'ngo-matching'
  | 'ngo-requests'
  | 'volunteer-tasks'
  | 'logistics'
  | 'food-safety'
  | 'widget-embed'
  | 'notifications'
  | 'history'
  | 'analytics'
  | 'admin-users'
  | 'admin-complaints'
  | 'admin-audit'
  | 'profile'
  | 'settings';
