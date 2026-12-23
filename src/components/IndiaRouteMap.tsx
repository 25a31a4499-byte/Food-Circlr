import { ExternalLink, MapPin } from 'lucide-react';
import { safeExternalUrl } from '../lib/utils.ts';

export interface MapMarker {
  id: string;
  label: string;
  sublabel: string;
  lat: number;
  lng: number;
  kind: 'donor' | 'ngo' | 'event';
  distanceKm?: number;
}

export function IndiaRouteMap({
  markers,
  selectedId,
  onSelect,
  title = 'Scheduled Coordination Map',
  routeFrom,
  routeTo,
}: {
  markers: MapMarker[];
  selectedId?: string | null;
  onSelect?: (id: string) => void;
  title?: string;
  routeFrom?: { lat: number; lng: number; address: string };
  routeTo?: { lat: number; lng: number; address: string };
}) {
  const valid = markers.filter(
    (m) => Number.isFinite(m.lat) && Number.isFinite(m.lng)
  );

  // Compute bounded SVG projection with generous padding
  const lats = valid.map((m) => m.lat);
  const lngs = valid.map((m) => m.lng);
  const minLat = lats.length ? Math.min(...lats) - 0.018 : 16.95;
  const maxLat = lats.length ? Math.max(...lats) + 0.018 : 17.05;
  const minLng = lngs.length ? Math.min(...lngs) - 0.025 : 81.74;
  const maxLng = lngs.length ? Math.max(...lngs) + 0.025 : 81.85;

  const latSpan = Math.max(0.03, maxLat - minLat);
  const lngSpan = Math.max(0.04, maxLng - minLng);

  const project = (lat: number, lng: number) => ({
    x: 60 + ((lng - minLng) / lngSpan) * 520,
    y: 260 - ((lat - minLat) / latSpan) * 210,
  });

  const donorMarker = valid.find((m) => m.kind === 'donor' || m.kind === 'event');
  const routeFromPt = routeFrom ? project(routeFrom.lat, routeFrom.lng) : donorMarker ? project(donorMarker.lat, donorMarker.lng) : null;
  const routeToPt = routeTo ? project(routeTo.lat, routeTo.lng) : null;

  const mapsDirUrl =
    routeFrom && routeTo
      ? `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(routeFrom.address)}&destination=${encodeURIComponent(routeTo.address)}`
      : valid[0]
        ? `https://www.google.com/maps/search/?api=1&query=${valid[0].lat},${valid[0].lng}`
        : null;

  return (
    <div className="bg-white border border-[#E2E8E3] rounded-2xl overflow-hidden flex flex-col">
      <div className="px-4 sm:px-5 py-3.5 border-b border-[#E2E8E3] flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-2.5">
        <div className="min-w-0">
          <h4 className="text-sm font-semibold text-[#123D2C]">{title}</h4>
          <p className="text-xs text-[#55635A] mt-0.5">
            Coordinate-based scheduled route preview · Not live GPS telemetry
          </p>
        </div>
        {mapsDirUrl && (
          <a
            href={safeExternalUrl(mapsDirUrl)}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full sm:w-auto min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#123D2C] bg-[#EEF9F2] rounded-lg hover:bg-[#DDF4E7] transition-colors whitespace-nowrap shrink-0"
          >
            Open Navigation
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        )}
      </div>

      <div className="relative bg-[#F1F6F3] w-full aspect-[4/3] sm:aspect-[16/9] min-h-[210px] sm:min-h-[260px]">
        <svg viewBox="0 0 640 310" className="w-full h-full block" role="img" aria-label={title}>
          {/* Subtle geographic grid */}
          <defs>
            <pattern id="fc-grid" width="40" height="40" patternUnits="userSpaceOnUse">
              <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#DCE6DF" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width="640" height="310" fill="#F1F6F3" />
          <rect width="640" height="310" fill="url(#fc-grid)" />

          {/* Stylized arterial roads & river curve */}
          <path
            d="M 0 185 Q 170 155 320 190 T 640 165"
            fill="none"
            stroke="#D6E6DC"
            strokeWidth="16"
            strokeLinecap="round"
          />
          <path
            d="M 80 0 Q 210 140 290 310"
            fill="none"
            stroke="#E3ECE6"
            strokeWidth="8"
          />
          <path
            d="M 520 0 Q 430 160 390 310"
            fill="none"
            stroke="#E3ECE6"
            strokeWidth="6"
          />

          {/* Connector lines from donor to NGOs */}
          {donorMarker &&
            valid
              .filter((m) => m.id !== donorMarker.id && m.kind === 'ngo')
              .map((m) => {
                const a = project(donorMarker.lat, donorMarker.lng);
                const b = project(m.lat, m.lng);
                const active = selectedId === m.id;
                return (
                  <line
                    key={`line-${m.id}`}
                    x1={a.x}
                    y1={a.y}
                    x2={b.x}
                    y2={b.y}
                    stroke={active ? '#16865B' : '#9AB7A6'}
                    strokeWidth={active ? 2.5 : 1.5}
                    strokeDasharray="6 5"
                  />
                );
              })}

          {/* Primary scheduled route highlight */}
          {routeFromPt && routeToPt && (
            <line
              x1={routeFromPt.x}
              y1={routeFromPt.y}
              x2={routeToPt.x}
              y2={routeToPt.y}
              stroke="#123D2C"
              strokeWidth="3"
              strokeDasharray="8 6"
            />
          )}

          {/* Markers */}
          {valid.map((m) => {
            const pt = project(m.lat, m.lng);
            const isSelected = selectedId === m.id;
            const labelWidth = Math.min(180, Math.max(96, m.label.length * 6.8 + 16));
            const labelOffsetX = pt.x + 12 + labelWidth > 630 ? -(labelWidth + 12) : 12;
            const labelOffsetY = pt.y - 10 < 8 ? 14 : -12;
            const fill =
              m.kind === 'donor'
                ? '#123D2C'
                : m.kind === 'event'
                  ? '#F49A43'
                  : '#16865B';
            return (
              <g
                key={m.id}
                transform={`translate(${pt.x}, ${pt.y})`}
                onClick={() => onSelect?.(m.id)}
                className={onSelect ? 'cursor-pointer' : ''}
              >
                {isSelected && (
                  <circle r="17" fill={fill} fillOpacity="0.18" />
                )}
                <circle r={isSelected ? 10 : 8} fill={fill} stroke="#FFFFFF" strokeWidth="2.5" />
                <g transform={`translate(${labelOffsetX}, ${labelOffsetY})`}>
                  <rect
                    x="0"
                    y="0"
                    width={labelWidth}
                    height="24"
                    rx="6"
                    fill="#FFFFFF"
                    stroke={isSelected ? fill : '#DCE6DF'}
                    strokeWidth={isSelected ? '1.5' : '1'}
                  />
                  <text
                    x="8"
                    y="15.5"
                    fontSize="10.5"
                    fontWeight="600"
                    fill="#123D2C"
                    fontFamily="DM Sans, sans-serif"
                  >
                    {m.label.length > 22 ? `${m.label.slice(0, 21)}…` : m.label}
                  </text>
                </g>
              </g>
            );
          })}
        </svg>

        {valid.length === 0 && (
          <div className="absolute inset-0 flex items-center justify-center text-sm text-[#55635A]">
            <MapPin className="w-4 h-4 mr-1.5" />
            No coordinate pins available for this filter.
          </div>
        )}
      </div>

      <div className="px-4 sm:px-5 py-3 bg-[#F8FAF7] border-t border-[#E2E8E3] flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#55635A]">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#123D2C]" /> Donor Pickup
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#16865B]" /> Verified NGO
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#F49A43]" /> Event Venue
        </span>
        <span className="w-full sm:w-auto sm:ml-auto font-mono tabular-nums">
          Dashed line = scheduled path
        </span>
      </div>
    </div>
  );
}
