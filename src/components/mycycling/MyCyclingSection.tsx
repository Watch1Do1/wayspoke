import { MyCyclingTab } from '../../types/domain';
import { useApp } from '../../store/AppContext';
import { WeatherStrip } from '../common/WeatherStrip';
import { RideLogPanel } from './RideLogPanel';
import { RideJournalPanel } from './RideJournalPanel';
import { GaragePanel } from './GaragePanel';

const TABS: { id: MyCyclingTab; label: string }[] = [
  { id: 'log', label: 'Ride Log' },
  { id: 'journal', label: 'Ride Journal' },
  { id: 'garage', label: 'My Garage' },
];

const ROAD_PATH =
  'M 18 40 C 38 40, 46 58, 68 58 C 90 58, 98 22, 122 22 C 146 22, 154 58, 178 58 C 202 58, 210 22, 234 22 C 258 22, 266 58, 290 58 C 312 58, 322 36, 338 36';

const PIN_POINTS: { x: number; y: number; at: number }[] = [
  { x: 28, y: 40, at: 0.08 },
  { x: 122, y: 22, at: 0.36 },
  { x: 234, y: 22, at: 0.64 },
  { x: 312, y: 50, at: 0.9 },
];

function formatSeasonMiles(miles: number): string {
  return Number.isInteger(miles) ? String(miles) : miles.toFixed(1);
}

function formatSeasonHours(minutes: number): string {
  return (minutes / 60).toFixed(1);
}

function TeardropPin({
  x,
  y,
  reached,
}: {
  x: number;
  y: number;
  reached: boolean;
}) {
  const fill = reached ? '#E09F3E' : '#6A645B';
  const hole = reached ? '#222629' : '#2C3135';
  return (
    <g transform={`translate(${x} ${y})`}>
      <path
        d="M0 -11.2 C5.6 -11.2 8.4 -6.6 8.4 -2.4 C8.4 3.2 0 12.4 0 12.4 C0 12.4 -8.4 3.2 -8.4 -2.4 C-8.4 -6.6 -5.6 -11.2 0 -11.2 Z"
        fill={fill}
      />
      <circle cx="0" cy="-2.6" r="2.35" fill={hole} />
    </g>
  );
}

function SeasonRoad({
  totalMiles,
  totalRides,
}: {
  totalMiles: number;
  totalRides: number;
}) {
  const seasonScale = Math.max(100, Math.ceil(Math.max(totalMiles, 1) / 100) * 100);
  const progress = totalRides > 0 ? Math.min(1, totalMiles / seasonScale) : 0;

  return (
    <div className="rounded-2xl bg-[#1A1D1F] border border-[#34393D] px-3 py-3 sm:px-4 sm:py-3.5">
      <svg
        viewBox="0 0 360 78"
        className="w-full h-auto block"
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label={`Season road progress, ${formatSeasonMiles(totalMiles)} miles across ${totalRides} rides`}
      >
        <path
          d={ROAD_PATH}
          fill="none"
          stroke="#3A4045"
          strokeWidth="7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d={ROAD_PATH}
          fill="none"
          stroke="#E09F3E"
          strokeWidth="3.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          pathLength={100}
          strokeDasharray={`${Math.max(progress * 100, totalRides > 0 ? 8 : 0)} 100`}
        />
        {PIN_POINTS.map((pin) => (
          <TeardropPin
            key={`${pin.x}-${pin.y}`}
            x={pin.x}
            y={pin.y}
            reached={progress >= pin.at}
          />
        ))}
        <path
          d="M338 36 L352 36 M346 30 L353 36 L346 42"
          fill="none"
          stroke="#E09F3E"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}

export function MyCyclingSection() {
  const { nav, navigate, currentUserProfile, state } = useApp();

  const myActivities = state.rideActivities.filter((a) => a.ownerId === state.currentUserId);
  const totalRides = myActivities.length;
  const totalMiles = myActivities.reduce((sum, a) => sum + a.distanceMiles, 0);
  const totalMinutes = myActivities.reduce((sum, a) => sum + a.durationMinutes, 0);

  return (
    <div className="space-y-5">
      <section className="bg-[#222629] text-[#F6F3EC] rounded-2xl px-5 py-5 sm:px-7 sm:py-6 shadow-[0_10px_28px_rgba(34,38,41,0.18)]">
        <h1 className="font-display-editorial text-[2.15rem] sm:text-[2.6rem] leading-none text-[#F6F3EC]">
          My Cycling
        </h1>
        <div className="mt-3 h-px bg-[#3A4045]" />
        <p className="mt-3 text-[13px] font-medium tracking-wide text-[#E09F3E]">Season Road</p>
        <div className="mt-2.5">
          <SeasonRoad totalMiles={totalMiles} totalRides={totalRides} />
        </div>
        <p className="mt-3 text-center text-sm sm:text-[15px] text-[#F6F3EC] tabular-nums tracking-wide">
          {totalRides} {totalRides === 1 ? 'Ride' : 'Rides'}
          <span className="mx-1.5 text-[#E09F3E]" aria-hidden="true">
            ·
          </span>
          {formatSeasonMiles(totalMiles)} mi
          <span className="mx-1.5 text-[#E09F3E]" aria-hidden="true">
            ·
          </span>
          {formatSeasonHours(totalMinutes)} hrs
        </p>
      </section>

      <div
        className="inline-flex items-center p-1 bg-[#E9E3D8] rounded-xl"
        role="tablist"
        aria-label="My Cycling sections"
      >
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={nav.activeMyCyclingTab === t.id}
            onClick={() => navigate('my-cycling', { activeMyCyclingTab: t.id })}
            className={`min-h-[38px] px-4 py-1.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
              nav.activeMyCyclingTab === t.id
                ? 'bg-[#FDFBF7] text-[#222629] shadow-xs'
                : 'text-[#5C5852] hover:text-[#222629]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <WeatherStrip city={currentUserProfile.generalLocation} />

      {nav.activeMyCyclingTab === 'log' && <RideLogPanel />}

      {nav.activeMyCyclingTab === 'journal' && <RideJournalPanel />}

      {nav.activeMyCyclingTab === 'garage' && <GaragePanel />}
    </div>
  );
}
