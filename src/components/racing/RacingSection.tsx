import { useCallback, useEffect, useMemo, useState } from 'react';
import { ExternalLink, MessageSquare, RefreshCw, Trophy } from 'lucide-react';
import { upcomingMajorRaces } from '../../data/raceCalendar';
import {
  disciplineLabel,
  fetchRacingFeed,
  racingDiscussDraft,
  RacingDiscipline,
  RacingFeed,
  RacingKind,
} from '../../services/racing';
import { useApp } from '../../store/AppContext';
import { formatRelativeTime } from '../../utils/format';
import { SafeImage } from '../ui/Primitives';

type KindFilter = 'all' | RacingKind;
type DisciplineFilter = 'all' | Exclude<RacingDiscipline, 'general'>;

const KIND_FILTERS: { id: KindFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'results', label: 'Results' },
  { id: 'news', label: 'News' },
];

const DISCIPLINE_FILTERS: { id: DisciplineFilter; label: string }[] = [
  { id: 'all', label: 'All bikes' },
  { id: 'road', label: 'Road' },
  { id: 'gravel', label: 'Gravel' },
  { id: 'cx', label: 'CX' },
  { id: 'mtb', label: 'MTB' },
];

function FilterPill({
  active,
  label,
  onClick,
}: {
  active: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`min-h-[36px] px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
        active
          ? 'bg-[#1F4E3D] text-[#FDFBF7]'
          : 'bg-[#EFEAE0] text-[#4A4742] hover:bg-[#E4DDD0] hover:text-[#222629]'
      }`}
    >
      {label}
    </button>
  );
}

function RacingSkeleton() {
  return (
    <div className="space-y-4" aria-hidden="true">
      {[0, 1, 2].map((key) => (
        <div key={key} className="bg-[#FDFBF7] border border-[#E4DDD0] rounded-2xl p-4 sm:p-5 animate-pulse">
          <div className="h-3 w-28 bg-[#E9E3D8] rounded mb-3" />
          <div className="h-5 w-4/5 bg-[#E9E3D8] rounded mb-2" />
          <div className="h-4 w-full bg-[#EFEAE0] rounded mb-1.5" />
          <div className="h-4 w-2/3 bg-[#EFEAE0] rounded" />
        </div>
      ))}
    </div>
  );
}

export function RacingSection() {
  const { navigate } = useApp();
  const [feed, setFeed] = useState<RacingFeed | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [kindFilter, setKindFilter] = useState<KindFilter>('all');
  const [disciplineFilter, setDisciplineFilter] = useState<DisciplineFilter>('all');
  const upcoming = useMemo(() => upcomingMajorRaces(8), []);

  const load = useCallback(async (force = false) => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchRacingFeed(force);
      setFeed(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Racing is unavailable right now');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(false);
  }, [load]);

  const items = useMemo(() => {
    const list = feed?.items ?? [];
    return list.filter((item) => {
      if (kindFilter !== 'all' && item.kind !== kindFilter) return false;
      if (disciplineFilter !== 'all' && item.discipline !== disciplineFilter) return false;
      return true;
    });
  }, [feed, kindFilter, disciplineFilter]);

  return (
    <div className="space-y-5">
      <section className="bg-[#222629] text-[#F6F3EC] rounded-2xl px-5 py-5 sm:px-7 sm:py-6 shadow-[0_10px_28px_rgba(34,38,41,0.18)]">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="font-display-editorial text-[2.15rem] sm:text-[2.6rem] leading-none text-[#F6F3EC]">
              Pro Racing
            </h1>
            <p className="mt-3 text-[13px] font-medium tracking-wide text-[#E09F3E]">
              Live from Cyclingnews & Velo
            </p>
          </div>
          <button
            type="button"
            onClick={() => void load(true)}
            disabled={loading}
            className="min-h-[40px] px-3 py-2 rounded-xl bg-[#2E3337] text-[#F6F3EC] text-xs font-semibold hover:bg-[#3A4045] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            Refresh
          </button>
        </div>
      </section>

      <section aria-labelledby="upcoming-races-heading">
        <div className="flex items-center justify-between gap-2 mb-3">
          <h2 id="upcoming-races-heading" className="text-base font-semibold text-[#222629]">
            Upcoming Major Races
          </h2>
        </div>
        <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1 -mx-1 px-1">
          {upcoming.map((race) => (
            <article
              key={race.id}
              className="min-w-[196px] max-w-[220px] bg-[#FDFBF7] border border-[#E4DDD0] rounded-2xl p-3.5 shrink-0"
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-[#E8F0EC] text-[#1F4E3D] text-[11px] font-semibold">
                  {disciplineLabel(race.discipline)}
                </span>
                <span className="text-[11px] font-semibold text-[#8A5C12] tabular-nums whitespace-nowrap">
                  {race.countdownLabel}
                </span>
              </div>
              <h3 className="text-sm font-semibold text-[#222629] leading-snug">{race.name}</h3>
              <p className="text-xs text-[#6A645B] mt-1 tabular-nums">{race.dateLabel}</p>
              <p className="text-xs text-[#5C5852] mt-0.5">{race.location}</p>
            </article>
          ))}
        </div>
      </section>

      <div className="space-y-2.5">
        <div className="flex gap-2 overflow-x-auto no-scrollbar" role="tablist" aria-label="Story type">
          {KIND_FILTERS.map((filter) => (
            <FilterPill
              key={filter.id}
              active={kindFilter === filter.id}
              label={filter.label}
              onClick={() => setKindFilter(filter.id)}
            />
          ))}
        </div>
        <div className="flex gap-2 overflow-x-auto no-scrollbar" role="tablist" aria-label="Discipline">
          {DISCIPLINE_FILTERS.map((filter) => (
            <FilterPill
              key={filter.id}
              active={disciplineFilter === filter.id}
              label={filter.label}
              onClick={() => setDisciplineFilter(filter.id)}
            />
          ))}
        </div>
      </div>

      {loading && !feed ? (
        <RacingSkeleton />
      ) : error && !feed ? (
        <div className="bg-[#FDFBF7] border border-[#E4DDD0] rounded-2xl p-8 text-center">
          <div className="w-11 h-11 rounded-full bg-[#EFEAE0] text-[#1F4E3D] flex items-center justify-center mx-auto mb-4">
            <Trophy className="w-5 h-5" />
          </div>
          <h3 className="text-lg font-semibold text-[#222629]">Racing desk is quiet</h3>
          <p className="text-sm text-[#5C5852] mt-1.5 max-w-md mx-auto leading-relaxed">
            We couldn&apos;t load live results and news just now. Try again in a moment.
          </p>
          <button
            type="button"
            onClick={() => void load(true)}
            className="mt-5 min-h-[44px] px-5 py-2 rounded-xl bg-[#1F4E3D] text-[#FDFBF7] text-sm font-medium hover:bg-[#183D30]"
          >
            Retry
          </button>
        </div>
      ) : items.length === 0 ? (
        <div className="bg-[#FDFBF7] border border-[#E4DDD0] rounded-2xl p-8 text-center">
          <p className="text-sm text-[#5C5852]">No stories match those filters right now.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {items.map((item) => (
            <article
              key={item.id}
              className="bg-[#FDFBF7] border border-[#E4DDD0] rounded-2xl overflow-hidden"
            >
              {item.imageUrl && (
                <SafeImage
                  src={item.imageUrl}
                  alt=""
                  className="w-full aspect-[16/7] max-h-44"
                />
              )}
              <div className="p-4 sm:p-5">
                <div className="flex flex-wrap items-center gap-1.5 mb-2">
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-[#222629] text-[#F6F3EC] text-[11px] font-semibold">
                    {item.source}
                  </span>
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                      item.kind === 'results'
                        ? 'bg-[#FBF3E2] text-[#8A5C12]'
                        : 'bg-[#EDF3F8] text-[#2B5B84]'
                    }`}
                  >
                    {item.kind === 'results' ? 'Results' : 'News'}
                  </span>
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-[#E8F0EC] text-[#1F4E3D] text-[11px] font-semibold">
                    {disciplineLabel(item.discipline)}
                  </span>
                  <span className="text-[11px] text-[#6A645B] tabular-nums ml-auto">
                    {formatRelativeTime(item.publishedAt)}
                  </span>
                </div>
                <h3 className="text-[17px] font-semibold text-[#222629] leading-snug">{item.title}</h3>
                {item.excerpt && (
                  <p className="text-sm text-[#5C5852] mt-1.5 leading-relaxed line-clamp-2">{item.excerpt}</p>
                )}
                <div className="flex flex-wrap items-center gap-2 mt-3.5">
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[40px] px-3.5 py-2 rounded-lg bg-[#1F4E3D] text-[#FDFBF7] text-xs font-semibold hover:bg-[#183D30] inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    Read report
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                  <button
                    type="button"
                    onClick={() => navigate('home', { draftPostContent: racingDiscussDraft(item) })}
                    className="min-h-[40px] px-3.5 py-2 rounded-lg bg-[#EFEAE0] text-[#222629] text-xs font-semibold hover:bg-[#E4DDD0] inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <MessageSquare className="w-3.5 h-3.5 text-[#1F4E3D]" aria-hidden="true" />
                    Discuss
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
