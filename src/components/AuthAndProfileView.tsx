import { useState, useEffect } from 'react';
import { LogOut, ShieldCheck } from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import type { UserProfile, UserRole } from '../lib/types.ts';
import { CITY_COORDS, humanizeLabel, isValidIndianPhone } from '../lib/utils.ts';

export function AuthAndProfileView({
  user,
  onSignIn,
  onSignOut,
  onUpdated,
  onToast,
}: {
  user: UserProfile | null;
  onSignIn: () => void;
  onSignOut: () => void;
  onUpdated: (user: UserProfile) => void;
  onToast: (title: string, message?: string, tone?: 'success' | 'error' | 'info') => void;
}) {
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [organizationName, setOrganizationName] = useState(user?.organizationName || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [role, setRole] = useState<UserRole>(user?.role || 'hotel_donor');
  const [city, setCity] = useState(user?.city || 'Rajahmundry');
  const [address, setAddress] = useState(user?.address || '');
  const [fssaiLicense, setFssaiLicense] = useState(user?.fssaiLicense || '');
  const [darpanId, setDarpanId] = useState(user?.darpanId || '');
  const [receivingCapacity, setReceivingCapacity] = useState(String(user?.receivingCapacity || 150));
  const [vehicleAvailable, setVehicleAvailable] = useState(Boolean(user?.vehicleAvailable));
  const [vehicleType, setVehicleType] = useState(user?.vehicleType || '');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!user) return;
    setFullName(user.fullName || '');
    setOrganizationName(user.organizationName || '');
    setPhone(user.phone || '');
    setRole(user.role);
    setCity(user.city || 'Rajahmundry');
    setAddress(user.address || '');
    setFssaiLicense(user.fssaiLicense || '');
    setDarpanId(user.darpanId || '');
    setReceivingCapacity(String(user.receivingCapacity || 150));
    setVehicleAvailable(Boolean(user.vehicleAvailable));
    setVehicleType(user.vehicleType || '');
  }, [user]);

  if (!user) {
    return (
      <div className="max-w-md mx-auto bg-white border border-[#E2E8E3] rounded-2xl p-8 text-center">
        <h2 className="text-2xl font-bold text-[#123D2C]">Sign in to Food Circle</h2>
        <p className="text-sm text-[#55635A] mt-2 leading-relaxed">
          Authenticate securely with Google to log surplus food donations, register events, pledge NGO capacity, and claim volunteer pickups.
        </p>
        <button
          type="button"
          onClick={onSignIn}
          className="mt-6 w-full py-3 text-sm font-semibold text-white bg-[#123D2C] rounded-xl hover:bg-[#16865B] transition-colors"
        >
          Continue with Google
        </button>
      </div>
    );
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (phone && !isValidIndianPhone(phone)) {
      onToast('Invalid Indian mobile number', 'Enter a 10-digit number starting with 6–9.', 'error');
      return;
    }
    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        fullName,
        organizationName,
        phone,
        city,
        address,
        fssaiLicense,
        darpanId,
        receivingCapacity: Number(receivingCapacity) || 0,
        availableCapacity: Number(receivingCapacity) || 0,
        vehicleAvailable,
        vehicleType,
      };
      if (user.role !== 'admin') {
        payload.role = role;
      }
      const res = await authFetch('/api/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      onUpdated(data.user);
      onToast('Profile Saved', 'Your profile changes have been saved.', 'success');
    } catch (err: unknown) {
      onToast('Save Error', err instanceof Error ? err.message : 'Unable to save.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="max-w-3xl bg-white border border-[#E2E8E3] rounded-2xl p-6 sm:p-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-[#E2E8E3]">
        <div>
          <h2 className="text-xl font-bold text-[#123D2C]">Account Profile & Role</h2>
          <p className="text-xs text-[#55635A] mt-1 inline-flex items-center gap-1.5">
            {user.email} ·
            <ShieldCheck className="w-3.5 h-3.5 text-[#16865B]" />
            {humanizeLabel(user.verificationStatus)}
          </p>
        </div>
        <button
          type="button"
          onClick={onSignOut}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-red-700 border border-red-200 rounded-lg hover:bg-red-50"
        >
          <LogOut className="w-3.5 h-3.5" /> Sign out
        </button>
      </div>

      <div className="grid sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold text-[#123D2C] mb-1.5">Full Name</label>
          <input
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="w-full px-3.5 py-2.5 text-sm bg-[#F8FAF7] border border-[#DCE6DF] rounded-xl"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#123D2C] mb-1.5">Organization Name</label>
          <input
            value={organizationName}
            onChange={(e) => setOrganizationName(e.target.value)}
            placeholder="Hotel, Catering Co., NGO, etc."
            className="w-full px-3.5 py-2.5 text-sm bg-[#F8FAF7] border border-[#DCE6DF] rounded-xl"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#123D2C] mb-1.5">Indian Mobile Number</label>
          <input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+91 98480 12345"
            className="w-full px-3.5 py-2.5 text-sm bg-[#F8FAF7] border border-[#DCE6DF] rounded-xl"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#123D2C] mb-1.5">City</label>
          <select
            value={city}
            onChange={(e) => setCity(e.target.value)}
            className="w-full px-3.5 py-2.5 text-sm bg-[#F8FAF7] border border-[#DCE6DF] rounded-xl"
          >
            {Object.keys(CITY_COORDS).map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>

        {user.role !== 'admin' && (
          <div>
            <label className="block text-xs font-semibold text-[#123D2C] mb-1.5">Account Role</label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as UserRole)}
              className="w-full px-3.5 py-2.5 text-sm bg-[#F8FAF7] border border-[#DCE6DF] rounded-xl"
            >
              <option value="hotel_donor">Hotel / Restaurant Donor</option>
              <option value="event_organizer">Event Organizer</option>
              <option value="supermarket_donor">Supermarket / Business Donor</option>
              <option value="individual_donor">Individual Donor</option>
              <option value="ngo">NGO Partner</option>
              <option value="volunteer">Volunteer</option>
            </select>
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold text-[#123D2C] mb-1.5">FSSAI License / NGO Darpan ID</label>
          <input
            value={role === 'ngo' ? darpanId : fssaiLicense}
            onChange={(e) =>
              role === 'ngo' ? setDarpanId(e.target.value) : setFssaiLicense(e.target.value)
            }
            placeholder={role === 'ngo' ? 'AP/2022/0311044' : '10124003000412'}
            className="w-full px-3.5 py-2.5 text-sm bg-[#F8FAF7] border border-[#DCE6DF] rounded-xl font-mono"
          />
        </div>

        <div className="sm:col-span-2">
          <label className="block text-xs font-semibold text-[#123D2C] mb-1.5">Street Address & Pincode</label>
          <input
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            className="w-full px-3.5 py-2.5 text-sm bg-[#F8FAF7] border border-[#DCE6DF] rounded-xl"
          />
        </div>

        {role === 'ngo' && (
          <div>
            <label className="block text-xs font-semibold text-[#123D2C] mb-1.5">Daily Receiving Capacity (meals)</label>
            <input
              type="number"
              value={receivingCapacity}
              onChange={(e) => setReceivingCapacity(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-[#F8FAF7] border border-[#DCE6DF] rounded-xl tabular-nums"
            />
          </div>
        )}

        <div className="flex items-center gap-3 pt-5">
          <label className="inline-flex items-center gap-2 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={vehicleAvailable}
              onChange={(e) => setVehicleAvailable(e.target.checked)}
              className="accent-[#16865B] w-4 h-4"
            />
            <span>Vehicle available for pickups</span>
          </label>
        </div>

        {vehicleAvailable && (
          <div>
            <label className="block text-xs font-semibold text-[#123D2C] mb-1.5">Vehicle Type</label>
            <input
              value={vehicleType}
              onChange={(e) => setVehicleType(e.target.value)}
              placeholder="e.g., Tata Ace EV"
              className="w-full px-3.5 py-2.5 text-sm bg-[#F8FAF7] border border-[#DCE6DF] rounded-xl"
            />
          </div>
        )}
      </div>

      <div className="pt-4 border-t border-[#E2E8E3] flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="px-6 py-2.5 text-sm font-semibold text-white bg-[#123D2C] rounded-xl hover:bg-[#16865B] disabled:opacity-50"
        >
          {saving ? 'Saving...' : 'Save Profile Changes'}
        </button>
      </div>
    </form>
  );
}
