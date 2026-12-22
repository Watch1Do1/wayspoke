import React, { useState } from 'react';
import {
  Bike,
  BookOpen,
  Compass,
  MapPin,
  MessageSquare,
  RotateCcw,
  Settings,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import {
  CyclingDiscipline,
  ExperienceLevel,
  PaceLabel,
  RideVibe,
  RidingDay,
  Terrain,
  Visibility,
} from '../../types/domain';
import { useApp } from '../../store/AppContext';
import {
  Avatar,
  ConfirmDialog,
  INPUT_CLASS,
  LABEL_CLASS,
  Modal,
  SafeImage,
  SELECT_CLASS,
  VisibilityMeta,
} from '../ui/Primitives';
import { PostCard } from '../feed/PostCard';
import { formatDuration, formatEventDate } from '../../utils/format';
import { RideDetailModal } from '../mycycling/RideDetailModal';

type ProfileTab = 'about' | 'posts' | 'rides' | 'journals' | 'garage' | 'connections';

const TABS: { id: ProfileTab; label: string }[] = [
  { id: 'about', label: 'About' },
  { id: 'posts', label: 'Posts' },
  { id: 'rides', label: 'Rides' },
  { id: 'journals', label: 'Journals' },
  { id: 'garage', label: 'Garage' },
  { id: 'connections', label: 'Connections' },
];

const DISCIPLINES: CyclingDiscipline[] = [
  'Road',
  'Gravel',
  'Mountain',
  'Touring',
  'Hybrid & Casual',
  'E-Bike',
  'Commuting',
];
const TERRAINS: Terrain[] = ['Paved Road', 'Multi-Use Path', 'Gravel', 'Mixed Surface', 'Singletrack'];
const DAYS: RidingDay[] = [
  'Weekday Mornings',
  'Weekday Evenings',
  'Saturday Mornings',
  'Sunday Mornings',
  'Flexible',
];

export function ProfileSection() {
  const {
    state,
    nav,
    getProfile,
    isFollowing,
    getConnectionWith,
    canViewVisibility,
    toggleFollow,
    sendConnectionRequest,
    respondToConnection,
    updateCurrentProfile,
    setOnboardingOpen,
    resetDemoData,
    navigate,
  } = useApp();

  const targetUserId = nav.viewingProfileId ?? state.currentUserId;
  const profile = getProfile(targetUserId) ?? state.profiles[0];
  const isMe = profile.userId === state.currentUserId;

  const [tab, setTab] = useState<ProfileTab>('about');
  const [editOpen, setEditOpen] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [detailActivityId, setDetailActivityId] = useState<string | null>(null);

  // Edit profile local form state
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [generalLocation, setGeneralLocation] = useState(profile.generalLocation);
  const [bio, setBio] = useState(profile.bio);
  const [experienceLevel, setExperienceLevel] = useState<ExperienceLevel>(profile.experienceLevel);
  const [typicalPace, setTypicalPace] = useState<PaceLabel>(profile.typicalPace);
  const [rideStyle, setRideStyle] = useState<RideVibe>(profile.rideStyle);
  const [interests, setInterests] = useState<CyclingDiscipline[]>(profile.interests);
  const [terrainPreferences, setTerrainPreferences] = useState<Terrain[]>(profile.terrainPreferences);
  const [preferredDays, setPreferredDays] = useState<RidingDay[]>(profile.preferredDays);
  const [distMin, setDistMin] = useState(String(profile.preferredDistanceMin));
  const [distMax, setDistMax] = useState(String(profile.preferredDistanceMax));
  const [rideHistVis, setRideHistVis] = useState<Visibility>(profile.privacy.rideHistoryVisibility);
  const [garageVis, setGarageVis] = useState<Visibility>(profile.privacy.garageVisibility);
  const [useRideHistPersonalization, setUseRideHistPersonalization] = useState<boolean>(
    profile.privacy.useRideHistoryForPersonalization !== false
  );

  const openEditProfile = () => {
    setDisplayName(profile.displayName);
    setGeneralLocation(profile.generalLocation);
    setBio(profile.bio);
    setExperienceLevel(profile.experienceLevel);
    setTypicalPace(profile.typicalPace);
    setRideStyle(profile.rideStyle);
    setInterests(profile.interests);
    setTerrainPreferences(profile.terrainPreferences);
    setPreferredDays(profile.preferredDays);
    setDistMin(String(profile.preferredDistanceMin));
    setDistMax(String(profile.preferredDistanceMax));
    setRideHistVis(profile.privacy.rideHistoryVisibility);
    setGarageVis(profile.privacy.garageVisibility);
    setUseRideHistPersonalization(profile.privacy.useRideHistoryForPersonalization !== false);
    setEditOpen(true);
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    updateCurrentProfile({
      displayName: displayName.trim() || profile.displayName,
      generalLocation: generalLocation.trim() || profile.generalLocation,
      bio: bio.trim(),
      experienceLevel,
      typicalPace,
      rideStyle,
      interests: interests.length > 0 ? interests : ['Road'],
      terrainPreferences,
      preferredDays,
      preferredDistanceMin: Number(distMin) || 15,
      preferredDistanceMax: Math.max(Number(distMin) || 15, Number(distMax) || 35),
      privacy: {
        ...profile.privacy,
        rideHistoryVisibility: rideHistVis,
        garageVisibility: garageVis,
        useRideHistoryForPersonalization: useRideHistPersonalization,
      },
    });
    setEditOpen(false);
  };

  const toggleItem = <T,>(list: T[], item: T): T[] =>
    list.includes(item) ? list.filter((x) => x !== item) : [...list, item];

  const following = isFollowing(profile.userId);
  const conn = getConnectionWith(profile.userId);

  const followerCount = state.follows.filter((f) => f.followingId === profile.userId).length;
  const acceptedConnections = state.connections.filter(
    (c) =>
      c.status === 'accepted' &&
      (c.requesterId === profile.userId || c.recipientId === profile.userId)
  );
  const userPosts = state.socialPosts.filter((p) => p.authorId === profile.userId);

  const canSeeRideHistory = canViewVisibility(
    profile.userId,
    profile.privacy.rideHistoryVisibility
  );
  const visibleRides = canSeeRideHistory
    ? state.rideActivities.filter(
        (a) => a.ownerId === profile.userId && canViewVisibility(profile.userId, a.visibility)
      )
    : [];

  const visibleJournals = state.rideJournals.filter(
    (j) => j.authorId === profile.userId && canViewVisibility(profile.userId, j.visibility)
  );

  const canSeeGarage = canViewVisibility(profile.userId, profile.privacy.garageVisibility);
  const visibleBikes = canSeeGarage
    ? state.bikes.filter(
        (b) => b.ownerId === profile.userId && canViewVisibility(profile.userId, b.visibility)
      )
    : [];
  const visibleGear = canSeeGarage
    ? (state.gearItems ?? []).filter(
        (g) => g.ownerId === profile.userId && canViewVisibility(profile.userId, g.visibility)
      )
    : [];

  return (
    <div className="space-y-6">
      {/* Profile Hero Card */}
      <article className="bg-[#FDFBF7] border border-[#E4DDD0] rounded-2xl overflow-hidden">
        <div className="relative h-40 sm:h-52">
          <SafeImage
            src={profile.coverImage}
            alt={`${profile.displayName}'s cycling cover`}
            className="w-full h-full"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/45 to-transparent" />
        </div>

        <div className="px-5 sm:px-6 pb-5">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 -mt-10 sm:-mt-12 relative z-10">
            <div className="flex items-start gap-4 min-w-0">
              <div className="rounded-full ring-4 ring-white bg-white shrink-0">
                <Avatar profile={profile} size="xl" />
              </div>
              <div className="pt-12 sm:pt-14 pb-1 min-w-0">
                <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#222629] leading-tight">
                  {profile.displayName}
                </h1>
                <p className="text-sm text-[#5C5852] flex items-center gap-1 mt-0.5">
                  <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    {profile.generalLocation} · {profile.experienceLevel}
                  </span>
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 sm:pt-14 sm:pb-1 shrink-0 sm:max-w-[52%] sm:justify-end">
              {isMe ? (
                <>
                  <button
                    type="button"
                    onClick={openEditProfile}
                    className="min-h-[42px] px-4 py-2 rounded-xl border border-[#D4CBB9] text-sm font-medium text-[#222629] hover:bg-[#EFEAE0] inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Settings className="w-4 h-4" aria-hidden="true" />
                    Edit Profile
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('my-cycling', { activeMyCyclingTab: 'log' })}
                    className="min-h-[42px] px-4 py-2 rounded-xl border border-[#D4CBB9] text-sm font-medium text-[#1F4E3D] hover:bg-[#E8F0EC] hover:border-[#1F4E3D] inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Bike className="w-4 h-4" aria-hidden="true" />
                    Open My Cycling
                  </button>
                  <button
                    type="button"
                    onClick={() => setOnboardingOpen(true)}
                    className="min-h-[42px] px-4 py-2 rounded-xl border border-[#D4CBB9] text-sm font-medium text-[#1F4E3D] hover:bg-[#E8F0EC] hover:border-[#1F4E3D] inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Compass className="w-4 h-4" aria-hidden="true" />
                    Try Rider Setup
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(true)}
                    className="min-h-[42px] px-3.5 py-2 rounded-xl text-xs font-medium text-[#6A645B] hover:bg-[#EFEAE0] hover:text-[#222629] inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    Reset Demo
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => toggleFollow(profile.userId)}
                    className={`min-h-[42px] px-4 py-2 rounded-xl border text-sm font-medium whitespace-nowrap ${
                      following
                        ? 'border-[#D4CBB9] bg-[#EFEAE0] text-[#222629]'
                        : 'border-[#D4CBB9] text-[#222629] hover:bg-[#EFEAE0]'
                    }`}
                  >
                    {following ? 'Following' : 'Follow'}
                  </button>

                  {conn?.status === 'accepted' ? (
                    <button
                      type="button"
                      onClick={() =>
                        navigate('messages', { activeMessageUserId: profile.userId })
                      }
                      className="min-h-[42px] px-4 py-2 rounded-xl bg-[#1F4E3D] text-white text-sm font-medium hover:bg-[#183D30] inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <MessageSquare className="w-4 h-4" aria-hidden="true" />
                      Message
                    </button>
                  ) : conn?.status === 'pending' ? (
                    conn.isIncoming ? (
                      <button
                        type="button"
                        onClick={() => respondToConnection(conn.id, true)}
                        className="min-h-[42px] px-4 py-2 rounded-xl bg-[#1F4E3D] text-white text-sm font-medium whitespace-nowrap"
                      >
                        Accept Connection
                      </button>
                    ) : (
                      <span className="min-h-[42px] px-4 py-2 rounded-xl bg-[#EFEAE0] text-[#5C5852] text-sm font-medium inline-flex items-center gap-1.5 whitespace-nowrap">
                        <UserCheck className="w-4 h-4" aria-hidden="true" />
                        Pending
                      </span>
                    )
                  ) : (
                    <button
                      type="button"
                      onClick={() => sendConnectionRequest(profile.userId)}
                      className="min-h-[42px] px-4 py-2 rounded-xl bg-[#1F4E3D] text-white text-sm font-medium hover:bg-[#183D30] inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <UserPlus className="w-4 h-4" aria-hidden="true" />
                      Connect
                    </button>
                  )}
                </>
              )}
            </div>
          </div>

          <p className="text-[15px] text-[#222629] leading-relaxed mt-4 max-w-2xl">
            {profile.bio}
          </p>

          <p className="text-xs text-[#6A645B] mt-3 tabular-nums">
            {profile.handle} · {followerCount} follower{followerCount === 1 ? '' : 's'} ·{' '}
            {acceptedConnections.length} connection{acceptedConnections.length === 1 ? '' : 's'}
            {profile.lookingForRiders ? ' · Open to riding partners' : ''}
          </p>
        </div>

        {/* Scrollable profile tabs */}
        <div
          className="px-5 sm:px-6 border-t border-[#E4DDD0] flex items-center gap-1 overflow-x-auto no-scrollbar"
          role="tablist"
          aria-label="Profile tabs"
        >
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`min-h-[46px] px-4 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                tab === t.id
                  ? 'border-[#1F4E3D] text-[#1F4E3D]'
                  : 'border-transparent text-[#5C5852] hover:text-[#222629]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </article>

      {/* Tab Content */}
      {tab === 'about' && (
        <section className="bg-[#FDFBF7] border border-[#E4DDD0] rounded-2xl p-6 grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#222629] mb-3">
              Riding Interests
            </h2>
            <p className="text-[#4A4742]">{profile.interests.join(' · ')}</p>

            <h3 className="font-display text-lg font-semibold text-[#222629] mt-5 mb-2">
              Preferred Terrain
            </h3>
            <p className="text-[#4A4742]">{profile.terrainPreferences.join(' · ')}</p>
          </div>

          <div className="space-y-3">
            <h2 className="font-display text-lg font-semibold text-[#222629]">
              Riding Preferences
            </h2>
            <div className="grid grid-cols-2 gap-y-3 gap-x-4">
              <div>
                <span className="block text-xs text-[#6A645B]">Typical distance</span>
                <span className="font-medium text-[#222629] tabular-nums">
                  {profile.preferredDistanceMin}–{profile.preferredDistanceMax} miles
                </span>
              </div>
              <div>
                <span className="block text-xs text-[#6A645B]">Typical pace</span>
                <span className="font-medium text-[#222629]">{profile.typicalPace}</span>
              </div>
              <div>
                <span className="block text-xs text-[#6A645B]">Atmosphere</span>
                <span className="font-medium text-[#222629]">
                  {profile.rideStyle}
                  {profile.dropPreference ? ` · ${profile.dropPreference}` : ''}
                </span>
              </div>
              <div>
                <span className="block text-xs text-[#6A645B]">Preferred days</span>
                <span className="font-medium text-[#222629]">
                  {profile.preferredDays.join(', ')}
                </span>
              </div>
            </div>
          </div>
        </section>
      )}

      {tab === 'posts' && (
        <div className="space-y-5 max-w-2xl">
          {userPosts.length === 0 ? (
            <div className="bg-[#FDFBF7] border border-[#E4DDD0] rounded-2xl p-8 text-center text-sm text-[#6A645B]">
              No social posts shared yet.
            </div>
          ) : (
            userPosts.map((post) => <PostCard key={post.id} post={post} />)
          )}
        </div>
      )}

      {tab === 'rides' && (
        <section className="bg-[#FDFBF7] border border-[#E4DDD0] rounded-2xl p-6">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="font-display text-xl font-semibold text-[#222629]">Ride History</h2>
            <VisibilityMeta visibility={profile.privacy.rideHistoryVisibility} />
          </div>
          {!canSeeRideHistory ? (
            <p className="text-sm text-[#6A645B]">
              This rider keeps their ride history visible only to{' '}
              {profile.privacy.rideHistoryVisibility === 'private' ? 'themselves' : 'connections'}.
            </p>
          ) : visibleRides.length === 0 ? (
            <p className="text-sm text-[#6A645B]">No rides visible under current privacy settings.</p>
          ) : (
            <div className="divide-y divide-[#ECE6DA]">
              {visibleRides.map((r) => {
                const rawJournal = state.rideJournals.find((j) => j.rideActivityId === r.id);
                const hasVisibleJournal = Boolean(
                  rawJournal &&
                    (isMe || canViewVisibility(rawJournal.authorId, rawJournal.visibility))
                );
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => {
                      if (isMe) {
                        navigate('my-cycling', {
                          activeMyCyclingTab: 'log',
                          focusedActivityId: r.id,
                        });
                      } else {
                        setDetailActivityId(r.id);
                      }
                    }}
                    className="w-full text-left py-3.5 first:pt-0 last:pb-0 flex flex-wrap items-center justify-between gap-3 group"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold text-[#222629] group-hover:text-[#1F4E3D] transition-colors">
                          {r.title}
                        </p>
                        {hasVisibleJournal && (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-[#1F4E3D]">
                            <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                            Journal
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#6A645B] mt-0.5 tabular-nums">
                        {formatEventDate(r.date)} · {r.generalLocation} · {r.discipline}
                      </p>
                    </div>
                    <div className="text-right text-xs text-[#4A4742] tabular-nums">
                      <span className="font-medium text-[#222629]">{r.distanceMiles.toFixed(1)} mi</span> ·{' '}
                      {formatDuration(r.durationMinutes)}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      )}

      {tab === 'journals' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {visibleJournals.length === 0 ? (
            <div className="md:col-span-2 bg-[#FDFBF7] border border-[#E4DDD0] rounded-2xl p-8 text-center text-sm text-[#6A645B]">
              No journals shared under current privacy settings.
            </div>
          ) : (
            visibleJournals.map((j) => {
              const act = state.rideActivities.find((a) => a.id === j.rideActivityId);
              const canSeeAct =
                act && (isMe || canViewVisibility(act.ownerId, act.visibility));
              return (
                <button
                  key={j.id}
                  type="button"
                  onClick={() =>
                    navigate('my-cycling', {
                      activeMyCyclingTab: 'journal',
                      focusedJournalId: j.id,
                    })
                  }
                  className="text-left bg-[#FDFBF7] border border-[#E4DDD0] rounded-2xl overflow-hidden hover:border-[#1F4E3D]/60 transition-colors group flex flex-col"
                >
                  {j.photos[0] && (
                    <SafeImage
                      src={j.photos[0].url}
                      alt={j.title}
                      className="w-full aspect-[16/9]"
                    />
                  )}
                  <div className="p-5 flex-1">
                    <p className="text-xs text-[#6A645B]">
                      {j.generalLocation}
                      {act && canSeeAct ? ` · From ride: ${act.title}` : ''}
                    </p>
                    <h3 className="font-display text-xl font-semibold text-[#222629] mt-1 group-hover:text-[#1F4E3D] transition-colors">
                      {j.title}
                    </h3>
                    <p className="text-sm text-[#4A4742] mt-2 line-clamp-3 leading-relaxed">
                      {j.story}
                    </p>
                  </div>
                </button>
              );
            })
          )}
        </div>
      )}

      {tab === 'garage' && (
        <section className="bg-[#FDFBF7] border border-[#E4DDD0] rounded-2xl p-6">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="font-display text-xl font-semibold text-[#222629]">Garage</h2>
            <VisibilityMeta visibility={profile.privacy.garageVisibility} />
          </div>
          {!canSeeGarage ? (
            <p className="text-sm text-[#6A645B]">
              This rider keeps their Garage visible only to{' '}
              {profile.privacy.garageVisibility === 'private' ? 'themselves' : 'connections'}.
            </p>
          ) : (
            <div className="space-y-6">
              {visibleBikes.length === 0 ? (
                <p className="text-sm text-[#6A645B]">No bikes listed publicly.</p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {visibleBikes.map((b) => (
                    <div key={b.id} className="rounded-xl border border-[#E4DDD0] overflow-hidden">
                      <SafeImage src={b.photoUrl} alt={`${b.manufacturer} ${b.model}`} className="w-full aspect-[16/10]" />
                      <div className="p-4">
                        <p className="text-xs text-[#6A645B]">
                          {b.year} · {b.type} · “{b.nickname}”
                        </p>
                        <p className="font-display text-lg font-semibold text-[#222629]">
                          {b.manufacturer} {b.model}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {visibleGear.length > 0 && (
                <div className="pt-5 border-t border-[#ECE6DA] space-y-3.5">
                  <h3 className="font-display text-lg font-semibold text-[#222629]">
                    Gear &amp; Equipment
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                    {visibleGear.map((g) => (
                      <div key={g.id} className="rounded-xl border border-[#E4DDD0] overflow-hidden bg-[#F8F5EE]">
                        {g.photoUrl && (
                          <SafeImage
                            src={g.photoUrl}
                            alt={`${g.brand} ${g.model}`}
                            className="w-full aspect-[16/10]"
                          />
                        )}
                        <div className="p-3.5 space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-xs text-[#6A645B]">{g.category}</p>
                            <VisibilityMeta visibility={g.visibility} />
                          </div>
                          <p className="font-display text-base font-semibold text-[#222629] leading-snug">
                            {g.brand} {g.model}
                          </p>
                          {g.notes && (
                            <p className="text-xs text-[#4A4742] leading-relaxed">{g.notes}</p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {tab === 'connections' && (
        <section className="bg-[#FDFBF7] border border-[#E4DDD0] rounded-2xl p-6">
          <h2 className="font-display text-xl font-semibold text-[#222629] mb-4">
            Connections ({acceptedConnections.length})
          </h2>
          {acceptedConnections.length === 0 ? (
            <p className="text-sm text-[#6A645B]">No accepted connections yet.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {acceptedConnections.map((c) => {
                const otherId =
                  c.requesterId === profile.userId ? c.recipientId : c.requesterId;
                const other = getProfile(otherId);
                if (!other) return null;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => navigate('profile', { viewingProfileId: other.userId })}
                    className="p-3.5 rounded-xl border border-[#E4DDD0] hover:border-[#1F4E3D] flex items-center gap-3 text-left transition-colors"
                  >
                    <Avatar profile={other} size="sm" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#222629] truncate">
                        {other.displayName}
                      </p>
                      <p className="text-xs text-[#6A645B] truncate">{other.generalLocation}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Edit Profile Modal */}
      <Modal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title="Edit Profile"
        size="lg"
      >
        <form onSubmit={handleSaveProfile} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={LABEL_CLASS} htmlFor="pr-name">
                Display name
              </label>
              <input
                id="pr-name"
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS} htmlFor="pr-loc">
                General location
              </label>
              <input
                id="pr-loc"
                type="text"
                value={generalLocation}
                onChange={(e) => setGeneralLocation(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div>
            <label className={LABEL_CLASS} htmlFor="pr-bio">
              Short biography
            </label>
            <textarea
              id="pr-bio"
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className={LABEL_CLASS} htmlFor="pr-exp">
                Experience level
              </label>
              <select
                id="pr-exp"
                value={experienceLevel}
                onChange={(e) => setExperienceLevel(e.target.value as ExperienceLevel)}
                className={SELECT_CLASS}
              >
                <option value="New to Cycling">New to Cycling</option>
                <option value="Recreational">Recreational</option>
                <option value="Experienced">Experienced</option>
                <option value="Competitive Amateur">Competitive Amateur</option>
              </select>
            </div>
            <div>
              <label className={LABEL_CLASS} htmlFor="pr-pace">
                Typical pace
              </label>
              <select
                id="pr-pace"
                value={typicalPace}
                onChange={(e) => setTypicalPace(e.target.value as PaceLabel)}
                className={SELECT_CLASS}
              >
                <option value="Casual (10–12 mph)">Casual (10–12 mph)</option>
                <option value="Moderate (13–15 mph)">Moderate (13–15 mph)</option>
                <option value="Brisk (16–18 mph)">Brisk (16–18 mph)</option>
                <option value="Spirited (19+ mph)">Spirited (19+ mph)</option>
              </select>
            </div>
            <div>
              <label className={LABEL_CLASS} htmlFor="pr-style">
                Style
              </label>
              <select
                id="pr-style"
                value={rideStyle}
                onChange={(e) => setRideStyle(e.target.value as RideVibe)}
                className={SELECT_CLASS}
              >
                <option value="Social">Social</option>
                <option value="Competitive">Competitive</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={LABEL_CLASS} htmlFor="pr-dmin">
                Preferred min miles
              </label>
              <input
                id="pr-dmin"
                type="number"
                value={distMin}
                onChange={(e) => setDistMin(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS} htmlFor="pr-dmax">
                Preferred max miles
              </label>
              <input
                id="pr-dmax"
                type="number"
                value={distMax}
                onChange={(e) => setDistMax(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div>
            <p className={LABEL_CLASS}>Riding interests</p>
            <div className="flex flex-wrap gap-2">
              {DISCIPLINES.map((d) => {
                const active = interests.includes(d);
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setInterests(toggleItem(interests, d))}
                    className={`min-h-[36px] px-3 py-1 rounded-lg border text-xs font-medium ${
                      active
                        ? 'border-[#1F4E3D] bg-[#E8F0EC] text-[#1F4E3D]'
                        : 'border-[#D4CBB9] text-[#4A4742]'
                    }`}
                  >
                    {d}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <p className={LABEL_CLASS}>Terrain preferences</p>
            <div className="flex flex-wrap gap-2">
              {TERRAINS.map((t) => {
                const active = terrainPreferences.includes(t);
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTerrainPreferences(toggleItem(terrainPreferences, t))}
                    className={`min-h-[36px] px-3 py-1 rounded-lg border text-xs font-medium ${
                      active
                        ? 'border-[#1F4E3D] bg-[#E8F0EC] text-[#1F4E3D]'
                        : 'border-[#D4CBB9] text-[#4A4742]'
                    }`}
                  >
                    {t}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <p className={LABEL_CLASS}>Preferred riding days</p>
            <div className="flex flex-wrap gap-2">
              {DAYS.map((day) => {
                const active = preferredDays.includes(day);
                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => setPreferredDays(toggleItem(preferredDays, day))}
                    className={`min-h-[36px] px-3 py-1 rounded-lg border text-xs font-medium ${
                      active
                        ? 'border-[#1F4E3D] bg-[#E8F0EC] text-[#1F4E3D]'
                        : 'border-[#D4CBB9] text-[#4A4742]'
                    }`}
                  >
                    {day}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#ECE6DA]">
            <div>
              <label className={LABEL_CLASS} htmlFor="pr-rvis">
                Profile ride history visibility
              </label>
              <select
                id="pr-rvis"
                value={rideHistVis}
                onChange={(e) => setRideHistVis(e.target.value as Visibility)}
                className={SELECT_CLASS}
              >
                <option value="private">Private</option>
                <option value="connections">Connections</option>
                <option value="public">Public</option>
              </select>
            </div>
            <div>
              <label className={LABEL_CLASS} htmlFor="pr-gvis">
                Profile Garage visibility
              </label>
              <select
                id="pr-gvis"
                value={garageVis}
                onChange={(e) => setGarageVis(e.target.value as Visibility)}
                className={SELECT_CLASS}
              >
                <option value="private">Private</option>
                <option value="connections">Connections</option>
                <option value="public">Public</option>
              </select>
            </div>
            <label className="sm:col-span-2 flex items-start gap-2.5 text-sm text-[#222629] bg-[#F8F5EE] border border-[#E4DDD0] rounded-xl p-3 cursor-pointer">
              <input
                type="checkbox"
                checked={useRideHistPersonalization}
                onChange={(e) => setUseRideHistPersonalization(e.target.checked)}
                className="w-4 h-4 mt-0.5 rounded border-[#D4CBB9] text-[#1F4E3D] focus:ring-[#1F4E3D]"
              />
              <span>
                Use my private ride log to personalize my feed (never shares or posts rides)
              </span>
            </label>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-[#E4DDD0]">
            <button
              type="button"
              onClick={() => setEditOpen(false)}
              className="min-h-[44px] px-4 py-2 rounded-xl text-sm font-medium text-[#4A4742] hover:bg-[#EFEAE0]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[44px] px-6 py-2 rounded-xl bg-[#1F4E3D] text-white text-sm font-medium hover:bg-[#183D30]"
            >
              Save Profile
            </button>
          </div>
        </form>
      </Modal>

      <RideDetailModal
        activityId={detailActivityId}
        onClose={() => setDetailActivityId(null)}
      />

      <ConfirmDialog
        open={confirmReset}
        title="Reset demonstration data?"
        message="This restores the original Colorado sample posts, rides, journals, bikes, and connections in your local browser storage."
        confirmLabel="Reset Data"
        destructive
        onConfirm={resetDemoData}
        onCancel={() => setConfirmReset(false)}
      />
    </div>
  );
}
