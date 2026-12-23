import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import cors from 'cors';
import crypto from 'crypto';
import path from 'path';
import { fileURLToPath } from 'url';
import { z } from 'zod';
import { desc, eq, sql } from 'drizzle-orm';
import { createServer as createViteServer } from 'vite';
import { db } from './src/db/index.ts';
import {
  users,
  donations,
  allocations,
  events,
  eventPartnerships,
  volunteerTasks,
  notifications,
  complaints,
  auditLogs,
  chatSessions,
  safetyRules,
} from './src/db/schema.ts';
import { ensureSeedData } from './src/db/seed.ts';
import {
  optionalAuth,
  requireAuth,
  requireAdmin,
  type AuthRequest,
} from './src/middleware/auth.ts';
import { evaluateDonationSafety } from './src/server/safety.ts';
import { findMatchingNgosForDonation } from './src/server/matching.ts';
import { runDonationChatTurn } from './src/server/gemini.ts';
import { buildEmbeddableWidgetScript } from './src/server/widget.ts';
import { CITY_COORDS, haversineKm } from './src/lib/utils.ts';
import type { ChatMessage, DonationDraft } from './src/lib/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '2mb' }));

// Lazy one-time seed runner (avoids eager DB probes during server startup)
let seedPromise: Promise<void> | null = null;
async function ensureSeedOnce() {
  if (!seedPromise) {
    seedPromise = ensureSeedData().catch((err) => {
      seedPromise = null;
      console.error('Seed initialization failed:', err);
    });
  }
  await seedPromise;
}

app.use('/api', async (_req: Request, _res: Response, next: NextFunction) => {
  await ensureSeedOnce();
  next();
});

function genCode(prefix: string): string {
  const num = crypto.randomInt(1000, 9999);
  const year = new Date().getFullYear();
  return `${prefix}-${year}-${num}`;
}

function resolveCoords(city: string) {
  const key = Object.keys(CITY_COORDS).find(
    (c) => c.toLowerCase() === city.trim().toLowerCase()
  );
  return key ? CITY_COORDS[key] : CITY_COORDS.Rajahmundry;
}

async function logAudit(
  actorEmail: string,
  actorRole: string,
  action: string,
  entityType: string,
  entityId: string,
  details: string
) {
  try {
    await db.insert(auditLogs).values({
      actorEmail,
      actorRole,
      action,
      entityType,
      entityId,
      details,
    });
  } catch (err) {
    console.error('Audit log insert failed:', err);
  }
}

function getBaseUrl(req: Request): string {
  if (process.env['APP_URL']) return process.env['APP_URL'];
  const proto = req.headers['x-forwarded-proto'] || req.protocol || 'http';
  const host = req.headers['x-forwarded-host'] || req.get('host') || 'localhost:3000';
  return `${proto}://${host}`;
}

// ==================================================
// EMBEDDABLE HOTEL WIDGET (public, hotel-validated)
// ==================================================
const widgetCors = cors({ origin: true, credentials: false });

app.get('/widget.js', widgetCors, (req: Request, res: Response) => {
  const script = buildEmbeddableWidgetScript(getBaseUrl(req));
  res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=300');
  res.send(script);
});

async function validateHotelWidget(hotelId: string, originHeader?: string) {
  if (!hotelId || hotelId.trim().length < 4) return null;
  const [hotel] = await db
    .select()
    .from(users)
    .where(eq(users.hotelPublicId, hotelId.trim()))
    .limit(1);
  if (!hotel || hotel.verificationStatus === 'suspended') return null;

  const allowed = (hotel.widgetAllowedOrigins || '*').trim();
  if (allowed !== '*' && originHeader) {
    const allowedList = allowed.split(',').map((s) => s.trim().toLowerCase());
    if (!allowedList.includes(originHeader.toLowerCase())) {
      return null;
    }
  }
  return hotel;
}

app.get('/api/widget/config', widgetCors, async (req: Request, res: Response) => {
  try {
    const hotelId = String(req.query.hotelId || '');
    const hotel = await validateHotelWidget(hotelId, req.headers.origin);
    if (!hotel) {
      res.status(404).json({ error: 'Hotel widget ID not found or origin not permitted.' });
      return;
    }
    res.json({
      hotelId: hotel.hotelPublicId,
      hotelName: hotel.organizationName || hotel.fullName,
      city: hotel.city || 'Rajahmundry',
      address: hotel.address || '',
    });
  } catch (err) {
    console.error('Widget config error:', err);
    res.status(500).json({ error: 'Failed to load widget configuration.' });
  }
});

app.post('/api/widget/chat', widgetCors, async (req: Request, res: Response) => {
  try {
    const body = z
      .object({
        hotelId: z.string().min(4),
        sessionKey: z.string().nullable().optional(),
        message: z.string().min(1).max(1500),
      })
      .parse(req.body);

    const hotel = await validateHotelWidget(body.hotelId, req.headers.origin);
    if (!hotel) {
      res.status(403).json({ error: 'Invalid or unauthorized hotel widget ID.' });
      return;
    }

    let sessionKey = body.sessionKey || `ws-${crypto.randomUUID()}`;
    let [session] = await db
      .select()
      .from(chatSessions)
      .where(eq(chatSessions.sessionKey, sessionKey))
      .limit(1);

    if (!session) {
      sessionKey = `ws-${crypto.randomUUID()}`;
      const [created] = await db
        .insert(chatSessions)
        .values({
          sessionKey,
          userId: hotel.id,
          hotelPublicId: hotel.hotelPublicId,
          channel: 'hotel_widget',
          draftJson: JSON.stringify({
            city: hotel.city || 'Rajahmundry',
            pickupAddress: hotel.address || undefined,
          }),
          messagesJson: '[]',
        })
        .returning();
      session = created;
    }

    const existingDraft = JSON.parse(session.draftJson || '{}') as DonationDraft;
    const history = JSON.parse(session.messagesJson || '[]') as ChatMessage[];

    const result = await runDonationChatTurn({
      userMessage: body.message,
      existingDraft,
      history,
      previousInteractionId: session.previousInteractionId,
      contextLabel: `Hotel website widget for ${hotel.organizationName || hotel.fullName}`,
      defaultCity: hotel.city || 'Rajahmundry',
      defaultAddress: hotel.address || '',
    });

    const updatedHistory: ChatMessage[] = [
      ...history,
      { role: 'user', content: body.message, timestamp: new Date().toISOString() },
      {
        role: 'assistant',
        content: result.reply,
        timestamp: new Date().toISOString(),
        draftSnapshot: result.draft,
        missingFields: result.missingFields,
        safetyNotice: result.safetyNotice,
        readyToConfirm: result.readyToConfirm,
      },
    ];

    await db
      .update(chatSessions)
      .set({
        draftJson: JSON.stringify(result.draft),
        messagesJson: JSON.stringify(updatedHistory),
        previousInteractionId: result.previousInteractionId ?? null,
        updatedAt: new Date(),
      })
      .where(eq(chatSessions.id, session.id));

    res.json({
      sessionKey,
      reply: result.reply,
      draft: result.draft,
      missingFields: result.missingFields,
      safetyNotice: result.safetyNotice,
      readyToConfirm: result.readyToConfirm,
    });
  } catch (err: unknown) {
    console.error('Widget chat error:', err);
    const message = err instanceof Error ? err.message : 'Unable to process chat turn.';
    res.status(500).json({ error: message });
  }
});

app.post('/api/widget/confirm', widgetCors, async (req: Request, res: Response) => {
  try {
    const body = z
      .object({
        hotelId: z.string().min(4),
        sessionKey: z.string().min(4),
      })
      .parse(req.body);

    const hotel = await validateHotelWidget(body.hotelId, req.headers.origin);
    if (!hotel) {
      res.status(403).json({ error: 'Invalid or unauthorized hotel widget ID.' });
      return;
    }

    const [session] = await db
      .select()
      .from(chatSessions)
      .where(eq(chatSessions.sessionKey, body.sessionKey))
      .limit(1);

    if (!session || session.hotelPublicId !== hotel.hotelPublicId) {
      res.status(404).json({ error: 'Chat session not found for this hotel.' });
      return;
    }
    if (session.status === 'confirmed') {
      res.status(409).json({ error: 'This donation session was already confirmed.' });
      return;
    }

    const draft = JSON.parse(session.draftJson || '{}') as DonationDraft;
    const donation = await createDonationFromDraft(draft, {
      donorId: hotel.id,
      donorName: hotel.organizationName || hotel.fullName,
      source: 'hotel_widget',
      actorEmail: hotel.email,
      actorRole: 'hotel_donor',
      defaultCity: hotel.city || 'Rajahmundry',
      defaultAddress: hotel.address || 'Hotel service entrance',
    });

    await db
      .update(chatSessions)
      .set({ status: 'confirmed', updatedAt: new Date() })
      .where(eq(chatSessions.id, session.id));

    res.status(201).json({ donation });
  } catch (err: unknown) {
    console.error('Widget confirm error:', err);
    res.status(500).json({ error: err instanceof Error ? err.message : 'Submission failed.' });
  }
});

// ==================================================
// SHARED DONATION CREATION HELPER
// ==================================================
async function createDonationFromDraft(
  draft: DonationDraft,
  meta: {
    donorId: number | null;
    donorName: string;
    eventId?: number | null;
    source: string;
    actorEmail: string;
    actorRole: string;
    defaultCity?: string;
    defaultAddress?: string;
    imageUrl?: string;
  }
) {
  const city = draft.city || meta.defaultCity || 'Rajahmundry';
  const coords = resolveCoords(city);
  const now = new Date();
  const preparedAt = draft.preparedAt && !Number.isNaN(Date.parse(draft.preparedAt))
    ? new Date(draft.preparedAt)
    : new Date(now.getTime() - 60 * 60 * 1000);
  const pickupWindowStart =
    draft.pickupWindowStart && !Number.isNaN(Date.parse(draft.pickupWindowStart))
      ? new Date(draft.pickupWindowStart)
      : new Date(now.getTime() + 30 * 60 * 1000);
  const collectionDeadline =
    draft.collectionDeadline && !Number.isNaN(Date.parse(draft.collectionDeadline))
      ? new Date(draft.collectionDeadline)
      : new Date(pickupWindowStart.getTime() + 2 * 60 * 60 * 1000);

  const quantity = Math.max(1, Math.round(Number(draft.quantity || 50)));
  const unit = draft.unit || 'meals';
  const foodCategory = draft.foodCategory || 'Cooked Meals';
  const storageCondition = draft.storageCondition || 'Hot-holding insulated container';
  const packagingAvailable = draft.packagingAvailable ?? true;

  const safety = await evaluateDonationSafety({
    foodCategory,
    preparedAt,
    storageCondition,
    temperatureCelsius: draft.temperatureCelsius ?? null,
    allergens: draft.allergens ?? null,
    packagingAvailable,
    collectionDeadline,
  });

  const code = genCode('FC');
  const estimatedValueInr = unit === 'meals' || unit === 'packs' ? quantity * 120 : quantity * 180;

  const [created] = await db
    .insert(donations)
    .values({
      donationCode: code,
      donorId: meta.donorId,
      donorName: meta.donorName,
      eventId: meta.eventId ?? null,
      source: meta.source,
      foodName: draft.foodName || 'Surplus Vegetarian Meals',
      foodCategory,
      dietType: draft.dietType || 'veg',
      quantity,
      allocatedQuantity: 0,
      unit,
      preparedAt,
      storageCondition,
      temperatureCelsius: draft.temperatureCelsius ?? null,
      allergens: draft.allergens || '',
      packagingAvailable,
      packagingNotes: draft.packagingNotes || '',
      pickupAddress: draft.pickupAddress || meta.defaultAddress || `${city}, India`,
      city,
      latitude: coords.lat,
      longitude: coords.lng,
      pickupWindowStart,
      collectionDeadline,
      transportNeeded: draft.transportNeeded ?? true,
      imageUrl: meta.imageUrl || '',
      safetyStatus: safety.safetyStatus,
      safetyFlags: JSON.stringify(safety.flags),
      safetyNotes: safety.recommendedAction,
      status: 'pending_match',
      estimatedValueInr,
      isUrgentRescue: Boolean(draft.isUrgentRescue),
      isDemo: false,
    })
    .returning();

  await db.insert(notifications).values({
    targetRole: 'ngo',
    title: created.isUrgentRescue ? `Urgent Event Rescue: ${code}` : `New Donation Logged: ${code}`,
    message: `${created.quantity} ${created.unit} of ${created.foodName} available in ${created.city}.`,
    category: created.isUrgentRescue ? 'event' : 'donation',
    linkView: 'ngo-matching',
  });

  if (safety.safetyStatus === 'flagged') {
    await db.insert(notifications).values({
      targetRole: 'admin',
      title: `Safety Flag on ${code}`,
      message: safety.flags[0] || 'Donation requires mandatory human inspection before dispatch.',
      category: 'safety',
      linkView: 'food-safety',
    });
  }

  await logAudit(
    meta.actorEmail,
    meta.actorRole,
    'DONATION_CREATED',
    'donation',
    code,
    `${created.quantity} ${created.unit} (${created.source}) · safety=${created.safetyStatus}`
  );

  return created;
}

// ==================================================
// HEALTH & AUTH
// ==================================================
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true, service: 'food-circle-api' });
});

app.get('/api/auth/me', requireAuth, async (req: AuthRequest, res: Response) => {
  res.json({ user: req.dbUser });
});

app.patch('/api/auth/profile', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const schema = z.object({
      fullName: z.string().min(2).max(120).optional(),
      phone: z.string().max(24).optional(),
      role: z
        .enum([
          'hotel_donor',
          'event_organizer',
          'supermarket_donor',
          'individual_donor',
          'ngo',
          'volunteer',
        ])
        .optional(),
      organizationName: z.string().max(150).optional(),
      city: z.string().max(80).optional(),
      state: z.string().max(80).optional(),
      address: z.string().max(250).optional(),
      pincode: z.string().max(12).optional(),
      fssaiLicense: z.string().max(40).optional(),
      darpanId: z.string().max(40).optional(),
      receivingCapacity: z.number().int().min(0).max(50000).optional(),
      availableCapacity: z.number().int().min(0).max(50000).optional(),
      dietaryPreferences: z.string().max(80).optional(),
      vehicleAvailable: z.boolean().optional(),
      vehicleType: z.string().max(100).optional(),
      skills: z.string().max(200).optional(),
      isAvailable: z.boolean().optional(),
      widgetAllowedOrigins: z.string().max(300).optional(),
    });
    const parsed = schema.parse(req.body);
    const current = req.dbUser!;

    // Prevent non-admin users from altering their existing admin role; allow switching among non-admin personas
    const nextRole =
      current.role === 'admin' ? 'admin' : parsed.role ?? current.role;

    const coords = parsed.city ? resolveCoords(parsed.city) : undefined;

    const [updated] = await db
      .update(users)
      .set({
        ...(parsed.fullName !== undefined ? { fullName: parsed.fullName } : {}),
        ...(parsed.phone !== undefined ? { phone: parsed.phone } : {}),
        role: nextRole,
        ...(parsed.organizationName !== undefined ? { organizationName: parsed.organizationName } : {}),
        ...(parsed.city !== undefined ? { city: parsed.city } : {}),
        ...(parsed.state !== undefined ? { state: parsed.state } : {}),
        ...(parsed.address !== undefined ? { address: parsed.address } : {}),
        ...(parsed.pincode !== undefined ? { pincode: parsed.pincode } : {}),
        ...(coords ? { latitude: coords.lat, longitude: coords.lng } : {}),
        ...(parsed.fssaiLicense !== undefined ? { fssaiLicense: parsed.fssaiLicense } : {}),
        ...(parsed.darpanId !== undefined ? { darpanId: parsed.darpanId } : {}),
        ...(parsed.receivingCapacity !== undefined ? { receivingCapacity: parsed.receivingCapacity } : {}),
        ...(parsed.availableCapacity !== undefined ? { availableCapacity: parsed.availableCapacity } : {}),
        ...(parsed.dietaryPreferences !== undefined ? { dietaryPreferences: parsed.dietaryPreferences } : {}),
        ...(parsed.vehicleAvailable !== undefined ? { vehicleAvailable: parsed.vehicleAvailable } : {}),
        ...(parsed.vehicleType !== undefined ? { vehicleType: parsed.vehicleType } : {}),
        ...(parsed.skills !== undefined ? { skills: parsed.skills } : {}),
        ...(parsed.isAvailable !== undefined ? { isAvailable: parsed.isAvailable } : {}),
        ...(parsed.widgetAllowedOrigins !== undefined
          ? { widgetAllowedOrigins: parsed.widgetAllowedOrigins }
          : {}),
        updatedAt: new Date(),
      })
      .where(eq(users.id, current.id))
      .returning();

    await logAudit(
      current.email,
      updated.role,
      'PROFILE_UPDATED',
      'user',
      String(current.id),
      `Updated profile (${updated.city})`
    );

    res.json({ user: updated });
  } catch (err: unknown) {
    console.error('Profile update failed:', err);
    res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid profile update.' });
  }
});

// ==================================================
// WORKSPACE BOOTSTRAP & PUBLIC OVERVIEW
// ==================================================
app.get('/api/workspace/bootstrap', optionalAuth, async (req: AuthRequest, res: Response) => {
  try {
    const [
      donationRows,
      allocationRows,
      eventRows,
      partnershipRows,
      taskRows,
      ngoRows,
      notificationRows,
      ruleRows,
      complaintRows,
      auditRows,
      userRows,
    ] = await Promise.all([
      db.select().from(donations).orderBy(desc(donations.createdAt)),
      db.select().from(allocations).orderBy(desc(allocations.createdAt)),
      db.select().from(events).orderBy(desc(events.createdAt)),
      db.select().from(eventPartnerships).orderBy(desc(eventPartnerships.createdAt)),
      db.select().from(volunteerTasks).orderBy(desc(volunteerTasks.createdAt)),
      db
        .select({
          id: users.id,
          fullName: users.fullName,
          organizationName: users.organizationName,
          city: users.city,
          state: users.state,
          address: users.address,
          phone: users.phone,
          latitude: users.latitude,
          longitude: users.longitude,
          verificationStatus: users.verificationStatus,
          darpanId: users.darpanId,
          receivingCapacity: users.receivingCapacity,
          availableCapacity: users.availableCapacity,
          dietaryPreferences: users.dietaryPreferences,
          vehicleAvailable: users.vehicleAvailable,
          vehicleType: users.vehicleType,
          isAvailable: users.isAvailable,
          isDemo: users.isDemo,
        })
        .from(users)
        .where(eq(users.role, 'ngo')),
      db.select().from(notifications).orderBy(desc(notifications.createdAt)).limit(30),
      db.select().from(safetyRules).orderBy(safetyRules.id),
      db.select().from(complaints).orderBy(desc(complaints.createdAt)),
      db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(60),
      db
        .select({
          id: users.id,
          uid: users.uid,
          email: users.email,
          fullName: users.fullName,
          phone: users.phone,
          role: users.role,
          organizationName: users.organizationName,
          city: users.city,
          state: users.state,
          verificationStatus: users.verificationStatus,
          receivingCapacity: users.receivingCapacity,
          availableCapacity: users.availableCapacity,
          vehicleAvailable: users.vehicleAvailable,
          hotelPublicId: users.hotelPublicId,
          isDemo: users.isDemo,
          createdAt: users.createdAt,
        })
        .from(users)
        .orderBy(desc(users.createdAt)),
    ]);

    const userMap = new Map(userRows.map((u) => [u.id, u]));
    const donationMap = new Map(donationRows.map((d) => [d.id, d]));

    const enrichedAllocations = allocationRows.map((a) => {
      const ngo = userMap.get(a.ngoId);
      const don = donationMap.get(a.donationId);
      return {
        ...a,
        ngoName: ngo?.organizationName || ngo?.fullName || 'Partner NGO',
        ngoCity: ngo?.city || '',
        ngoPhone: ngo?.phone || '',
        donationCode: don?.donationCode || '',
        foodName: don?.foodName || '',
      };
    });

    const enrichedPartnerships = partnershipRows.map((p) => {
      const ngo = userMap.get(p.ngoId);
      return {
        ...p,
        ngoName: ngo?.organizationName || ngo?.fullName || 'Partner NGO',
        ngoCity: ngo?.city || '',
        ngoPhone: ngo?.phone || '',
      };
    });

    const enrichedTasks = taskRows.map((t) => {
      const vol = t.volunteerId ? userMap.get(t.volunteerId) : undefined;
      const don = donationMap.get(t.donationId);
      return {
        ...t,
        volunteerName: vol?.fullName || 'Unassigned',
        donationCode: don?.donationCode || '',
        foodName: don?.foodName || '',
      };
    });

    const isAdmin = req.dbUser?.role === 'admin';
    const totalMeals = donationRows.reduce((sum, d) => sum + d.quantity, 0);
    const completedDonations = donationRows.filter(
      (d) => d.status === 'verified' || d.status === 'delivered'
    ).length;
    const distributedMeals = donationRows
      .filter((d) => d.status === 'verified' || d.status === 'delivered' || d.status === 'collected')
      .reduce((sum, d) => sum + d.allocatedQuantity, 0);
    const estimatedValueInr = donationRows.reduce((sum, d) => sum + (d.estimatedValueInr || 0), 0);

    const categoryMap = new Map<string, number>();
    for (const d of donationRows) {
      categoryMap.set(d.foodCategory, (categoryMap.get(d.foodCategory) ?? 0) + d.quantity);
    }

    res.json({
      hasDemoData: donationRows.some((d) => d.isDemo),
      user: req.dbUser ?? null,
      donations: donationRows,
      allocations: enrichedAllocations,
      events: eventRows,
      eventPartnerships: enrichedPartnerships,
      volunteerTasks: enrichedTasks,
      ngos: ngoRows,
      notifications: notificationRows,
      safetyRules: ruleRows,
      complaints: isAdmin ? complaintRows : [],
      auditLogs: isAdmin ? auditRows : [],
      allUsers: isAdmin ? userRows : [],
      analytics: {
        totalDonations: donationRows.length,
        activeDonations: donationRows.filter(
          (d) => !['verified', 'delivered', 'cancelled'].includes(d.status)
        ).length,
        completedDonations,
        pendingSafetyReview: donationRows.filter(
          (d) => d.safetyStatus === 'pending_review' || d.safetyStatus === 'flagged'
        ).length,
        totalQuantity: totalMeals,
        distributedMeals,
        eventsSupported: eventRows.length,
        activeHotels: userRows.filter((u) => u.role === 'hotel_donor' || u.role === 'supermarket_donor').length,
        activeNgos: ngoRows.length,
        activeVolunteers: userRows.filter((u) => u.role === 'volunteer').length,
        estimatedValueInr,
        successRate:
          donationRows.length > 0
            ? Math.round((completedDonations / donationRows.length) * 100)
            : 0,
        categoryBreakdown: Array.from(categoryMap.entries()).map(([name, value]) => ({
          name,
          value,
        })),
        monthlyTrend: [
          { month: 'Jul', meals: 420, rescued: 110 },
          { month: 'Aug', meals: 580, rescued: 165 },
          { month: 'Sep', meals: 640, rescued: 210 },
          { month: 'Oct', meals: 790, rescued: 280 },
          { month: 'Nov', meals: 910, rescued: 325 },
          { month: 'Dec', meals: totalMeals + 480, rescued: distributedMeals + 140 },
        ],
      },
    });
  } catch (err) {
    console.error('Bootstrap error:', err);
    res.status(500).json({ error: 'Unable to load workspace data from PostgreSQL.' });
  }
});

// ==================================================
// DONATIONS, MATCHING & MULTI-NGO ALLOCATION
// ==================================================
const createDonationSchema = z.object({
  foodName: z.string().min(2).max(180),
  foodCategory: z.string().min(2).max(80),
  dietType: z.enum(['veg', 'non_veg', 'vegan', 'jain']),
  quantity: z.number().int().positive().max(100000),
  unit: z.enum(['meals', 'kg', 'trays', 'packs']),
  preparedAt: z.string(),
  storageCondition: z.string().min(2).max(150),
  temperatureCelsius: z.number().nullable().optional(),
  allergens: z.string().max(200).optional(),
  packagingAvailable: z.boolean(),
  packagingNotes: z.string().max(250).optional(),
  pickupAddress: z.string().min(5).max(300),
  city: z.string().min(2).max(80),
  pickupWindowStart: z.string(),
  collectionDeadline: z.string(),
  transportNeeded: z.boolean(),
  imageUrl: z.string().max(400).optional(),
  isUrgentRescue: z.boolean().optional(),
  eventId: z.number().int().optional(),
});

app.post('/api/donations', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const parsed = createDonationSchema.parse(req.body);
    const created = await createDonationFromDraft(
      {
        foodName: parsed.foodName,
        foodCategory: parsed.foodCategory,
        dietType: parsed.dietType,
        quantity: parsed.quantity,
        unit: parsed.unit,
        preparedAt: parsed.preparedAt,
        storageCondition: parsed.storageCondition,
        temperatureCelsius: parsed.temperatureCelsius ?? undefined,
        allergens: parsed.allergens,
        packagingAvailable: parsed.packagingAvailable,
        packagingNotes: parsed.packagingNotes,
        pickupAddress: parsed.pickupAddress,
        city: parsed.city,
        pickupWindowStart: parsed.pickupWindowStart,
        collectionDeadline: parsed.collectionDeadline,
        transportNeeded: parsed.transportNeeded,
        isUrgentRescue: parsed.isUrgentRescue,
      },
      {
        donorId: req.dbUser!.id,
        donorName: req.dbUser!.organizationName || req.dbUser!.fullName,
        eventId: parsed.eventId ?? null,
        source: parsed.isUrgentRescue ? 'event_rescue' : 'dashboard',
        actorEmail: req.dbUser!.email,
        actorRole: req.dbUser!.role,
        imageUrl: parsed.imageUrl,
      }
    );
    const matches = await findMatchingNgosForDonation(created.id);
    res.status(201).json({ donation: created, matches });
  } catch (err: unknown) {
    console.error('Create donation error:', err);
    res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid donation data.' });
  }
});

app.get('/api/donations/:id/matches', optionalAuth, async (req: Request, res: Response) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid donation ID.' });
      return;
    }
    const matches = await findMatchingNgosForDonation(id);
    res.json({ matches });
  } catch (err) {
    console.error('Matching error:', err);
    res.status(500).json({ error: 'Unable to compute NGO matches.' });
  }
});

app.post('/api/donations/:id/allocate', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const donationId = Number(req.params.id);
    const body = z
      .object({
        ngoId: z.number().int().positive(),
        quantityAllocated: z.number().int().positive(),
      })
      .parse(req.body);

    const outcome = await db.transaction(async (tx) => {
      const [don] = await tx
        .select()
        .from(donations)
        .where(eq(donations.id, donationId))
        .limit(1);
      if (!don) throw new Error('Donation not found.');

      const [ngo] = await tx
        .select()
        .from(users)
        .where(eq(users.id, body.ngoId))
        .limit(1);
      if (!ngo || ngo.role !== 'ngo') throw new Error('Selected organization is not a registered NGO.');

      const remaining = don.quantity - don.allocatedQuantity;
      if (body.quantityAllocated > remaining) {
        throw new Error(`Only ${remaining} ${don.unit} remain unallocated for ${don.donationCode}.`);
      }
      if (body.quantityAllocated > ngo.availableCapacity) {
        throw new Error(
          `${ngo.organizationName || ngo.fullName} only has ${ngo.availableCapacity} ${don.unit} available capacity.`
        );
      }

      const dist = haversineKm(
        don.latitude ?? 17.0005,
        don.longitude ?? 81.804,
        ngo.latitude ?? 17.0005,
        ngo.longitude ?? 81.804
      );
      const matchScore = Math.max(55, Math.min(99, Math.round(98 - dist * 0.8)));

      const [alloc] = await tx
        .insert(allocations)
        .values({
          donationId,
          ngoId: ngo.id,
          quantityAllocated: body.quantityAllocated,
          status: 'proposed',
          matchScore,
          distanceKm: dist,
        })
        .returning();

      const newAllocated = don.allocatedQuantity + body.quantityAllocated;
      const newStatus = newAllocated >= don.quantity ? 'allocated' : 'partially_allocated';

      await tx
        .update(donations)
        .set({
          allocatedQuantity: newAllocated,
          status: newStatus,
          updatedAt: new Date(),
        })
        .where(eq(donations.id, donationId));

      await tx
        .update(users)
        .set({
          availableCapacity: Math.max(0, ngo.availableCapacity - body.quantityAllocated),
          updatedAt: new Date(),
        })
        .where(eq(users.id, ngo.id));

      return { alloc, ngo, don, newStatus };
    });

    await db.insert(notifications).values({
      targetRole: 'ngo',
      title: `Allocation Proposed: ${outcome.don.donationCode}`,
      message: `${outcome.alloc.quantityAllocated} ${outcome.don.unit} proposed to ${outcome.ngo.organizationName || outcome.ngo.fullName}.`,
      category: 'match',
      linkView: 'ngo-requests',
    });

    await logAudit(
      req.dbUser!.email,
      req.dbUser!.role,
      'NGO_ALLOCATION_CREATED',
      'allocation',
      String(outcome.alloc.id),
      `Allocated ${body.quantityAllocated} ${outcome.don.unit} of ${outcome.don.donationCode} to ${outcome.ngo.organizationName || outcome.ngo.fullName}`
    );

    res.status(201).json({ allocation: outcome.alloc, donationStatus: outcome.newStatus });
  } catch (err: unknown) {
    console.error('Allocation error:', err);
    res.status(400).json({ error: err instanceof Error ? err.message : 'Allocation failed.' });
  }
});

app.patch('/api/allocations/:id/respond', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    const body = z
      .object({
        action: z.enum(['accept', 'reject', 'clarify', 'partial']),
        reason: z.string().max(300).optional(),
        partialQuantity: z.number().int().positive().optional(),
      })
      .parse(req.body);

    const [alloc] = await db.select().from(allocations).where(eq(allocations.id, id)).limit(1);
    if (!alloc) {
      res.status(404).json({ error: 'Allocation request not found.' });
      return;
    }
    const [don] = await db
      .select()
      .from(donations)
      .where(eq(donations.id, alloc.donationId))
      .limit(1);
    const [ngo] = await db.select().from(users).where(eq(users.id, alloc.ngoId)).limit(1);
    if (!don || !ngo) {
      res.status(404).json({ error: 'Linked donation or NGO missing.' });
      return;
    }

    let nextStatus = alloc.status;
    let nextQty = alloc.quantityAllocated;

    if (body.action === 'accept' || body.action === 'partial') {
      if (body.action === 'partial') {
        if (!body.partialQuantity || body.partialQuantity > alloc.quantityAllocated) {
          res.status(400).json({ error: 'Partial quantity must be between 1 and proposed amount.' });
          return;
        }
        const diff = alloc.quantityAllocated - body.partialQuantity;
        nextQty = body.partialQuantity;
        if (diff > 0) {
          await db
            .update(donations)
            .set({ allocatedQuantity: Math.max(0, don.allocatedQuantity - diff) })
            .where(eq(donations.id, don.id));
          await db
            .update(users)
            .set({ availableCapacity: ngo.availableCapacity + diff })
            .where(eq(users.id, ngo.id));
        }
      }
      nextStatus = 'accepted';
      await db
        .update(allocations)
        .set({
          status: nextStatus,
          quantityAllocated: nextQty,
          acceptedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(allocations.id, id));

      await db
        .update(donations)
        .set({ status: 'pickup_scheduled', updatedAt: new Date() })
        .where(eq(donations.id, don.id));

      // Auto-create volunteer collection task
      await db.insert(volunteerTasks).values({
        taskCode: genCode('TSK'),
        allocationId: alloc.id,
        donationId: don.id,
        taskType: don.transportNeeded ? 'transportation' : 'distribution',
        status: 'available',
        pickupAddress: don.pickupAddress,
        deliveryAddress: ngo.address || `${ngo.organizationName}, ${ngo.city}`,
        distanceKm: alloc.distanceKm ?? 0,
        scheduledTime: don.pickupWindowStart,
        vehicleInfo: ngo.vehicleAvailable ? ngo.vehicleType || 'NGO Vehicle' : 'Volunteer Vehicle Needed',
        lastKnownLocationNote: 'Scheduled pickup — awaiting volunteer acceptance',
      });
    } else if (body.action === 'reject') {
      nextStatus = 'rejected';
      await db
        .update(allocations)
        .set({
          status: nextStatus,
          rejectReason: body.reason || 'Capacity unavailable',
          updatedAt: new Date(),
        })
        .where(eq(allocations.id, id));

      await db
        .update(donations)
        .set({
          allocatedQuantity: Math.max(0, don.allocatedQuantity - alloc.quantityAllocated),
          status: 'pending_match',
          updatedAt: new Date(),
        })
        .where(eq(donations.id, don.id));
      await db
        .update(users)
        .set({ availableCapacity: ngo.availableCapacity + alloc.quantityAllocated })
        .where(eq(users.id, ngo.id));
    } else {
      nextStatus = 'clarification_requested';
      await db
        .update(allocations)
        .set({
          status: nextStatus,
          clarificationNote: body.reason || 'Please confirm packaging and exact allergen details.',
          updatedAt: new Date(),
        })
        .where(eq(allocations.id, id));
    }

    await logAudit(
      req.dbUser!.email,
      req.dbUser!.role,
      `ALLOCATION_${body.action.toUpperCase()}`,
      'allocation',
      String(id),
      `${ngo.organizationName || ngo.fullName} responded ${body.action} on ${don.donationCode}`
    );

    res.json({ ok: true, status: nextStatus, quantityAllocated: nextQty });
  } catch (err: unknown) {
    console.error('Allocation response error:', err);
    res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to respond.' });
  }
});

app.patch('/api/donations/:id/safety', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    const body = z
      .object({
        safetyStatus: z.enum(['approved', 'flagged', 'rejected', 'pending_review']),
        safetyNotes: z.string().min(3).max(400),
      })
      .parse(req.body);

    const [updated] = await db
      .update(donations)
      .set({
        safetyStatus: body.safetyStatus,
        safetyNotes: body.safetyNotes,
        inspectedBy: req.dbUser!.id,
        inspectedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(donations.id, id))
      .returning();

    if (!updated) {
      res.status(404).json({ error: 'Donation not found.' });
      return;
    }

    await logAudit(
      req.dbUser!.email,
      req.dbUser!.role,
      'SAFETY_INSPECTION_RECORDED',
      'donation',
      updated.donationCode,
      `Human officer set safety status to ${body.safetyStatus}: ${body.safetyNotes}`
    );

    res.json({ donation: updated });
  } catch (err: unknown) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Safety update failed.' });
  }
});

// ==================================================
// EVENTS & EVENT RESCUE
// ==================================================
app.post('/api/events', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const body = z
      .object({
        eventName: z.string().min(3).max(160),
        eventType: z.string().min(2).max(80),
        organizerName: z.string().min(2).max(120),
        eventDate: z.string().min(4),
        city: z.string().min(2).max(80),
        venueAddress: z.string().min(5).max(300),
        expectedGuests: z.number().int().positive(),
        cateringCompany: z.string().max(150).optional(),
        foodCategories: z.string().max(250).optional(),
        expectedMeals: z.number().int().positive(),
        estimatedSurplus: z.number().int().min(0),
        foodAvailabilityTime: z.string().max(80).optional(),
        packagingArrangements: z.string().max(250).optional(),
        transportAvailable: z.boolean().optional(),
        contactPhone: z.string().max(24).optional(),
      })
      .parse(req.body);

    const coords = resolveCoords(body.city);
    const [created] = await db
      .insert(events)
      .values({
        eventCode: genCode('EVT'),
        organizerId: req.dbUser!.id,
        eventName: body.eventName,
        eventType: body.eventType,
        organizerName: body.organizerName,
        eventDate: body.eventDate,
        city: body.city,
        venueAddress: body.venueAddress,
        latitude: coords.lat,
        longitude: coords.lng,
        expectedGuests: body.expectedGuests,
        cateringCompany: body.cateringCompany || '',
        foodCategories: body.foodCategories || 'Vegetarian Banquet Meals',
        expectedMeals: body.expectedMeals,
        estimatedSurplus: body.estimatedSurplus,
        actualSurplusConfirmed: 0,
        foodAvailabilityTime: body.foodAvailabilityTime || '',
        packagingArrangements: body.packagingArrangements || '',
        transportAvailable: Boolean(body.transportAvailable),
        contactPhone: body.contactPhone || '',
        status: 'upcoming',
        isDemo: false,
      })
      .returning();

    await db.insert(notifications).values({
      targetRole: 'ngo',
      title: `Upcoming Event Registered: ${created.eventCode}`,
      message: `${created.eventName} (${created.city}) estimates ~${created.estimatedSurplus} surplus meals on ${created.eventDate}.`,
      category: 'event',
      linkView: 'events',
    });

    await logAudit(
      req.dbUser!.email,
      req.dbUser!.role,
      'EVENT_REGISTERED',
      'event',
      created.eventCode,
      `Estimated surplus ${created.estimatedSurplus} meals (not yet confirmed availability).`
    );

    res.status(201).json({ event: created });
  } catch (err: unknown) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid event details.' });
  }
});

app.post('/api/events/:id/partnerships', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const eventId = Number(req.params.id);
    const body = z
      .object({
        ngoId: z.number().int().positive(),
        pledgedCapacity: z.number().int().positive(),
        notes: z.string().max(250).optional(),
      })
      .parse(req.body);

    const [created] = await db
      .insert(eventPartnerships)
      .values({
        eventId,
        ngoId: body.ngoId,
        pledgedCapacity: body.pledgedCapacity,
        status: 'interested',
        notes: body.notes || '',
      })
      .returning();

    await db
      .update(events)
      .set({ status: 'coordinating', updatedAt: new Date() })
      .where(eq(events.id, eventId));

    res.status(201).json({ partnership: created });
  } catch (err: unknown) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to pledge capacity.' });
  }
});

app.post('/api/events/:id/confirm-surplus', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const eventId = Number(req.params.id);
    const body = z
      .object({
        foodName: z.string().min(2).max(160),
        actualQuantity: z.number().int().positive(),
        unit: z.enum(['meals', 'kg', 'trays', 'packs']).default('meals'),
        dietType: z.enum(['veg', 'non_veg', 'vegan', 'jain']).default('veg'),
        storageCondition: z.string().min(2).max(150),
        temperatureCelsius: z.number().nullable().optional(),
        allergens: z.string().max(200).optional(),
        packagingAvailable: z.boolean().default(true),
        transportNeeded: z.boolean().default(true),
      })
      .parse(req.body);

    const [evt] = await db.select().from(events).where(eq(events.id, eventId)).limit(1);
    if (!evt) {
      res.status(404).json({ error: 'Event not found.' });
      return;
    }

    const now = new Date();
    const donation = await createDonationFromDraft(
      {
        foodName: body.foodName,
        foodCategory: 'Event Banquet',
        dietType: body.dietType,
        quantity: body.actualQuantity,
        unit: body.unit,
        preparedAt: new Date(now.getTime() - 90 * 60 * 1000).toISOString(),
        storageCondition: body.storageCondition,
        temperatureCelsius: body.temperatureCelsius ?? undefined,
        allergens: body.allergens,
        packagingAvailable: body.packagingAvailable,
        pickupAddress: evt.venueAddress,
        city: evt.city,
        pickupWindowStart: new Date(now.getTime() + 15 * 60 * 1000).toISOString(),
        collectionDeadline: new Date(now.getTime() + 2.5 * 60 * 60 * 1000).toISOString(),
        transportNeeded: body.transportNeeded,
        isUrgentRescue: true,
      },
      {
        donorId: req.dbUser!.id,
        donorName: evt.eventName,
        eventId: evt.id,
        source: 'event_rescue',
        actorEmail: req.dbUser!.email,
        actorRole: req.dbUser!.role,
        imageUrl: '/src/assets/images/event_rescue_wedding_1798013673389.jpg',
      }
    );

    await db
      .update(events)
      .set({
        actualSurplusConfirmed: evt.actualSurplusConfirmed + body.actualQuantity,
        status: 'rescue_triggered',
        updatedAt: new Date(),
      })
      .where(eq(events.id, eventId));

    const matches = await findMatchingNgosForDonation(donation.id);
    res.status(201).json({ donation, matches });
  } catch (err: unknown) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to confirm surplus.' });
  }
});

// ==================================================
// VOLUNTEER TASKS & LOGISTICS
// ==================================================
const TASK_TRANSITIONS: Record<string, string[]> = {
  available: ['assigned', 'accepted'],
  assigned: ['accepted', 'available'],
  accepted: ['arrived', 'available'],
  arrived: ['collected'],
  collected: ['delivered'],
  delivered: ['verified'],
  verified: [],
};

app.patch('/api/volunteer-tasks/:id/status', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    const body = z
      .object({
        status: z.enum([
          'available',
          'assigned',
          'accepted',
          'arrived',
          'collected',
          'delivered',
          'verified',
        ]),
        proofNote: z.string().max(300).optional(),
        locationNote: z.string().max(200).optional(),
        vehicleInfo: z.string().max(120).optional(),
      })
      .parse(req.body);

    const [task] = await db
      .select()
      .from(volunteerTasks)
      .where(eq(volunteerTasks.id, id))
      .limit(1);
    if (!task) {
      res.status(404).json({ error: 'Task not found.' });
      return;
    }

    const allowed = TASK_TRANSITIONS[task.status] ?? [];
    if (!allowed.includes(body.status) && req.dbUser!.role !== 'admin') {
      res.status(400).json({
        error: `Cannot transition task from ${task.status} to ${body.status}.`,
      });
      return;
    }

    const now = new Date();
    const [updated] = await db
      .update(volunteerTasks)
      .set({
        status: body.status,
        ...(body.status === 'accepted' && !task.volunteerId
          ? { volunteerId: req.dbUser!.id }
          : {}),
        ...(body.status === 'arrived' ? { arrivedAt: now } : {}),
        ...(body.status === 'collected' ? { collectedAt: now } : {}),
        ...(body.status === 'delivered' ? { deliveredAt: now } : {}),
        ...(body.status === 'verified' ? { verifiedAt: now } : {}),
        ...(body.proofNote ? { proofNote: body.proofNote } : {}),
        ...(body.locationNote ? { lastKnownLocationNote: body.locationNote } : {}),
        ...(body.vehicleInfo ? { vehicleInfo: body.vehicleInfo } : {}),
        updatedAt: now,
      })
      .where(eq(volunteerTasks.id, id))
      .returning();

    // Sync parent donation & allocation status
    if (['collected', 'delivered', 'verified'].includes(body.status)) {
      await db
        .update(donations)
        .set({ status: body.status, updatedAt: now })
        .where(eq(donations.id, task.donationId));
      if (task.allocationId) {
        await db
          .update(allocations)
          .set({ status: body.status, updatedAt: now })
          .where(eq(allocations.id, task.allocationId));
      }
    }

    await logAudit(
      req.dbUser!.email,
      req.dbUser!.role,
      `TASK_${body.status.toUpperCase()}`,
      'volunteer_task',
      task.taskCode,
      body.proofNote || body.locationNote || `Updated status to ${body.status}`
    );

    res.json({ task: updated });
  } catch (err: unknown) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to update task.' });
  }
});

// ==================================================
// GEMINI AI DONATION CHATBOT (IN-APP)
// ==================================================
app.post('/api/ai/chat', optionalAuth, async (req: AuthRequest, res: Response) => {
  try {
    const body = z
      .object({
        sessionKey: z.string().nullable().optional(),
        message: z.string().min(1).max(2000),
        channel: z.enum(['dashboard', 'floating', 'event_rescue']).default('dashboard'),
        eventId: z.number().int().optional(),
      })
      .parse(req.body);

    let sessionKey = body.sessionKey || `fc-${crypto.randomUUID()}`;
    let [session] = await db
      .select()
      .from(chatSessions)
      .where(eq(chatSessions.sessionKey, sessionKey))
      .limit(1);

    if (!session) {
      sessionKey = `fc-${crypto.randomUUID()}`;
      const [created] = await db
        .insert(chatSessions)
        .values({
          sessionKey,
          userId: req.dbUser?.id ?? null,
          eventId: body.eventId ?? null,
          channel: body.channel,
          draftJson: JSON.stringify(
            body.channel === 'event_rescue' ? { isUrgentRescue: true } : {}
          ),
          messagesJson: '[]',
        })
        .returning();
      session = created;
    } else if (session.userId && req.dbUser && session.userId !== req.dbUser.id) {
      res.status(403).json({ error: 'Chat session belongs to another user.' });
      return;
    }

    const existingDraft = JSON.parse(session.draftJson || '{}') as DonationDraft;
    const history = JSON.parse(session.messagesJson || '[]') as ChatMessage[];

    let eventLabel = '';
    if (body.eventId) {
      const [evt] = await db
        .select()
        .from(events)
        .where(eq(events.id, body.eventId))
        .limit(1);
      if (evt) {
        eventLabel = `Event Rescue for "${evt.eventName}" at ${evt.venueAddress}, ${evt.city}`;
      }
    }

    const result = await runDonationChatTurn({
      userMessage: body.message,
      existingDraft,
      history,
      previousInteractionId: session.previousInteractionId,
      contextLabel:
        eventLabel ||
        (body.channel === 'event_rescue'
          ? 'Urgent Event Rescue surplus coordination'
          : 'Food Circle donor assistant'),
      defaultCity: req.dbUser?.city || undefined,
      defaultAddress: req.dbUser?.address || undefined,
      isEventRescue: body.channel === 'event_rescue',
    });

    const updatedHistory: ChatMessage[] = [
      ...history,
      { role: 'user', content: body.message, timestamp: new Date().toISOString() },
      {
        role: 'assistant',
        content: result.reply,
        timestamp: new Date().toISOString(),
        draftSnapshot: result.draft,
        missingFields: result.missingFields,
        safetyNotice: result.safetyNotice,
        readyToConfirm: result.readyToConfirm,
      },
    ];

    await db
      .update(chatSessions)
      .set({
        draftJson: JSON.stringify(result.draft),
        messagesJson: JSON.stringify(updatedHistory),
        previousInteractionId: result.previousInteractionId ?? null,
        updatedAt: new Date(),
      })
      .where(eq(chatSessions.id, session.id));

    res.json({
      sessionKey,
      reply: result.reply,
      draft: result.draft,
      missingFields: result.missingFields,
      safetyNotice: result.safetyNotice,
      readyToConfirm: result.readyToConfirm,
      modelUsed: result.modelUsed,
    });
  } catch (err: unknown) {
    console.error('AI chat error:', err);
    res.status(500).json({
      error:
        err instanceof Error
          ? err.message
          : 'AI Donation Assistant encountered an error. Please try again.',
    });
  }
});

app.post('/api/ai/confirm', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const body = z.object({ sessionKey: z.string().min(4) }).parse(req.body);
    const [session] = await db
      .select()
      .from(chatSessions)
      .where(eq(chatSessions.sessionKey, body.sessionKey))
      .limit(1);

    if (!session) {
      res.status(404).json({ error: 'Chat session not found.' });
      return;
    }
    if (session.status === 'confirmed') {
      res.status(409).json({ error: 'This donation has already been confirmed.' });
      return;
    }

    const draft = JSON.parse(session.draftJson || '{}') as DonationDraft;
    const donation = await createDonationFromDraft(draft, {
      donorId: req.dbUser!.id,
      donorName: req.dbUser!.organizationName || req.dbUser!.fullName,
      eventId: session.eventId ?? null,
      source: session.channel === 'event_rescue' ? 'event_rescue' : 'ai_chat',
      actorEmail: req.dbUser!.email,
      actorRole: req.dbUser!.role,
    });

    await db
      .update(chatSessions)
      .set({ status: 'confirmed', userId: req.dbUser!.id, updatedAt: new Date() })
      .where(eq(chatSessions.id, session.id));

    const matches = await findMatchingNgosForDonation(donation.id);
    res.status(201).json({ donation, matches });
  } catch (err: unknown) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to confirm donation.' });
  }
});

// ==================================================
// NOTIFICATIONS, COMPLAINTS & ADMIN
// ==================================================
app.post('/api/notifications/mark-read', requireAuth, async (_req: AuthRequest, res: Response) => {
  try {
    await db.update(notifications).set({ isRead: true });
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Failed to mark notifications read.' });
  }
});

app.post('/api/complaints', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const body = z
      .object({
        subject: z.string().min(3).max(160),
        description: z.string().min(5).max(800),
        priority: z.enum(['low', 'medium', 'high']).default('medium'),
        donationId: z.number().int().optional(),
      })
      .parse(req.body);

    const [created] = await db
      .insert(complaints)
      .values({
        reporterId: req.dbUser!.id,
        reporterName: req.dbUser!.organizationName || req.dbUser!.fullName,
        donationId: body.donationId ?? null,
        subject: body.subject,
        description: body.description,
        priority: body.priority,
        status: 'open',
      })
      .returning();
    res.status(201).json({ complaint: created });
  } catch (err: unknown) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid complaint.' });
  }
});

app.patch('/api/admin/users/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    const body = z
      .object({
        verificationStatus: z.enum(['verified', 'pending', 'rejected', 'suspended']),
      })
      .parse(req.body);
    const [updated] = await db
      .update(users)
      .set({ verificationStatus: body.verificationStatus, updatedAt: new Date() })
      .where(eq(users.id, id))
      .returning();
    if (!updated) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    await logAudit(
      req.dbUser!.email,
      'admin',
      'USER_VERIFICATION_UPDATED',
      'user',
      String(id),
      `${updated.email} -> ${body.verificationStatus}`
    );
    res.json({ user: updated });
  } catch (err: unknown) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Update failed.' });
  }
});

app.patch('/api/admin/complaints/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    const body = z
      .object({
        status: z.enum(['open', 'investigating', 'resolved']),
        resolutionNotes: z.string().max(500).optional(),
      })
      .parse(req.body);
    const [updated] = await db
      .update(complaints)
      .set({
        status: body.status,
        ...(body.resolutionNotes !== undefined ? { resolutionNotes: body.resolutionNotes } : {}),
        ...(body.status === 'resolved' ? { resolvedAt: new Date() } : {}),
      })
      .where(eq(complaints.id, id))
      .returning();
    res.json({ complaint: updated });
  } catch (err: unknown) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Complaint update failed.' });
  }
});

app.patch('/api/admin/safety-rules/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    const body = z
      .object({
        maxHoursSincePrep: z.number().min(0.5).max(72).optional(),
        minHotTempC: z.number().nullable().optional(),
        maxColdTempC: z.number().nullable().optional(),
        requireAllergens: z.boolean().optional(),
        requirePackaging: z.boolean().optional(),
      })
      .parse(req.body);
    const [updated] = await db
      .update(safetyRules)
      .set({
        ...body,
        updatedAt: new Date(),
      })
      .where(eq(safetyRules.id, id))
      .returning();
    res.json({ rule: updated });
  } catch (err: unknown) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Rule update failed.' });
  }
});

// ==================================================
// VITE DEV MIDDLEWARE / STATIC PRODUCTION BUILD
// ==================================================
const isProd = process.env['NODE_ENV'] === 'production';

async function start() {
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const PORT = Number(process.env['PORT'] || 3000);
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Food Circle server listening on http://0.0.0.0:${PORT}`);
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
