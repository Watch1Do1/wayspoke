import React from 'react';
import {
  Bell,
  Bike,
  BookOpen,
  Calendar,
  Compass,
  Home,
  MessageSquare,
  Trophy,
  User,
  Users,
} from 'lucide-react';
import { AppSection } from '../../types/domain';
import { useApp } from '../../store/AppContext';
import { Avatar } from '../ui/Primitives';
import { BrandLogo } from '../common/BrandLogo';
import { BRAND_SHORT_TAGLINE } from '../../config/brand';
import { OnboardingModal } from '../onboarding/OnboardingModal';
import { formatEventDate, formatTime } from '../../utils/format';

const PRIMARY_NAV: { id: AppSection; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'racing', label: 'Racing', icon: Trophy },
  { id: 'rides', label: 'Rides', icon: Calendar },
  { id: 'people', label: 'People', icon: Users },
  { id: 'groups', label: 'Groups', icon: Compass },
  { id: 'my-cycling', label: 'My Cycling', icon: Bike },
  { id: 'profile', label: 'Profile', icon: User },
];

const MOBILE_NAV: { id: AppSection; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'racing', label: 'Racing', icon: Trophy },
  { id: 'rides', label: 'Rides', icon: Calendar },
  { id: 'people', label: 'People', icon: Users },
  { id: 'groups', label: 'Groups', icon: Compass },
  { id: 'my-cycling', label: 'Cycling', icon: Bike },
];

function RightSidebar() {
  const {
    state,
    currentUserProfile,
    canViewVisibility,
    navigate,
    toggleLookingForRiders,
  } = useApp();

  const now = new Date();
  const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

  const upcomingLocal = state.rideEvents
    .filter((r) => r.status === 'upcoming' && r.date >= todayIso)
    .slice(0, 3);

  const savedIdeaJournals = state.rideJournals.filter(
    (j) =>
      state.savedRideIdeaJournalIds.includes(j.id) &&
      (j.authorId === state.currentUserId ||
        canViewVisibility(j.authorId, j.visibility))
  );

  const pendingIncomingCount = state.connections.filter(
    (c) => c.recipientId === state.currentUserId && c.status === 'pending'
  ).length;

  return (
    <aside className="hidden xl:flex flex-col gap-5 w-80 shrink-0 sticky top-6 self-start">
      {/* Sample Prototype Note */}
      <div className="bg-[#FDFBF7] border border-[#E4DDD0] rounded-2xl p-5">
        <p className="text-xs font-semibold text-[#8A5C12] mb-1">Build 1 Prototype · Sample Data</p>
        <p className="text-sm text-[#4A4742] leading-relaxed">
          All Colorado riders, groups, rides, and journals shown here are fictional demonstration entries stored locally in your browser.
        </p>
      </div>

      {/* Upcoming local rides */}
      <div className="bg-[#FDFBF7] border border-[#E4DDD0] rounded-2xl p-5">
        <div className="flex items-center justify-between gap-2 mb-4">
          <h3 className="text-base font-semibold text-[#222629]">Upcoming Near You</h3>
          <button
            type="button"
            onClick={() => navigate('rides')}
            className="text-xs font-medium text-[#1F4E3D] hover:underline whitespace-nowrap shrink-0"
          >
            See all
          </button>
        </div>
        <div className="divide-y divide-[#ECE6DA]">
          {upcomingLocal.map((ride) => {
            const attending = state.rideParticipants.filter(
              (p) => p.rideEventId === ride.id && p.status === 'going'
            ).length;
            return (
              <button
                key={ride.id}
                type="button"
                onClick={() => navigate('rides', { focusedRideId: ride.id })}
                className="w-full text-left py-3 first:pt-0 last:pb-0 group"
              >
                <p className="text-sm font-medium text-[#222629] group-hover:text-[#1F4E3D] transition-colors leading-snug">
                  {ride.title}
                </p>
                <p className="text-xs text-[#6A645B] mt-1 tabular-nums">
                  {formatEventDate(ride.date)} · {formatTime(ride.startTime)}
                </p>
                <p className="text-xs text-[#5C5852] mt-0.5">
                  {ride.city} · {ride.distanceMiles} mi · {ride.dropPolicy} · {attending} going
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Looking for Riders opt-in card */}
      <div className="bg-[#FDFBF7] border border-[#E4DDD0] rounded-2xl p-5">
        <h3 className="text-base font-semibold text-[#222629]">Looking for Riders</h3>
        <p className="text-sm text-[#5C5852] mt-1.5 leading-relaxed">
          {currentUserProfile.lookingForRiders
            ? 'You’re currently visible to other opted-in riders matching your pace and terrain.'
            : 'Currently off. Opt in whenever you want to discover compatible local riding partners.'}
        </p>
        <div className="flex items-center gap-3 mt-4">
          <button
            type="button"
            onClick={() => toggleLookingForRiders(!currentUserProfile.lookingForRiders)}
            className={`min-h-[40px] px-4 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              currentUserProfile.lookingForRiders
                ? 'bg-[#EFEAE0] text-[#222629] hover:bg-[#E4DDD0]'
                : 'bg-[#1F4E3D] text-white hover:bg-[#183D30]'
            }`}
          >
            {currentUserProfile.lookingForRiders ? 'Turn Off' : 'Enable Matching'}
          </button>
          <button
            type="button"
            onClick={() => navigate('people')}
            className="text-xs font-medium text-[#1F4E3D] hover:underline whitespace-nowrap shrink-0"
          >
            Browse riders
          </button>
        </div>
        {pendingIncomingCount > 0 && (
          <button
            type="button"
            onClick={() => navigate('people')}
            className="mt-3 pt-3 border-t border-[#ECE6DA] w-full text-left text-xs font-medium text-[#8A5C12] hover:underline"
          >
            {pendingIncomingCount} pending connection request{pendingIncomingCount === 1 ? '' : 's'}
          </button>
        )}
      </div>

      {/* Saved Ride Ideas */}
      <div className="bg-[#FDFBF7] border border-[#E4DDD0] rounded-2xl p-5">
        <div className="flex items-center justify-between gap-2 mb-3">
          <h3 className="text-base font-semibold text-[#222629]">Ride Ideas</h3>
          <button
            type="button"
            onClick={() => navigate('my-cycling', { activeMyCyclingTab: 'journal' })}
            className="text-xs font-medium text-[#1F4E3D] hover:underline whitespace-nowrap shrink-0"
          >
            Open journal
          </button>
        </div>
        {savedIdeaJournals.length === 0 ? (
          <p className="text-sm text-[#6A645B]">Save shared ride journals from the feed to build your idea list.</p>
        ) : (
          <div className="space-y-3">
            {savedIdeaJournals.slice(0, 2).map((j) => (
              <button
                key={j.id}
                type="button"
                onClick={() =>
                  navigate('my-cycling', {
                    activeMyCyclingTab: 'journal',
                    focusedJournalId: j.id,
                  })
                }
                className="w-full text-left flex items-start gap-2.5 group"
              >
                <BookOpen className="w-4 h-4 text-[#E09F3E] mt-0.5 shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#222629] group-hover:text-[#1F4E3D] leading-snug line-clamp-2">
                    {j.title}
                  </p>
                  <p className="text-xs text-[#6A645B] mt-0.5">{j.generalLocation}</p>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </aside>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    state,
    currentUserProfile,
    nav,
    navigate,
    onboardingOpen,
    setOnboardingOpen,
  } = useApp();

  const unreadNotifications = state.notifications.filter((n) => !n.read).length;
  const unreadMessages = state.messages.filter(
    (m) => m.recipientId === state.currentUserId && !m.read
  ).length;
  const showRightRail = nav.activeSection === 'home';

  return (
    <div className="min-h-screen bg-[#F6F3EC] text-[#222629]">
      {/* Mobile Compact Tarmac Top Header (52px) */}
      <header className="lg:hidden sticky top-0 z-30 h-[52px] bg-[#222629] text-[#F6F3EC] border-b border-[#34393D] px-4 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => navigate('home')}
          className="inline-flex items-center shrink-0"
          aria-label="Go to Wayspoke home"
        >
          <BrandLogo variant="lockup" tone="light" size="sm" />
        </button>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => navigate('notifications')}
            aria-label={`Notifications${unreadNotifications > 0 ? `, ${unreadNotifications} unread` : ''}`}
            className={`relative min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full transition-colors ${
              nav.activeSection === 'notifications'
                ? 'bg-[#34393D] text-[#E09F3E]'
                : 'text-[#DCD7CC] hover:bg-[#34393D]'
            }`}
          >
            <Bell className="w-5 h-5" />
            {unreadNotifications > 0 && (
              <span className="absolute top-2 right-2 min-w-[16px] h-4 px-1 rounded-full bg-[#E09F3E] text-[#222629] text-[10px] font-bold flex items-center justify-center tabular-nums">
                {unreadNotifications}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => navigate('messages')}
            aria-label={`Messages${unreadMessages > 0 ? `, ${unreadMessages} unread` : ''}`}
            className={`relative min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full transition-colors ${
              nav.activeSection === 'messages'
                ? 'bg-[#34393D] text-[#E09F3E]'
                : 'text-[#DCD7CC] hover:bg-[#34393D]'
            }`}
          >
            <MessageSquare className="w-5 h-5" />
            {unreadMessages > 0 && (
              <span className="absolute top-2 right-2 min-w-[16px] h-4 px-1 rounded-full bg-[#1F4E3D] text-[#F6F3EC] text-[10px] font-bold flex items-center justify-center tabular-nums">
                {unreadMessages}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => navigate('profile', { viewingProfileId: state.currentUserId })}
            aria-label="Open my profile"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full"
          >
            <Avatar profile={currentUserProfile} size="xs" />
          </button>
        </div>
      </header>

      {/* Desktop + Main Responsive Grid */}
      <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 pt-4 lg:pt-6 pb-24 lg:pb-12 flex items-start gap-6 lg:gap-8">
        {/* Desktop Left Navigation Rail (Tarmac Charcoal Field-Guide Panel) */}
        <aside className="hidden lg:flex flex-col w-64 shrink-0 sticky top-6 self-start min-h-[calc(100vh-3rem)] bg-[#222629] text-[#F6F3EC] rounded-2xl p-4 border border-[#32373B]">
          <div className="mb-6 px-2 pt-1 pb-4 border-b border-[#34393D]">
            <button
              type="button"
              onClick={() => navigate('home')}
              className="text-left group w-full"
            >
              <BrandLogo
                variant="lockup"
                tone="light"
                size="md"
                showTagline
                tagline={BRAND_SHORT_TAGLINE}
              />
            </button>
          </div>

          <nav aria-label="Primary navigation" className="space-y-1">
            {PRIMARY_NAV.map((item) => {
              const Icon = item.icon;
              const isActive =
                item.id === 'profile'
                  ? nav.activeSection === 'profile' &&
                    (!nav.viewingProfileId || nav.viewingProfileId === state.currentUserId)
                  : nav.activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() =>
                    navigate(
                      item.id,
                      item.id === 'profile' ? { viewingProfileId: state.currentUserId } : undefined
                    )
                  }
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[15px] transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'bg-[#1F4E3D] text-[#FDFBF7] font-semibold'
                      : 'text-[#CFCAC0] font-medium hover:bg-[#2E3337] hover:text-[#FDFBF7]'
                  }`}
                >
                  <Icon
                    className={`w-5 h-5 shrink-0 ${isActive ? 'text-[#E09F3E]' : 'text-[#A9A398]'}`}
                  />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="mt-5 pt-4 border-t border-[#34393D] space-y-1">
            <button
              type="button"
              onClick={() => navigate('notifications')}
              className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-[15px] transition-colors whitespace-nowrap shrink-0 ${
                nav.activeSection === 'notifications'
                  ? 'bg-[#1F4E3D] text-[#FDFBF7] font-semibold'
                  : 'text-[#CFCAC0] font-medium hover:bg-[#2E3337] hover:text-[#FDFBF7]'
              }`}
            >
              <span className="flex items-center gap-3">
                <Bell
                  className={`w-5 h-5 shrink-0 ${
                    nav.activeSection === 'notifications' ? 'text-[#E09F3E]' : 'text-[#A9A398]'
                  }`}
                />
                <span>Notifications</span>
              </span>
              {unreadNotifications > 0 && (
                <span className="text-xs font-semibold text-[#E09F3E] tabular-nums">
                  {unreadNotifications}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => navigate('messages')}
              className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-[15px] transition-colors whitespace-nowrap shrink-0 ${
                nav.activeSection === 'messages'
                  ? 'bg-[#1F4E3D] text-[#FDFBF7] font-semibold'
                  : 'text-[#CFCAC0] font-medium hover:bg-[#2E3337] hover:text-[#FDFBF7]'
              }`}
            >
              <span className="flex items-center gap-3">
                <MessageSquare
                  className={`w-5 h-5 shrink-0 ${
                    nav.activeSection === 'messages' ? 'text-[#E09F3E]' : 'text-[#A9A398]'
                  }`}
                />
                <span>Messages</span>
              </span>
              {unreadMessages > 0 && (
                <span className="text-xs font-semibold text-[#E09F3E] tabular-nums">
                  {unreadMessages}
                </span>
              )}
            </button>
          </div>

          <button
            type="button"
            onClick={() => navigate('my-cycling', { activeMyCyclingTab: 'log' })}
            className="mt-6 w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#E09F3E] text-[#222629] text-sm font-semibold hover:bg-[#C88A2B] transition-colors whitespace-nowrap shrink-0"
          >
            Log a Ride
          </button>

          <button
            type="button"
            onClick={() => navigate('profile', { viewingProfileId: state.currentUserId })}
            className="mt-auto pt-5 border-t border-[#34393D] flex items-center gap-3 px-2 text-left group"
          >
            <Avatar profile={currentUserProfile} size="sm" />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[#F6F3EC] truncate group-hover:text-[#E09F3E] transition-colors">
                {currentUserProfile.displayName}
              </p>
              <p className="text-xs text-[#B9B4AA] truncate">{currentUserProfile.generalLocation}</p>
            </div>
          </button>
        </aside>

        {/* Central Content Column */}
        <main className={`flex-1 min-w-0 ${showRightRail ? 'max-w-[720px] mx-auto xl:mx-0' : 'max-w-5xl'}`}>
          {children}
        </main>

        {/* Contextual Desktop Right Sidebar (Home feed) */}
        {showRightRail && <RightSidebar />}
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#FDFBF7]/95 backdrop-blur-md border-t border-[#E4DDD0] pb-safe"
      >
        <div className="grid grid-cols-6 h-[60px] items-center">
          {MOBILE_NAV.map((item) => {
            const Icon = item.icon;
            const isActive = nav.activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                className={`h-full flex flex-col items-center justify-center gap-0.5 transition-colors ${
                  isActive ? 'text-[#1F4E3D]' : 'text-[#6A645B] hover:text-[#222629]'
                }`}
              >
                <Icon className={`w-5 h-5 ${isActive ? 'text-[#1F4E3D]' : ''}`} />
                <span className="text-[10px] font-medium whitespace-nowrap truncate max-w-[58px]">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      <OnboardingModal
        open={onboardingOpen || state.onboardingComplete === false}
        onClose={() => setOnboardingOpen(false)}
      />
    </div>
  );
}
