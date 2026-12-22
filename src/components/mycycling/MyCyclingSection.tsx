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

export function MyCyclingSection() {
  const { nav, navigate, currentUserProfile } = useApp();

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#222629] tracking-tight">
            My Cycling
          </h1>
          <p className="text-sm text-[#5C5852] mt-1">
            Your private ride log, experience journals, and digital bicycle garage.
          </p>
        </div>

        <div
          className="inline-flex items-center p-1 bg-[#E9E3D8] rounded-xl self-start sm:self-auto"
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
      </div>

      <WeatherStrip city={currentUserProfile.generalLocation} />

      {nav.activeMyCyclingTab === 'log' && <RideLogPanel />}

      {nav.activeMyCyclingTab === 'journal' && <RideJournalPanel />}

      {nav.activeMyCyclingTab === 'garage' && <GaragePanel />}
    </div>
  );
}
