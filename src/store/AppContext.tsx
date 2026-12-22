import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import {
  AppSection,
  AppState,
  Bike,
  BikeComponent,
  CyclingDiscipline,
  GearItem,
  GpsPrivacyMode,
  MyCyclingTab,
  PostCategory,
  RideActivity,
  RideEvent,
  RideJournal,
  RiderProfile,
  Visibility,
} from '../types/domain';
import { loadAppState, resetAppState, saveAppState } from '../services/storage';
import { uid } from '../utils/format';

export interface ToastMessage {
  id: string;
  text: string;
  tone?: 'default' | 'success' | 'info';
}

export interface RideIdeaDraft {
  title: string;
  generalStartLocation: string;
  city?: string;
  discipline?: CyclingDiscipline;
  distanceMiles?: number;
  description?: string;
  plannedStops?: string[];
}

interface NavigationState {
  activeSection: AppSection;
  activeMyCyclingTab: MyCyclingTab;
  viewingProfileId: string | null;
  focusedGroupId: string | null;
  focusedRideId: string | null;
  focusedActivityId: string | null;
  focusedJournalId: string | null;
  journalEditorActivityId: string | null;
  draftRideFromIdea: RideIdeaDraft | null;
  draftPostContent: string | null;
  activeMessageUserId: string | null;
}

interface AppContextValue {
  state: AppState;
  currentUserProfile: RiderProfile;
  nav: NavigationState;
  toasts: ToastMessage[];
  pendingSavedJournalId: string | null;
  setPendingSavedJournalId: (id: string | null) => void;
  onboardingOpen: boolean;
  setOnboardingOpen: (open: boolean) => void;
  completeOnboarding: (updates?: Partial<RiderProfile>) => void;
  navigate: (section: AppSection, opts?: Partial<Omit<NavigationState, 'activeSection'>>) => void;
  showToast: (text: string, tone?: ToastMessage['tone']) => void;
  dismissToast: (id: string) => void;

  // Helpers
  getProfile: (userId: string) => RiderProfile | undefined;
  isFollowing: (targetUserId: string) => boolean;
  getConnectionWith: (targetUserId: string) => {
    id: string;
    status: 'pending' | 'accepted' | 'declined';
    isIncoming: boolean;
    note?: string;
  } | null;
  canViewVisibility: (ownerId: string, visibility: Visibility) => boolean;

  // Social Feed Actions
  createPost: (input: {
    content: string;
    category: PostCategory;
    groupId?: string;
    imageUrl?: string;
    imageCaption?: string;
    tags?: string[];
    journalId?: string;
    journalPreview?: {
      title: string;
      excerpt: string;
      generalLocation: string;
      statsText?: string;
      featuredPhotoUrl?: string;
    };
  }) => void;
  toggleLikePost: (postId: string) => void;
  addComment: (postId: string, content: string) => void;
  toggleSavePost: (postId: string) => void;
  toggleSaveRideIdeaJournal: (journalId: string) => void;

  // People & Connections
  toggleFollow: (targetUserId: string) => void;
  sendConnectionRequest: (targetUserId: string, note?: string) => void;
  respondToConnection: (connectionId: string, accept: boolean) => void;
  toggleLookingForRiders: (enabled: boolean, note?: string) => void;
  updateCurrentProfile: (updates: Partial<RiderProfile>) => void;

  // Rides (RideEvent)
  createRideEvent: (input: Omit<RideEvent, 'id' | 'organizerId' | 'createdAt' | 'status'>) => void;
  updateRideEvent: (rideId: string, updates: Partial<RideEvent>) => void;
  cancelRideEvent: (rideId: string) => void;
  setRideRsvp: (
    rideEventId: string,
    status: 'going' | 'interested' | 'none',
    paceGroupId?: string
  ) => void;
  addRideComment: (rideEventId: string, content: string) => void;

  // Groups
  toggleGroupMembership: (groupId: string) => void;

  // Ride Log (RideActivity) — NEVER creates SocialPost automatically
  createRideActivity: (input: Omit<RideActivity, 'id' | 'ownerId' | 'createdAt'>) => RideActivity;
  updateRideActivity: (activityId: string, updates: Partial<RideActivity>) => void;
  deleteRideActivity: (activityId: string) => void;

  // Ride Journal — NEVER auto-publishes to feed
  saveRideJournal: (input: {
    id?: string;
    rideActivityId: string;
    title: string;
    story: string;
    photos: RideJournal['photos'];
    placesVisited: string[];
    cafesAndRestaurants: string[];
    favoriteMoments: string[];
    companions: string[];
    generalLocation: string;
    visibility: Visibility;
  }) => RideJournal;
  publishJournalToFeed: (input: {
    journalId: string;
    content: string;
    includeStats: boolean;
  }) => void;

  // Garage
  addBike: (input: Omit<Bike, 'id' | 'ownerId' | 'createdAt'>) => void;
  updateBike: (bikeId: string, updates: Partial<Bike>) => void;
  removeBike: (bikeId: string) => void;
  updateBikeComponents: (bikeId: string, components: BikeComponent[]) => void;
  addGearItem: (input: Omit<GearItem, 'id' | 'ownerId' | 'createdAt'>) => void;
  updateGearItem: (gearId: string, updates: Partial<GearItem>) => void;
  removeGearItem: (gearId: string) => void;

  // Notifications & Messages
  markNotificationRead: (notificationId: string) => void;
  markAllNotificationsRead: () => void;
  sendMessage: (recipientId: string, content: string, rideEventId?: string) => void;
  markThreadRead: (otherUserId: string) => void;

  // Utility
  updateDefaultPrivacy: (updates: {
    defaultActivityVisibility?: Visibility;
    defaultGpsPrivacy?: GpsPrivacyMode;
    rideHistoryVisibility?: Visibility;
    garageVisibility?: Visibility;
  }) => void;
  resetDemoData: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppState>(() => loadAppState());
  const [nav, setNav] = useState<NavigationState>({
    activeSection: 'home',
    activeMyCyclingTab: 'log',
    viewingProfileId: null,
    focusedGroupId: null,
    focusedRideId: null,
    focusedActivityId: null,
    focusedJournalId: null,
    journalEditorActivityId: null,
    draftRideFromIdea: null,
    draftPostContent: null,
    activeMessageUserId: null,
  });
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [pendingSavedJournalId, setPendingSavedJournalId] = useState<string | null>(null);
  const [onboardingOpen, setOnboardingOpen] = useState(false);

  useEffect(() => {
    saveAppState(state);
  }, [state]);

  const showToast = useCallback((text: string, tone: ToastMessage['tone'] = 'success') => {
    const id = uid('toast');
    setToasts((prev) => [...prev.slice(-2), { id, text, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const navigate = useCallback(
    (section: AppSection, opts?: Partial<Omit<NavigationState, 'activeSection'>>) => {
      setNav((prev) => ({
        ...prev,
        activeSection: section,
        viewingProfileId: opts?.viewingProfileId !== undefined ? opts.viewingProfileId : null,
        focusedGroupId: opts?.focusedGroupId !== undefined ? opts.focusedGroupId : null,
        focusedRideId: opts?.focusedRideId !== undefined ? opts.focusedRideId : null,
        focusedActivityId: opts?.focusedActivityId !== undefined ? opts.focusedActivityId : null,
        focusedJournalId: opts?.focusedJournalId !== undefined ? opts.focusedJournalId : null,
        journalEditorActivityId:
          opts?.journalEditorActivityId !== undefined ? opts.journalEditorActivityId : null,
        draftRideFromIdea: opts?.draftRideFromIdea !== undefined ? opts.draftRideFromIdea : null,
        draftPostContent: opts?.draftPostContent !== undefined ? opts.draftPostContent : null,
        activeMyCyclingTab:
          opts?.activeMyCyclingTab !== undefined ? opts.activeMyCyclingTab : prev.activeMyCyclingTab,
        activeMessageUserId:
          opts?.activeMessageUserId !== undefined ? opts.activeMessageUserId : prev.activeMessageUserId,
      }));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    []
  );

  const getProfile = useCallback(
    (userId: string) => state.profiles.find((p) => p.userId === userId),
    [state.profiles]
  );

  const currentUserProfile =
    state.profiles.find((p) => p.userId === state.currentUserId) || state.profiles[0];

  const isFollowing = useCallback(
    (targetUserId: string) =>
      state.follows.some(
        (f) => f.followerId === state.currentUserId && f.followingId === targetUserId
      ),
    [state.follows, state.currentUserId]
  );

  const getConnectionWith = useCallback(
    (targetUserId: string) => {
      const conn = state.connections.find(
        (c) =>
          (c.requesterId === state.currentUserId && c.recipientId === targetUserId) ||
          (c.recipientId === state.currentUserId && c.requesterId === targetUserId)
      );
      if (!conn) return null;
      return {
        id: conn.id,
        status: conn.status,
        isIncoming: conn.recipientId === state.currentUserId,
        note: conn.note,
      };
    },
    [state.connections, state.currentUserId]
  );

  const canViewVisibility = useCallback(
    (ownerId: string, visibility: Visibility) => {
      if (ownerId === state.currentUserId) return true;
      if (visibility === 'public') return true;
      if (visibility === 'connections') {
        const conn = getConnectionWith(ownerId);
        return conn?.status === 'accepted';
      }
      return false;
    },
    [state.currentUserId, getConnectionWith]
  );

  const createPost: AppContextValue['createPost'] = (input) => {
    const newPost = {
      id: uid('post'),
      authorId: state.currentUserId,
      groupId: input.groupId,
      journalId: input.journalId,
      category: input.category,
      contextLabel: input.groupId
        ? `${state.groups.find((g) => g.id === input.groupId)?.name ?? 'Group'} · ${currentUserProfile.generalLocation}`
        : currentUserProfile.generalLocation,
      content: input.content.trim(),
      imageUrl: input.imageUrl,
      imageCaption: input.imageCaption,
      journalPreview: input.journalPreview,
      tags: input.tags ?? currentUserProfile.interests.slice(0, 2),
      locationArea: currentUserProfile.generalLocation,
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      socialPosts: [newPost, ...prev.socialPosts],
    }));
    showToast(input.groupId ? 'Posted to group feed.' : 'Post published to the feed.');
  };

  const toggleLikePost = (postId: string) => {
    setState((prev) => {
      const existing = prev.reactions.find(
        (r) => r.postId === postId && r.userId === prev.currentUserId
      );
      if (existing) {
        return {
          ...prev,
          reactions: prev.reactions.filter((r) => r.id !== existing.id),
        };
      }
      return {
        ...prev,
        reactions: [
          ...prev.reactions,
          {
            id: uid('rx'),
            postId,
            userId: prev.currentUserId,
            type: 'like',
            createdAt: new Date().toISOString(),
          },
        ],
      };
    });
  };

  const addComment = (postId: string, content: string) => {
    const trimmed = content.trim();
    if (!trimmed) return;
    setState((prev) => ({
      ...prev,
      comments: [
        ...prev.comments,
        {
          id: uid('cm'),
          postId,
          authorId: prev.currentUserId,
          content: trimmed,
          createdAt: new Date().toISOString(),
        },
      ],
    }));
    showToast('Comment added.');
  };

  const toggleSavePost = (postId: string) => {
    setState((prev) => {
      const saved = prev.savedPostIds.includes(postId);
      showToast(saved ? 'Removed from saved posts.' : 'Saved for later.', 'info');
      return {
        ...prev,
        savedPostIds: saved
          ? prev.savedPostIds.filter((id) => id !== postId)
          : [postId, ...prev.savedPostIds],
      };
    });
  };

  const toggleSaveRideIdeaJournal = (journalId: string) => {
    setState((prev) => {
      const saved = prev.savedRideIdeaJournalIds.includes(journalId);
      showToast(
        saved ? 'Removed from Ride Ideas.' : 'Saved to your Ride Ideas collection.',
        'info'
      );
      return {
        ...prev,
        savedRideIdeaJournalIds: saved
          ? prev.savedRideIdeaJournalIds.filter((id) => id !== journalId)
          : [journalId, ...prev.savedRideIdeaJournalIds],
      };
    });
  };

  const toggleFollow = (targetUserId: string) => {
    if (targetUserId === state.currentUserId) return;
    const targetName = getProfile(targetUserId)?.displayName ?? 'rider';
    setState((prev) => {
      const existing = prev.follows.find(
        (f) => f.followerId === prev.currentUserId && f.followingId === targetUserId
      );
      if (existing) {
        showToast(`Unfollowed ${targetName}.`, 'info');
        return {
          ...prev,
          follows: prev.follows.filter((f) => f.id !== existing.id),
        };
      }
      showToast(`Following ${targetName}.`);
      return {
        ...prev,
        follows: [
          ...prev.follows,
          {
            id: uid('fl'),
            followerId: prev.currentUserId,
            followingId: targetUserId,
            createdAt: new Date().toISOString(),
          },
        ],
      };
    });
  };

  const sendConnectionRequest = (targetUserId: string, note?: string) => {
    if (targetUserId === state.currentUserId) return;
    const targetName = getProfile(targetUserId)?.displayName ?? 'rider';
    setState((prev) => {
      const exists = prev.connections.some(
        (c) =>
          (c.requesterId === prev.currentUserId && c.recipientId === targetUserId) ||
          (c.recipientId === prev.currentUserId && c.requesterId === targetUserId)
      );
      if (exists) return prev;
      return {
        ...prev,
        connections: [
          {
            id: uid('cn'),
            requesterId: prev.currentUserId,
            recipientId: targetUserId,
            status: 'pending',
            note: note?.trim(),
            createdAt: new Date().toISOString(),
          },
          ...prev.connections,
        ],
      };
    });
    showToast(`Connection request sent to ${targetName}.`);
  };

  const respondToConnection = (connectionId: string, accept: boolean) => {
    setState((prev) => ({
      ...prev,
      connections: prev.connections.map((c) =>
        c.id === connectionId ? { ...c, status: accept ? 'accepted' : 'declined' } : c
      ),
    }));
    showToast(accept ? 'Connection accepted.' : 'Connection request declined.', accept ? 'success' : 'info');
  };

  const toggleLookingForRiders = (enabled: boolean, note?: string) => {
    setState((prev) => ({
      ...prev,
      profiles: prev.profiles.map((p) =>
        p.userId === prev.currentUserId
          ? { ...p, lookingForRiders: enabled, lookingForNote: note ?? p.lookingForNote }
          : p
      ),
    }));
    showToast(
      enabled
        ? 'Looking for Riders is now ON. Eligible matches are visible.'
        : 'Looking for Riders is now OFF.',
      'info'
    );
  };

  const updateCurrentProfile = (updates: Partial<RiderProfile>) => {
    setState((prev) => ({
      ...prev,
      profiles: prev.profiles.map((p) =>
        p.userId === prev.currentUserId ? { ...p, ...updates } : p
      ),
    }));
    showToast('Profile updated.');
  };

  const completeOnboarding = (updates?: Partial<RiderProfile>) => {
    setState((prev) => ({
      ...prev,
      onboardingComplete: true,
      profiles: updates
        ? prev.profiles.map((p) =>
            p.userId === prev.currentUserId ? { ...p, ...updates } : p
          )
        : prev.profiles,
    }));
    setOnboardingOpen(false);
    if (updates) {
      showToast('Your cycling identity is saved and recommendations are refreshed.');
    }
  };

  const createRideEvent: AppContextValue['createRideEvent'] = (input) => {
    const newRide: RideEvent = {
      ...input,
      id: uid('ride'),
      organizerId: state.currentUserId,
      status: 'upcoming',
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      rideEvents: [newRide, ...prev.rideEvents],
      rideParticipants: [
        ...prev.rideParticipants,
        {
          id: uid('rp'),
          rideEventId: newRide.id,
          userId: prev.currentUserId,
          status: 'going',
          joinedAt: new Date().toISOString(),
        },
      ],
    }));
    showToast('Ride created and listed in local discovery.');
  };

  const updateRideEvent = (rideId: string, updates: Partial<RideEvent>) => {
    setState((prev) => ({
      ...prev,
      rideEvents: prev.rideEvents.map((r) => (r.id === rideId ? { ...r, ...updates } : r)),
    }));
    showToast('Ride details updated.');
  };

  const cancelRideEvent = (rideId: string) => {
    setState((prev) => ({
      ...prev,
      rideEvents: prev.rideEvents.map((r) =>
        r.id === rideId ? { ...r, status: 'cancelled' } : r
      ),
    }));
    showToast('Ride cancelled.', 'info');
  };

  const setRideRsvp = (
    rideEventId: string,
    status: 'going' | 'interested' | 'none',
    paceGroupId?: string
  ) => {
    setState((prev) => {
      const existing = prev.rideParticipants.find(
        (rp) => rp.rideEventId === rideEventId && rp.userId === prev.currentUserId
      );
      const filtered = prev.rideParticipants.filter(
        (rp) => !(rp.rideEventId === rideEventId && rp.userId === prev.currentUserId)
      );
      if (status === 'none') {
        return { ...prev, rideParticipants: filtered };
      }
      return {
        ...prev,
        rideParticipants: [
          ...filtered,
          {
            id: uid('rp'),
            rideEventId,
            userId: prev.currentUserId,
            status,
            paceGroupId: paceGroupId !== undefined ? paceGroupId : existing?.paceGroupId,
            joinedAt: new Date().toISOString(),
          },
        ],
      };
    });
    if (status === 'going') showToast('You’re going to this ride.');
    if (status === 'interested') showToast('Marked as interested.', 'info');
    if (status === 'none') showToast('You left this ride.', 'info');
  };

  const addRideComment = (rideEventId: string, content: string) => {
    const trimmed = content.trim();
    if (!trimmed) return;
    setState((prev) => ({
      ...prev,
      rideComments: [
        ...(prev.rideComments ?? []),
        {
          id: uid('rc'),
          rideEventId,
          authorId: prev.currentUserId,
          content: trimmed,
          createdAt: new Date().toISOString(),
        },
      ],
    }));
    showToast('Question posted to ride discussion.');
  };

  const toggleGroupMembership = (groupId: string) => {
    const group = state.groups.find((g) => g.id === groupId);
    if (!group) return;
    setState((prev) => {
      const existing = prev.groupMemberships.find(
        (m) => m.groupId === groupId && m.userId === prev.currentUserId
      );
      if (existing) {
        showToast(`Left ${group.name}.`, 'info');
        return {
          ...prev,
          groupMemberships: prev.groupMemberships.filter((m) => m.id !== existing.id),
        };
      }
      const nextStatus = group.privacy === 'private' ? 'requested' : 'joined';
      showToast(
        nextStatus === 'requested'
          ? `Membership request sent to ${group.name} (local demo).`
          : `Joined ${group.name}.`
      );
      return {
        ...prev,
        groupMemberships: [
          ...prev.groupMemberships,
          {
            id: uid('gm'),
            groupId,
            userId: prev.currentUserId,
            role: 'member',
            status: nextStatus,
            joinedAt: new Date().toISOString(),
          },
        ],
      };
    });
  };

  // RideActivity NEVER creates a SocialPost automatically.
  const createRideActivity: AppContextValue['createRideActivity'] = (input) => {
    const activity: RideActivity = {
      ...input,
      id: uid('act'),
      ownerId: state.currentUserId,
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      rideActivities: [activity, ...prev.rideActivities],
    }));
    showToast('Ride saved privately to your Ride Log (not posted to feed).');
    return activity;
  };

  const updateRideActivity = (activityId: string, updates: Partial<RideActivity>) => {
    setState((prev) => ({
      ...prev,
      rideActivities: prev.rideActivities.map((a) =>
        a.id === activityId ? { ...a, ...updates } : a
      ),
    }));
    showToast('Ride log entry updated.');
  };

  const deleteRideActivity = (activityId: string) => {
    setState((prev) => {
      const removedJournalIds = new Set(
        prev.rideJournals
          .filter((j) => j.rideActivityId === activityId)
          .map((j) => j.id)
      );
      return {
        ...prev,
        rideActivities: prev.rideActivities.filter((a) => a.id !== activityId),
        rideJournals: prev.rideJournals.filter((j) => j.rideActivityId !== activityId),
        socialPosts: prev.socialPosts.filter(
          (p) => !p.journalId || !removedJournalIds.has(p.journalId)
        ),
        savedRideIdeaJournalIds: prev.savedRideIdeaJournalIds.filter(
          (id) => !removedJournalIds.has(id)
        ),
      };
    });
    showToast('Ride log entry removed.', 'info');
  };

  // RideJournal NEVER auto-publishes to feed. It triggers the explicit choice modal only on creation.
  const saveRideJournal: AppContextValue['saveRideJournal'] = (input) => {
    const now = new Date().toISOString();
    const existing = input.id
      ? state.rideJournals.find((j) => j.id === input.id)
      : state.rideJournals.find((j) => j.rideActivityId === input.rideActivityId);

    const saved: RideJournal = existing
      ? {
          ...existing,
          ...input,
          // Enforce one-to-one ownership: editing cannot move a journal to another ride
          rideActivityId: existing.rideActivityId,
          updatedAt: now,
        }
      : {
          id: uid('journal'),
          rideActivityId: input.rideActivityId,
          authorId: state.currentUserId,
          title: input.title,
          story: input.story,
          photos: input.photos,
          placesVisited: input.placesVisited,
          cafesAndRestaurants: input.cafesAndRestaurants,
          favoriteMoments: input.favoriteMoments,
          companions: input.companions,
          generalLocation: input.generalLocation,
          visibility: input.visibility,
          createdAt: now,
          updatedAt: now,
        };

    setState((prev) => ({
      ...prev,
      rideJournals: existing
        ? prev.rideJournals.map((j) => (j.id === existing.id ? saved : j))
        : [saved, ...prev.rideJournals],
    }));

    if (!existing) {
      setPendingSavedJournalId(saved.id);
    } else {
      showToast('Ride journal updated.');
    }
    return saved;
  };

  const publishJournalToFeed: AppContextValue['publishJournalToFeed'] = ({
    journalId,
    content,
    includeStats,
  }) => {
    const journal = state.rideJournals.find((j) => j.id === journalId);
    if (!journal) return;
    const act = state.rideActivities.find((a) => a.id === journal.rideActivityId);
    const statsText =
      includeStats && act
        ? `${act.distanceMiles.toFixed(1)} mi · ${Math.floor(act.durationMinutes / 60)}h ${act.durationMinutes % 60}m · ${act.discipline}`
        : undefined;

    const excerpt =
      journal.story.length > 210 ? `${journal.story.slice(0, 207).trim()}…` : journal.story;

    const existingPost = journal.sharedPostId
      ? state.socialPosts.find((p) => p.id === journal.sharedPostId)
      : undefined;

    if (existingPost) {
      setState((prev) => ({
        ...prev,
        socialPosts: prev.socialPosts.map((p) =>
          p.id === existingPost.id
            ? {
                ...p,
                contextLabel: `Ride Journal · ${journal.generalLocation}`,
                content: content.trim(),
                imageUrl: journal.photos[0]?.url,
                imageCaption: journal.photos[0]?.caption,
                journalPreview: {
                  title: journal.title,
                  excerpt,
                  generalLocation: journal.generalLocation,
                  statsText,
                  featuredPhotoUrl: journal.photos[0]?.url,
                },
                tags: act ? [act.discipline, 'Experience', 'Social'] : ['Experience', 'Social'],
                locationArea: journal.generalLocation,
              }
            : p
        ),
      }));
      showToast('Shared post updated (GPS route never included).');
      return;
    }

    const postId = uid('post');
    const newPost = {
      id: postId,
      authorId: state.currentUserId,
      journalId: journal.id,
      category: 'Ride Journal' as PostCategory,
      contextLabel: `Ride Journal · ${journal.generalLocation}`,
      content: content.trim(),
      imageUrl: journal.photos[0]?.url,
      imageCaption: journal.photos[0]?.caption,
      journalPreview: {
        title: journal.title,
        excerpt,
        generalLocation: journal.generalLocation,
        statsText,
        featuredPhotoUrl: journal.photos[0]?.url,
      },
      tags: act ? [act.discipline, 'Experience', 'Social'] : ['Experience', 'Social'],
      locationArea: journal.generalLocation,
      createdAt: new Date().toISOString(),
    };

    setState((prev) => ({
      ...prev,
      socialPosts: [newPost, ...prev.socialPosts],
      rideJournals: prev.rideJournals.map((j) =>
        j.id === journalId ? { ...j, sharedPostId: postId } : j
      ),
    }));
    showToast('Ride story shared to your feed (GPS route never included).');
  };

  const addBike: AppContextValue['addBike'] = (input) => {
    const bike: Bike = {
      ...input,
      id: uid('bike'),
      ownerId: state.currentUserId,
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      bikes: [bike, ...prev.bikes],
    }));
    showToast(`${bike.manufacturer} ${bike.model} added to your Garage.`);
  };

  const updateBike = (bikeId: string, updates: Partial<Bike>) => {
    setState((prev) => ({
      ...prev,
      bikes: prev.bikes.map((b) => (b.id === bikeId ? { ...b, ...updates } : b)),
    }));
    showToast('Bike updated.');
  };

  const removeBike = (bikeId: string) => {
    setState((prev) => ({
      ...prev,
      bikes: prev.bikes.filter((b) => b.id !== bikeId),
    }));
    showToast('Bike removed from Garage.', 'info');
  };

  const updateBikeComponents = (bikeId: string, components: BikeComponent[]) => {
    setState((prev) => ({
      ...prev,
      bikes: prev.bikes.map((b) => (b.id === bikeId ? { ...b, components } : b)),
    }));
    showToast('Component list updated.');
  };

  const addGearItem: AppContextValue['addGearItem'] = (input) => {
    const item: GearItem = {
      ...input,
      id: uid('gear'),
      ownerId: state.currentUserId,
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      gearItems: [item, ...(prev.gearItems ?? [])],
    }));
    showToast(`${item.brand} ${item.model} added to your Garage.`);
  };

  const updateGearItem = (gearId: string, updates: Partial<GearItem>) => {
    setState((prev) => ({
      ...prev,
      gearItems: (prev.gearItems ?? []).map((g) => (g.id === gearId ? { ...g, ...updates } : g)),
    }));
    showToast('Gear item updated.');
  };

  const removeGearItem = (gearId: string) => {
    setState((prev) => ({
      ...prev,
      gearItems: (prev.gearItems ?? []).filter((g) => g.id !== gearId),
    }));
    showToast('Gear item removed from Garage.', 'info');
  };

  const markNotificationRead = (notificationId: string) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) =>
        n.id === notificationId ? { ...n, read: true } : n
      ),
    }));
  };

  const markAllNotificationsRead = () => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
    }));
    showToast('All notifications marked read.', 'info');
  };

  const sendMessage = (recipientId: string, content: string, rideEventId?: string) => {
    const trimmed = content.trim();
    if (!trimmed) return;
    const ids = [state.currentUserId, recipientId].sort();
    const threadId = `thread-${ids[0]}-${ids[1]}`;
    setState((prev) => ({
      ...prev,
      messages: [
        ...prev.messages,
        {
          id: uid('msg'),
          threadId,
          senderId: prev.currentUserId,
          recipientId,
          rideEventId,
          content: trimmed,
          createdAt: new Date().toISOString(),
          read: true,
        },
      ],
    }));
  };

  const markThreadRead = (otherUserId: string) => {
    setState((prev) => ({
      ...prev,
      messages: prev.messages.map((m) =>
        m.senderId === otherUserId && m.recipientId === prev.currentUserId
          ? { ...m, read: true }
          : m
      ),
    }));
  };

  const updateDefaultPrivacy: AppContextValue['updateDefaultPrivacy'] = (updates) => {
    setState((prev) => ({
      ...prev,
      profiles: prev.profiles.map((p) =>
        p.userId === prev.currentUserId
          ? { ...p, privacy: { ...p.privacy, ...updates } }
          : p
      ),
    }));
    showToast('Privacy preferences saved.');
  };

  const resetDemoData = () => {
    setState(resetAppState());
    showToast('Sample data reset to default.', 'info');
  };

  return (
    <AppContext.Provider
      value={{
        state,
        currentUserProfile,
        nav,
        toasts,
        pendingSavedJournalId,
        setPendingSavedJournalId,
        onboardingOpen,
        setOnboardingOpen,
        completeOnboarding,
        navigate,
        showToast,
        dismissToast,
        getProfile,
        isFollowing,
        getConnectionWith,
        canViewVisibility,
        createPost,
        toggleLikePost,
        addComment,
        toggleSavePost,
        toggleSaveRideIdeaJournal,
        toggleFollow,
        sendConnectionRequest,
        respondToConnection,
        toggleLookingForRiders,
        updateCurrentProfile,
        createRideEvent,
        updateRideEvent,
        cancelRideEvent,
        setRideRsvp,
        addRideComment,
        toggleGroupMembership,
        createRideActivity,
        updateRideActivity,
        deleteRideActivity,
        saveRideJournal,
        publishJournalToFeed,
        addBike,
        updateBike,
        removeBike,
        updateBikeComponents,
        addGearItem,
        updateGearItem,
        removeGearItem,
        markNotificationRead,
        markAllNotificationsRead,
        sendMessage,
        markThreadRead,
        updateDefaultPrivacy,
        resetDemoData,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
