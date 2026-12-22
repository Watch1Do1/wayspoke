import React, { useMemo, useState } from 'react';
import { MapPin, Search, UserCheck, UserPlus, Users } from 'lucide-react';
import { CyclingDiscipline } from '../../types/domain';
import { useApp } from '../../store/AppContext';
import { computeRiderMatches } from '../../services/personalization';
import {
  Avatar,
  EmptyState,
  INPUT_CLASS,
  SELECT_CLASS,
} from '../ui/Primitives';

const INTEREST_OPTIONS: ('All' | CyclingDiscipline)[] = [
  'All',
  'Road',
  'Gravel',
  'Mountain',
  'Touring',
  'Hybrid & Casual',
  'E-Bike',
  'Commuting',
];

export function PeopleSection() {
  const {
    state,
    currentUserProfile,
    getProfile,
    isFollowing,
    getConnectionWith,
    toggleFollow,
    sendConnectionRequest,
    respondToConnection,
    toggleLookingForRiders,
    navigate,
  } = useApp();

  const [tab, setTab] = useState<'discover' | 'matching' | 'requests'>('discover');
  const [query, setQuery] = useState('');
  const [locationFilter, setLocationFilter] = useState('All');
  const [interestFilter, setInterestFilter] = useState<'All' | CyclingDiscipline>('All');

  const locations = useMemo(() => {
    const set = new Set(state.profiles.map((p) => p.generalLocation));
    return ['All', ...Array.from(set).sort()];
  }, [state.profiles]);

  const otherRiders = useMemo(() => {
    return state.profiles.filter((p) => {
      if (p.userId === state.currentUserId) return false;
      if (locationFilter !== 'All' && p.generalLocation !== locationFilter) return false;
      if (interestFilter !== 'All' && !p.interests.includes(interestFilter)) return false;
      if (query.trim()) {
        const q = query.toLowerCase();
        const hit =
          p.displayName.toLowerCase().includes(q) ||
          p.generalLocation.toLowerCase().includes(q) ||
          p.bio.toLowerCase().includes(q) ||
          p.interests.some((i) => i.toLowerCase().includes(q));
        if (!hit) return false;
      }
      return true;
    });
  }, [state.profiles, state.currentUserId, locationFilter, interestFilter, query]);

  const matches = useMemo(
    () => computeRiderMatches(currentUserProfile, state.profiles),
    [currentUserProfile, state.profiles]
  );

  const incomingRequests = state.connections.filter(
    (c) => c.recipientId === state.currentUserId && c.status === 'pending'
  );
  const outgoingRequests = state.connections.filter(
    (c) => c.requesterId === state.currentUserId && c.status === 'pending'
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#222629] tracking-tight">
            People
          </h1>
          <p className="text-sm text-[#5C5852] mt-1">
            Connect with cyclists who share your pace, terrain, and favorite riding days.
          </p>
        </div>

        <div
          className="inline-flex items-center p-1 bg-[#E9E3D8] rounded-xl self-start sm:self-auto"
          role="tablist"
          aria-label="People view"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'discover'}
            onClick={() => setTab('discover')}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
              tab === 'discover'
                ? 'bg-white text-[#222629] shadow-xs'
                : 'text-[#5C5852] hover:text-[#222629]'
            }`}
          >
            Browse
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'matching'}
            onClick={() => setTab('matching')}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
              tab === 'matching'
                ? 'bg-white text-[#222629] shadow-xs'
                : 'text-[#5C5852] hover:text-[#222629]'
            }`}
          >
            Matching
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'requests'}
            onClick={() => setTab('requests')}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
              tab === 'requests'
                ? 'bg-white text-[#222629] shadow-xs'
                : 'text-[#5C5852] hover:text-[#222629]'
            }`}
          >
            Requests{incomingRequests.length > 0 ? ` (${incomingRequests.length})` : ''}
          </button>
        </div>
      </div>

      {/* Looking for Riders Opt-In Banner */}
      <section className="bg-[#FDFBF7] border border-[#E4DDD0] rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h2 className="text-base font-semibold text-[#222629]">Looking for Riders</h2>
            <span className="text-xs font-medium text-[#5C5852]">
              · {currentUserProfile.lookingForRiders ? 'Enabled' : 'Off by default'}
            </span>
          </div>
          <p className="text-sm text-[#4A4742] mt-1 leading-relaxed max-w-2xl">
            Opt in to match with nearby cyclists based on pace, typical distance, terrain, and riding days. Exact locations and GPS coordinates are never shown.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            const next = !currentUserProfile.lookingForRiders;
            toggleLookingForRiders(next);
            if (next) setTab('matching');
          }}
          aria-pressed={currentUserProfile.lookingForRiders}
          className={`min-h-[44px] px-5 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap shrink-0 self-start sm:self-center ${
            currentUserProfile.lookingForRiders
              ? 'bg-[#EFEAE0] text-[#222629] hover:bg-[#E4DDD0]'
              : 'bg-[#1F4E3D] text-white hover:bg-[#183D30]'
          }`}
        >
          {currentUserProfile.lookingForRiders ? 'Turn Off Matching' : 'Turn On Matching'}
        </button>
      </section>

      {tab === 'discover' && (
        <>
          <div className="bg-[#FDFBF7] border border-[#E4DDD0] rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="relative">
              <Search
                className="w-4 h-4 text-[#6A645B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search riders…"
                aria-label="Search riders"
                className={`${INPUT_CLASS} pl-10`}
              />
            </div>
            <select
              aria-label="Filter by location"
              value={locationFilter}
              onChange={(e) => setLocationFilter(e.target.value)}
              className={SELECT_CLASS}
            >
              {locations.map((loc) => (
                <option key={loc} value={loc}>
                  {loc === 'All' ? 'All locations' : loc}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter by riding interest"
              value={interestFilter}
              onChange={(e) => setInterestFilter(e.target.value as 'All' | CyclingDiscipline)}
              className={SELECT_CLASS}
            >
              {INTEREST_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt === 'All' ? 'All riding interests' : opt}
                </option>
              ))}
            </select>
          </div>

          {otherRiders.length === 0 ? (
            <EmptyState
              icon={<Users className="w-5 h-5" />}
              title="No riders match those filters"
              description="Try clearing your search or choosing another Colorado area."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {otherRiders.map((rider) => {
                const following = isFollowing(rider.userId);
                const conn = getConnectionWith(rider.userId);

                return (
                  <article
                    key={rider.userId}
                    className="bg-[#FDFBF7] border border-[#E4DDD0] rounded-2xl p-5 flex flex-col justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-start gap-3.5">
                        <button
                          type="button"
                          onClick={() => navigate('profile', { viewingProfileId: rider.userId })}
                          className="shrink-0 rounded-full"
                        >
                          <Avatar profile={rider} size="lg" />
                        </button>
                        <div className="min-w-0">
                          <button
                            type="button"
                            onClick={() => navigate('profile', { viewingProfileId: rider.userId })}
                            className="text-lg font-semibold text-[#222629] hover:text-[#1F4E3D] transition-colors truncate block"
                          >
                            {rider.displayName}
                          </button>
                          <p className="text-xs text-[#5C5852] mt-0.5 flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>
                              {rider.generalLocation} · {rider.experienceLevel}
                            </span>
                          </p>
                          <p className="text-xs text-[#6A645B] mt-1">
                            {rider.interests.join(' · ')}
                          </p>
                        </div>
                      </div>

                      <p className="text-sm text-[#4A4742] mt-3.5 leading-relaxed">
                        {rider.bio}
                      </p>

                      <p className="text-xs text-[#5C5852] mt-3 pt-3 border-t border-[#ECE6DA] tabular-nums">
                        {rider.preferredDistanceMin}–{rider.preferredDistanceMax} mi · {rider.typicalPace} · {rider.rideStyle}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {conn?.status === 'accepted' ? (
                        <button
                          type="button"
                          onClick={() =>
                            navigate('messages', { activeMessageUserId: rider.userId })
                          }
                          className="min-h-[42px] flex-1 px-4 py-2 rounded-xl bg-[#E8F0EC] text-[#1F4E3D] text-sm font-medium hover:bg-[#D4E2DB] inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                        >
                          <UserCheck className="w-4 h-4" aria-hidden="true" />
                          Connected · Message
                        </button>
                      ) : conn?.status === 'pending' ? (
                        conn.isIncoming ? (
                          <button
                            type="button"
                            onClick={() => respondToConnection(conn.id, true)}
                            className="min-h-[42px] flex-1 px-4 py-2 rounded-xl bg-[#1F4E3D] text-white text-sm font-medium hover:bg-[#183D30] whitespace-nowrap"
                          >
                            Accept Request
                          </button>
                        ) : (
                          <span className="min-h-[42px] flex-1 px-4 py-2 rounded-xl bg-[#EFEAE0] text-[#5C5852] text-sm font-medium inline-flex items-center justify-center whitespace-nowrap">
                            Request Sent
                          </span>
                        )
                      ) : (
                        <button
                          type="button"
                          onClick={() => sendConnectionRequest(rider.userId)}
                          className="min-h-[42px] flex-1 px-4 py-2 rounded-xl bg-[#1F4E3D] text-white text-sm font-medium hover:bg-[#183D30] inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                        >
                          <UserPlus className="w-4 h-4" aria-hidden="true" />
                          Connect
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => toggleFollow(rider.userId)}
                        className={`min-h-[42px] px-4 py-2 rounded-xl border text-sm font-medium transition-colors whitespace-nowrap ${
                          following
                            ? 'border-[#D4CBB9] bg-[#EFEAE0] text-[#222629]'
                            : 'border-[#D4CBB9] text-[#222629] hover:bg-[#EFEAE0]'
                        }`}
                      >
                        {following ? 'Following' : 'Follow'}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}

      {tab === 'matching' && (
        <>
          {!currentUserProfile.lookingForRiders ? (
            <EmptyState
              icon={<Users className="w-5 h-5" />}
              title="Enable Looking for Riders to see matches"
              description="Matching is off by default so you stay in control. Once opted in, you’ll see compatible local riders who have also opted in."
              action={
                <button
                  type="button"
                  onClick={() => toggleLookingForRiders(true)}
                  className="min-h-[44px] px-6 py-2.5 rounded-xl bg-[#1F4E3D] text-white text-sm font-medium hover:bg-[#183D30]"
                >
                  Turn On Looking for Riders
                </button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {matches.map((match) => {
                const rider = match.profile;
                const conn = getConnectionWith(rider.userId);

                return (
                  <article
                    key={rider.userId}
                    className="bg-[#FDFBF7] border border-[#E4DDD0] rounded-2xl p-5 flex flex-col justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-start gap-3.5">
                        <Avatar profile={rider} size="lg" />
                        <div className="min-w-0">
                          <h3 className="text-lg font-semibold text-[#222629] truncate">
                            {rider.displayName}
                          </h3>
                          <p className="text-xs text-[#5C5852] mt-0.5">
                            {rider.generalLocation} · {rider.rideStyle}
                          </p>
                          <p className="text-xs text-[#6A645B] mt-1">
                            {rider.interests.join(' · ')}
                          </p>
                        </div>
                      </div>

                      <p className="mt-4 text-sm text-[#1F4E3D] bg-[#E8F0EC] rounded-xl px-4 py-3 leading-relaxed">
                        {match.explanation}
                      </p>

                      <div className="mt-3.5 grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
                        <div>
                          <span className="block text-[#6A645B]">Typical distance</span>
                          <span className="font-medium text-[#222629] tabular-nums">
                            {rider.preferredDistanceMin}–{rider.preferredDistanceMax} mi
                          </span>
                        </div>
                        <div>
                          <span className="block text-[#6A645B]">Preferred pace</span>
                          <span className="font-medium text-[#222629]">
                            {rider.typicalPace.split(' ')[0]}
                          </span>
                        </div>
                        {match.sharedInterests.length > 0 && (
                          <div className="col-span-2">
                            <span className="block text-[#6A645B]">Shared interests</span>
                            <span className="font-medium text-[#222629]">
                              {match.sharedInterests.join(', ')}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 pt-3 border-t border-[#ECE6DA]">
                      {conn?.status === 'accepted' ? (
                        <span className="min-h-[42px] flex-1 px-4 py-2 rounded-xl bg-[#EFEAE0] text-[#1F4E3D] text-sm font-medium inline-flex items-center justify-center">
                          Connected
                        </span>
                      ) : conn?.status === 'pending' ? (
                        <span className="min-h-[42px] flex-1 px-4 py-2 rounded-xl bg-[#EFEAE0] text-[#5C5852] text-sm font-medium inline-flex items-center justify-center">
                          Pending
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            sendConnectionRequest(
                              rider.userId,
                              `Matched via Looking for Riders: ${match.explanation}`
                            )
                          }
                          className="min-h-[42px] flex-1 px-4 py-2 rounded-xl bg-[#1F4E3D] text-white text-sm font-medium hover:bg-[#183D30] whitespace-nowrap"
                        >
                          Connect
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => navigate('profile', { viewingProfileId: rider.userId })}
                        className="min-h-[42px] px-4 py-2 rounded-xl border border-[#D4CBB9] text-sm font-medium text-[#222629] hover:bg-[#EFEAE0] whitespace-nowrap"
                      >
                        View Profile
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}

      {tab === 'requests' && (
        <div className="space-y-5">
          <section className="bg-[#FDFBF7] border border-[#E4DDD0] rounded-2xl p-5">
            <h2 className="font-display text-lg font-semibold text-[#222629] mb-3">
              Incoming Requests
            </h2>
            {incomingRequests.length === 0 ? (
              <p className="text-sm text-[#6A645B]">No pending incoming connection requests.</p>
            ) : (
              <div className="divide-y divide-[#ECE6DA]">
                {incomingRequests.map((req) => {
                  const sender = getProfile(req.requesterId);
                  if (!sender) return null;
                  return (
                    <div
                      key={req.id}
                      className="py-4 first:pt-1 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <Avatar profile={sender} size="md" />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#222629]">
                            {sender.displayName}
                          </p>
                          <p className="text-xs text-[#6A645B]">
                            {sender.generalLocation} · {sender.interests.join(', ')}
                          </p>
                          {req.note && (
                            <p className="text-sm text-[#4A4742] mt-1.5 leading-snug">
                              “{req.note}”
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => respondToConnection(req.id, true)}
                          className="min-h-[40px] px-4 py-2 rounded-xl bg-[#1F4E3D] text-white text-xs font-medium hover:bg-[#183D30] whitespace-nowrap"
                        >
                          Accept
                        </button>
                        <button
                          type="button"
                          onClick={() => respondToConnection(req.id, false)}
                          className="min-h-[40px] px-4 py-2 rounded-xl border border-[#D4CBB9] text-xs font-medium text-[#4A4742] hover:bg-[#EFEAE0] whitespace-nowrap"
                        >
                          Decline
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {outgoingRequests.length > 0 && (
            <section className="bg-[#FDFBF7] border border-[#E4DDD0] rounded-2xl p-5">
              <h2 className="font-display text-lg font-semibold text-[#222629] mb-3">
                Sent Requests
              </h2>
              <div className="divide-y divide-[#ECE6DA]">
                {outgoingRequests.map((req) => {
                  const recipient = getProfile(req.recipientId);
                  if (!recipient) return null;
                  return (
                    <div key={req.id} className="py-3 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <Avatar profile={recipient} size="sm" />
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[#222629] truncate">
                            {recipient.displayName}
                          </p>
                          <p className="text-xs text-[#6A645B]">{recipient.generalLocation}</p>
                        </div>
                      </div>
                      <span className="text-xs text-[#6A645B]">Pending</span>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
