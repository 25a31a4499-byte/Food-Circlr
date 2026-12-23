import type { Request, Response, NextFunction } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { eq } from 'drizzle-orm';
import { adminAuth } from '../lib/firebase-admin.ts';
import { db } from '../db/index.ts';
import { users } from '../db/schema.ts';

export const ADMIN_EMAIL = '25a31a4499@gmail.com';

export interface AuthRequest extends Request {
  firebaseUser?: DecodedIdToken;
  dbUser?: typeof users.$inferSelect;
}

export async function getOrCreateDbUser(decoded: DecodedIdToken) {
  const email = (decoded.email ?? '').toLowerCase();
  const isDefaultAdmin = email === ADMIN_EMAIL.toLowerCase();
  const defaultRole = isDefaultAdmin ? 'admin' : 'hotel_donor';
  const defaultVerification = isDefaultAdmin ? 'verified' : 'pending';
  const fullName = decoded.name ?? (email.split('@')[0] || 'Food Circle Member');

  const existing = await db.select().from(users).where(eq(users.uid, decoded.uid)).limit(1);
  if (existing.length > 0) {
    return existing[0];
  }

  // Handle matching email if pre-seeded
  if (email) {
    const byEmail = await db.select().from(users).where(eq(users.email, email)).limit(1);
    if (byEmail.length > 0) {
      const updated = await db
        .update(users)
        .set({ uid: decoded.uid, updatedAt: new Date() })
        .where(eq(users.id, byEmail[0].id))
        .returning();
      return updated[0];
    }
  }

  const inserted = await db
    .insert(users)
    .values({
      uid: decoded.uid,
      email: email || `${decoded.uid}@foodcircle.local`,
      fullName,
      role: defaultRole,
      verificationStatus: defaultVerification,
      city: 'Rajahmundry',
      state: 'Andhra Pradesh',
      hotelPublicId: isDefaultAdmin ? null : `fc-htl-${decoded.uid.slice(0, 8)}`,
    })
    .onConflictDoUpdate({
      target: users.uid,
      set: { updatedAt: new Date() },
    })
    .returning();

  return inserted[0];
}

export const optionalAuth = async (
  req: AuthRequest,
  _res: Response,
  next: NextFunction
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice('Bearer '.length).trim();
    if (token) {
      try {
        const decoded = await adminAuth.verifyIdToken(token);
        req.firebaseUser = decoded;
        req.dbUser = await getOrCreateDbUser(decoded);
      } catch {
        // Proceed unauthenticated for optional routes
      }
    }
  }
  next();
};

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Please sign in with Google to perform this action.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Authentication token is empty.' });
    return;
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    req.firebaseUser = decoded;
    req.dbUser = await getOrCreateDbUser(decoded);
    if (req.dbUser.verificationStatus === 'suspended') {
      res.status(403).json({ error: 'Your account is currently suspended. Contact an administrator.' });
      return;
    }
    next();
  } catch (error) {
    console.error('Firebase token verification failed:', error);
    res.status(401).json({ error: 'Invalid or expired sign-in session. Please sign in again.' });
  }
};

export const requireAdmin = (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): void => {
  if (!req.dbUser || req.dbUser.role !== 'admin') {
    res.status(403).json({ error: 'Administrator privileges are required for this action.' });
    return;
  }
  next();
};
