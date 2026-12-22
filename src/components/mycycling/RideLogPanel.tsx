import React, { useEffect, useState } from 'react';
import {
  Bike,
  BookOpen,
  CloudSun,
  Link2,
  Lock,
  Plus,
  ShieldAlert,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  CyclingDiscipline,
  GpsPrivacyMode,
  RideActivity,
  Visibility,
} from '../../types/domain';
import { useApp } from '../../store/AppContext';
import {
  ConfirmDialog,
  EmptyState,
  INPUT_CLASS,
  LABEL_CLASS,
  Modal,
  SafeImage,
  SELECT_CLASS,
  VisibilityMeta,
} from '../ui/Primitives';
import { calcAvgSpeedMph, formatDuration, formatEventDate } from '../../utils/format';
import { fetchRideDateWeather } from '../../services/weather';
import { parseGpxFile } from '../../utils/gpx';
import { RideDetailModal } from './RideDetailModal';

function localTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function rideTempLabel(weatherSummary?: string): string | null {
  if (!weatherSummary) return null;
  const match = weatherSummary.match(/(-?\d+(?:\.\d+)?)\s*°\s*F/i);
  return match ? `${match[1]}°F` : null;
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

const GPS_OPTIONS: { value: GpsPrivacyMode; title: string; desc: string }[] = [
  {
    value: 'keep_private',
    title: 'Keep route private',
    desc: 'Default. Your route path is never displayed to others.',
  },
  {
    value: 'stats_only',
    title: 'Share statistics only',
    desc: 'Only distance, duration, and general area may be shown.',
  },
  {
    value: 'protected_route',
    title: 'Share protected route',
    desc: 'Dims and trims the first and last ~10% of the route preview.',
  },
  {
    value: 'full_route',
    title: 'Share full route',
    desc: 'Shows the full path, including exact start and end locations.',
  },
];

function RoutePrivacyPreview({
  routePoints,
  privacyMode,
}: {
  routePoints?: [number, number][];
  privacyMode: GpsPrivacyMode;
}) {
  if (privacyMode === 'keep_private' || privacyMode === 'stats_only') {
    return (
      <div className="rounded-xl border border-[#E4DDD0] bg-[#F8F5EE] px-4 py-6 text-center space-y-2">
        <div className="w-10 h-10 rounded-full bg-[#E8F0EC] text-[#1F4E3D] flex items-center justify-center mx-auto">
          <Lock className="w-5 h-5" aria-hidden="true" />
        </div>
        <p className="text-sm font-semibold text-[#222629]">Route hidden from other riders</p>
        <p className="text-xs text-[#5C5852]">
          {privacyMode === 'keep_private'
            ? 'Your GPS track stays private on your device and is never displayed to others.'
            : 'Only summary stats (distance, duration, general area) are eligible to share.'}
        </p>
      </div>
    );
  }

  if (!routePoints || routePoints.length < 2) {
    return (
      <div className="rounded-xl border border-[#E4DDD0] bg-[#F8F5EE] px-4 py-5 text-center space-y-1.5">
        <p className="text-sm font-medium text-[#222629]">No route coordinates attached</p>
        <p className="text-xs text-[#5C5852]">
          Upload a real .gpx file to preview how your route geometry is rendered under this setting.
        </p>
      </div>
    );
  }

  const width = 420;
  const height = 180;
  const pad = 20;

  const lats = routePoints.map((p) => p[0]);
  const lons = routePoints.map((p) => p[1]);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLon = Math.min(...lons);
  const maxLon = Math.max(...lons);
  const midLatRad = ((minLat + maxLat) / 2) * (Math.PI / 180);
  const cosLat = Math.max(0.2, Math.cos(midLatRad));

  const spanX = Math.max(1e-6, (maxLon - minLon) * cosLat);
  const spanY = Math.max(1e-6, maxLat - minLat);
  const availW = width - pad * 2;
  const availH = height - pad * 2;
  const scale = Math.min(availW / spanX, availH / spanY);
  const offsetX = pad + (availW - spanX * scale) / 2;
  const offsetY = pad + (availH - spanY * scale) / 2;

  const projected: [number, number][] = routePoints.map(([lat, lon]) => [
    offsetX + (lon - minLon) * cosLat * scale,
    height - (offsetY + (lat - minLat) * scale),
  ]);

  const toPath = (pts: [number, number][]) =>
    pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ');

  const total = projected.length;
  const trimCount = Math.max(1, Math.floor(total * 0.1));
  const startSeg = projected.slice(0, trimCount + 1);
  const middleSeg =
    total > trimCount * 2 + 1 ? projected.slice(trimCount, total - trimCount) : [];
  const endSeg = projected.slice(Math.max(0, total - trimCount - 1));

  const firstPt = projected[0];
  const lastPt = projected[total - 1];

  return (
    <div className="rounded-xl border border-[#E4DDD0] bg-[#F8F5EE] p-3 space-y-2.5">
      <div className="rounded-lg bg-white border border-[#ECE6DA] overflow-hidden">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto block"
          role="img"
          aria-label={
            privacyMode === 'protected_route'
              ? 'Protected route preview with start and end segments dimmed and dashed'
              : 'Full route preview showing start and end points'
          }
        >
          {/* Subtle topographic grid lines */}
          <path
            d={`M 0 ${height * 0.33} H ${width} M 0 ${height * 0.66} H ${width} M ${width * 0.33} 0 V ${height} M ${width * 0.66} 0 V ${height}`}
            stroke="#ECE6DA"
            strokeWidth="1"
          />

          {privacyMode === 'protected_route' ? (
            <>
              {startSeg.length >= 2 && (
                <path
                  d={toPath(startSeg)}
                  fill="none"
                  stroke="#9AA59F"
                  strokeWidth="3"
                  strokeDasharray="5 5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}
              {middleSeg.length >= 2 && (
                <path
                  d={toPath(middleSeg)}
                  fill="none"
                  stroke="#1F4E3D"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}
              {endSeg.length >= 2 && (
                <path
                  d={toPath(endSeg)}
                  fill="none"
                  stroke="#9AA59F"
                  strokeWidth="3"
                  strokeDasharray="5 5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}
            </>
          ) : (
            <>
              <path
                d={toPath(projected)}
                fill="none"
                stroke="#1F4E3D"
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx={firstPt[0]} cy={firstPt[1]} r="5" fill="#1F4E3D" stroke="#fff" strokeWidth="2" />
              <circle cx={lastPt[0]} cy={lastPt[1]} r="5" fill="#8A5C12" stroke="#fff" strokeWidth="2" />
            </>
          )}
        </svg>
      </div>

      {privacyMode === 'protected_route' ? (
        <p className="text-xs text-[#6E4927] leading-relaxed">
          Start &amp; end trimmed preview (trimming alone does not guarantee anonymity).
        </p>
      ) : (
        <p className="text-xs text-[#9E3A2F] leading-relaxed">
          Notice: start (green) and end (amber) locations are fully visible on this route preview.
        </p>
      )}
    </div>
  );
}

const DEMO_FILE_RIDES = [
  {
    title: 'Table Mountain Sunset Loop (Demo File)',
    distanceMiles: 16.8,
    durationMinutes: 74,
    discipline: 'Gravel' as CyclingDiscipline,
    generalLocation: 'Golden, CO',
    elevationFeet: 910,
    notes: 'Selected demonstration ride (FIT/GPX/TCX parsing will be added in a future build).',
  },
  {
    title: 'Cherry Creek Morning Glide (Demo File)',
    distanceMiles: 22.4,
    durationMinutes: 98,
    discipline: 'Road' as CyclingDiscipline,
    generalLocation: 'Denver, CO',
    elevationFeet: 430,
    notes: 'Selected demonstration ride representing a future connected-file import.',
  },
];

export function RideLogPanel() {
  const {
    state,
    nav,
    currentUserProfile,
    createRideActivity,
    updateRideActivity,
    deleteRideActivity,
    navigate,
    showToast,
  } = useApp();

  const [entryMode, setEntryMode] = useState<'manual' | 'upload' | 'connected'>('manual');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [detailActivityId, setDetailActivityId] = useState<string | null>(nav.focusedActivityId);
  const [gpsPreviewActivity, setGpsPreviewActivity] = useState<RideActivity | null>(null);
  const [pendingConfirmAfterGps, setPendingConfirmAfterGps] = useState<RideActivity | null>(null);
  const [savedRideConfirm, setSavedRideConfirm] = useState<RideActivity | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [gpxError, setGpxError] = useState<string | null>(null);
  const [gpxLoading, setGpxLoading] = useState(false);
  const [isDragActive, setIsDragActive] = useState(false);

  useEffect(() => {
    if (nav.focusedActivityId) {
      setDetailActivityId(nav.focusedActivityId);
    }
  }, [nav.focusedActivityId]);

  const myBikes = state.bikes.filter((b) => b.ownerId === state.currentUserId);
  const myActivities = state.rideActivities
    .filter((a) => a.ownerId === state.currentUserId)
    .sort((a, b) => b.date.localeCompare(a.date));

  // Manual form state
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(localTodayIso);
  const [distanceMiles, setDistanceMiles] = useState('');
  const [durationMinutes, setDurationMinutes] = useState('');
  const [discipline, setDiscipline] = useState<CyclingDiscipline>('Road');
  const [generalLocation, setGeneralLocation] = useState(currentUserProfile.generalLocation);
  const [elevationFeet, setElevationFeet] = useState('');
  const [bikeId, setBikeId] = useState<string>(myBikes[0]?.id ?? '');
  const [otherBikeLabel, setOtherBikeLabel] = useState('');
  const [notes, setNotes] = useState('');
  const [weatherSummary, setWeatherSummary] = useState('');
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [weatherNotice, setWeatherNotice] = useState<string | null>(null);
  const [gpxWeatherLoading, setGpxWeatherLoading] = useState(false);
  const [gpxWeatherNotice, setGpxWeatherNotice] = useState<string | null>(null);
  const [visibility, setVisibility] = useState<Visibility>('private'); // ALWAYS defaults to private
  const [hasGpsData, setHasGpsData] = useState(false);
  const [gpsPrivacy, setGpsPrivacy] = useState<GpsPrivacyMode>('keep_private');
  const [formError, setFormError] = useState<string | null>(null);

  const liveAvgSpeed = calcAvgSpeedMph(Number(distanceMiles), Number(durationMinutes));

  const applyRideDateWeather = async (
    city: string,
    rideDate: string
  ): Promise<{ summary?: string; notice?: string }> => {
    const data = await fetchRideDateWeather(city, rideDate);
    if (!data) {
      return { notice: 'Weather unavailable right now — you can type a note manually.' };
    }
    if (!data.available) {
      return {
        notice:
          data.reason === 'NWS observations cover the last 7 days'
            ? 'NWS observations cover the last 7 days — you can type the ride weather manually.'
            : data.reason || 'Weather is not available for that ride date — you can type a note manually.',
      };
    }
    if (data.summary) return { summary: data.summary };
    if (typeof data.tempF === 'number' && data.weatherLabel) {
      return {
        summary: `${data.tempF}°F · ${data.weatherLabel} · ${data.windMph ?? 0} mph wind`,
      };
    }
    return { notice: 'Weather unavailable right now — you can type a note manually.' };
  };

  const handleFetchRideDateWeather = async () => {
    const city = generalLocation.trim() || currentUserProfile.generalLocation;
    if (!city || !date) return;
    setWeatherLoading(true);
    setWeatherNotice(null);
    const result = await applyRideDateWeather(city, date);
    setWeatherLoading(false);
    if (result.summary) {
      setWeatherSummary(result.summary);
    } else if (result.notice) {
      setWeatherNotice(result.notice);
    }
  };

  const handleFetchGpxRideWeather = async () => {
    if (!gpsPreviewActivity) return;
    const city = gpsPreviewActivity.generalLocation.trim() || currentUserProfile.generalLocation;
    if (!city) return;
    setGpxWeatherLoading(true);
    setGpxWeatherNotice(null);
    const result = await applyRideDateWeather(city, gpsPreviewActivity.date);
    setGpxWeatherLoading(false);
    if (result.summary) {
      updateRideActivity(gpsPreviewActivity.id, { weatherSummary: result.summary });
      setGpsPreviewActivity({ ...gpsPreviewActivity, weatherSummary: result.summary });
    } else if (result.notice) {
      setGpxWeatherNotice(result.notice);
    }
  };

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setDate(localTodayIso());
    setDistanceMiles('');
    setDurationMinutes('');
    setDiscipline('Road');
    setGeneralLocation(currentUserProfile.generalLocation);
    setElevationFeet('');
    setBikeId(myBikes[0]?.id ?? '');
    setOtherBikeLabel('');
    setNotes('');
    setWeatherSummary('');
    setWeatherNotice(null);
    setVisibility('private');
    setHasGpsData(false);
    setGpsPrivacy('keep_private');
    setFormError(null);
  };

  const openEdit = (act: RideActivity) => {
    setEditingId(act.id);
    setTitle(act.title);
    setDate(act.date);
    setDistanceMiles(String(act.distanceMiles));
    setDurationMinutes(String(act.durationMinutes));
    setDiscipline(act.discipline);
    setGeneralLocation(act.generalLocation);
    setElevationFeet(act.elevationFeet ? String(act.elevationFeet) : '');
    if (!act.bikeId && act.otherBikeLabel) {
      setBikeId('__other__');
      setOtherBikeLabel(act.otherBikeLabel);
    } else {
      setBikeId(act.bikeId ?? '');
      setOtherBikeLabel('');
    }
    setNotes(act.notes ?? '');
    setWeatherSummary(act.weatherSummary ?? '');
    setWeatherNotice(null);
    setVisibility(act.visibility);
    setHasGpsData(Boolean(act.hasGpsData));
    setGpsPrivacy(act.gpsPrivacy);
    setFormError(null);
    setEntryMode('manual');
    setModalOpen(true);
  };

  const handleSaveManual = (e: React.FormEvent) => {
    e.preventDefault();
    const dist = Number(distanceMiles);
    const dur = Number(durationMinutes);
    if (!title.trim()) return setFormError('Please enter a ride title.');
    if (!dist || dist <= 0) return setFormError('Enter a valid distance in miles.');
    if (!dur || dur <= 0) return setFormError('Enter a valid duration in minutes.');

    const isOtherBike = bikeId === '__other__';
    const payload = {
      title: title.trim(),
      date,
      distanceMiles: dist,
      durationMinutes: dur,
      discipline,
      generalLocation: generalLocation.trim() || currentUserProfile.generalLocation,
      elevationFeet: elevationFeet ? Number(elevationFeet) : undefined,
      notes: notes.trim() || undefined,
      weatherSummary: weatherSummary.trim() || undefined,
      bikeId: isOtherBike ? undefined : bikeId || undefined,
      otherBikeLabel: isOtherBike
        ? otherBikeLabel.trim() || 'Other bike (borrowed / demo / rental)'
        : undefined,
      source: 'manual' as const,
      hasGpsData,
      gpsPrivacy,
      visibility,
    };

    if (editingId) {
      updateRideActivity(editingId, payload);
      setModalOpen(false);
      resetForm();
    } else {
      const created = createRideActivity(payload);
      setModalOpen(false);
      resetForm();
      setSavedRideConfirm(created);
    }
  };

  const handleSelectDemoRide = (demo: (typeof DEMO_FILE_RIDES)[number]) => {
    const created = createRideActivity({
      ...demo,
      date: '2026-12-20',
      bikeId: myBikes[0]?.id,
      source: 'file_demo',
      hasGpsData: true,
      gpsPrivacy: 'keep_private',
      visibility: 'private',
    });
    setModalOpen(false);
    setPendingConfirmAfterGps(created);
    setGpsPreviewActivity(created);
  };

  const handleGpxFile = async (file: File) => {
    setGpxError(null);
    setGpxLoading(true);
    try {
      const parsed = await parseGpxFile(file);
      const created = createRideActivity({
        title: parsed.title,
        date: parsed.date,
        distanceMiles: parsed.distanceMiles,
        durationMinutes: parsed.durationMinutes,
        discipline: 'Road',
        generalLocation: currentUserProfile.generalLocation,
        elevationFeet: parsed.elevationFeet,
        notes: parsed.durationEstimated
          ? `Imported from ${file.name} (${parsed.pointCount} track points). Duration estimated from distance because timestamps were missing.`
          : `Imported from ${file.name} (${parsed.pointCount} track points).`,
        bikeId: myBikes[0]?.id,
        source: 'gpx_file',
        hasGpsData: true,
        routePoints: parsed.routePoints,
        gpsPrivacy: 'keep_private',
        visibility: 'private',
      });
      setModalOpen(false);
      setPendingConfirmAfterGps(created);
      setGpsPreviewActivity(created);
      setGpxWeatherNotice(null);
      showToast(`Imported ${parsed.title} (${parsed.distanceMiles.toFixed(1)} mi) privately.`);
    } catch (err) {
      setGpxError(err instanceof Error ? err.message : 'Unable to parse this .gpx file.');
    } finally {
      setGpxLoading(false);
    }
  };

  const closeGpsPreview = () => {
    setGpsPreviewActivity(null);
    if (pendingConfirmAfterGps) {
      const next = pendingConfirmAfterGps;
      setPendingConfirmAfterGps(null);
      setSavedRideConfirm(next);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-xs text-[#5C5852] leading-relaxed">
          New rides default to Private and are never automatically published to the social feed.
        </p>
        <button
          type="button"
          onClick={() => {
            resetForm();
            setEntryMode('manual');
            setModalOpen(true);
          }}
          className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#E09F3E] text-[#222629] text-sm font-semibold hover:bg-[#C88A2B] transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 self-start sm:self-center"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          Log a Ride
        </button>
      </div>

      {/* Chronological ride cards connected along a vertical dotted trail spine */}
      {myActivities.length === 0 ? (
        <EmptyState
          icon={<Bike className="w-5 h-5" />}
          title="No rides logged yet"
          description="Record any ride manually—no GPS device required. Keep it private or add a story in your Ride Journal."
        />
      ) : (
        <div className="relative pl-8 sm:pl-10 space-y-6">
          {/* Vertical dotted trail spine */}
          <div
            aria-hidden="true"
            className="absolute left-[11px] sm:left-[13px] top-5 bottom-8 border-l-2 border-dashed border-[#C4B49A]"
          />

          {myActivities.map((act) => {
            const bike = state.bikes.find((b) => b.id === act.bikeId);
            const journal = state.rideJournals.find((j) => j.rideActivityId === act.id);
            const avgSpeed = calcAvgSpeedMph(act.distanceMiles, act.durationMinutes);
            const photoUrl = journal?.photos[0]?.url;
            const tempLabel = rideTempLabel(act.weatherSummary);
            const metaTail = tempLabel ?? formatDuration(act.durationMinutes);

            return (
              <div key={act.id} className="relative">
                {/* Double-ringed milepost node */}
                <span
                  aria-hidden="true"
                  title={journal ? 'Ride with journal' : 'Logged ride'}
                  className="absolute -left-8 sm:-left-10 top-5 w-[22px] h-[22px] sm:w-6 sm:h-6 rounded-full bg-[#F6F3EC] flex items-center justify-center"
                >
                  <span className="w-full h-full rounded-full border-[2.5px] border-[#222629] bg-[#1F4E3D] flex items-center justify-center shadow-[0_0_0_2px_#F6F3EC]">
                    <span className="w-2 h-2 rounded-full bg-[#E09F3E]" />
                  </span>
                </span>

                <article className="bg-[#FDFBF7] border border-[#E8E0D2] rounded-[22px] overflow-hidden shadow-[0_10px_28px_rgba(34,38,41,0.08)] hover:border-[#D4CBB9] transition-colors">
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => setDetailActivityId(act.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setDetailActivityId(act.id);
                      }
                    }}
                    aria-label={`View details for ${act.title}`}
                    className="text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1F4E3D]"
                  >
                    {photoUrl && (
                      <div className="relative">
                        <SafeImage
                          src={photoUrl}
                          alt={journal?.photos[0]?.caption || act.title}
                          className="w-full aspect-[16/9] sm:aspect-[2.15/1] rounded-none"
                        />
                        {journal && (
                          <span
                            className="absolute left-4 -bottom-5 w-11 h-11 rounded-full bg-[#E09F3E] text-[#FDFBF7] shadow-[0_4px_12px_rgba(34,38,41,0.18)] flex items-center justify-center"
                            title="Ride journal attached"
                          >
                            <BookOpen className="w-5 h-5" aria-hidden="true" />
                          </span>
                        )}
                      </div>
                    )}

                    <div className={`px-5 pb-4 ${photoUrl ? 'pt-8' : 'pt-5'} space-y-2.5`}>
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="font-display-editorial text-[1.45rem] sm:text-[1.65rem] leading-tight text-[#222629] hover:text-[#1F4E3D] transition-colors">
                            {act.title}
                          </h3>
                          <p className="mt-2 text-sm text-[#3F3C38] tabular-nums">
                            <span>{act.distanceMiles.toFixed(1)} mi</span>
                            <span className="mx-1.5 text-[#E09F3E]" aria-hidden="true">
                              ·
                            </span>
                            <span>{act.discipline}</span>
                            <span className="mx-1.5 text-[#E09F3E]" aria-hidden="true">
                              ·
                            </span>
                            <span>{metaTail}</span>
                          </p>
                          <p className="mt-1.5 text-xs text-[#6A645B]">
                            {formatEventDate(act.date)}
                            <span className="mx-1.5 text-[#C4B49A]" aria-hidden="true">
                              ·
                            </span>
                            {act.generalLocation}
                            {act.isSample && (
                              <>
                                <span className="mx-1.5 text-[#C4B49A]" aria-hidden="true">
                                  ·
                                </span>
                                <span className="text-[#8A5C12]">Sample data</span>
                              </>
                            )}
                          </p>
                          {act.weatherSummary && !tempLabel && (
                            <p className="mt-1.5 inline-flex items-center gap-1.5 text-xs text-[#2B5B84] bg-[#EDF3F8] border border-[#D4DFE8] px-2.5 py-0.5 rounded-md">
                              <CloudSun className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              <span>{act.weatherSummary}</span>
                            </p>
                          )}
                        </div>

                        <div className="flex items-center gap-3 shrink-0">
                          {!photoUrl && journal && (
                            <span
                              className="w-9 h-9 rounded-full bg-[#E09F3E] text-[#FDFBF7] flex items-center justify-center"
                              title="Ride journal attached"
                            >
                              <BookOpen className="w-4 h-4" aria-hidden="true" />
                            </span>
                          )}
                          <VisibilityMeta visibility={act.visibility} />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-[#ECE6DA] text-sm">
                        <div>
                          <span className="block text-xs text-[#6A645B]">Duration</span>
                          <span className="font-semibold text-[#222629] tabular-nums">
                            {formatDuration(act.durationMinutes)}
                          </span>
                        </div>
                        <div>
                          <span className="block text-xs text-[#6A645B]">Avg speed</span>
                          <span className="font-semibold text-[#222629] tabular-nums">
                            {avgSpeed ? `${avgSpeed} mph` : '—'}
                          </span>
                        </div>
                        <div className="col-span-2">
                          <span className="block text-xs text-[#6A645B]">Bike used</span>
                          <span className="font-medium text-[#222629] truncate block">
                            {bike
                              ? `${bike.manufacturer} ${bike.model}`
                              : act.otherBikeLabel || 'Not specified'}
                          </span>
                        </div>
                      </div>

                      {act.notes && (
                        <p className="text-sm text-[#4A4742] leading-relaxed">{act.notes}</p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 border-t border-[#ECE6DA]">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          if (journal) {
                            navigate('my-cycling', {
                              activeMyCyclingTab: 'journal',
                              focusedJournalId: journal.id,
                            });
                          } else {
                            navigate('my-cycling', {
                              activeMyCyclingTab: 'journal',
                              journalEditorActivityId: act.id,
                            });
                          }
                        }}
                        className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                          journal
                            ? 'bg-[#FBF3E2] text-[#8A5C12] hover:bg-[#F5E6C8]'
                            : 'bg-[#E8F0EC] text-[#1F4E3D] hover:bg-[#D7E6DF]'
                        }`}
                      >
                        <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                        {journal ? 'Open Ride Journal' : 'Add Ride Journal'}
                      </button>
                      {act.hasGpsData && (
                        <button
                          type="button"
                          onClick={() => {
                            setPendingConfirmAfterGps(null);
                            setGpxWeatherNotice(null);
                            setGpsPreviewActivity(act);
                          }}
                          className="min-h-[38px] px-3.5 py-1.5 rounded-lg border border-[#D4CBB9] text-xs font-medium text-[#222629] hover:bg-[#EFEAE0] inline-flex items-center gap-1.5 whitespace-nowrap"
                        >
                          <ShieldAlert className="w-3.5 h-3.5 text-[#E09F3E]" aria-hidden="true" />
                          GPS Privacy ({GPS_OPTIONS.find((o) => o.value === act.gpsPrivacy)?.title})
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openEdit(act)}
                        className="min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium text-[#4A4742] hover:bg-[#EFEAE0] hover:text-[#222629]"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteId(act.id)}
                        aria-label={`Delete ${act.title}`}
                        className="min-h-[38px] px-2.5 py-1.5 rounded-lg text-[#6A645B] hover:bg-[#FBECEA] hover:text-[#9E3A2F]"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </article>
              </div>
            );
          })}
        </div>
      )}

      {/* Log Ride Modal (3 methods) */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit Ride Entry' : 'Record a Ride'}
        subtitle="Saved privately to your Ride Log. Never posted automatically."
        size="lg"
      >
        {!editingId && (
          <div
            className="inline-flex items-center p-1 bg-[#E9E3D8] rounded-xl mb-5 w-full sm:w-auto"
            role="tablist"
            aria-label="Ride entry method"
          >
            <button
              type="button"
              role="tab"
              aria-selected={entryMode === 'manual'}
              onClick={() => setEntryMode('manual')}
              className={`flex-1 sm:flex-initial min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap ${
                entryMode === 'manual' ? 'bg-white text-[#222629] shadow-xs' : 'text-[#5C5852]'
              }`}
            >
              Manual Entry
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={entryMode === 'upload'}
              onClick={() => setEntryMode('upload')}
              className={`flex-1 sm:flex-initial min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap ${
                entryMode === 'upload' ? 'bg-white text-[#222629] shadow-xs' : 'text-[#5C5852]'
              }`}
            >
              File Upload
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={entryMode === 'connected'}
              onClick={() => setEntryMode('connected')}
              className={`flex-1 sm:flex-initial min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap ${
                entryMode === 'connected' ? 'bg-white text-[#222629] shadow-xs' : 'text-[#5C5852]'
              }`}
            >
              Connected Services
            </button>
          </div>
        )}

        {entryMode === 'manual' && (
          <form onSubmit={handleSaveManual} className="space-y-4">
            <div>
              <label className={LABEL_CLASS} htmlFor="act-title">
                Ride title
              </label>
              <input
                id="act-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Saturday Morning Coffee Loop"
                className={INPUT_CLASS}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className={LABEL_CLASS} htmlFor="act-date">
                  Date
                </label>
                <input
                  id="act-date"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className={LABEL_CLASS} htmlFor="act-dist">
                  Distance (miles)
                </label>
                <input
                  id="act-dist"
                  type="number"
                  step="0.1"
                  min="0.1"
                  value={distanceMiles}
                  onChange={(e) => setDistanceMiles(e.target.value)}
                  placeholder="24.5"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className={LABEL_CLASS} htmlFor="act-dur">
                  Duration (minutes)
                </label>
                <input
                  id="act-dur"
                  type="number"
                  min="1"
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(e.target.value)}
                  placeholder="105"
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            {liveAvgSpeed && (
              <p className="text-xs text-[#1F4E3D] bg-[#E8F0EC] rounded-lg px-3.5 py-2 tabular-nums">
                Calculated average speed: {liveAvgSpeed} mph
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={LABEL_CLASS} htmlFor="act-disc">
                  Cycling discipline
                </label>
                <select
                  id="act-disc"
                  value={discipline}
                  onChange={(e) => setDiscipline(e.target.value as CyclingDiscipline)}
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
                <label className={LABEL_CLASS} htmlFor="act-loc">
                  General location
                </label>
                <input
                  id="act-loc"
                  type="text"
                  value={generalLocation}
                  onChange={(e) => setGeneralLocation(e.target.value)}
                  placeholder="Westminster, CO"
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={LABEL_CLASS} htmlFor="act-bike">
                  Bike used (from Garage)
                </label>
                <select
                  id="act-bike"
                  value={bikeId}
                  onChange={(e) => {
                    const nextVal = e.target.value;
                    setBikeId(nextVal);
                    if (nextVal !== '__other__') setOtherBikeLabel('');
                  }}
                  className={SELECT_CLASS}
                >
                  <option value="">No bike selected</option>
                  {myBikes.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.manufacturer} {b.model} ({b.nickname})
                    </option>
                  ))}
                  <option value="__other__">Other (borrowed, demo, or rental)</option>
                </select>
                {bikeId === '__other__' && (
                  <div className="mt-2.5">
                    <label className={LABEL_CLASS} htmlFor="act-other-bike">
                      Bike description (optional)
                    </label>
                    <input
                      id="act-other-bike"
                      type="text"
                      value={otherBikeLabel}
                      onChange={(e) => setOtherBikeLabel(e.target.value)}
                      placeholder="e.g., Rental road bike in Santa Fe, Shop demo gravel bike"
                      className={INPUT_CLASS}
                    />
                  </div>
                )}
              </div>
              <div>
                <label className={LABEL_CLASS} htmlFor="act-elev">
                  Elevation gain (ft, optional)
                </label>
                <input
                  id="act-elev"
                  type="number"
                  min="0"
                  value={elevationFeet}
                  onChange={(e) => setElevationFeet(e.target.value)}
                  placeholder="850"
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                <label className="text-sm font-medium text-[#222629]" htmlFor="act-weather">
                  Weather stamp (optional)
                </label>
                <button
                  type="button"
                  onClick={() => void handleFetchRideDateWeather()}
                  disabled={weatherLoading}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#2B5B84] hover:text-[#1F4E3D] hover:underline disabled:opacity-50"
                >
                  <CloudSun className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  {weatherLoading ? 'Checking weather…' : 'Fetch weather for ride date'}
                </button>
              </div>
              <input
                id="act-weather"
                type="text"
                value={weatherSummary}
                onChange={(e) => setWeatherSummary(e.target.value)}
                placeholder="e.g., 56°F · Partly Cloudy · 7 mph wind"
                className={INPUT_CLASS}
              />
              {weatherNotice && (
                <p className="text-xs text-[#6A645B] mt-1">{weatherNotice}</p>
              )}
            </div>

            <div>
              <label className={LABEL_CLASS} htmlFor="act-notes">
                Notes (optional)
              </label>
              <textarea
                id="act-notes"
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="How did the ride feel? Weather, stops, road conditions…"
                className={INPUT_CLASS}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#ECE6DA]">
              <div>
                <label className={LABEL_CLASS} htmlFor="act-vis">
                  Ride visibility
                </label>
                <select
                  id="act-vis"
                  value={visibility}
                  onChange={(e) => setVisibility(e.target.value as Visibility)}
                  className={SELECT_CLASS}
                >
                  <option value="private">Private (Default)</option>
                  <option value="connections">Connections</option>
                  <option value="public">Public</option>
                </select>
              </div>
              <div className="flex items-end pb-1">
                <label className="inline-flex items-center gap-2.5 text-sm text-[#222629] cursor-pointer min-h-[42px]">
                  <input
                    type="checkbox"
                    checked={hasGpsData}
                    onChange={(e) => setHasGpsData(e.target.checked)}
                    className="w-4 h-4 accent-[#1F4E3D]"
                  />
                  Mark as containing GPS data
                </label>
              </div>
            </div>

            {hasGpsData && (
              <div className="rounded-xl border border-[#E5C9A8] bg-[#FBF3E2] p-4 space-y-2">
                <p className="text-sm font-medium text-[#7A4213]">
                  Your GPS ride may reveal sensitive locations, including your home or workplace.
                </p>
                <p className="text-xs text-[#6E4927]">
                  Demonstration privacy preview: choose your preference below. Real route trimming is planned for a future build.
                </p>
                <select
                  aria-label="GPS privacy mode"
                  value={gpsPrivacy}
                  onChange={(e) => setGpsPrivacy(e.target.value as GpsPrivacyMode)}
                  className={SELECT_CLASS}
                >
                  {GPS_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.title}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {formError && (
              <p className="text-sm text-[#9E3A2F]" role="alert">
                {formError}
              </p>
            )}

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#E4DDD0]">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="min-h-[44px] px-4 py-2 rounded-xl text-sm font-medium text-[#4A4742] hover:bg-[#EFEAE0]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[44px] px-6 py-2 rounded-xl bg-[#1F4E3D] text-white text-sm font-medium hover:bg-[#183D30]"
              >
                {editingId ? 'Save Changes' : 'Save to Ride Log'}
              </button>
            </div>
          </form>
        )}

        {entryMode === 'upload' && (
          <div className="space-y-5">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragActive(true);
              }}
              onDragLeave={() => setIsDragActive(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragActive(false);
                const file = e.dataTransfer.files?.[0];
                if (file) void handleGpxFile(file);
              }}
              className={`rounded-2xl border border-dashed p-6 text-center space-y-3 transition-colors ${
                isDragActive
                  ? 'border-[#1F4E3D] bg-[#E8F0EC]'
                  : 'border-[#D4CBB9] bg-[#F8F5EE]'
              }`}
            >
              <Upload className="w-7 h-7 text-[#1F4E3D] mx-auto" aria-hidden="true" />
              <h3 className="text-base font-semibold text-[#222629]">
                Upload a .GPX ride file
              </h3>
              <p className="text-sm text-[#4A4742] max-w-md mx-auto leading-relaxed">
                Parsed privately right in your browser. Distance, duration, elevation, and route privacy preview are computed locally—nothing is uploaded to a server or posted to the feed.
              </p>
              <label className="inline-flex items-center justify-center min-h-[42px] px-4 py-2 rounded-xl bg-[#1F4E3D] text-white text-sm font-medium hover:bg-[#183D30] cursor-pointer">
                {gpxLoading ? 'Parsing .gpx…' : 'Choose .gpx File'}
                <input
                  type="file"
                  accept=".gpx"
                  className="hidden"
                  disabled={gpxLoading}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      void handleGpxFile(file);
                    }
                    e.target.value = '';
                  }}
                />
              </label>
              {gpxError && (
                <p className="text-xs font-medium text-[#9E3A2F]" role="alert">
                  {gpxError}
                </p>
              )}
            </div>

            <div className="space-y-2.5">
              <p className="text-sm font-medium text-[#222629]">
                Or try a sample file
              </p>
              {DEMO_FILE_RIDES.map((demo) => (
                <button
                  key={demo.title}
                  type="button"
                  onClick={() => handleSelectDemoRide(demo)}
                  className="w-full text-left p-4 rounded-xl border border-[#E4DDD0] bg-white hover:border-[#1F4E3D] transition-colors flex items-center justify-between gap-4"
                >
                  <div>
                    <p className="text-sm font-semibold text-[#222629]">{demo.title}</p>
                    <p className="text-xs text-[#5C5852] mt-0.5 tabular-nums">
                      {demo.distanceMiles} mi · {formatDuration(demo.durationMinutes)} · {demo.discipline} · {demo.generalLocation}
                    </p>
                  </div>
                  <span className="text-xs font-medium text-[#1F4E3D] shrink-0">Use Demo</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {entryMode === 'connected' && (
          <div className="space-y-3">
            <p className="text-sm text-[#4A4742] leading-relaxed mb-4">
              Third-party ride imports are planned for a future release. OAuth connections are not active in Build 1.
            </p>
            {[
              { name: 'Strava', desc: 'Automatic activity sync without importing segments or leaderboards.' },
              { name: 'Garmin Connect', desc: 'Pull completed rides and bike mileage directly into your private log.' },
              { name: 'MapMyRide', desc: 'Sync recreational road and path outings with default-private visibility.' },
            ].map((service) => (
              <div
                key={service.name}
                className="p-4 rounded-xl border border-[#E4DDD0] bg-[#F8F5EE] flex items-center justify-between gap-4"
              >
                <div className="flex items-start gap-3">
                  <Link2 className="w-4 h-4 text-[#6A645B] mt-1 shrink-0" aria-hidden="true" />
                  <div>
                    <p className="text-sm font-semibold text-[#222629]">{service.name}</p>
                    <p className="text-xs text-[#5C5852] mt-0.5">{service.desc}</p>
                  </div>
                </div>
                <span className="text-xs font-medium text-[#6A645B] whitespace-nowrap shrink-0">
                  Coming Soon
                </span>
              </div>
            ))}
          </div>
        )}
      </Modal>

      {/* GPS Privacy Warning Preview Modal */}
      <Modal
        open={Boolean(gpsPreviewActivity)}
        onClose={closeGpsPreview}
        title="GPS Route Privacy Preview"
        subtitle="Routes default to private and are never included automatically in shared posts."
        size="md"
      >
        {gpsPreviewActivity && (
          <div className="space-y-4">
            <div className="rounded-xl border border-[#E5C9A8] bg-[#FBF3E2] p-4 flex items-start gap-3">
              <ShieldAlert className="w-5 h-5 text-[#8A5C12] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="text-sm font-semibold text-[#7A4213]">
                  Your GPS ride may reveal sensitive locations, including your home or workplace.
                </p>
                <p className="text-xs text-[#6E4927] mt-1 leading-relaxed">
                  For your safety, rides default to keeping the route private. Choose how you would like this ride configured.
                </p>
              </div>
            </div>

            <RoutePrivacyPreview
              routePoints={gpsPreviewActivity.routePoints}
              privacyMode={gpsPreviewActivity.gpsPrivacy}
            />

            <div className="rounded-xl border border-[#D4DFE8] bg-[#F2F6FA] p-3.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-medium text-[#222629]">Ride-date weather</p>
                <button
                  type="button"
                  onClick={() => void handleFetchGpxRideWeather()}
                  disabled={gpxWeatherLoading}
                  className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium text-[#2B5B84] border border-[#D4E2EE] bg-white hover:bg-[#EDF3F8] disabled:opacity-50"
                >
                  <CloudSun className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  {gpxWeatherLoading ? 'Checking weather…' : 'Fetch weather for ride date'}
                </button>
              </div>
              <p className="text-xs text-[#5C5852] leading-relaxed">
                Uses the GPX ride date and your general city only. Route coordinates stay on this device.
              </p>
              {gpsPreviewActivity.weatherSummary && (
                <p className="text-xs font-medium text-[#2B5B84]">{gpsPreviewActivity.weatherSummary}</p>
              )}
              {gpxWeatherNotice && (
                <p className="text-xs text-[#6A645B]">{gpxWeatherNotice}</p>
              )}
            </div>

            <div className="space-y-2.5">
              {GPS_OPTIONS.map((opt) => {
                const selected = gpsPreviewActivity.gpsPrivacy === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      updateRideActivity(gpsPreviewActivity.id, { gpsPrivacy: opt.value });
                      setGpsPreviewActivity({ ...gpsPreviewActivity, gpsPrivacy: opt.value });
                    }}
                    className={`w-full text-left p-3.5 rounded-xl border transition-colors ${
                      selected
                        ? 'border-[#1F4E3D] bg-[#E8F0EC]'
                        : 'border-[#E4DDD0] bg-white hover:bg-[#F8F5EE]'
                    }`}
                  >
                    <p className="text-sm font-semibold text-[#222629]">{opt.title}</p>
                    <p className="text-xs text-[#5C5852] mt-0.5">{opt.desc}</p>
                  </button>
                );
              })}
            </div>

            <div className="flex justify-end pt-3 border-t border-[#E4DDD0]">
              <button
                type="button"
                onClick={closeGpsPreview}
                className="min-h-[42px] px-5 py-2 rounded-xl bg-[#1F4E3D] text-white text-sm font-medium hover:bg-[#183D30]"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Post-Log Confirmation Modal — never posts to feed */}
      <Modal
        open={Boolean(savedRideConfirm)}
        onClose={() => setSavedRideConfirm(null)}
        title="Ride saved to your Ride Log"
        subtitle={savedRideConfirm?.title}
        size="sm"
      >
        <p className="text-sm text-[#4A4742] leading-relaxed">
          Your completed ride is saved privately in your Ride Log and has not been posted to the feed. Would you like to write the story behind it?
        </p>
        <div className="flex flex-col sm:flex-row-reverse items-stretch sm:items-center gap-2.5 mt-6">
          <button
            type="button"
            onClick={() => {
              if (!savedRideConfirm) return;
              const targetId = savedRideConfirm.id;
              setSavedRideConfirm(null);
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
            onClick={() => setSavedRideConfirm(null)}
            className="min-h-[44px] px-4 py-2.5 rounded-xl border border-[#D4CBB9] text-sm font-medium text-[#222629] hover:bg-[#EFEAE0] whitespace-nowrap"
          >
            Done
          </button>
        </div>
      </Modal>

      {/* Ride Detail Modal */}
      <RideDetailModal
        activityId={detailActivityId}
        onClose={() => setDetailActivityId(null)}
        onEditRide={(act) => openEdit(act)}
        onDeleteRide={(id) => setDeleteId(id)}
      />

      <ConfirmDialog
        open={Boolean(deleteId)}
        title="Delete this ride entry?"
        message="This permanently removes the ride activity, its attached Ride Journal, and any shared journal post from your local browser storage."
        confirmLabel="Delete Ride"
        destructive
        onConfirm={() => {
          if (deleteId) deleteRideActivity(deleteId);
        }}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  );
}
