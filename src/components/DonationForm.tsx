import { useState } from 'react';
import { CheckCircle2, ArrowRight, ShieldAlert } from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import type { DonationRecord, NgoMatchCandidate, UserProfile } from '../lib/types.ts';
import { CITY_COORDS, formatDateTimeIN, humanizeLabel } from '../lib/utils.ts';

function toLocalInput(offsetHours: number) {
  const d = new Date(Date.now() + offsetHours * 3600 * 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function DonationForm({
  user,
  isSignedIn,
  onRequireSignIn,
  onCreated,
}: {
  user: UserProfile | null;
  isSignedIn: boolean;
  onRequireSignIn: () => void;
  onCreated: (donation: DonationRecord, matches: NgoMatchCandidate[]) => void;
}) {
  const [foodName, setFoodName] = useState('');
  const [foodCategory, setFoodCategory] = useState('Cooked Meals');
  const [dietType, setDietType] = useState<'veg' | 'non_veg' | 'vegan' | 'jain'>('veg');
  const [quantity, setQuantity] = useState('80');
  const [unit, setUnit] = useState<'meals' | 'kg' | 'trays' | 'packs'>('meals');
  const [preparedAt, setPreparedAt] = useState(toLocalInput(-1));
  const [storageCondition, setStorageCondition] = useState('Hot-holding insulated steel containers');
  const [temperatureCelsius, setTemperatureCelsius] = useState('65');
  const [allergens, setAllergens] = useState('Dairy (Ghee/Paneer)');
  const [packagingAvailable, setPackagingAvailable] = useState(true);
  const [packagingNotes, setPackagingNotes] = useState('Sealed food-grade aluminium trays');
  const [city, setCity] = useState(user?.city || 'Rajahmundry');
  const [pickupAddress, setPickupAddress] = useState(
    user?.address || 'Service Gate, Danavaipeta, Rajahmundry 533103'
  );
  const [pickupWindowStart, setPickupWindowStart] = useState(toLocalInput(0.5));
  const [collectionDeadline, setCollectionDeadline] = useState(toLocalInput(2.5));
  const [transportNeeded, setTransportNeeded] = useState(true);
  const [isUrgentRescue, setIsUrgentRescue] = useState(false);

  const [step, setStep] = useState<'form' | 'review' | 'done'>('form');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [createdRecord, setCreatedRecord] = useState<DonationRecord | null>(null);

  const validateAndReview = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const qty = Number(quantity);
    if (foodName.trim().length < 3) {
      setError('Please enter a clear food description (at least 3 characters).');
      return;
    }
    if (!Number.isFinite(qty) || qty <= 0) {
      setError('Quantity must be a positive number.');
      return;
    }
    if (pickupAddress.trim().length < 5) {
      setError('Please provide a complete pickup address.');
      return;
    }
    if (new Date(collectionDeadline).getTime() <= new Date(pickupWindowStart).getTime()) {
      setError('Collection deadline must be after the pickup window start time.');
      return;
    }
    setStep('review');
  };

  const handleSubmit = async () => {
    if (!isSignedIn) {
      onRequireSignIn();
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const res = await authFetch('/api/donations', {
        method: 'POST',
        body: JSON.stringify({
          foodName: foodName.trim(),
          foodCategory,
          dietType,
          quantity: Math.round(Number(quantity)),
          unit,
          preparedAt: new Date(preparedAt).toISOString(),
          storageCondition: storageCondition.trim(),
          temperatureCelsius: temperatureCelsius.trim() ? Number(temperatureCelsius) : null,
          allergens: allergens.trim(),
          packagingAvailable,
          packagingNotes: packagingNotes.trim(),
          pickupAddress: pickupAddress.trim(),
          city,
          pickupWindowStart: new Date(pickupWindowStart).toISOString(),
          collectionDeadline: new Date(collectionDeadline).toISOString(),
          transportNeeded,
          isUrgentRescue,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not save donation.');
      setCreatedRecord(data.donation);
      setStep('done');
      onCreated(data.donation, data.matches || []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Submission error.');
      setStep('form');
    } finally {
      setSubmitting(false);
    }
  };

  if (step === 'done' && createdRecord) {
    return (
      <div className="max-w-2xl mx-auto bg-white border border-[#E2E8E3] rounded-2xl p-8 text-center">
        <CheckCircle2 className="w-11 h-11 text-[#16865B] mx-auto" />
        <h2 className="text-2xl font-bold text-[#123D2C] mt-4">Donation Logged Successfully</h2>
        <p className="text-sm text-[#55635A] mt-2">
          Reference ID: <span className="font-mono font-semibold text-[#123D2C]">{createdRecord.donationCode}</span>
        </p>
        <div className="mt-6 bg-[#F8FAF7] border border-[#E2E8E3] rounded-xl p-5 text-left text-sm space-y-2">
          <p><span className="text-[#55635A]">Item:</span> <strong className="text-[#123D2C]">{createdRecord.foodName}</strong></p>
          <p><span className="text-[#55635A]">Quantity:</span> <strong className="text-[#123D2C] tabular-nums">{createdRecord.quantity} {createdRecord.unit}</strong></p>
          <p><span className="text-[#55635A]">Safety screening:</span> <strong className={createdRecord.safetyStatus === 'flagged' ? 'text-[#B45309]' : 'text-[#16865B]'}>{humanizeLabel(createdRecord.safetyStatus)}</strong></p>
          <p className="text-xs text-[#55635A] pt-2 border-t border-[#E2E8E3]">{createdRecord.safetyNotes}</p>
        </div>
        <button
          type="button"
          onClick={() => {
            setFoodName('');
            setStep('form');
          }}
          className="mt-6 px-5 py-2.5 text-sm font-semibold text-white bg-[#123D2C] rounded-xl hover:bg-[#16865B] transition-colors"
        >
          Log Another Donation
        </button>
      </div>
    );
  }

  if (step === 'review') {
    return (
      <div className="max-w-2xl mx-auto bg-white border border-[#E2E8E3] rounded-2xl p-6 sm:p-8">
        <h2 className="text-xl font-bold text-[#123D2C]">Review & Confirm Donation</h2>
        <p className="text-sm text-[#55635A] mt-1">
          Verify every food safety detail before submitting to nearby NGOs.
        </p>

        <dl className="mt-6 grid sm:grid-cols-2 gap-4 text-sm bg-[#F8FAF7] border border-[#E2E8E3] rounded-xl p-5">
          <div>
            <dt className="text-xs text-[#55635A]">Food Name</dt>
            <dd className="font-semibold text-[#123D2C] mt-0.5">{foodName}</dd>
          </div>
          <div>
            <dt className="text-xs text-[#55635A]">Category & Diet</dt>
            <dd className="font-semibold text-[#123D2C] mt-0.5">{foodCategory} · {humanizeLabel(dietType)}</dd>
          </div>
          <div>
            <dt className="text-xs text-[#55635A]">Quantity</dt>
            <dd className="font-semibold text-[#123D2C] mt-0.5 tabular-nums">{quantity} {unit}</dd>
          </div>
          <div>
            <dt className="text-xs text-[#55635A]">Prepared At</dt>
            <dd className="font-semibold text-[#123D2C] mt-0.5 tabular-nums">{formatDateTimeIN(preparedAt)}</dd>
          </div>
          <div>
            <dt className="text-xs text-[#55635A]">Storage & Temp</dt>
            <dd className="font-semibold text-[#123D2C] mt-0.5">{storageCondition}{temperatureCelsius ? ` · ${temperatureCelsius}°C` : ''}</dd>
          </div>
          <div>
            <dt className="text-xs text-[#55635A]">Allergens</dt>
            <dd className="font-semibold text-[#123D2C] mt-0.5">{allergens || 'None declared'}</dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-xs text-[#55635A]">Pickup Address</dt>
            <dd className="font-semibold text-[#123D2C] mt-0.5">{pickupAddress}, {city}</dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-xs text-[#55635A]">Window</dt>
            <dd className="font-semibold text-[#123D2C] mt-0.5 tabular-nums">
              {formatDateTimeIN(pickupWindowStart)} — {formatDateTimeIN(collectionDeadline)}
            </dd>
          </div>
        </dl>

        <div className="mt-5 flex items-start gap-2.5 bg-[#FEF3E6] border border-[#F49A43]/30 rounded-xl p-3.5 text-xs text-[#7C4209]">
          <ShieldAlert className="w-4 h-4 text-[#F49A43] shrink-0 mt-0.5" />
          <span>
            Food Circle automatically runs configurable FSSAI-aligned checks and routes your submission for human receiving inspection before pickup dispatch.
          </span>
        </div>

        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={() => setStep('form')}
            className="px-4 py-2.5 text-sm font-medium text-[#202923] border border-[#E2E8E3] rounded-xl hover:bg-[#F8FAF7]"
          >
            Back to Edit
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={submitting}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#123D2C] rounded-xl hover:bg-[#16865B] transition-colors disabled:opacity-60"
          >
            {submitting ? 'Submitting...' : isSignedIn ? 'Confirm & Match NGOs' : 'Sign In & Submit'}
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={validateAndReview} className="max-w-4xl space-y-6">
      <div className="bg-white border border-[#E2E8E3] rounded-2xl p-6 space-y-6">
        <div>
          <h2 className="text-xl font-bold text-[#123D2C]">Create Surplus Food Donation</h2>
          <p className="text-sm text-[#55635A] mt-1">
            Provide accurate preparation, temperature, packaging, and pickup information for fast NGO matching.
          </p>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 rounded-xl p-3.5 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-[#123D2C] mb-1.5">Food Name *</label>
            <input
              type="text"
              required
              value={foodName}
              onChange={(e) => setFoodName(e.target.value)}
              placeholder="e.g., Vegetarian Dal Fry, Steamed Rice & Sabzi"
              className="w-full px-3.5 py-2.5 text-sm bg-[#F8FAF7] border border-[#DCE6DF] rounded-xl focus:outline-none focus:border-[#16865B]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#123D2C] mb-1.5">Category *</label>
            <select
              value={foodCategory}
              onChange={(e) => setFoodCategory(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-[#F8FAF7] border border-[#DCE6DF] rounded-xl focus:outline-none focus:border-[#16865B]"
            >
              <option>Cooked Meals</option>
              <option>Event Banquet</option>
              <option>Bakery</option>
              <option>Dairy & Sweets</option>
              <option>Fresh Produce</option>
              <option>Packaged Goods</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#123D2C] mb-1.5">Dietary Type *</label>
            <select
              value={dietType}
              onChange={(e) => setDietType(e.target.value as typeof dietType)}
              className="w-full px-3.5 py-2.5 text-sm bg-[#F8FAF7] border border-[#DCE6DF] rounded-xl focus:outline-none focus:border-[#16865B]"
            >
              <option value="veg">Vegetarian</option>
              <option value="non_veg">Non-Vegetarian</option>
              <option value="vegan">Vegan</option>
              <option value="jain">Jain Vegetarian</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#123D2C] mb-1.5">Quantity *</label>
            <input
              type="number"
              min={1}
              required
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-[#F8FAF7] border border-[#DCE6DF] rounded-xl tabular-nums focus:outline-none focus:border-[#16865B]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#123D2C] mb-1.5">Unit *</label>
            <select
              value={unit}
              onChange={(e) => setUnit(e.target.value as typeof unit)}
              className="w-full px-3.5 py-2.5 text-sm bg-[#F8FAF7] border border-[#DCE6DF] rounded-xl focus:outline-none focus:border-[#16865B]"
            >
              <option value="meals">Meals</option>
              <option value="kg">Kilograms (kg)</option>
              <option value="trays">Catering Trays</option>
              <option value="packs">Sealed Packs</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#123D2C] mb-1.5">Preparation Date & Time *</label>
            <input
              type="datetime-local"
              required
              value={preparedAt}
              onChange={(e) => setPreparedAt(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-[#F8FAF7] border border-[#DCE6DF] rounded-xl tabular-nums focus:outline-none focus:border-[#16865B]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#123D2C] mb-1.5">Storage Conditions *</label>
            <input
              type="text"
              required
              value={storageCondition}
              onChange={(e) => setStorageCondition(e.target.value)}
              placeholder="Hot-holding / Refrigerated / Ambient"
              className="w-full px-3.5 py-2.5 text-sm bg-[#F8FAF7] border border-[#DCE6DF] rounded-xl focus:outline-none focus:border-[#16865B]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#123D2C] mb-1.5">Temperature (°C)</label>
            <input
              type="number"
              step="0.5"
              value={temperatureCelsius}
              onChange={(e) => setTemperatureCelsius(e.target.value)}
              placeholder="e.g., 65 or 4"
              className="w-full px-3.5 py-2.5 text-sm bg-[#F8FAF7] border border-[#DCE6DF] rounded-xl tabular-nums focus:outline-none focus:border-[#16865B]"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-[#123D2C] mb-1.5">Allergen Information</label>
            <input
              type="text"
              value={allergens}
              onChange={(e) => setAllergens(e.target.value)}
              placeholder="Dairy, Nuts, Gluten, Soy, or None declared"
              className="w-full px-3.5 py-2.5 text-sm bg-[#F8FAF7] border border-[#DCE6DF] rounded-xl focus:outline-none focus:border-[#16865B]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#123D2C] mb-1.5">City *</label>
            <select
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-[#F8FAF7] border border-[#DCE6DF] rounded-xl focus:outline-none focus:border-[#16865B]"
            >
              {Object.keys(CITY_COORDS).map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-3">
            <label className="block text-xs font-semibold text-[#123D2C] mb-1.5">Pickup Address *</label>
            <input
              type="text"
              required
              value={pickupAddress}
              onChange={(e) => setPickupAddress(e.target.value)}
              placeholder="Building / Gate / Street / Landmark / Pincode"
              className="w-full px-3.5 py-2.5 text-sm bg-[#F8FAF7] border border-[#DCE6DF] rounded-xl focus:outline-none focus:border-[#16865B]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#123D2C] mb-1.5">Pickup Available From *</label>
            <input
              type="datetime-local"
              required
              value={pickupWindowStart}
              onChange={(e) => setPickupWindowStart(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-[#F8FAF7] border border-[#DCE6DF] rounded-xl tabular-nums focus:outline-none focus:border-[#16865B]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#123D2C] mb-1.5">Collection Deadline *</label>
            <input
              type="datetime-local"
              required
              value={collectionDeadline}
              onChange={(e) => setCollectionDeadline(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-[#F8FAF7] border border-[#DCE6DF] rounded-xl tabular-nums focus:outline-none focus:border-[#16865B]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#123D2C] mb-1.5">Packaging Notes</label>
            <input
              type="text"
              value={packagingNotes}
              onChange={(e) => setPackagingNotes(e.target.value)}
              placeholder="Steel drums / kraft boxes"
              className="w-full px-3.5 py-2.5 text-sm bg-[#F8FAF7] border border-[#DCE6DF] rounded-xl focus:outline-none focus:border-[#16865B]"
            />
          </div>
        </div>

        <div className="pt-4 border-t border-[#E2E8E3] flex flex-wrap gap-6 text-sm">
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={packagingAvailable}
              onChange={(e) => setPackagingAvailable(e.target.checked)}
              className="accent-[#16865B] w-4 h-4"
            />
            <span>Food-grade packaging available</span>
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={transportNeeded}
              onChange={(e) => setTransportNeeded(e.target.checked)}
              className="accent-[#16865B] w-4 h-4"
            />
            <span>Volunteer / NGO transport needed</span>
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={isUrgentRescue}
              onChange={(e) => setIsUrgentRescue(e.target.checked)}
              className="accent-[#F49A43] w-4 h-4"
            />
            <span className="font-medium text-[#B45309]">Mark as Urgent Event Rescue</span>
          </label>
        </div>

        <div className="pt-4 flex items-center justify-end gap-3">
          <button
            type="submit"
            className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-semibold text-white bg-[#123D2C] rounded-xl hover:bg-[#16865B] transition-colors"
          >
            Review Donation Details
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </form>
  );
}
