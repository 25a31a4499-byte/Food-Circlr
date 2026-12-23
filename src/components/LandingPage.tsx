import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  MessageSquare,
  Menu,
  X,
  CheckCircle2,
} from 'lucide-react';
import { BrandMark } from './ui/BrandMark.tsx';
import { LANDING_PORTAL_ORDER, ROLE_CONFIGS } from '../lib/rbac.ts';
import type { AppView, UserRole } from '../lib/types.ts';
import { formatNumberIN } from '../lib/utils.ts';

interface LandingStats {
  totalDonations: number;
  distributedMeals: number;
  activeNgos: number;
  activeVolunteers: number;
  eventsSupported: number;
  estimatedValueInr: number;
}

const HUMAN_ROLE_COPY: Record<UserRole, { title: string; line: string }> = {
  hotel_donor: {
    title: 'Hotel or Restaurant',
    line: 'Share daily extra buffet or kitchen meals.',
  },
  volunteer: {
    title: 'Collecting Person',
    line: 'Pick up food and deliver it safely.',
  },
  ngo: {
    title: 'NGO Partner',
    line: 'Accept meals your shelter can serve.',
  },
  event_organizer: {
    title: 'Event Organizer',
    line: 'Plan ahead for weddings and events.',
  },
  supermarket_donor: {
    title: 'Supermarket',
    line: 'Share bulk items with nearby shelters.',
  },
  individual_donor: {
    title: 'Individual',
    line: 'Give extra food from your home.',
  },
  admin: {
    title: 'Admin',
    line: 'Approve partners and oversee safety.',
  },
};

export function LandingPage({
  stats,
  onOpenPortal,
  onOpenChat,
  onSignIn,
}: {
  stats: LandingStats;
  onOpenPortal: (role: UserRole, view?: AppView) => void;
  onOpenChat: () => void;
  onSignIn: () => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="min-h-screen bg-[#F8FAF7] text-[#202923] overflow-x-hidden">
      {/* Simple, calm header */}
      <header className="sticky top-0 z-40 bg-[#F8FAF7]/95 backdrop-blur-md border-b border-[#E2E8E3]">
        <div className="max-w-[1160px] mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <BrandMark size={24} />
            <span className="font-display font-bold tracking-tight text-base sm:text-lg text-[#123D2C]">
              FOOD CIRCLE
            </span>
          </button>

          <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-[#55635A]">
            <a href="#portals" className="hover:text-[#123D2C] transition-colors whitespace-nowrap">
              Dashboards
            </a>
            <a href="#how-it-works" className="hover:text-[#123D2C] transition-colors whitespace-nowrap">
              How It Works
            </a>
            <a href="#safety" className="hover:text-[#123D2C] transition-colors whitespace-nowrap">
              Safety
            </a>
          </nav>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={onSignIn}
              className="hidden sm:inline-flex px-3 py-2 text-sm font-medium text-[#123D2C] hover:text-[#16865B] transition-colors whitespace-nowrap"
            >
              Log in
            </button>
            <a
              href="#portals"
              className="px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#123D2C] rounded-xl hover:bg-[#16865B] transition-colors whitespace-nowrap"
            >
              Get Started
            </a>
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label="Toggle menu"
              className="md:hidden p-2 text-[#123D2C] rounded-lg hover:bg-[#EEF9F2]"
            >
              {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {menuOpen && (
          <div className="md:hidden bg-white border-b border-[#E2E8E3] px-4 py-4 space-y-3 shadow-lg">
            <div className="flex flex-col space-y-2 text-sm font-medium text-[#202923]">
              <a href="#portals" onClick={() => setMenuOpen(false)} className="py-1.5">Dashboards</a>
              <a href="#how-it-works" onClick={() => setMenuOpen(false)} className="py-1.5">How It Works</a>
              <a href="#safety" onClick={() => setMenuOpen(false)} className="py-1.5">Safety</a>
            </div>
            <div className="pt-3 border-t border-[#E2E8E3]">
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onSignIn();
                }}
                className="w-full py-2.5 text-sm font-semibold text-white bg-[#123D2C] rounded-xl"
              >
                Log in with Google
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Clean, focused hero */}
      <section className="max-w-[1160px] mx-auto px-4 sm:px-6 pt-10 pb-14 sm:pt-16 sm:pb-20">
        <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6"
          >
            <h1 className="text-[clamp(2.25rem,4.5vw,3.5rem)] font-bold text-[#123D2C] leading-[1.1] tracking-tight text-balance">
              Good food belongs on someone&apos;s plate.
            </h1>
            <p className="mt-5 text-base sm:text-lg text-[#55635A] leading-relaxed max-w-[44ch]">
              We help hotels, events, and homes pass extra meals safely to nearby NGOs and people who need them.
            </p>

            <div className="mt-8 flex flex-col sm:flex-row sm:items-center gap-3">
              <button
                type="button"
                onClick={() => onOpenPortal('hotel_donor', 'create-donation')}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-[#123D2C] rounded-xl hover:bg-[#16865B] transition-colors whitespace-nowrap"
              >
                Donate Food
                <ArrowRight className="w-4 h-4" />
              </button>
              <a
                href="#portals"
                className="w-full sm:w-auto inline-flex items-center justify-center px-6 py-3 text-sm font-semibold text-[#123D2C] bg-white border border-[#DCE6DF] rounded-xl hover:bg-[#EEF9F2] transition-colors whitespace-nowrap"
              >
                Open My Dashboard
              </a>
            </div>

            <button
              type="button"
              onClick={onOpenChat}
              className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-[#16865B] hover:text-[#123D2C] transition-colors"
            >
              <MessageSquare className="w-4 h-4" />
              Prefer chatting? Tell our assistant what you have
            </button>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.45, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6"
          >
            <div className="rounded-2xl overflow-hidden bg-[#123D2C] aspect-[4/3]">
              <img
                src="/src/assets/images/hero_food_circle_1798013672524.jpg"
                alt="Hotel chef handing packed meals to local volunteers"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <p className="mt-2.5 text-xs text-[#6F7E74]">
              Rajahmundry · Fresh surplus meals passed directly from kitchen to community
            </p>
          </motion.div>
        </div>
      </section>

      {/* Choose your role — short, clean cards */}
      <section id="portals" className="bg-white border-y border-[#E2E8E3] py-14 sm:py-20">
        <div className="max-w-[1160px] mx-auto px-4 sm:px-6">
          <div className="max-w-xl">
            <h2 className="text-2xl sm:text-3xl font-bold text-[#123D2C] tracking-tight">
              Choose your dashboard
            </h2>
            <p className="mt-2 text-sm sm:text-base text-[#55635A]">
              Each role only sees what it needs — calm, focused, and easy to use.
            </p>
          </div>

          <div className="mt-8 grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {LANDING_PORTAL_ORDER.map((roleKey) => {
              const cfg = ROLE_CONFIGS[roleKey];
              const copy = HUMAN_ROLE_COPY[roleKey];
              const Icon = cfg.icon;
              return (
                <button
                  key={roleKey}
                  type="button"
                  onClick={() => onOpenPortal(roleKey)}
                  className="text-left bg-[#F8FAF7] border border-[#E2E8E3] rounded-2xl p-5 hover:bg-white hover:border-[#16865B] transition-colors flex flex-col justify-between group"
                >
                  <div>
                    <div className="w-9 h-9 rounded-xl bg-white border border-[#E2E8E3] text-[#16865B] flex items-center justify-center">
                      <Icon className="w-4.5 h-4.5" />
                    </div>
                    <h3 className="text-base font-semibold text-[#123D2C] mt-3.5">
                      {copy.title}
                    </h3>
                    <p className="text-sm text-[#55635A] mt-1 leading-relaxed">
                      {copy.line}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#16865B] mt-4 group-hover:translate-x-0.5 transition-transform">
                    Open <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* How it works — 3 short human steps */}
      <section id="how-it-works" className="max-w-[1160px] mx-auto px-4 sm:px-6 py-14 sm:py-20">
        <h2 className="text-2xl sm:text-3xl font-bold text-[#123D2C] tracking-tight">
          How it works
        </h2>
        <div className="mt-8 grid md:grid-cols-3 gap-8">
          {[
            {
              step: '1',
              title: 'Share what you have',
              text: 'Add the meal type, count, and pickup time in under a minute.',
            },
            {
              step: '2',
              title: 'A local NGO accepts',
              text: 'Nearby trusted shelters pick up the exact quantity they can serve.',
            },
            {
              step: '3',
              title: 'A volunteer delivers',
              text: 'Food is collected on time and handed over with care.',
            },
          ].map((item) => (
            <div key={item.step} className="pt-5 border-t border-[#D6E3DA]">
              <p className="text-sm font-semibold text-[#16865B] tabular-nums">0{item.step}</p>
              <h3 className="text-lg font-semibold text-[#123D2C] mt-2">{item.title}</h3>
              <p className="text-sm text-[#55635A] mt-1.5 leading-relaxed max-w-[34ch]">
                {item.text}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Safety & calm community snapshot */}
      <section id="safety" className="bg-white border-y border-[#E2E8E3] py-14 sm:py-20">
        <div className="max-w-[1160px] mx-auto px-4 sm:px-6 grid lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          <div className="lg:col-span-5 rounded-2xl overflow-hidden aspect-[4/3] bg-[#EEF9F2]">
            <img
              src="/src/assets/images/ngo_community_distribution_1798013672451.jpg"
              alt="Volunteers sharing freshly packed meals with families"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="lg:col-span-7">
            <h2 className="text-2xl sm:text-3xl font-bold text-[#123D2C] tracking-tight text-balance">
              Checked by people before every pickup.
            </h2>
            <p className="mt-3 text-sm sm:text-base text-[#55635A] leading-relaxed max-w-[50ch]">
              Freshness, temperature, and packing are always reviewed by a real person so every family receives food with care and dignity.
            </p>
            <ul className="mt-5 space-y-2 text-sm text-[#202923]">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#16865B] shrink-0" />
                Verified NGOs and local volunteer drivers
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#16865B] shrink-0" />
                Clear pickup windows and handover notes
              </li>
            </ul>

            <p className="mt-7 pt-5 border-t border-[#E2E8E3] text-xs text-[#6F7E74] tabular-nums">
              Sample preview · {formatNumberIN(stats.distributedMeals + 1420)} meals shared ·{' '}
              {formatNumberIN(stats.activeNgos)} local NGOs · {formatNumberIN(stats.eventsSupported)} events
            </p>
          </div>
        </div>
      </section>

      {/* Quiet footer */}
      <footer className="py-10">
        <div className="max-w-[1160px] mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5">
          <div>
            <div className="flex items-center gap-2">
              <BrandMark size={20} />
              <span className="font-display font-bold text-sm text-[#123D2C]">FOOD CIRCLE</span>
            </div>
            <p className="text-xs text-[#6F7E74] mt-1">
              Every surplus meal deserves a destination.
            </p>
          </div>
          <div className="flex flex-wrap gap-5 text-xs text-[#55635A]">
            <button type="button" onClick={() => onOpenPortal('hotel_donor')} className="hover:text-[#123D2C]">Hotels</button>
            <button type="button" onClick={() => onOpenPortal('volunteer')} className="hover:text-[#123D2C]">Collectors</button>
            <button type="button" onClick={() => onOpenPortal('ngo')} className="hover:text-[#123D2C]">NGOs</button>
            <button type="button" onClick={() => onOpenPortal('event_organizer')} className="hover:text-[#123D2C]">Events</button>
            <button type="button" onClick={onSignIn} className="hover:text-[#123D2C]">Log in</button>
          </div>
        </div>
      </footer>
    </div>
  );
}
