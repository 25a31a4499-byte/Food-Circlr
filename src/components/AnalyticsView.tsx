import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { formatINR, formatNumberIN } from '../lib/utils.ts';

interface AnalyticsPayload {
  totalDonations: number;
  activeDonations: number;
  completedDonations: number;
  pendingSafetyReview: number;
  totalQuantity: number;
  distributedMeals: number;
  eventsSupported: number;
  activeHotels: number;
  activeNgos: number;
  activeVolunteers: number;
  estimatedValueInr: number;
  successRate: number;
  categoryBreakdown: Array<{ name: string; value: number }>;
  monthlyTrend: Array<{ month: string; meals: number; rescued: number }>;
}

export function AnalyticsView({
  analytics,
  hasDemoData,
}: {
  analytics: AnalyticsPayload;
  hasDemoData: boolean;
}) {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-[#123D2C]">Impact Analytics</h2>
          <p className="text-sm text-[#55635A] mt-1">
            Impact summary{hasDemoData ? ' · Includes sample preview records' : ''}.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Food Logged', value: `${formatNumberIN(analytics.totalQuantity)} units` },
          { label: 'Estimated Value Saved', value: formatINR(analytics.estimatedValueInr) },
          { label: 'Completion Rate', value: `${analytics.successRate}%` },
          { label: 'Active Partners', value: `${analytics.activeHotels + analytics.activeNgos} orgs` },
        ].map((kpi) => (
          <div key={kpi.label} className="bg-white border border-[#E2E8E3] rounded-2xl p-5">
            <p className="text-xs text-[#55635A]">{kpi.label}</p>
            <p className="text-2xl font-bold text-[#123D2C] mt-1.5 tabular-nums">{kpi.value}</p>
          </div>
        ))}
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-[#E2E8E3] rounded-2xl p-6">
          <div className="mb-4">
            <h3 className="text-base font-semibold text-[#123D2C]">Monthly Donation & Event Rescue Trend</h3>
            <p className="text-xs text-[#55635A] mt-0.5">Meals coordinated across Andhra Pradesh & Telangana (Demo trend)</p>
          </div>
          <div className="h-[290px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={analytics.monthlyTrend}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8E3" />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#55635A' }} />
                <YAxis tick={{ fontSize: 12, fill: '#55635A' }} />
                <Tooltip />
                <Area
                  type="monotone"
                  dataKey="meals"
                  name="Total Meals"
                  stroke="#123D2C"
                  fill="#DDF4E7"
                  strokeWidth={2}
                />
                <Area
                  type="monotone"
                  dataKey="rescued"
                  name="Event Rescued"
                  stroke="#F49A43"
                  fill="#FEF3E6"
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-[#E2E8E3] rounded-2xl p-6">
          <div className="mb-4">
            <h3 className="text-base font-semibold text-[#123D2C]">Food Category Breakdown</h3>
            <p className="text-xs text-[#55635A] mt-0.5">Meals shared across each food category</p>
          </div>
          <div className="h-[290px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.categoryBreakdown} layout="vertical" margin={{ left: 24 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8E3" />
                <XAxis type="number" tick={{ fontSize: 12, fill: '#55635A' }} />
                <YAxis type="category" dataKey="name" width={100} tick={{ fontSize: 11, fill: '#55635A' }} />
                <Tooltip />
                <Bar dataKey="value" name="Quantity" fill="#16865B" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
