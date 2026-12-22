import React, { useEffect, useMemo, useState } from 'react';
import { Calendar, MessageSquare, Send } from 'lucide-react';
import { useApp } from '../../store/AppContext';
import { Avatar, EmptyState, INPUT_CLASS } from '../ui/Primitives';
import { formatRelativeTime } from '../../utils/format';

export function MessagesPanel() {
  const { state, nav, getProfile, sendMessage, markThreadRead } = useApp();

  const contactIds = useMemo(() => {
    const ids = new Set<string>();
    state.messages.forEach((m) => {
      if (m.senderId !== state.currentUserId) ids.add(m.senderId);
      if (m.recipientId !== state.currentUserId) ids.add(m.recipientId);
    });
    // Include accepted connections so users can start a conversation easily
    state.connections.forEach((c) => {
      if (c.status === 'accepted') {
        ids.add(c.requesterId === state.currentUserId ? c.recipientId : c.requesterId);
      }
    });
    if (nav.activeMessageUserId && nav.activeMessageUserId !== state.currentUserId) {
      ids.add(nav.activeMessageUserId);
    }
    return Array.from(ids);
  }, [state.messages, state.connections, state.currentUserId, nav.activeMessageUserId]);

  const [selectedUserId, setSelectedUserId] = useState<string | null>(
    nav.activeMessageUserId && nav.activeMessageUserId !== state.currentUserId
      ? nav.activeMessageUserId
      : contactIds[0] ?? null
  );
  const [draft, setDraft] = useState('');

  useEffect(() => {
    if (nav.activeMessageUserId && nav.activeMessageUserId !== state.currentUserId) {
      setSelectedUserId(nav.activeMessageUserId);
    }
  }, [nav.activeMessageUserId, state.currentUserId]);

  useEffect(() => {
    if (selectedUserId) {
      markThreadRead(selectedUserId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedUserId]);

  const activeMessages = useMemo(() => {
    if (!selectedUserId) return [];
    return state.messages
      .filter(
        (m) =>
          (m.senderId === state.currentUserId && m.recipientId === selectedUserId) ||
          (m.senderId === selectedUserId && m.recipientId === state.currentUserId)
      )
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
  }, [state.messages, state.currentUserId, selectedUserId]);

  const selectedProfile = selectedUserId ? getProfile(selectedUserId) : undefined;

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUserId || !draft.trim()) return;
    sendMessage(selectedUserId, draft);
    setDraft('');
  };

  const handleQuickInvite = () => {
    if (!selectedUserId) return;
    const upcomingRide = state.rideEvents.find((r) => r.status === 'upcoming');
    const text = upcomingRide
      ? `Would you like to join "${upcomingRide.title}" (${upcomingRide.distanceMiles} mi, ${upcomingRide.dropPolicy}) in ${upcomingRide.city}?`
      : 'Would you like to plan a casual weekend ride soon?';
    sendMessage(selectedUserId, text, upcomingRide?.id);
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-3xl font-semibold text-[#222629] tracking-tight">
          Messages
        </h1>
        <p className="text-sm text-[#5C5852] mt-1">
          Coordinate local rides, share coffee-stop notes, and stay in touch with connected riders. Local demo messaging only.
        </p>
      </div>

      {contactIds.length === 0 ? (
        <EmptyState
          icon={<MessageSquare className="w-5 h-5" />}
          title="No conversations yet"
          description="Connect with riders or message a ride organizer to start chatting."
        />
      ) : (
        <div className="bg-[#FDFBF7] border border-[#E4DDD0] rounded-2xl overflow-hidden grid grid-cols-1 md:grid-cols-12 min-h-[480px]">
          {/* Conversations List */}
          <aside className="md:col-span-4 border-b md:border-b-0 md:border-r border-[#E4DDD0] divide-y divide-[#ECE6DA]">
            {contactIds.map((uid) => {
              const profile = getProfile(uid);
              if (!profile) return null;
              const threadMsgs = state.messages.filter(
                (m) =>
                  (m.senderId === state.currentUserId && m.recipientId === uid) ||
                  (m.senderId === uid && m.recipientId === state.currentUserId)
              );
              const last = threadMsgs.sort(
                (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
              )[0];
              const unread = threadMsgs.some(
                (m) => m.senderId === uid && !m.read
              );
              const active = selectedUserId === uid;

              return (
                <button
                  key={uid}
                  type="button"
                  onClick={() => setSelectedUserId(uid)}
                  className={`w-full p-4 flex items-start gap-3 text-left transition-colors ${
                    active ? 'bg-[#E8F0EC]' : 'hover:bg-[#F6F3EC]'
                  }`}
                >
                  <Avatar profile={profile} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-[#222629] truncate">
                        {profile.displayName}
                      </p>
                      {unread && (
                        <span className="text-[11px] font-semibold text-[#8A5C12] shrink-0">
                          New
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#6A645B] truncate mt-0.5">
                      {last ? last.content : 'Start a conversation'}
                    </p>
                  </div>
                </button>
              );
            })}
          </aside>

          {/* Active Thread */}
          <div className="md:col-span-8 flex flex-col">
            {selectedProfile ? (
              <>
                <div className="px-5 py-4 border-b border-[#E4DDD0] flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar profile={selectedProfile} size="sm" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#222629] truncate">
                        {selectedProfile.displayName}
                      </p>
                      <p className="text-xs text-[#6A645B] truncate">
                        {selectedProfile.generalLocation}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleQuickInvite}
                    className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#D4CBB9] text-xs font-medium text-[#1F4E3D] hover:bg-[#E8F0EC] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                    Send Ride Invite
                  </button>
                </div>

                <div className="flex-1 p-5 space-y-3 overflow-y-auto max-h-[380px] bg-[#F8F5EE]">
                  {activeMessages.length === 0 ? (
                    <p className="text-sm text-[#6A645B] text-center py-8">
                      Say hello to {selectedProfile.displayName} or invite them to an upcoming local ride.
                    </p>
                  ) : (
                    activeMessages.map((msg) => {
                      const mine = msg.senderId === state.currentUserId;
                      return (
                        <div
                          key={msg.id}
                          className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}
                        >
                          <div
                            className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                              mine
                                ? 'bg-[#1F4E3D] text-white'
                                : 'bg-white border border-[#E4DDD0] text-[#222629]'
                            }`}
                          >
                            {msg.content}
                          </div>
                          <span className="text-[11px] text-[#6A645B] mt-1 px-1">
                            {formatRelativeTime(msg.createdAt)}
                          </span>
                        </div>
                      );
                    })
                  )}
                </div>

                <form
                  onSubmit={handleSend}
                  className="p-4 border-t border-[#E4DDD0] flex items-center gap-2 bg-white"
                >
                  <input
                    type="text"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder={`Message ${selectedProfile.displayName}…`}
                    aria-label="Message text"
                    className={INPUT_CLASS}
                  />
                  <button
                    type="submit"
                    disabled={!draft.trim()}
                    className="min-h-[42px] px-4 rounded-xl bg-[#1F4E3D] text-white text-sm font-medium hover:bg-[#183D30] disabled:opacity-40 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <Send className="w-4 h-4" aria-hidden="true" />
                    Send
                  </button>
                </form>
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center p-8 text-sm text-[#6A645B]">
                Select a conversation to start messaging.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
