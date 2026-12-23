import { eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { users, donations, allocations } from '../db/schema.ts';
import { haversineKm } from '../lib/utils.ts';
import type { NgoMatchCandidate } from '../lib/types.ts';

export async function findMatchingNgosForDonation(
  donationId: number
): Promise<NgoMatchCandidate[]> {
  const [donation] = await db
    .select()
    .from(donations)
    .where(eq(donations.id, donationId))
    .limit(1);

  if (!donation) return [];

  const ngos = await db.select().from(users).where(eq(users.role, 'ngo'));
  const existingAllocations = await db
    .select()
    .from(allocations)
    .where(eq(allocations.donationId, donationId));

  const alreadyAllocatedNgoIds = new Set(
    existingAllocations.filter((a) => a.status !== 'rejected').map((a) => a.ngoId)
  );

  const remainingQty = Math.max(0, donation.quantity - donation.allocatedQuantity);
  const dLat = donation.latitude ?? 17.0005;
  const dLng = donation.longitude ?? 81.804;
  const hoursToDeadline =
    (donation.collectionDeadline.getTime() - Date.now()) / (1000 * 60 * 60);

  const candidates: NgoMatchCandidate[] = ngos
    .filter((ngo) => ngo.verificationStatus !== 'suspended' && ngo.verificationStatus !== 'rejected')
    .map((ngo) => {
      const nLat = ngo.latitude ?? 17.0005;
      const nLng = ngo.longitude ?? 81.804;
      const distanceKm = haversineKm(dLat, dLng, nLat, nLng);
      const reasons: string[] = [];
      let score = 0;

      // Distance score (max 35)
      if (distanceKm <= 5) {
        score += 35;
        reasons.push(`Very close (${distanceKm} km away)`);
      } else if (distanceKm <= 15) {
        score += 28;
        reasons.push(`Nearby (${distanceKm} km away)`);
      } else if (distanceKm <= 40) {
        score += 20;
        reasons.push(`Same region (${distanceKm} km)`);
      } else if (distanceKm <= 120) {
        score += 10;
        reasons.push(`Regional network (${distanceKm} km)`);
      } else {
        score += 4;
      }

      // Capacity score (max 25)
      if (ngo.availableCapacity >= remainingQty && remainingQty > 0) {
        score += 25;
        reasons.push(`Can accept full ${remainingQty} ${donation.unit}`);
      } else if (ngo.availableCapacity > 0) {
        score += 16;
        reasons.push(`Partial capacity (${ngo.availableCapacity} ${donation.unit})`);
      }

      // Dietary compatibility (max 15)
      const pref = (ngo.dietaryPreferences ?? 'all').toLowerCase();
      const diet = donation.dietType.toLowerCase();
      if (pref === 'all' || pref.includes(diet) || (diet === 'veg' && pref.includes('veg')) || (diet === 'jain' && pref.includes('veg'))) {
        score += 15;
        reasons.push(`Accepts ${diet === 'veg' ? 'vegetarian' : diet} food`);
      }

      // Verification status (max 10)
      if (ngo.verificationStatus === 'verified') {
        score += 10;
        reasons.push('Verified NGO partner');
      }

      // Transport capability (max 10)
      if (donation.transportNeeded && ngo.vehicleAvailable) {
        score += 10;
        reasons.push(`Has transport (${ngo.vehicleType || 'Van'})`);
      } else if (!donation.transportNeeded) {
        score += 10;
      }

      // Urgency / availability bonus (max 5)
      if (ngo.isAvailable) {
        score += 5;
        if (hoursToDeadline <= 3) {
          reasons.push('Available for urgent pickup');
        }
      }

      if (alreadyAllocatedNgoIds.has(ngo.id)) {
        reasons.push('Already assigned a portion');
      }

      return {
        ngoId: ngo.id,
        organizationName: ngo.organizationName || ngo.fullName,
        city: ngo.city || 'Rajahmundry',
        address: ngo.address || `${ngo.city || 'Rajahmundry'}, ${ngo.state || 'Andhra Pradesh'}`,
        phone: ngo.phone || '+91 98480 00000',
        distanceKm,
        availableCapacity: ngo.availableCapacity,
        receivingCapacity: ngo.receivingCapacity,
        dietaryPreferences: ngo.dietaryPreferences || 'veg',
        vehicleAvailable: ngo.vehicleAvailable,
        verificationStatus: ngo.verificationStatus,
        matchScore: Math.min(100, score),
        latitude: nLat,
        longitude: nLng,
        reasons,
      };
    });

  return candidates.sort((a, b) => b.matchScore - a.matchScore);
}
