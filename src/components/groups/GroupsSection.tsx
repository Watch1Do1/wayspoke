import React, { useState } from 'react';
import { ArrowLeft, Calendar, Globe, Lock, Users } from 'lucide-react';
import { useApp } from '../../store/AppContext';
import { INPUT_CLASS, SafeImage } from '../ui/Primitives';
import { PostCard } from '../feed/PostCard';
import { formatEventDate, formatTime } from '../../utils/format';

export function GroupsSection() {
  const {
    state,
    nav,
    toggleGroupMembership,
    createPost,
    navigate,
  } = useApp();

  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(nav.focusedGroupId);
  const [groupPostText, setGroupPostText] = useState('');

  const selectedGroup = state.groups.find((g) => g.id === selectedGroupId);

  const getMembership = (groupId: string) =>
    state.groupMemberships.find(
      (m) => m.groupId === groupId && m.userId === state.currentUserId
    );

  if (selectedGroup) {
    const membership = getMembership(selectedGroup.id);
    const isJoined = membership?.status === 'joined';
    const isRequested = membership?.status === 'requested';
    const memberCount = selectedGroup.baseMemberCount + (isJoined ? 1 : 0);
    const groupPosts = state.socialPosts
      .filter((p) => p.groupId === selectedGroup.id)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    const groupRides = state.rideEvents.filter(
      (r) => r.groupId === selectedGroup.id && r.status === 'upcoming'
    );

    const handleGroupPost = (e: React.FormEvent) => {
      e.preventDefault();
      if (!groupPostText.trim()) return;
      createPost({
        content: groupPostText.trim(),
        category: 'Group Update',
        groupId: selectedGroup.id,
        tags: [...selectedGroup.interests],
      });
      setGroupPostText('');
    };

    return (
      <div className="space-y-6">
        <button
          type="button"
          onClick={() => setSelectedGroupId(null)}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#4A4742] hover:text-[#222629] py-1"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Back to all groups
        </button>

        {/* Group Hero Card */}
        <article className="bg-[#FDFBF7] border border-[#E4DDD0] rounded-2xl overflow-hidden">
          <div className="relative h-48 sm:h-60">
            <SafeImage
              src={selectedGroup.coverImage}
              alt={selectedGroup.name}
              className="w-full h-full"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent" />
            <div className="absolute bottom-5 left-5 right-5 text-white">
              <p className="text-xs font-medium text-white/90 inline-flex items-center gap-1.5">
                {selectedGroup.privacy === 'private' ? (
                  <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <Globe className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                {selectedGroup.privacy === 'private' ? 'Private Group' : 'Public Group'} ·{' '}
                {selectedGroup.focus}
              </p>
              <h1 className="font-display text-2xl sm:text-3xl font-semibold mt-1 leading-tight">
                {selectedGroup.name}
              </h1>
            </div>
          </div>

          <div className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="max-w-2xl">
              <p className="text-sm text-[#4A4742] leading-relaxed">
                {selectedGroup.description}
              </p>
              <p className="text-xs text-[#6A645B] mt-3 tabular-nums">
                {memberCount.toLocaleString()} members · Interests: {selectedGroup.interests.join(', ')}
              </p>
            </div>
            <button
              type="button"
              onClick={() => toggleGroupMembership(selectedGroup.id)}
              className={`min-h-[44px] px-5 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap shrink-0 self-start ${
                isJoined || isRequested
                  ? 'bg-[#EFEAE0] text-[#222629] hover:bg-[#E4DDD0]'
                  : 'bg-[#1F4E3D] text-white hover:bg-[#183D30]'
              }`}
            >
              {isJoined
                ? 'Joined · Leave'
                : isRequested
                  ? 'Requested · Cancel'
                  : selectedGroup.privacy === 'private'
                    ? 'Request to Join'
                    : 'Join Group'}
            </button>
          </div>
        </article>

        {/* Two-column group details */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          <div className="lg:col-span-2 space-y-5">
            {isJoined ? (
              <form
                onSubmit={handleGroupPost}
                className="bg-[#FDFBF7] border border-[#E4DDD0] rounded-2xl p-4 sm:p-5 space-y-3"
              >
                <label
                  htmlFor="group-post-input"
                  className="block text-sm font-medium text-[#222629]"
                >
                  Start a discussion in {selectedGroup.name}
                </label>
                <textarea
                  id="group-post-input"
                  rows={2}
                  value={groupPostText}
                  onChange={(e) => setGroupPostText(e.target.value)}
                  placeholder="Share road conditions, ask a question, or coordinate a coffee meetup…"
                  className={INPUT_CLASS}
                />
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={!groupPostText.trim()}
                    className="min-h-[40px] px-5 py-2 rounded-xl bg-[#1F4E3D] text-white text-sm font-medium hover:bg-[#183D30] disabled:opacity-40"
                  >
                    Post to Group
                  </button>
                </div>
              </form>
            ) : (
              <div className="bg-[#FDFBF7] border border-[#E4DDD0] rounded-2xl p-5 text-sm text-[#5C5852]">
                {selectedGroup.privacy === 'private'
                  ? 'This is a private group concept. In Build 1, requesting membership demonstrates local request state without club admin tools.'
                  : 'Join this group to post discussions and see updates prioritized in your feed.'}
              </div>
            )}

            {groupPosts.length === 0 ? (
              <div className="bg-[#FDFBF7] border border-[#E4DDD0] rounded-2xl p-8 text-center text-sm text-[#6A645B]">
                No posts in this group yet. Start the first conversation!
              </div>
            ) : (
              groupPosts.map((post) => <PostCard key={post.id} post={post} />)
            )}
          </div>

          <aside className="bg-[#FDFBF7] border border-[#E4DDD0] rounded-2xl p-5 space-y-4">
            <h2 className="font-display text-lg font-semibold text-[#222629] flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[#1F4E3D]" aria-hidden="true" />
              Upcoming Group Rides
            </h2>
            {groupRides.length === 0 ? (
              <p className="text-sm text-[#6A645B]">No upcoming rides scheduled for this group yet.</p>
            ) : (
              <div className="divide-y divide-[#ECE6DA]">
                {groupRides.map((ride) => (
                  <button
                    key={ride.id}
                    type="button"
                    onClick={() => navigate('rides', { focusedRideId: ride.id })}
                    className="w-full text-left py-3 first:pt-0 last:pb-0 group"
                  >
                    <p className="text-sm font-medium text-[#222629] group-hover:text-[#1F4E3D]">
                      {ride.title}
                    </p>
                    <p className="text-xs text-[#6A645B] mt-0.5 tabular-nums">
                      {formatEventDate(ride.date)} · {formatTime(ride.startTime)}
                    </p>
                    <p className="text-xs text-[#5C5852] mt-0.5">
                      {ride.city} · {ride.distanceMiles} mi · {ride.dropPolicy}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </aside>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-semibold text-[#222629] tracking-tight">
          Groups
        </h1>
        <p className="text-sm text-[#5C5852] mt-1">
          Geographic communities and interest-based cycling circles across Colorado.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {state.groups.map((group) => {
          const membership = getMembership(group.id);
          const isJoined = membership?.status === 'joined';
          const isRequested = membership?.status === 'requested';
          const memberCount = group.baseMemberCount + (isJoined ? 1 : 0);

          return (
            <article
              key={group.id}
              className="bg-[#FDFBF7] border border-[#E4DDD0] rounded-2xl overflow-hidden flex flex-col justify-between"
            >
              <div>
                <button
                  type="button"
                  onClick={() => setSelectedGroupId(group.id)}
                  className="block w-full text-left group"
                >
                  <SafeImage
                    src={group.coverImage}
                    alt={group.name}
                    className="w-full aspect-[16/10]"
                  />
                </button>
                <div className="p-5 pb-3">
                  <p className="text-xs text-[#6A645B]">
                    {group.privacy === 'private' ? 'Private' : 'Public'} · {group.focus}
                  </p>
                  <button
                    type="button"
                    onClick={() => setSelectedGroupId(group.id)}
                    className="text-left"
                  >
                    <h2 className="font-display text-xl font-semibold text-[#222629] mt-1 hover:text-[#1F4E3D] transition-colors leading-snug">
                      {group.name}
                    </h2>
                  </button>
                  <p className="text-sm text-[#4A4742] mt-2 leading-relaxed line-clamp-3">
                    {group.description}
                  </p>
                </div>
              </div>

              <div className="px-5 pb-5 pt-3 border-t border-[#ECE6DA] flex items-center justify-between gap-3">
                <span className="text-xs text-[#5C5852] inline-flex items-center gap-1 tabular-nums">
                  <Users className="w-3.5 h-3.5" aria-hidden="true" />
                  {memberCount.toLocaleString()}
                </span>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedGroupId(group.id)}
                    className="min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium text-[#1F4E3D] hover:bg-[#E8F0EC] whitespace-nowrap"
                  >
                    View
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleGroupMembership(group.id)}
                    className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                      isJoined || isRequested
                        ? 'bg-[#EFEAE0] text-[#222629] hover:bg-[#E4DDD0]'
                        : 'bg-[#1F4E3D] text-white hover:bg-[#183D30]'
                    }`}
                  >
                    {isJoined
                      ? 'Joined'
                      : isRequested
                        ? 'Requested'
                        : group.privacy === 'private'
                          ? 'Request'
                          : 'Join'}
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
