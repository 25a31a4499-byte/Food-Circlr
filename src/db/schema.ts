import {
  pgTable,
  serial,
  text,
  integer,
  doublePrecision,
  boolean,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull().unique(),
  fullName: text('full_name').notNull(),
  phone: text('phone').default(''),
  role: text('role').notNull().default('individual_donor'),
  // admin | hotel_donor | event_organizer | supermarket_donor | individual_donor | ngo | volunteer
  organizationName: text('organization_name').default(''),
  city: text('city').default('Rajahmundry'),
  state: text('state').default('Andhra Pradesh'),
  address: text('address').default(''),
  pincode: text('pincode').default(''),
  latitude: doublePrecision('latitude').default(17.0005),
  longitude: doublePrecision('longitude').default(81.804),
  verificationStatus: text('verification_status').notNull().default('pending'),
  // verified | pending | rejected | suspended
  fssaiLicense: text('fssai_license').default(''),
  darpanId: text('darpan_id').default(''),
  receivingCapacity: integer('receiving_capacity').notNull().default(0),
  availableCapacity: integer('available_capacity').notNull().default(0),
  dietaryPreferences: text('dietary_preferences').default('veg'),
  vehicleAvailable: boolean('vehicle_available').notNull().default(false),
  vehicleType: text('vehicle_type').default(''),
  skills: text('skills').default(''),
  isAvailable: boolean('is_available').notNull().default(true),
  hotelPublicId: text('hotel_public_id').unique(),
  widgetAllowedOrigins: text('widget_allowed_origins').default('*'),
  isDemo: boolean('is_demo').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const events = pgTable('events', {
  id: serial('id').primaryKey(),
  eventCode: text('event_code').notNull().unique(),
  organizerId: integer('organizer_id').references(() => users.id),
  eventName: text('event_name').notNull(),
  eventType: text('event_type').notNull(),
  organizerName: text('organizer_name').notNull(),
  eventDate: text('event_date').notNull(),
  city: text('city').notNull(),
  venueAddress: text('venue_address').notNull(),
  latitude: doublePrecision('latitude').default(17.0005),
  longitude: doublePrecision('longitude').default(81.804),
  expectedGuests: integer('expected_guests').notNull(),
  cateringCompany: text('catering_company').default(''),
  foodCategories: text('food_categories').default('Vegetarian Banquet Meals'),
  expectedMeals: integer('expected_meals').notNull(),
  estimatedSurplus: integer('estimated_surplus').notNull(),
  actualSurplusConfirmed: integer('actual_surplus_confirmed').notNull().default(0),
  foodAvailabilityTime: text('food_availability_time').default(''),
  packagingArrangements: text('packaging_arrangements').default(''),
  transportAvailable: boolean('transport_available').notNull().default(false),
  contactPhone: text('contact_phone').default(''),
  status: text('status').notNull().default('upcoming'),
  // upcoming | coordinating | active | rescue_triggered | completed
  isDemo: boolean('is_demo').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const eventPartnerships = pgTable('event_partnerships', {
  id: serial('id').primaryKey(),
  eventId: integer('event_id')
    .references(() => events.id)
    .notNull(),
  ngoId: integer('ngo_id')
    .references(() => users.id)
    .notNull(),
  pledgedCapacity: integer('pledged_capacity').notNull(),
  status: text('status').notNull().default('interested'),
  // interested | selected | confirmed | declined
  notes: text('notes').default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const donations = pgTable('donations', {
  id: serial('id').primaryKey(),
  donationCode: text('donation_code').notNull().unique(),
  donorId: integer('donor_id').references(() => users.id),
  donorName: text('donor_name').default(''),
  eventId: integer('event_id').references(() => events.id),
  source: text('source').notNull().default('dashboard'),
  // dashboard | ai_chat | hotel_widget | event_rescue
  foodName: text('food_name').notNull(),
  foodCategory: text('food_category').notNull(),
  dietType: text('diet_type').notNull().default('veg'),
  // veg | non_veg | vegan | jain
  quantity: integer('quantity').notNull(),
  allocatedQuantity: integer('allocated_quantity').notNull().default(0),
  unit: text('unit').notNull().default('meals'),
  preparedAt: timestamp('prepared_at').notNull(),
  storageCondition: text('storage_condition').notNull(),
  temperatureCelsius: doublePrecision('temperature_celsius'),
  allergens: text('allergens').default('None declared'),
  packagingAvailable: boolean('packaging_available').notNull().default(true),
  packagingNotes: text('packaging_notes').default(''),
  pickupAddress: text('pickup_address').notNull(),
  city: text('city').notNull().default('Rajahmundry'),
  latitude: doublePrecision('latitude').default(17.0005),
  longitude: doublePrecision('longitude').default(81.804),
  pickupWindowStart: timestamp('pickup_window_start').notNull(),
  collectionDeadline: timestamp('collection_deadline').notNull(),
  transportNeeded: boolean('transport_needed').notNull().default(true),
  imageUrl: text('image_url').default(''),
  safetyStatus: text('safety_status').notNull().default('pending_review'),
  // pending_review | approved | flagged | rejected
  safetyFlags: text('safety_flags').default('[]'),
  safetyNotes: text('safety_notes').default(''),
  inspectedBy: integer('inspected_by').references(() => users.id),
  inspectedAt: timestamp('inspected_at'),
  status: text('status').notNull().default('pending_match'),
  // pending_match | matched | partially_allocated | allocated | pickup_scheduled | collected | delivered | verified | cancelled
  estimatedValueInr: integer('estimated_value_inr').notNull().default(0),
  isUrgentRescue: boolean('is_urgent_rescue').notNull().default(false),
  isDemo: boolean('is_demo').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const allocations = pgTable('allocations', {
  id: serial('id').primaryKey(),
  donationId: integer('donation_id')
    .references(() => donations.id)
    .notNull(),
  ngoId: integer('ngo_id')
    .references(() => users.id)
    .notNull(),
  quantityAllocated: integer('quantity_allocated').notNull(),
  status: text('status').notNull().default('proposed'),
  // proposed | accepted | rejected | clarification_requested | scheduled | collected | delivered | verified
  rejectReason: text('reject_reason').default(''),
  clarificationNote: text('clarification_note').default(''),
  matchScore: integer('match_score').notNull().default(0),
  distanceKm: doublePrecision('distance_km').default(0),
  acceptedAt: timestamp('accepted_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const volunteerTasks = pgTable('volunteer_tasks', {
  id: serial('id').primaryKey(),
  taskCode: text('task_code').notNull().unique(),
  allocationId: integer('allocation_id').references(() => allocations.id),
  donationId: integer('donation_id')
    .references(() => donations.id)
    .notNull(),
  volunteerId: integer('volunteer_id').references(() => users.id),
  taskType: text('task_type').notNull().default('transportation'),
  // collection | packaging | transportation | distribution | event_support
  status: text('status').notNull().default('available'),
  // available | assigned | accepted | arrived | collected | delivered | verified
  pickupAddress: text('pickup_address').notNull(),
  deliveryAddress: text('delivery_address').notNull(),
  distanceKm: doublePrecision('distance_km').default(0),
  scheduledTime: timestamp('scheduled_time'),
  vehicleInfo: text('vehicle_info').default(''),
  arrivedAt: timestamp('arrived_at'),
  collectedAt: timestamp('collected_at'),
  deliveredAt: timestamp('delivered_at'),
  verifiedAt: timestamp('verified_at'),
  proofNote: text('proof_note').default(''),
  lastKnownLocationNote: text('last_known_location_note').default(''),
  isDemo: boolean('is_demo').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const notifications = pgTable('notifications', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id),
  targetRole: text('target_role').default('all'),
  title: text('title').notNull(),
  message: text('message').notNull(),
  category: text('category').notNull().default('donation'),
  isRead: boolean('is_read').notNull().default(false),
  linkView: text('link_view').default('overview'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const complaints = pgTable('complaints', {
  id: serial('id').primaryKey(),
  reporterId: integer('reporter_id').references(() => users.id),
  reporterName: text('reporter_name').default('Anonymous'),
  donationId: integer('donation_id').references(() => donations.id),
  subject: text('subject').notNull(),
  description: text('description').notNull(),
  priority: text('priority').notNull().default('medium'),
  // low | medium | high
  status: text('status').notNull().default('open'),
  // open | investigating | resolved
  resolutionNotes: text('resolution_notes').default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  resolvedAt: timestamp('resolved_at'),
});

export const auditLogs = pgTable('audit_logs', {
  id: serial('id').primaryKey(),
  actorEmail: text('actor_email').notNull(),
  actorRole: text('actor_role').notNull(),
  action: text('action').notNull(),
  entityType: text('entity_type').notNull(),
  entityId: text('entity_id').default(''),
  details: text('details').default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const chatSessions = pgTable('chat_sessions', {
  id: serial('id').primaryKey(),
  sessionKey: text('session_key').notNull().unique(),
  userId: integer('user_id').references(() => users.id),
  hotelPublicId: text('hotel_public_id'),
  eventId: integer('event_id').references(() => events.id),
  channel: text('channel').notNull().default('dashboard'),
  // dashboard | floating | hotel_widget | event_rescue
  draftJson: text('draft_json').notNull().default('{}'),
  messagesJson: text('messages_json').notNull().default('[]'),
  previousInteractionId: text('previous_interaction_id'),
  status: text('status').notNull().default('active'),
  // active | confirmed
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const safetyRules = pgTable('safety_rules', {
  id: serial('id').primaryKey(),
  ruleKey: text('rule_key').notNull().unique(),
  label: text('label').notNull(),
  maxHoursSincePrep: doublePrecision('max_hours_since_prep').notNull().default(4),
  minHotTempC: doublePrecision('min_hot_temp_c').default(60),
  maxColdTempC: doublePrecision('max_cold_temp_c').default(5),
  requireAllergens: boolean('require_allergens').notNull().default(true),
  requirePackaging: boolean('require_packaging').notNull().default(true),
  isActive: boolean('is_active').notNull().default(true),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});
