import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Calendar,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
  CloudSun,
  Coffee,
  MapPin,
  MessageCircle,
  Plus,
  Repeat,
  Search,
  SlidersHorizontal,
  Users,
  X,
} from 'lucide-react';
import {
  CyclingDiscipline,
  Difficulty,
  DropPolicy,
  PaceGroupLabel,
  PaceLabel,
  RideActivity,
  RideEvent,
  RidePaceGroup,
  RideRecurrence,
  RideVibe,
  Terrain,
} from '../../types/domain';
import { useApp } from '../../store/AppContext';
import {
  Avatar,
  ConfirmDialog,
  EmptyState,
  INPUT_CLASS,
  LABEL_CLASS,
  Modal,
  SELECT_CLASS,
} from '../ui/Primitives';
import { formatEventDate, formatRelativeTime, formatTime, uid } from '../../utils/format';
import {
  alertTone,
  CityWeather,
  fetchCityWeather,
  getForecastForDate,
} from '../../services/weather';

function TrailDifficultyMarker({ label }: { label: PaceGroupLabel }) {
  if (label === 'Easy') {
    return (
      <span
        className="inline-block w-2.5 h-2.5 rounded-full bg-[#1F4E3D] shrink-0"
        aria-hidden="true"
      />
    );
  }
  if (label === 'Moderate') {
    return (
      <span
        className="inline-block w-2.5 h-2.5 rounded-[2px] bg-[#2B5B84] shrink-0"
        aria-hidden="true"
      />
    );
  }
  return (
    <span
      className="inline-block w-2.5 h-2.5 rotate-45 rounded-[1px] bg-[#E09F3E] shrink-0"
      aria-hidden="true"
    />
  );
}

const DISCIPLINES: CyclingDiscipline[] = [
  'Road',
  'Gravel',
  'Mountain',
  'Touring',
  'Hybrid & Casual',
  'E-Bike',
  'Commuting',
];
const PACES: PaceLabel[] = [
  'Casual (10–12 mph)',
  'Moderate (13–15 mph)',
  'Brisk (16–18 mph)',
  'Spirited (19+ mph)',
];
const DIFFICULTIES: Difficulty[] = ['Beginner', 'Recreational', 'Moderate', 'Challenging'];
const TERRAINS: Terrain[] = ['Paved Road', 'Multi-Use Path', 'Gravel', 'Mixed Surface', 'Singletrack'];
const CITIES = ['Westminster, CO', 'Boulder, CO', 'Golden, CO', 'Denver, CO', 'Colorado Springs, CO'];
const VIBE_TAG_PRESETS = [
  'No-drop',
  'Conversational pace',
  'Regroups at the top',
  'Coffee stop after',
  'Beginner-friendly',
  'Family-friendly',
];
const PACE_GROUP_LABELS: PaceGroupLabel[] = ['Easy', 'Moderate', 'Steady'];

type TimeWindow = 'all_upcoming' | 'this_week' | 'next_week' | 'this_month' | 'past';
const TIME_WINDOWS: { id: TimeWindow; label: string }[] = [
  { id: 'all_upcoming', label: 'All Upcoming' },
  { id: 'this_week', label: 'This Week' },
  { id: 'next_week', label: 'Next Week' },
  { id: 'this_month', label: 'This Month' },
  { id: 'past', label: 'Past Rides' },
];

function localTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function daysDiffFromToday(isoDate: string): number {
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return 9999;
  const target = new Date(y, m - 1, d);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

function defaultPaceGroups(): RidePaceGroup[] {
  return [
    { id: uid('pg'), label: 'Easy', note: 'Relaxed conversational pace' },
    { id: uid('pg'), label: 'Moderate', note: 'Steady social pace with regroups' },
  ];
}

interface RideFormState {
  title: string;
  date: string;
  startTime: string;
  generalStartLocation: string;
  city: string;
  discipline: CyclingDiscipline;
  distanceMiles: string;
  expectedPace: PaceLabel;
  difficulty: Difficulty;
  terrain: Terrain;
  dropPolicy: DropPolicy;
  vibe: RideVibe;
  vibeTags: string[];
  recurrence: RideRecurrence;
  plannedStops: string[];
  usePaceGroups: boolean;
  paceGroups: RidePaceGroup[];
  description: string;
  routeLink: string;
  participantLimit: string;
}

const DEFAULT_FORM: RideFormState = {
  title: '',
  date: '2026-12-27',
  startTime: '09:00',
  generalStartLocation: '',
  city: 'Westminster, CO',
  discipline: 'Road',
  distanceMiles: '24',
  expectedPace: 'Moderate (13–15 mph)',
  difficulty: 'Recreational',
  terrain: 'Paved Road',
  dropPolicy: 'No-Drop',
  vibe: 'Social',
  vibeTags: [],
  recurrence: 'none',
  plannedStops: [],
  usePaceGroups: false,
  paceGroups: [],
  description: '',
  routeLink: '',
  participantLimit: '14',
};

export function RidesSection() {
  const {
    state,
    nav,
    getProfile,
    createRideEvent,
    updateRideEvent,
    cancelRideEvent,
    setRideRsvp,
    addRideComment,
    createRideActivity,
    navigate,
  } = useApp();

  const [query, setQuery] = useState('');
  const [timeWindow, setTimeWindow] = useState<TimeWindow>('all_upcoming');
  const [showFilters, setShowFilters] = useState(false);
  const [cityFilter, setCityFilter] = useState('All');
  const [disciplineFilter, setDisciplineFilter] = useState('All');
  const [paceFilter, setPaceFilter] = useState('All');
  const [difficultyFilter, setDifficultyFilter] = useState('All');
  const [terrainFilter, setTerrainFilter] = useState('All');
  const [dropFilter, setDropFilter] = useState('All');
  const [vibeFilter, setVibeFilter] = useState('All');
  const [vibeTagFilter, setVibeTagFilter] = useState('All');
  const [distanceFilter, setDistanceFilter] = useState('All');
  const [dateFilter, setDateFilter] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editingRideId, setEditingRideId] = useState<string | null>(null);
  const [form, setForm] = useState<RideFormState>(DEFAULT_FORM);
  const [newStopInput, setNewStopInput] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [participantsRideId, setParticipantsRideId] = useState<string | null>(null);
  const [showDiscussion, setShowDiscussion] = useState(true);
  const [rideCommentText, setRideCommentText] = useState('');
  const [selectedPaceGroupByRide, setSelectedPaceGroupByRide] = useState<Record<string, string>>({});
  const [confirmCancelRideId, setConfirmCancelRideId] = useState<string | null>(null);
  const [loggedConfirmActivity, setLoggedConfirmActivity] = useState<RideActivity | null>(null);
  const [weatherByCity, setWeatherByCity] = useState<Record<string, CityWeather>>({});
  const [weatherRetryTick, setWeatherRetryTick] = useState(0);
  const inflightWeatherCitiesRef = useRef<Set<string>>(new Set());
  const weatherByCityRef = useRef(weatherByCity);
  const weatherRetryCountRef = useRef(0);
  const weatherRetryTimerRef = useRef<number | null>(null);
  weatherByCityRef.current = weatherByCity;

  // Fetch NWS 7-day forecast for unique cities of upcoming rides within the NWS window
  useEffect(() => {
    const citiesNeeded = Array.from(
      new Set(
        state.rideEvents
          .filter((r) => {
            if (r.status !== 'upcoming' || !r.city.trim()) return false;
            const diff = daysDiffFromToday(r.date);
            return diff >= 0 && diff <= 6;
          })
          .map((r) => r.city.trim())
      )
    );
    if (citiesNeeded.length === 0) return;

    let cancelled = false;
    citiesNeeded.forEach((city) => {
      if (weatherByCityRef.current[city] || inflightWeatherCitiesRef.current.has(city)) return;
      inflightWeatherCitiesRef.current.add(city);
      fetchCityWeather(city).then((wx) => {
        inflightWeatherCitiesRef.current.delete(city);
        if (cancelled) return;
        if (wx) {
          weatherRetryCountRef.current = 0;
          setWeatherByCity((prev) => (prev[city] ? prev : { ...prev, [city]: wx }));
          return;
        }
        // Transient failure: do not permanently mark the city as fetched.
        if (weatherRetryCountRef.current < 3 && weatherRetryTimerRef.current === null) {
          weatherRetryCountRef.current += 1;
          weatherRetryTimerRef.current = window.setTimeout(() => {
            weatherRetryTimerRef.current = null;
            setWeatherRetryTick((tick) => tick + 1);
          }, 4000);
        }
      });
    });

    return () => {
      cancelled = true;
    };
  }, [state.rideEvents, weatherRetryTick]);

  useEffect(() => {
    return () => {
      if (weatherRetryTimerRef.current !== null) {
        window.clearTimeout(weatherRetryTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (nav.focusedRideId) {
      setParticipantsRideId(nav.focusedRideId);
      setShowDiscussion(true);
    }
  }, [nav.focusedRideId]);

  useEffect(() => {
    if (nav.draftRideFromIdea) {
      const d = nav.draftRideFromIdea;
      setEditingRideId(null);
      setNewStopInput('');
      setForm({
        ...DEFAULT_FORM,
        title: d.title,
        generalStartLocation: d.generalStartLocation,
        city: d.city?.trim() || DEFAULT_FORM.city,
        discipline: d.discipline ?? DEFAULT_FORM.discipline,
        distanceMiles: d.distanceMiles ? String(d.distanceMiles) : DEFAULT_FORM.distanceMiles,
        description: d.description ?? '',
        plannedStops: d.plannedStops ? [...d.plannedStops] : [],
      });
      setFormError(null);
      setFormOpen(true);
    }
  }, [nav.draftRideFromIdea]);

  const handleLogCompletedRide = (ride: RideEvent) => {
    const existing = state.rideActivities.find(
      (a) => a.ownerId === state.currentUserId && a.rideEventId === ride.id
    );
    if (existing) {
      navigate('my-cycling', {
        activeMyCyclingTab: 'log',
        focusedActivityId: existing.id,
      });
      return;
    }

    const fellowNames = state.rideParticipants
      .filter(
        (p) =>
          p.rideEventId === ride.id &&
          p.status === 'going' &&
          p.userId !== state.currentUserId
      )
      .map((p) => getProfile(p.userId)?.displayName)
      .filter((name): name is string => Boolean(name));

    const paceMidMph = ride.expectedPace.includes('10–12')
      ? 11
      : ride.expectedPace.includes('13–15')
        ? 14
        : ride.expectedPace.includes('16–18')
          ? 17
          : 19;
    const estMinutes = Math.max(30, Math.round((ride.distanceMiles / paceMidMph) * 60));

    const notesParts = [
      `Logged from "${ride.title}" (${ride.generalStartLocation}, ${ride.city}).`,
      fellowNames.length > 0 ? `Rode with: ${fellowNames.join(', ')}.` : null,
    ].filter(Boolean);

    const created = createRideActivity({
      rideEventId: ride.id,
      title: ride.title,
      date: ride.date,
      distanceMiles: ride.distanceMiles,
      durationMinutes: estMinutes,
      discipline: ride.discipline,
      generalLocation: ride.city || ride.generalStartLocation,
      notes: notesParts.join(' '),
      source: 'manual',
      hasGpsData: false,
      gpsPrivacy: 'keep_private',
      visibility: 'private',
    });
    setLoggedConfirmActivity(created);
  };

  const todayIso = localTodayIso();

  const matchesTimeWindow = (ride: RideEvent, win: TimeWindow) => {
    const diff = daysDiffFromToday(ride.date);
    if (win === 'all_upcoming') return ride.date >= todayIso;
    if (win === 'this_week') return diff >= 0 && diff <= 6;
    if (win === 'next_week') return diff >= 7 && diff <= 13;
    if (win === 'this_month')
      return ride.date >= todayIso && ride.date.slice(0, 7) === todayIso.slice(0, 7);
    if (win === 'past') return ride.date < todayIso;
    return true;
  };

  const filteredRides = useMemo(() => {
    return state.rideEvents
      .filter((ride) => {
        if (!dateFilter && !matchesTimeWindow(ride, timeWindow)) return false;
        if (query.trim()) {
          const q = query.toLowerCase();
          const match =
            ride.title.toLowerCase().includes(q) ||
            ride.city.toLowerCase().includes(q) ||
            ride.generalStartLocation.toLowerCase().includes(q) ||
            ride.description.toLowerCase().includes(q) ||
            (ride.vibeTags ?? []).some((t) => t.toLowerCase().includes(q)) ||
            (ride.plannedStops ?? []).some((s) => s.toLowerCase().includes(q));
          if (!match) return false;
        }
        if (cityFilter !== 'All' && ride.city !== cityFilter) return false;
        if (disciplineFilter !== 'All' && ride.discipline !== disciplineFilter) return false;
        if (paceFilter !== 'All' && ride.expectedPace !== paceFilter) return false;
        if (difficultyFilter !== 'All' && ride.difficulty !== difficultyFilter) return false;
        if (terrainFilter !== 'All' && ride.terrain !== terrainFilter) return false;
        if (dropFilter !== 'All' && ride.dropPolicy !== dropFilter) return false;
        if (vibeFilter !== 'All' && ride.vibe !== vibeFilter) return false;
        if (vibeTagFilter !== 'All' && !(ride.vibeTags ?? []).includes(vibeTagFilter)) return false;
        if (dateFilter && ride.date !== dateFilter) return false;
        if (distanceFilter === 'short' && ride.distanceMiles > 20) return false;
        if (distanceFilter === 'medium' && (ride.distanceMiles < 20 || ride.distanceMiles > 35))
          return false;
        if (distanceFilter === 'long' && ride.distanceMiles < 35) return false;
        return true;
      })
      .sort((a, b) => {
        if (a.status !== b.status) return a.status === 'upcoming' ? -1 : 1;
        return timeWindow === 'past'
          ? b.date.localeCompare(a.date)
          : a.date.localeCompare(b.date);
      });
  }, [
    state.rideEvents,
    todayIso,
    timeWindow,
    query,
    cityFilter,
    disciplineFilter,
    paceFilter,
    difficultyFilter,
    terrainFilter,
    dropFilter,
    vibeFilter,
    vibeTagFilter,
    distanceFilter,
    dateFilter,
  ]);

  const activeFilterCount = [
    cityFilter !== 'All',
    disciplineFilter !== 'All',
    paceFilter !== 'All',
    difficultyFilter !== 'All',
    terrainFilter !== 'All',
    dropFilter !== 'All',
    vibeFilter !== 'All',
    vibeTagFilter !== 'All',
    distanceFilter !== 'All',
    Boolean(dateFilter),
  ].filter(Boolean).length;

  const resetFilters = () => {
    setCityFilter('All');
    setDisciplineFilter('All');
    setPaceFilter('All');
    setDifficultyFilter('All');
    setTerrainFilter('All');
    setDropFilter('All');
    setVibeFilter('All');
    setVibeTagFilter('All');
    setDistanceFilter('All');
    setDateFilter('');
    setQuery('');
    setTimeWindow('all_upcoming');
  };

  const openCreateModal = () => {
    setEditingRideId(null);
    setNewStopInput('');
    setForm(DEFAULT_FORM);
    setFormError(null);
    setFormOpen(true);
  };

  const openEditModal = (ride: RideEvent) => {
    setEditingRideId(ride.id);
    setNewStopInput('');
    setForm({
      title: ride.title,
      date: ride.date,
      startTime: ride.startTime,
      generalStartLocation: ride.generalStartLocation,
      city: ride.city,
      discipline: ride.discipline,
      distanceMiles: String(ride.distanceMiles),
      expectedPace: ride.expectedPace,
      difficulty: ride.difficulty,
      terrain: ride.terrain,
      dropPolicy: ride.dropPolicy,
      vibe: ride.vibe,
      vibeTags: ride.vibeTags ? [...ride.vibeTags] : [],
      recurrence: ride.recurrence ?? 'none',
      plannedStops: ride.plannedStops ? [...ride.plannedStops] : [],
      usePaceGroups: Boolean(ride.paceGroups && ride.paceGroups.length > 0),
      paceGroups: ride.paceGroups ? ride.paceGroups.map((pg) => ({ ...pg })) : [],
      description: ride.description,
      routeLink: ride.routeLink ?? '',
      participantLimit: ride.participantLimit ? String(ride.participantLimit) : '',
    });
    setFormError(null);
    setFormOpen(true);
  };

  const toggleFormVibeTag = (tag: string) => {
    setForm((prev) => ({
      ...prev,
      vibeTags: prev.vibeTags.includes(tag)
        ? prev.vibeTags.filter((t) => t !== tag)
        : [...prev.vibeTags, tag],
    }));
  };

  const addPlannedStop = () => {
    const trimmed = newStopInput.trim();
    if (!trimmed) return;
    setForm((prev) => ({
      ...prev,
      plannedStops: prev.plannedStops.includes(trimmed)
        ? prev.plannedStops
        : [...prev.plannedStops, trimmed],
    }));
    setNewStopInput('');
  };

  const toggleUsePaceGroups = (checked: boolean) => {
    setForm((prev) => ({
      ...prev,
      usePaceGroups: checked,
      paceGroups: checked && prev.paceGroups.length === 0 ? defaultPaceGroups() : prev.paceGroups,
    }));
  };

  const addFormPaceGroup = () => {
    setForm((prev) => {
      if (prev.paceGroups.length >= 3) return prev;
      const used = new Set(prev.paceGroups.map((pg) => pg.label));
      const nextLabel = PACE_GROUP_LABELS.find((l) => !used.has(l)) ?? 'Steady';
      return {
        ...prev,
        paceGroups: [...prev.paceGroups, { id: uid('pg'), label: nextLabel, note: '' }],
      };
    });
  };

  const handleSaveRide = (e: React.FormEvent) => {
    e.preventDefault();
    const dist = Number(form.distanceMiles);
    if (!form.title.trim()) return setFormError('Please enter a ride title.');
    if (!form.generalStartLocation.trim())
      return setFormError('Add a general starting area (no exact home address needed).');
    if (!dist || dist <= 0) return setFormError('Enter a valid distance in miles.');
    if (!form.description.trim())
      return setFormError('Add a brief description so riders know what to expect.');

    const pendingStop = newStopInput.trim();
    const finalStops = pendingStop && !form.plannedStops.includes(pendingStop)
      ? [...form.plannedStops, pendingStop]
      : form.plannedStops;

    const cleanedPaceGroups = form.usePaceGroups
      ? form.paceGroups.slice(0, 3).map((pg) => ({
          id: pg.id || uid('pg'),
          label: pg.label,
          note: pg.note?.trim() || undefined,
          leaderName: pg.leaderName?.trim() || undefined,
        }))
      : [];

    const payload = {
      title: form.title.trim(),
      date: form.date,
      startTime: form.startTime,
      generalStartLocation: form.generalStartLocation.trim(),
      city: form.city,
      discipline: form.discipline,
      distanceMiles: dist,
      expectedPace: form.expectedPace,
      difficulty: form.difficulty,
      terrain: form.terrain,
      dropPolicy: form.dropPolicy,
      vibe: form.vibe,
      vibeTags: form.vibeTags.length > 0 ? form.vibeTags : undefined,
      recurrence: form.recurrence,
      plannedStops: finalStops.length > 0 ? finalStops : undefined,
      paceGroups: cleanedPaceGroups.length > 0 ? cleanedPaceGroups : undefined,
      description: form.description.trim(),
      routeLink: form.routeLink.trim() || undefined,
      participantLimit: form.participantLimit ? Number(form.participantLimit) : undefined,
    };

    if (editingRideId) {
      updateRideEvent(editingRideId, payload);
    } else {
      createRideEvent(payload);
    }
    setNewStopInput('');
    setFormOpen(false);
  };

  const cityOptions =
    form.city && !CITIES.includes(form.city) ? [form.city, ...CITIES] : CITIES;

  const participantsRide = state.rideEvents.find((r) => r.id === participantsRideId);
  const participantsList = participantsRide
    ? state.rideParticipants.filter((p) => p.rideEventId === participantsRide.id)
    : [];
  const participantsRideComments = participantsRide
    ? (state.rideComments ?? [])
        .filter((c) => c.rideEventId === participantsRide.id)
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    : [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#222629] tracking-tight">
            Local Rides
          </h1>
          <p className="text-sm text-[#5C5852] mt-1">
            Approachable upcoming rides across Westminster, Boulder, Golden, Denver, and Colorado Springs.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#1F4E3D] text-white text-sm font-medium hover:bg-[#183D30] transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          Create Ride
        </button>
      </div>

      {/* Time Window Filter Pills */}
      <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Ride time window">
        {TIME_WINDOWS.map((win) => {
          const count = state.rideEvents.filter((r) => matchesTimeWindow(r, win.id)).length;
          const active = !dateFilter && timeWindow === win.id;
          return (
            <button
              key={win.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setDateFilter('');
                setTimeWindow(win.id);
              }}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-full border text-xs font-medium transition-colors whitespace-nowrap ${
                active
                  ? 'border-[#1F4E3D] bg-[#1F4E3D] text-white'
                  : 'border-[#D5DBD3] bg-white text-[#4A4742] hover:bg-[#EFEAE0] hover:text-[#222629]'
              }`}
            >
              {win.label}
              <span className={`ml-1.5 tabular-nums ${active ? 'text-white/80' : 'text-[#6A645B]'}`}>
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Search & Filter Toggle */}
      <div className="bg-[#FDFBF7] border border-[#E4DDD0] rounded-2xl p-4 space-y-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search
              className="w-4 h-4 text-[#6A645B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search rides by title, area, or description…"
              aria-label="Search rides"
              className={`${INPUT_CLASS} pl-10`}
            />
          </div>
          <button
            type="button"
            onClick={() => setShowFilters((v) => !v)}
            className={`min-h-[42px] px-4 py-2 rounded-xl border text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
              showFilters || activeFilterCount > 0
                ? 'border-[#1F4E3D] bg-[#E8F0EC] text-[#1F4E3D]'
                : 'border-[#D4CBB9] bg-white text-[#222629] hover:bg-[#EFEAE0]'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
            Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
          </button>
        </div>

        {showFilters && (
          <div className="pt-3 border-t border-[#ECE6DA] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            <div>
              <label className={LABEL_CLASS} htmlFor="filter-city">
                Location
              </label>
              <select
                id="filter-city"
                value={cityFilter}
                onChange={(e) => setCityFilter(e.target.value)}
                className={SELECT_CLASS}
              >
                <option value="All">All Colorado areas</option>
                {CITIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={LABEL_CLASS} htmlFor="filter-date">
                Date
              </label>
              <input
                id="filter-date"
                type="date"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label className={LABEL_CLASS} htmlFor="filter-discipline">
                Discipline
              </label>
              <select
                id="filter-discipline"
                value={disciplineFilter}
                onChange={(e) => setDisciplineFilter(e.target.value)}
                className={SELECT_CLASS}
              >
                <option value="All">All types</option>
                {DISCIPLINES.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={LABEL_CLASS} htmlFor="filter-distance">
                Distance
              </label>
              <select
                id="filter-distance"
                value={distanceFilter}
                onChange={(e) => setDistanceFilter(e.target.value)}
                className={SELECT_CLASS}
              >
                <option value="All">Any distance</option>
                <option value="short">Under 20 miles</option>
                <option value="medium">20–35 miles</option>
                <option value="long">Over 35 miles</option>
              </select>
            </div>

            <div>
              <label className={LABEL_CLASS} htmlFor="filter-pace">
                Expected pace
              </label>
              <select
                id="filter-pace"
                value={paceFilter}
                onChange={(e) => setPaceFilter(e.target.value)}
                className={SELECT_CLASS}
              >
                <option value="All">Any pace</option>
                {PACES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={LABEL_CLASS} htmlFor="filter-difficulty">
                Difficulty
              </label>
              <select
                id="filter-difficulty"
                value={difficultyFilter}
                onChange={(e) => setDifficultyFilter(e.target.value)}
                className={SELECT_CLASS}
              >
                <option value="All">Any difficulty</option>
                {DIFFICULTIES.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={LABEL_CLASS} htmlFor="filter-terrain">
                Terrain
              </label>
              <select
                id="filter-terrain"
                value={terrainFilter}
                onChange={(e) => setTerrainFilter(e.target.value)}
                className={SELECT_CLASS}
              >
                <option value="All">Any terrain</option>
                {TERRAINS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={LABEL_CLASS} htmlFor="filter-drop">
                Drop policy
              </label>
              <select
                id="filter-drop"
                value={dropFilter}
                onChange={(e) => setDropFilter(e.target.value)}
                className={SELECT_CLASS}
              >
                <option value="All">Drop or No-Drop</option>
                <option value="No-Drop">No-Drop only</option>
                <option value="Drop">Drop rides</option>
              </select>
            </div>

            <div>
              <label className={LABEL_CLASS} htmlFor="filter-vibe">
                Ride atmosphere
              </label>
              <select
                id="filter-vibe"
                value={vibeFilter}
                onChange={(e) => setVibeFilter(e.target.value)}
                className={SELECT_CLASS}
              >
                <option value="All">Social or Competitive</option>
                <option value="Social">Social</option>
                <option value="Competitive">Competitive</option>
              </select>
            </div>

            <div>
              <label className={LABEL_CLASS} htmlFor="filter-vibe-tag">
                Ride vibe &amp; etiquette
              </label>
              <select
                id="filter-vibe-tag"
                value={vibeTagFilter}
                onChange={(e) => setVibeTagFilter(e.target.value)}
                className={SELECT_CLASS}
              >
                <option value="All">Any vibe tag</option>
                {VIBE_TAG_PRESETS.map((tag) => (
                  <option key={tag} value={tag}>
                    {tag}
                  </option>
                ))}
              </select>
            </div>

            {activeFilterCount > 0 && (
              <div className="sm:col-span-2 lg:col-span-3 flex justify-end">
                <button
                  type="button"
                  onClick={resetFilters}
                  className="text-xs font-medium text-[#1F4E3D] hover:underline py-1"
                >
                  Clear all filters
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Results list */}
      {filteredRides.length === 0 ? (
        <EmptyState
          icon={<Calendar className="w-5 h-5" />}
          title="No matching rides found"
          description="Try broadening your filters or create a ride so other local cyclists can join you."
          action={
            <button
              type="button"
              onClick={resetFilters}
              className="min-h-[44px] px-5 py-2 rounded-xl border border-[#D4CBB9] text-sm font-medium text-[#222629] hover:bg-[#EFEAE0]"
            >
              Reset Filters
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filteredRides.map((ride) => {
            const organizer = getProfile(ride.organizerId);
            const isMine = ride.organizerId === state.currentUserId;
            const myParticipation = state.rideParticipants.find(
              (p) => p.rideEventId === ride.id && p.userId === state.currentUserId
            );
            const goingCount = state.rideParticipants.filter(
              (p) => p.rideEventId === ride.id && p.status === 'going'
            ).length;
            const interestedCount = state.rideParticipants.filter(
              (p) => p.rideEventId === ride.id && p.status === 'interested'
            ).length;
            const isCancelled = ride.status === 'cancelled';
            const commentCount = (state.rideComments ?? []).filter(
              (c) => c.rideEventId === ride.id
            ).length;
            const hasPaceGroups = Boolean(ride.paceGroups && ride.paceGroups.length > 0);
            const selectedGroupId =
              myParticipation?.paceGroupId ??
              selectedPaceGroupByRide[ride.id] ??
              ride.paceGroups?.[0]?.id;
            const recurrenceLabel =
              ride.recurrence === 'weekly'
                ? 'Weekly'
                : ride.recurrence === 'biweekly'
                  ? 'Every 2 weeks'
                  : null;

            const diffDays = daysDiffFromToday(ride.date);
            const cityWeather = weatherByCity[ride.city.trim()];
            const rideForecast =
              ride.status === 'upcoming' && diffDays >= 0 && diffDays <= 6
                ? getForecastForDate(cityWeather, ride.date)
                : null;
            const rideAlert =
              ride.status === 'upcoming' && diffDays >= 0 && diffDays <= 6
                ? cityWeather?.alerts[0]
                : undefined;
            const rideAlertTone = rideAlert ? alertTone(rideAlert.severity) : null;

            return (
              <article
                key={ride.id}
                className={`bg-[#FDFBF7] border border-[#E4DDD0] rounded-2xl p-5 flex flex-col justify-between gap-4 ${
                  isCancelled ? 'opacity-70' : ''
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <p className="text-xs font-medium text-[#1F4E3D] tabular-nums">
                        {formatEventDate(ride.date)} · {formatTime(ride.startTime)}
                        {isCancelled ? ' · Cancelled' : ''}
                      </p>
                      {recurrenceLabel && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#4A4742] bg-[#EFEAE0] px-2 py-0.5 rounded-full">
                          <Repeat className="w-3 h-3 text-[#6A645B]" aria-hidden="true" />
                          {recurrenceLabel}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {ride.dropPolicy === 'No-Drop' ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-[#E8F0EC] text-[#1F4E3D] border border-[#C6D8CF] text-[11px] font-semibold whitespace-nowrap">
                          No-Drop
                        </span>
                      ) : (
                        <span className="text-xs text-[#6A645B] whitespace-nowrap">
                          {ride.dropPolicy}
                        </span>
                      )}
                      <span className="text-xs text-[#6A645B] whitespace-nowrap">
                        · {ride.vibe}
                      </span>
                    </div>
                  </div>

                  <h2 className="font-display text-xl font-semibold text-[#222629] mt-1.5 leading-snug">
                    {ride.title}
                  </h2>

                  <p className="text-xs text-[#5C5852] mt-1.5 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 shrink-0 text-[#6A645B]" aria-hidden="true" />
                    <span>
                      {ride.generalStartLocation} · {ride.city}
                    </span>
                  </p>

                  {(rideForecast || rideAlert) && (
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      {rideForecast && (
                        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#EDF3F8] border border-[#D4E2EE] text-[#2B5B84] text-[11px] font-medium tabular-nums">
                          <CloudSun className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>
                            {rideForecast.tempMaxF}°F · {rideForecast.windMaxMph} mph · {rideForecast.precipProbPct}% precip
                            {rideForecast.weatherLabel ? ` · ${rideForecast.weatherLabel}` : ''}
                          </span>
                        </div>
                      )}
                      {rideAlert && rideAlertTone && (
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                            rideAlertTone === 'red'
                              ? 'bg-[#FBECEA] text-[#9E3A2F] border border-[#E7C2BC]'
                              : 'bg-[#FBF3E2] text-[#8A5C12] border border-[#EBDAB6]'
                          }`}
                          title={rideAlert.headline}
                        >
                          <AlertTriangle className="w-3 h-3 shrink-0" aria-hidden="true" />
                          {rideAlert.event}
                        </span>
                      )}
                    </div>
                  )}

                  {ride.plannedStops && ride.plannedStops.length > 0 && (
                    <p className="text-xs text-[#5C5852] mt-1.5 flex items-center gap-1.5">
                      <Coffee className="w-3.5 h-3.5 shrink-0 text-[#8A5C12]" aria-hidden="true" />
                      <span>Coffee/stop: {ride.plannedStops.join(' · ')}</span>
                    </p>
                  )}

                  <p className="text-sm text-[#4A4742] mt-3 leading-relaxed">
                    {ride.description}
                  </p>

                  {ride.vibeTags && ride.vibeTags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-3">
                      {ride.vibeTags.map((tag) => (
                        <span
                          key={tag}
                          className="text-[11px] text-[#4A4742] bg-[#F3EFE6] border border-[#E4DDD0] px-2.5 py-0.5 rounded-full"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Unboxed structured specs row */}
                  <div className="mt-4 pt-3.5 border-t border-[#ECE6DA] grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-2.5 text-xs">
                    <div>
                      <span className="block text-[#6A645B]">Distance</span>
                      <span className="font-medium text-[#222629] tabular-nums">
                        {ride.distanceMiles} mi
                      </span>
                    </div>
                    <div>
                      <span className="block text-[#6A645B]">Expected pace</span>
                      <span className="font-medium text-[#222629]">
                        {ride.expectedPace.split(' ')[0]}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[#6A645B]">Difficulty</span>
                      <span className="font-medium text-[#222629]">{ride.difficulty}</span>
                    </div>
                    <div>
                      <span className="block text-[#6A645B]">Terrain</span>
                      <span className="font-medium text-[#222629]">{ride.terrain}</span>
                    </div>
                    <div>
                      <span className="block text-[#6A645B]">Discipline</span>
                      <span className="font-medium text-[#222629]">{ride.discipline}</span>
                    </div>
                    <div>
                      <span className="block text-[#6A645B]">Attending</span>
                      <span className="font-medium text-[#222629] tabular-nums">
                        {goingCount}
                        {ride.participantLimit ? ` / ${ride.participantLimit}` : ''} going
                      </span>
                    </div>
                  </div>

                  {/* Friendly Pace Groups */}
                  {hasPaceGroups && (
                    <div className="mt-4 pt-3.5 border-t border-[#ECE6DA] space-y-2">
                      <p className="text-[11px] font-medium text-[#5C5852]">
                        Friendly pace groups {myParticipation?.status === 'going' ? '(tap to switch)' : '(choose one to join)'}
                      </p>
                      <div className="grid grid-cols-1 gap-1.5">
                        {ride.paceGroups!.map((pg) => {
                          const groupCount = state.rideParticipants.filter(
                            (p) =>
                              p.rideEventId === ride.id &&
                              p.status === 'going' &&
                              p.paceGroupId === pg.id
                          ).length;
                          const isSelected = selectedGroupId === pg.id;
                          return (
                            <button
                              key={pg.id}
                              type="button"
                              disabled={isCancelled}
                              onClick={() => {
                                setSelectedPaceGroupByRide((prev) => ({
                                  ...prev,
                                  [ride.id]: pg.id,
                                }));
                                if (myParticipation?.status === 'going') {
                                  setRideRsvp(ride.id, 'going', pg.id);
                                }
                              }}
                              className={`text-left px-3 py-2 rounded-xl border text-xs transition-colors flex items-start justify-between gap-2 ${
                                isSelected
                                  ? 'border-[#1F4E3D] bg-[#E8F0EC]/75 text-[#222629]'
                                  : 'border-[#E4DDD0] bg-white text-[#4A4742] hover:border-[#D4CBB9]'
                              }`}
                            >
                              <div className="min-w-0">
                                <span className="inline-flex items-center gap-2 font-semibold text-[#222629]">
                                  <TrailDifficultyMarker label={pg.label} />
                                  {pg.label}
                                </span>
                                {pg.leaderName && (
                                  <span className="text-[#6A645B]"> · led by {pg.leaderName}</span>
                                )}
                                {pg.note && (
                                  <p className="text-[11px] text-[#5C5852] mt-0.5 pl-4.5">{pg.note}</p>
                                )}
                              </div>
                              <span className="text-[11px] font-medium text-[#1F4E3D] whitespace-nowrap tabular-nums">
                                {groupCount} going
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                <div className="pt-3.5 border-t border-[#ECE6DA] space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => navigate('profile', { viewingProfileId: ride.organizerId })}
                      className="flex items-center gap-2 text-left min-w-0"
                    >
                      <Avatar profile={organizer} size="xs" />
                      <span className="text-xs text-[#5C5852] truncate">
                        Hosted by{' '}
                        <span className="font-medium text-[#222629]">
                          {organizer?.displayName ?? 'Organizer'}
                        </span>
                      </span>
                    </button>

                    <div className="flex items-center gap-3 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setShowDiscussion(true);
                          setParticipantsRideId(ride.id);
                        }}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#4A4742] hover:text-[#1F4E3D] hover:underline whitespace-nowrap"
                      >
                        <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                        Discussion ({commentCount})
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowDiscussion(false);
                          setParticipantsRideId(ride.id);
                        }}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#1F4E3D] hover:underline whitespace-nowrap"
                      >
                        <Users className="w-3.5 h-3.5" aria-hidden="true" />
                        Participants ({goingCount + interestedCount})
                      </button>
                    </div>
                  </div>

                  {!isCancelled && (
                    <div className="flex flex-wrap items-center gap-2">
                      {myParticipation?.status === 'going' ? (
                        <button
                          type="button"
                          onClick={() => setRideRsvp(ride.id, 'none')}
                          className="min-h-[42px] flex-1 px-4 py-2 rounded-xl bg-[#E8F0EC] text-[#1F4E3D] text-sm font-medium hover:bg-[#D4E2DB] transition-colors whitespace-nowrap"
                        >
                          Going · Leave Ride
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            setRideRsvp(ride.id, 'going', hasPaceGroups ? selectedGroupId : undefined)
                          }
                          className="min-h-[42px] flex-1 px-4 py-2 rounded-xl bg-[#1F4E3D] text-white text-sm font-medium hover:bg-[#183D30] transition-colors whitespace-nowrap"
                        >
                          {hasPaceGroups && selectedGroupId
                            ? `Join (${
                                ride.paceGroups!.find((g) => g.id === selectedGroupId)?.label ??
                                'Ride'
                              })`
                            : 'Join Ride'}
                        </button>
                      )}

                      {myParticipation?.status !== 'going' && (
                        <button
                          type="button"
                          onClick={() =>
                            setRideRsvp(
                              ride.id,
                              myParticipation?.status === 'interested' ? 'none' : 'interested'
                            )
                          }
                          className={`min-h-[42px] px-4 py-2 rounded-xl border text-sm font-medium transition-colors whitespace-nowrap ${
                            myParticipation?.status === 'interested'
                              ? 'border-[#8A5C12] bg-[#FBF3E2] text-[#8A5C12]'
                              : 'border-[#D4CBB9] text-[#222629] hover:bg-[#EFEAE0]'
                          }`}
                        >
                          {myParticipation?.status === 'interested' ? 'Interested' : 'Maybe'}
                        </button>
                      )}

                      {(isMine || myParticipation?.status === 'going') &&
                        ride.date <= todayIso &&
                        (() => {
                        const loggedActivity = state.rideActivities.find(
                          (a) => a.ownerId === state.currentUserId && a.rideEventId === ride.id
                        );
                        return (
                          <button
                            type="button"
                            onClick={() => handleLogCompletedRide(ride)}
                            className="w-full sm:w-auto min-h-[42px] px-3.5 py-2 rounded-xl border border-[#D4CBB9] bg-white text-xs font-medium text-[#1F4E3D] hover:bg-[#E8F0EC] hover:border-[#1F4E3D] transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            {loggedActivity ? 'View Logged Ride' : 'Log Completed Ride'}
                          </button>
                        );
                      })()}

                      {isMine && (
                        <>
                          <button
                            type="button"
                            onClick={() => openEditModal(ride)}
                            className="min-h-[42px] px-3.5 py-2 rounded-xl border border-[#D4CBB9] text-xs font-medium text-[#222629] hover:bg-[#EFEAE0] whitespace-nowrap"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmCancelRideId(ride.id)}
                            className="min-h-[42px] px-3.5 py-2 rounded-xl text-xs font-medium text-[#9E3A2F] hover:bg-[#FBECEA] whitespace-nowrap"
                          >
                            Cancel
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Create / Edit Ride Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingRideId ? 'Edit Ride' : 'Create a Local Ride'}
        subtitle="Use a general starting area such as a park or trailhead—never a home address."
        size="lg"
      >
        <form onSubmit={handleSaveRide} className="space-y-4">
          <div>
            <label className={LABEL_CLASS} htmlFor="ride-title">
              Ride title
            </label>
            <input
              id="ride-title"
              type="text"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g., Sunday Morning Boulder Reservoir Spin"
              className={INPUT_CLASS}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className={LABEL_CLASS} htmlFor="ride-date">
                Date
              </label>
              <input
                id="ride-date"
                type="date"
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS} htmlFor="ride-time">
                Start time
              </label>
              <input
                id="ride-time"
                type="time"
                value={form.startTime}
                onChange={(e) => setForm({ ...form, startTime: e.target.value })}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS} htmlFor="ride-recurrence">
                Frequency
              </label>
              <select
                id="ride-recurrence"
                value={form.recurrence}
                onChange={(e) =>
                  setForm({ ...form, recurrence: e.target.value as RideRecurrence })
                }
                className={SELECT_CLASS}
              >
                <option value="none">One-time</option>
                <option value="weekly">Repeats weekly</option>
                <option value="biweekly">Repeats every 2 weeks</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={LABEL_CLASS} htmlFor="ride-location">
                General starting area
              </label>
              <input
                id="ride-location"
                type="text"
                value={form.generalStartLocation}
                onChange={(e) => setForm({ ...form, generalStartLocation: e.target.value })}
                placeholder="e.g., City Park Trailhead area"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS} htmlFor="ride-city">
                City / Region
              </label>
              <select
                id="ride-city"
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                className={SELECT_CLASS}
              >
                {cityOptions.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className={LABEL_CLASS} htmlFor="ride-type">
                Cycling type
              </label>
              <select
                id="ride-type"
                value={form.discipline}
                onChange={(e) =>
                  setForm({ ...form, discipline: e.target.value as CyclingDiscipline })
                }
                className={SELECT_CLASS}
              >
                {DISCIPLINES.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={LABEL_CLASS} htmlFor="ride-dist">
                Distance (miles)
              </label>
              <input
                id="ride-dist"
                type="number"
                step="0.5"
                min="1"
                value={form.distanceMiles}
                onChange={(e) => setForm({ ...form, distanceMiles: e.target.value })}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS} htmlFor="ride-limit">
                Participant limit (optional)
              </label>
              <input
                id="ride-limit"
                type="number"
                min="2"
                value={form.participantLimit}
                onChange={(e) => setForm({ ...form, participantLimit: e.target.value })}
                placeholder="No limit"
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={LABEL_CLASS} htmlFor="ride-pace">
                Expected pace
              </label>
              <select
                id="ride-pace"
                value={form.expectedPace}
                onChange={(e) => setForm({ ...form, expectedPace: e.target.value as PaceLabel })}
                className={SELECT_CLASS}
              >
                {PACES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={LABEL_CLASS} htmlFor="ride-diff">
                Difficulty
              </label>
              <select
                id="ride-diff"
                value={form.difficulty}
                onChange={(e) => setForm({ ...form, difficulty: e.target.value as Difficulty })}
                className={SELECT_CLASS}
              >
                {DIFFICULTIES.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className={LABEL_CLASS} htmlFor="ride-terrain">
                Terrain
              </label>
              <select
                id="ride-terrain"
                value={form.terrain}
                onChange={(e) => setForm({ ...form, terrain: e.target.value as Terrain })}
                className={SELECT_CLASS}
              >
                {TERRAINS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={LABEL_CLASS} htmlFor="ride-drop">
                Drop / No-Drop
              </label>
              <select
                id="ride-drop"
                value={form.dropPolicy}
                onChange={(e) => setForm({ ...form, dropPolicy: e.target.value as DropPolicy })}
                className={SELECT_CLASS}
              >
                <option value="No-Drop">No-Drop</option>
                <option value="Drop">Drop</option>
              </select>
            </div>
            <div>
              <label className={LABEL_CLASS} htmlFor="ride-vibe">
                Vibe
              </label>
              <select
                id="ride-vibe"
                value={form.vibe}
                onChange={(e) => setForm({ ...form, vibe: e.target.value as RideVibe })}
                className={SELECT_CLASS}
              >
                <option value="Social">Social</option>
                <option value="Competitive">Competitive</option>
              </select>
            </div>
          </div>

          {/* Vibe & etiquette tags */}
          <div>
            <p className={LABEL_CLASS}>Friendly vibe &amp; etiquette tags (optional)</p>
            <div className="flex flex-wrap gap-2">
              {VIBE_TAG_PRESETS.map((tag) => {
                const active = form.vibeTags.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleFormVibeTag(tag)}
                    className={`min-h-[36px] px-3 py-1 rounded-full border text-xs font-medium transition-colors ${
                      active
                        ? 'border-[#1F4E3D] bg-[#E8F0EC] text-[#1F4E3D]'
                        : 'border-[#D4CBB9] bg-white text-[#4A4742] hover:bg-[#EFEAE0]'
                    }`}
                  >
                    {tag}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Friendly Pace Groups */}
          <div className="pt-2 border-t border-[#ECE6DA] space-y-3">
            <label className="flex items-center gap-2.5 text-sm font-medium text-[#222629] cursor-pointer">
              <input
                type="checkbox"
                checked={form.usePaceGroups}
                onChange={(e) => toggleUsePaceGroups(e.target.checked)}
                className="w-4 h-4 rounded border-[#D4CBB9] text-[#1F4E3D] focus:ring-[#1F4E3D]"
              />
              Offer friendly pace groups inside this ride (up to 3)
            </label>
            {form.usePaceGroups && (
              <div className="space-y-2.5 pl-1">
                {form.paceGroups.map((pg, idx) => (
                  <div
                    key={pg.id}
                    className="grid grid-cols-1 sm:grid-cols-[120px_1fr_1fr_auto] gap-2 items-center bg-[#F8F5EE] border border-[#E4DDD0] rounded-xl p-2.5"
                  >
                    <select
                      aria-label={`Pace group ${idx + 1} label`}
                      value={pg.label}
                      onChange={(e) => {
                        const val = e.target.value as PaceGroupLabel;
                        setForm((prev) => ({
                          ...prev,
                          paceGroups: prev.paceGroups.map((x) =>
                            x.id === pg.id ? { ...x, label: val } : x
                          ),
                        }));
                      }}
                      className={SELECT_CLASS}
                    >
                      {PACE_GROUP_LABELS.map((lbl) => (
                        <option key={lbl} value={lbl}>
                          {lbl}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={pg.note ?? ''}
                      onChange={(e) => {
                        const val = e.target.value;
                        setForm((prev) => ({
                          ...prev,
                          paceGroups: prev.paceGroups.map((x) =>
                            x.id === pg.id ? { ...x, note: val } : x
                          ),
                        }));
                      }}
                      placeholder="Short note (optional)"
                      aria-label={`Pace group ${idx + 1} note`}
                      className={INPUT_CLASS}
                    />
                    <input
                      type="text"
                      value={pg.leaderName ?? ''}
                      onChange={(e) => {
                        const val = e.target.value;
                        setForm((prev) => ({
                          ...prev,
                          paceGroups: prev.paceGroups.map((x) =>
                            x.id === pg.id ? { ...x, leaderName: val } : x
                          ),
                        }));
                      }}
                      placeholder="Leader name (optional)"
                      aria-label={`Pace group ${idx + 1} leader`}
                      className={INPUT_CLASS}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          paceGroups: prev.paceGroups.filter((x) => x.id !== pg.id),
                        }))
                      }
                      aria-label={`Remove pace group ${pg.label}`}
                      className="p-2 text-[#6A645B] hover:text-[#9E3A2F]"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ))}
                {form.paceGroups.length < 3 && (
                  <button
                    type="button"
                    onClick={addFormPaceGroup}
                    className="text-xs font-medium text-[#1F4E3D] hover:underline inline-flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    Add another pace group
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Planned Café / Route Stops */}
          <div>
            <label className={LABEL_CLASS} htmlFor="ride-stop-input">
              Planned coffee / route stops (optional)
            </label>
            <div className="flex gap-2">
              <input
                id="ride-stop-input"
                type="text"
                value={newStopInput}
                onChange={(e) => setNewStopInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addPlannedStop();
                  }
                }}
                placeholder="e.g., Winot Coffee & Bakery (Niwot)"
                className={INPUT_CLASS}
              />
              <button
                type="button"
                onClick={addPlannedStop}
                className="min-h-[42px] px-4 py-2 rounded-xl border border-[#D4CBB9] text-xs font-medium text-[#222629] hover:bg-[#EFEAE0] whitespace-nowrap"
              >
                Add
              </button>
            </div>
            {form.plannedStops.length > 0 && (
              <div className="flex flex-wrap gap-2 mt-2.5">
                {form.plannedStops.map((stop) => (
                  <span
                    key={stop}
                    className="inline-flex items-center gap-1.5 text-xs bg-[#FBF3E2] text-[#8C4D18] border border-[#EBDAB6] px-2.5 py-1 rounded-full"
                  >
                    <Coffee className="w-3 h-3 shrink-0" aria-hidden="true" />
                    {stop}
                    <button
                      type="button"
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          plannedStops: prev.plannedStops.filter((s) => s !== stop),
                        }))
                      }
                      aria-label={`Remove stop ${stop}`}
                      className="hover:text-[#9E3A2F]"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          <div>
            <label className={LABEL_CLASS} htmlFor="ride-desc">
              Description
            </label>
            <textarea
              id="ride-desc"
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Share coffee stop plans, regroups, tire recommendations, and who will feel welcome."
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label className={LABEL_CLASS} htmlFor="ride-link">
              Optional external route link
            </label>
            <input
              id="ride-link"
              type="url"
              value={form.routeLink}
              onChange={(e) => setForm({ ...form, routeLink: e.target.value })}
              placeholder="https://..."
              className={INPUT_CLASS}
            />
          </div>

          {formError && (
            <p className="text-sm text-[#9E3A2F]" role="alert">
              {formError}
            </p>
          )}

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#E4DDD0]">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="min-h-[44px] px-4 py-2 rounded-xl text-sm font-medium text-[#4A4742] hover:bg-[#EFEAE0]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[44px] px-6 py-2 rounded-xl bg-[#1F4E3D] text-white text-sm font-medium hover:bg-[#183D30]"
            >
              {editingRideId ? 'Save Changes' : 'Publish Ride'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Participants & Ride Discussion Modal */}
      <Modal
        open={Boolean(participantsRide)}
        onClose={() => {
          setParticipantsRideId(null);
          setRideCommentText('');
        }}
        title={participantsRide?.title ?? 'Participants'}
        subtitle={
          participantsRide
            ? `${formatEventDate(participantsRide.date)} · ${participantsRide.generalStartLocation}`
            : undefined
        }
        size="md"
      >
        {participantsRide?.plannedStops && participantsRide.plannedStops.length > 0 && (
          <p className="text-xs text-[#5C5852] mb-4 flex items-center gap-1.5 bg-[#FBF3E2]/60 border border-[#EBDAB6] px-3 py-2 rounded-xl">
            <Coffee className="w-3.5 h-3.5 shrink-0 text-[#8A5C12]" aria-hidden="true" />
            <span>Coffee/stop: {participantsRide.plannedStops.join(' · ')}</span>
          </p>
        )}

        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-[#6A645B] mb-1">
            Participants ({participantsList.length})
          </h3>
          {participantsList.length === 0 ? (
            <p className="text-sm text-[#5C5852] py-2">
              No riders have RSVP’d yet. Be the first to join!
            </p>
          ) : (
            <div className="divide-y divide-[#ECE6DA]">
              {participantsList.map((rp) => {
                const p = getProfile(rp.userId);
                if (!p) return null;
                const matchedGroup = participantsRide?.paceGroups?.find(
                  (g) => g.id === rp.paceGroupId
                );
                return (
                  <div key={rp.id} className="py-3 flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setParticipantsRideId(null);
                        navigate('profile', { viewingProfileId: p.userId });
                      }}
                      className="flex items-center gap-3 text-left min-w-0"
                    >
                      <Avatar profile={p} size="sm" />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#222629] truncate">
                          {p.displayName}
                        </p>
                        <p className="text-xs text-[#6A645B] truncate">{p.generalLocation}</p>
                      </div>
                    </button>
                    <div className="text-right shrink-0">
                      <span className="text-xs font-medium text-[#5C5852] whitespace-nowrap block">
                        {rp.status === 'going' ? 'Going' : 'Interested'}
                      </span>
                      {matchedGroup && (
                        <span className="inline-flex items-center gap-1.5 text-[11px] text-[#1F4E3D] font-medium">
                          <TrailDifficultyMarker label={matchedGroup.label} />
                          {matchedGroup.label} group
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Expandable Ride Discussion */}
        {participantsRide && (
          <div className="mt-5 pt-4 border-t border-[#E4DDD0]">
            <button
              type="button"
              onClick={() => setShowDiscussion((v) => !v)}
              className="w-full flex items-center justify-between text-left py-1"
            >
              <span className="inline-flex items-center gap-2 text-sm font-semibold text-[#222629]">
                <MessageCircle className="w-4 h-4 text-[#1F4E3D]" aria-hidden="true" />
                Ride Discussion ({participantsRideComments.length})
              </span>
              {showDiscussion ? (
                <ChevronUp className="w-4 h-4 text-[#6A645B]" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-4 h-4 text-[#6A645B]" aria-hidden="true" />
              )}
            </button>

            {showDiscussion && (
              <div className="mt-3 space-y-3">
                {participantsRideComments.length === 0 ? (
                  <p className="text-xs text-[#6A645B]">
                    No comments yet. Ask about parking, tire choice, or coffee stops.
                  </p>
                ) : (
                  <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
                    {participantsRideComments.map((c) => {
                      const author = getProfile(c.authorId);
                      return (
                        <div
                          key={c.id}
                          className="flex items-start gap-2.5 bg-[#F8F5EE] border border-[#ECE6DA] rounded-xl p-3"
                        >
                          <Avatar profile={author} size="xs" />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-baseline justify-between gap-2">
                              <span className="text-xs font-semibold text-[#222629]">
                                {author?.displayName ?? 'Rider'}
                              </span>
                              <span className="text-[11px] text-[#6A645B] whitespace-nowrap">
                                {formatRelativeTime(c.createdAt)}
                              </span>
                            </div>
                            <p className="text-xs text-[#4A4742] mt-1 leading-relaxed">
                              {c.content}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!rideCommentText.trim()) return;
                    addRideComment(participantsRide.id, rideCommentText);
                    setRideCommentText('');
                  }}
                  className="flex gap-2"
                >
                  <input
                    type="text"
                    value={rideCommentText}
                    onChange={(e) => setRideCommentText(e.target.value)}
                    placeholder="Ask a quick question or share a note…"
                    aria-label="Add a comment to this ride"
                    className={INPUT_CLASS}
                  />
                  <button
                    type="submit"
                    disabled={!rideCommentText.trim()}
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-[#1F4E3D] text-white text-xs font-medium hover:bg-[#183D30] disabled:opacity-40 whitespace-nowrap"
                  >
                    Post
                  </button>
                </form>
              </div>
            )}
          </div>
        )}

        {participantsRide && (() => {
          const canLogFromModal =
            participantsRide.status !== 'cancelled' &&
            participantsRide.date <= todayIso &&
            (participantsRide.organizerId === state.currentUserId ||
              participantsList.some(
                (p) => p.userId === state.currentUserId && p.status === 'going'
              ));
          const loggedFromModal = state.rideActivities.find(
            (a) => a.ownerId === state.currentUserId && a.rideEventId === participantsRide.id
          );
          return (
            <div className="mt-5 pt-4 border-t border-[#E4DDD0] space-y-2.5">
              {canLogFromModal && (
                <button
                  type="button"
                  onClick={() => {
                    setParticipantsRideId(null);
                    handleLogCompletedRide(participantsRide);
                  }}
                  className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-[#1F4E3D] text-white text-sm font-medium hover:bg-[#183D30] inline-flex items-center justify-center gap-2"
                >
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  {loggedFromModal ? 'View Logged Ride' : 'Log Completed Ride'}
                </button>
              )}
              {participantsRide.organizerId !== state.currentUserId && (
                <button
                  type="button"
                  onClick={() => {
                    setParticipantsRideId(null);
                    navigate('messages', { activeMessageUserId: participantsRide.organizerId });
                  }}
                  className="w-full min-h-[44px] px-4 py-2 rounded-xl border border-[#D4CBB9] text-sm font-medium text-[#222629] hover:bg-[#EFEAE0]"
                >
                  Message Organizer
                </button>
              )}
            </div>
          );
        })()}
      </Modal>

      {/* Private Ride Log Confirmation after logging an upcoming ride */}
      <Modal
        open={Boolean(loggedConfirmActivity)}
        onClose={() => setLoggedConfirmActivity(null)}
        title="Saved privately to your Ride Log"
        subtitle={loggedConfirmActivity?.title}
        size="sm"
      >
        <p className="text-sm text-[#4A4742] leading-relaxed">
          Want to capture a quick memory or photo from this ride?
        </p>
        <p className="text-xs text-[#6A645B] mt-2">
          Nothing has been posted to the feed. Fellow confirmed riders will be pre-filled as companions if you open a journal.
        </p>
        <div className="flex flex-col sm:flex-row-reverse items-stretch sm:items-center gap-2.5 mt-6">
          <button
            type="button"
            onClick={() => {
              if (!loggedConfirmActivity) return;
              const targetId = loggedConfirmActivity.id;
              setLoggedConfirmActivity(null);
              navigate('my-cycling', {
                activeMyCyclingTab: 'journal',
                journalEditorActivityId: targetId,
              });
            }}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#1F4E3D] text-white text-sm font-medium hover:bg-[#183D30] whitespace-nowrap"
          >
            Add Ride Journal
          </button>
          <button
            type="button"
            onClick={() => setLoggedConfirmActivity(null)}
            className="min-h-[44px] px-4 py-2.5 rounded-xl border border-[#D4CBB9] text-sm font-medium text-[#222629] hover:bg-[#EFEAE0] whitespace-nowrap"
          >
            Done
          </button>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmCancelRideId)}
        title="Cancel this ride?"
        message="Riders who RSVP’d will see this ride marked as cancelled in local discovery. You can leave it visible as cancelled for transparency."
        confirmLabel="Cancel Ride"
        destructive
        onConfirm={() => {
          if (confirmCancelRideId) cancelRideEvent(confirmCancelRideId);
        }}
        onCancel={() => setConfirmCancelRideId(null)}
      />
    </div>
  );
}
