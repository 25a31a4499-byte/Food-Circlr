import { useState } from 'react';
import { Calendar, Plus, AlertTriangle, CheckCircle2, MessageSquare } from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import type { EventPartnershipRecord, EventRecord, UserProfile } from '../lib/types.ts';
import { CITY_COORDS, humanizeLabel, isValidIndianPhone } from '../lib/utils.ts';
import { AiChatPanel } from './AiChatPanel.tsx';

export function EventsView({
  events,
  partnerships,
  ngos,
  isRescueMode = false,
  isSignedIn,
  onRequireSignIn,
  onRefresh,
  onToast,
}: {
  events: EventRecord[];
  partnerships: EventPartnershipRecord[];
  ngos: Array<Partial<UserProfile>>;
  isRescueMode?: boolean;
  isSignedIn: boolean;
  onRequireSignIn: () => void;
  onRefresh: () => void;
  onToast: (title: string, message?: string, tone?: 'success' | 'error' | 'info') => void;
}) {
  const [showForm, setShowForm] = useState(false);
  const [rescueEvent, setRescueEvent] = useState<EventRecord | null>(
    isRescueMode ? events[0] ?? null : null
  );
  const [useAiRescue, setUseAiRescue] = useState(false);

  // Registration form
  const [eventName, setEventName] = useState('');
  const [eventType, setEventType] = useState('Wedding Reception');
  const [organizerName, setOrganizerName] = useState('');
  const [eventDate, setEventDate] = useState('2026-12-28');
  const [city, setCity] = useState('Rajahmundry');
  const [venueAddress, setVenueAddress] = useState('');
  const [expectedGuests, setExpectedGuests] = useState('500');
  const [cateringCompany, setCateringCompany] = useState('');
  const [expectedMeals, setExpectedMeals] = useState('550');
  const [estimatedSurplus, setEstimatedSurplus] = useState('100');
  const [foodAvailabilityTime, setFoodAvailabilityTime] = useState('22:00 IST');
  const [packagingArrangements, setPackagingArrangements] = useState('Food-grade aluminium trays');
  const [contactPhone, setContactPhone] = useState('+91 98480 44120');
  const [submitting, setSubmitting] = useState(false);

  // Actual Surplus Confirmation form
  const [surplusFoodName, setSurplusFoodName] = useState('Banquet Veg Pulao & Curry Trays');
  const [actualQuantity, setActualQuantity] = useState('85');
  const [storageCondition, setStorageCondition] = useState('Hot-holding insulated catering boxes');
  const [tempC, setTempC] = useState('64');

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignedIn) {
      onRequireSignIn();
      return;
    }
    if (contactPhone && !isValidIndianPhone(contactPhone)) {
      onToast('Invalid mobile number', 'Use a valid 10-digit Indian mobile number (+91).', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const res = await authFetch('/api/events', {
        method: 'POST',
        body: JSON.stringify({
          eventName,
          eventType,
          organizerName,
          eventDate,
          city,
          venueAddress,
          expectedGuests: Number(expectedGuests),
          cateringCompany,
          expectedMeals: Number(expectedMeals),
          estimatedSurplus: Number(estimatedSurplus),
          foodAvailabilityTime,
          packagingArrangements,
          contactPhone,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      onToast('Event Registered', `${data.event.eventCode} added for advance NGO coordination.`, 'success');
      setShowForm(false);
      setEventName('');
      setVenueAddress('');
      onRefresh();
    } catch (err: unknown) {
      onToast('Registration Failed', err instanceof Error ? err.message : 'Check form values.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmActualSurplus = async (evt: EventRecord) => {
    if (!isSignedIn) {
      onRequireSignIn();
      return;
    }
    setSubmitting(true);
    try {
      const res = await authFetch(`/api/events/${evt.id}/confirm-surplus`, {
        method: 'POST',
        body: JSON.stringify({
          foodName: surplusFoodName,
          actualQuantity: Number(actualQuantity),
          unit: 'meals',
          dietType: 'veg',
          storageCondition,
          temperatureCelsius: tempC ? Number(tempC) : null,
          packagingAvailable: true,
          transportNeeded: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      onToast(
        'Event Rescue Triggered',
        `Donation ${data.donation.donationCode} created with ${data.donation.quantity} confirmed meals.`,
        'success'
      );
      setRescueEvent(null);
      onRefresh();
    } catch (err: unknown) {
      onToast('Rescue Failed', err instanceof Error ? err.message : 'Unable to confirm surplus.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePledge = async (eventId: number, ngoId: number) => {
    if (!isSignedIn) {
      onRequireSignIn();
      return;
    }
    try {
      const res = await authFetch(`/api/events/${eventId}/partnerships`, {
        method: 'POST',
        body: JSON.stringify({
          ngoId,
          pledgedCapacity: 80,
          notes: 'Standby capacity pledged for confirmed surplus.',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      onToast('NGO Capacity Pledged', 'Event updated to coordinating state.', 'success');
      onRefresh();
    } catch (err: unknown) {
      onToast('Pledge Error', err instanceof Error ? err.message : 'Try again.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-[#123D2C]">
            {isRescueMode ? 'Event Rescue Console' : 'Special Event Donation Management'}
          </h2>
          <p className="text-sm text-[#55635A] mt-1">
            Estimated surplus stays separate from confirmed donations. Only actual surplus creates a pickup request.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setUseAiRescue((v) => !v)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-[#123D2C] bg-white border border-[#DCE6DF] rounded-xl hover:bg-[#EEF9F2]"
          >
            <MessageSquare className="w-4 h-4 text-[#16865B]" />
            {useAiRescue ? 'Hide AI Coordinator' : 'Event Rescue Chatbot'}
          </button>
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-[#123D2C] rounded-xl hover:bg-[#16865B]"
          >
            <Plus className="w-4 h-4" />
            Register Event
          </button>
        </div>
      </div>

      {useAiRescue && (
        <AiChatPanel
          channel="event_rescue"
          eventId={rescueEvent?.id ?? events[0]?.id}
          eventTitle={rescueEvent?.eventName ?? events[0]?.eventName}
          isSignedIn={isSignedIn}
          onRequireSignIn={onRequireSignIn}
          onDonationConfirmed={() => {
            onToast('Event Rescue Donation Logged', 'Nearby NGOs notified for pickup.', 'success');
            onRefresh();
          }}
        />
      )}

      {showForm && (
        <form onSubmit={handleRegister} className="bg-white border border-[#E2E8E3] rounded-2xl p-6 space-y-4">
          <h3 className="text-base font-semibold text-[#123D2C]">Register Upcoming Event</h3>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <input
              required
              value={eventName}
              onChange={(e) => setEventName(e.target.value)}
              placeholder="Event Name *"
              className="px-3.5 py-2.5 text-sm bg-[#F8FAF7] border border-[#DCE6DF] rounded-xl"
            />
            <select
              value={eventType}
              onChange={(e) => setEventType(e.target.value)}
              className="px-3.5 py-2.5 text-sm bg-[#F8FAF7] border border-[#DCE6DF] rounded-xl"
            >
              <option>Wedding Reception</option>
              <option>Wedding Feast</option>
              <option>Birthday Celebration</option>
              <option>College Festival</option>
              <option>Corporate Conference</option>
              <option>Religious Gathering</option>
              <option>Community Function</option>
            </select>
            <input
              required
              value={organizerName}
              onChange={(e) => setOrganizerName(e.target.value)}
              placeholder="Organizer Name *"
              className="px-3.5 py-2.5 text-sm bg-[#F8FAF7] border border-[#DCE6DF] rounded-xl"
            />
            <input
              type="date"
              required
              value={eventDate}
              onChange={(e) => setEventDate(e.target.value)}
              className="px-3.5 py-2.5 text-sm bg-[#F8FAF7] border border-[#DCE6DF] rounded-xl"
            />
            <select
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="px-3.5 py-2.5 text-sm bg-[#F8FAF7] border border-[#DCE6DF] rounded-xl"
            >
              {Object.keys(CITY_COORDS).map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <input
              required
              value={contactPhone}
              onChange={(e) => setContactPhone(e.target.value)}
              placeholder="+91 98480 44120"
              className="px-3.5 py-2.5 text-sm bg-[#F8FAF7] border border-[#DCE6DF] rounded-xl"
            />
            <input
              required
              value={venueAddress}
              onChange={(e) => setVenueAddress(e.target.value)}
              placeholder="Full Venue Address *"
              className="sm:col-span-2 px-3.5 py-2.5 text-sm bg-[#F8FAF7] border border-[#DCE6DF] rounded-xl"
            />
            <input
              value={cateringCompany}
              onChange={(e) => setCateringCompany(e.target.value)}
              placeholder="Catering Company"
              className="px-3.5 py-2.5 text-sm bg-[#F8FAF7] border border-[#DCE6DF] rounded-xl"
            />
            <div>
              <label className="block text-[11px] text-[#55635A] mb-1">Expected Guests</label>
              <input
                type="number"
                required
                value={expectedGuests}
                onChange={(e) => setExpectedGuests(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-[#F8FAF7] border border-[#DCE6DF] rounded-xl tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#55635A] mb-1">Expected Meals</label>
              <input
                type="number"
                required
                value={expectedMeals}
                onChange={(e) => setExpectedMeals(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-[#F8FAF7] border border-[#DCE6DF] rounded-xl tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#55635A] mb-1">Estimated Surplus (not confirmed)</label>
              <input
                type="number"
                required
                value={estimatedSurplus}
                onChange={(e) => setEstimatedSurplus(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-[#F8FAF7] border border-[#DCE6DF] rounded-xl tabular-nums"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 text-sm font-medium border border-[#E2E8E3] rounded-xl"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 text-sm font-semibold text-white bg-[#123D2C] rounded-xl hover:bg-[#16865B]"
            >
              {submitting ? 'Saving...' : 'Save Event'}
            </button>
          </div>
        </form>
      )}

      {/* Event Cards */}
      <div className="grid lg:grid-cols-2 gap-6">
        {events.map((evt) => {
          const linked = partnerships.filter((p) => p.eventId === evt.id);
          return (
            <div key={evt.id} className="bg-white border border-[#E2E8E3] rounded-2xl p-6 flex flex-col justify-between gap-5">
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs text-[#55635A] font-mono">
                      {evt.eventCode} · {evt.eventType} · {evt.eventDate}
                    </p>
                    <h3 className="text-lg font-bold text-[#123D2C] mt-1">{evt.eventName}</h3>
                  </div>
                  <span
                    className={`text-xs font-semibold whitespace-nowrap shrink-0 ${
                      evt.status === 'rescue_triggered' ? 'text-[#B45309]' : 'text-[#16865B]'
                    }`}
                  >
                    {humanizeLabel(evt.status)}
                  </span>
                </div>

                <p className="text-sm text-[#55635A] mt-2">
                  {evt.venueAddress}, {evt.city}
                </p>

                <div className="mt-4 pt-4 border-t border-[#E2E8E3] grid grid-cols-3 gap-4 text-xs">
                  <div>
                    <p className="text-[#55635A]">Expected Guests</p>
                    <p className="text-base font-bold text-[#123D2C] mt-0.5 tabular-nums">{evt.expectedGuests}</p>
                  </div>
                  <div>
                    <p className="text-[#55635A]">Est. Surplus</p>
                    <p className="text-base font-bold text-[#55635A] mt-0.5 tabular-nums">~{evt.estimatedSurplus}</p>
                  </div>
                  <div>
                    <p className="text-[#55635A]">Confirmed Actual</p>
                    <p className="text-base font-bold text-[#16865B] mt-0.5 tabular-nums">{evt.actualSurplusConfirmed}</p>
                  </div>
                </div>

                {linked.length > 0 && (
                  <div className="mt-4 pt-4 border-t border-[#E2E8E3]">
                    <p className="text-xs font-semibold text-[#123D2C] mb-2">Coordinated NGO Partners</p>
                    <div className="space-y-1.5">
                      {linked.map((p) => (
                        <div key={p.id} className="flex items-center justify-between text-xs">
                          <span className="text-[#202923] font-medium">{p.ngoName}</span>
                          <span className="text-[#55635A] tabular-nums">
                            {p.pledgedCapacity} meals · {humanizeLabel(p.status)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="pt-4 border-t border-[#E2E8E3] flex flex-wrap items-center justify-between gap-2.5">
                {ngos[0]?.id && (
                  <button
                    type="button"
                    onClick={() => handlePledge(evt.id, ngos[0].id!)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#123D2C] bg-[#EEF9F2] rounded-lg hover:bg-[#DDF4E7]"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#16865B]" />
                    Pledge Standby NGO
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setRescueEvent(evt)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#F49A43] rounded-lg hover:bg-[#dc832c] transition-colors"
                >
                  <AlertTriangle className="w-3.5 h-3.5" />
                  Confirm Actual Surplus (Rescue)
                </button>
              </div>
            </div>
          );
        })}

        {events.length === 0 && (
          <div className="lg:col-span-2 bg-white border border-[#E2E8E3] rounded-2xl p-12 text-center">
            <Calendar className="w-8 h-8 text-[#16865B] mx-auto" />
            <p className="text-sm font-semibold text-[#123D2C] mt-3">No events registered yet</p>
            <p className="text-xs text-[#55635A] mt-1">Register an upcoming wedding, festival, or conference to pre-coordinate NGOs.</p>
          </div>
        )}
      </div>

      {/* Confirm Actual Surplus Modal */}
      {rescueEvent && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-[#0D2B1F]/45 backdrop-blur-[2px]">
          <div className="bg-white border border-[#E2E8E3] rounded-2xl shadow-[0_24px_60px_rgba(18,61,44,0.2)] max-w-md w-full p-6 space-y-4">
            <div>
              <p className="text-xs font-semibold text-[#B45309]">Event Rescue · Actual Surplus</p>
              <h3 className="text-lg font-bold text-[#123D2C] mt-0.5">{rescueEvent.eventName}</h3>
              <p className="text-xs text-[#55635A] mt-1">
                Confirm real food left after service. This creates a live Donation Record for NGO matching.
              </p>
            </div>
            <div className="space-y-3">
              <input
                value={surplusFoodName}
                onChange={(e) => setSurplusFoodName(e.target.value)}
                placeholder="Actual food items"
                className="w-full px-3.5 py-2.5 text-sm bg-[#F8FAF7] border border-[#DCE6DF] rounded-xl"
              />
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-[#55635A] mb-1">Confirmed Qty (meals)</label>
                  <input
                    type="number"
                    min={1}
                    value={actualQuantity}
                    onChange={(e) => setActualQuantity(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm bg-[#F8FAF7] border border-[#DCE6DF] rounded-xl tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#55635A] mb-1">Current Temp (°C)</label>
                  <input
                    type="number"
                    value={tempC}
                    onChange={(e) => setTempC(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm bg-[#F8FAF7] border border-[#DCE6DF] rounded-xl tabular-nums"
                  />
                </div>
              </div>
              <input
                value={storageCondition}
                onChange={(e) => setStorageCondition(e.target.value)}
                placeholder="Storage condition"
                className="w-full px-3.5 py-2.5 text-sm bg-[#F8FAF7] border border-[#DCE6DF] rounded-xl"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRescueEvent(null)}
                className="px-4 py-2 text-sm border border-[#E2E8E3] rounded-xl"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleConfirmActualSurplus(rescueEvent)}
                className="px-5 py-2 text-sm font-semibold text-white bg-[#123D2C] rounded-xl hover:bg-[#16865B]"
              >
                {submitting ? 'Triggering...' : 'Create Urgent Donation'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
