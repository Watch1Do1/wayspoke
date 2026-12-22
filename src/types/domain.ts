/**
 * Core domain models for Cycling, Understood.
 *
 * Key architectural rules:
 * - RideActivity (completed ride) and RideEvent (upcoming organized ride) are distinct entities.
 * - SocialPost (intentionally published feed content) is separate from RideActivity.
 * - RideJournal belongs to a RideActivity and may optionally be referenced by a SocialPost.
 * - Saving a RideActivity or RideJournal must NEVER automatically create a SocialPost.
 *
 * Designed so Supabase tables/Auth can later map directly 1:1 to these interfaces.
 */

export type AppSection =
  | 'home'
  | 'racing'
  | 'rides'
  | 'people'
  | 'groups'
  | 'my-cycling'
  | 'profile'
  | 'notifications'
  | 'messages';

export type MyCyclingTab = 'log' | 'journal' | 'garage';

export type Visibility = 'private' | 'connections' | 'public';

export type GpsPrivacyMode =
  | 'keep_private'
  | 'stats_only'
  | 'protected_route'
  | 'full_route';

export type CyclingDiscipline =
  | 'Road'
  | 'Gravel'
  | 'Mountain'
  | 'Touring'
  | 'Hybrid & Casual'
  | 'E-Bike'
  | 'Commuting';

export type PaceLabel =
  | 'Casual (10–12 mph)'
  | 'Moderate (13–15 mph)'
  | 'Brisk (16–18 mph)'
  | 'Spirited (19+ mph)';

export type Difficulty = 'Beginner' | 'Recreational' | 'Moderate' | 'Challenging';

export type Terrain = 'Paved Road' | 'Multi-Use Path' | 'Gravel' | 'Mixed Surface' | 'Singletrack';

export type RideVibe = 'Social' | 'Competitive';

export type DropPolicy = 'No-Drop' | 'Drop';

export type RidingDay = 'Weekday Mornings' | 'Weekday Evenings' | 'Saturday Mornings' | 'Sunday Mornings' | 'Flexible';

export type ExperienceLevel = 'New to Cycling' | 'Recreational' | 'Experienced' | 'Competitive Amateur';

export interface User {
  id: string;
  email: string;
  createdAt: string;
  isDemo?: boolean;
}

export interface PrivacySettings {
  rideHistoryVisibility: Visibility;
  garageVisibility: Visibility;
  profileVisibility: Visibility;
  defaultActivityVisibility: Visibility;
  defaultGpsPrivacy: GpsPrivacyMode;
  showGeneralLocation: boolean;
  useRideHistoryForPersonalization?: boolean;
}

export interface RiderProfile {
  userId: string;
  displayName: string;
  handle: string;
  generalLocation: string; // e.g., "Westminster, CO" — never exact GPS coordinates
  region: string;
  bio: string;
  avatarInitials: string;
  avatarTone: string; // soft muted hex background
  avatarImage?: string;
  coverImage?: string;
  experienceLevel: ExperienceLevel;
  interests: CyclingDiscipline[];
  preferredDistanceMin: number;
  preferredDistanceMax: number;
  typicalPace: PaceLabel;
  terrainPreferences: Terrain[];
  preferredDays: RidingDay[];
  rideStyle: RideVibe;
  dropPreference?: DropPolicy;
  lookingForRiders: boolean; // OFF by default
  lookingForNote?: string;
  privacy: PrivacySettings;
  isSample?: boolean;
}

export interface BikeComponent {
  id: string;
  category:
    | 'Groupset'
    | 'Wheels'
    | 'Tires'
    | 'Pedals'
    | 'Bike Computer'
    | 'Power Meter'
    | 'Accessories';
  brand: string;
  model: string;
  notes?: string;
}

export interface ServiceLogEntry {
  id: string;
  date: string; // YYYY-MM-DD
  note: string;
}

export interface Bike {
  id: string;
  ownerId: string;
  manufacturer: string;
  model: string;
  year: number;
  type: CyclingDiscipline;
  nickname: string;
  photoUrl?: string;
  components: BikeComponent[];
  visibility: Visibility;
  purchaseDate?: string; // owner-only private
  serviceLog?: ServiceLogEntry[]; // owner-only private
  createdAt: string;
}

export type GearCategory =
  | 'Bike Rack'
  | 'Helmet'
  | 'Shoes'
  | 'Lights'
  | 'Tools & Pump'
  | 'Trainer'
  | 'Bags & Storage'
  | 'Computer & Sensors'
  | 'Other';

export interface GearItem {
  id: string;
  ownerId: string;
  category: GearCategory;
  brand: string;
  model: string;
  notes?: string;
  photoUrl?: string;
  visibility: Visibility;
  purchaseDate?: string; // owner-only private
  serviceLog?: ServiceLogEntry[]; // owner-only private
  createdAt: string;
  isSample?: boolean;
}

export interface RideActivity {
  id: string;
  ownerId: string;
  rideEventId?: string;
  title: string;
  date: string; // YYYY-MM-DD
  distanceMiles: number;
  durationMinutes: number;
  discipline: CyclingDiscipline;
  generalLocation: string;
  elevationFeet?: number;
  notes?: string;
  weatherSummary?: string;
  bikeId?: string;
  otherBikeLabel?: string;
  source: 'manual' | 'file_demo' | 'gpx_file' | 'connected_service_demo';
  hasGpsData?: boolean;
  routePoints?: [number, number][]; // simplified [lat, lon] pairs (max ~120)
  gpsPrivacy: GpsPrivacyMode;
  visibility: Visibility; // defaults to 'private'
  createdAt: string;
  isSample?: boolean;
}

export interface JournalPhoto {
  id: string;
  url: string;
  caption: string;
}

export interface RideJournal {
  id: string;
  rideActivityId: string;
  authorId: string;
  title: string;
  story: string;
  photos: JournalPhoto[];
  placesVisited: string[];
  cafesAndRestaurants: string[];
  favoriteMoments: string[];
  companions: string[];
  generalLocation: string;
  visibility: Visibility;
  sharedPostId?: string; // only set if user explicitly chose to share to feed
  createdAt: string;
  updatedAt: string;
  isSample?: boolean;
}

export type PostCategory =
  | 'General'
  | 'Photo'
  | 'Equipment'
  | 'Question'
  | 'Ride Announcement'
  | 'Group Update'
  | 'Ride Journal'
  | 'Experience';

export interface SocialPost {
  id: string;
  authorId: string;
  groupId?: string;
  rideEventId?: string;
  journalId?: string;
  category: PostCategory;
  contextLabel?: string; // e.g. "Trek Domane SL 6 · Boulder, CO"
  content: string;
  imageUrl?: string;
  imageCaption?: string;
  journalPreview?: {
    title: string;
    excerpt: string;
    generalLocation: string;
    statsText?: string;
    featuredPhotoUrl?: string;
  };
  tags: string[]; // used by rules-based personalization engine (rendered unboxed)
  brandsMentioned?: string[];
  locationArea?: string;
  createdAt: string;
  isSample?: boolean;
}

export interface Comment {
  id: string;
  postId: string;
  authorId: string;
  content: string;
  createdAt: string;
}

export interface Reaction {
  id: string;
  postId: string;
  userId: string;
  type: 'like' | 'celebrate' | 'helpful';
  createdAt: string;
}

export interface Follow {
  id: string;
  followerId: string;
  followingId: string;
  createdAt: string;
}

export type ConnectionStatus = 'pending' | 'accepted' | 'declined';

export interface Connection {
  id: string;
  requesterId: string;
  recipientId: string;
  status: ConnectionStatus;
  note?: string;
  createdAt: string;
}

export interface Group {
  id: string;
  name: string;
  coverImage: string;
  description: string;
  focus: string; // e.g. "Geographic · Denver Metro" or "Interest · Food & Social"
  region?: string;
  privacy: 'public' | 'private';
  interests: CyclingDiscipline[];
  createdBy: string;
  createdAt: string;
  baseMemberCount: number; // demo display count adjusted by local join/leave
  isSample?: boolean;
}

export interface GroupMembership {
  id: string;
  groupId: string;
  userId: string;
  role: 'member' | 'organizer';
  status: 'joined' | 'requested';
  joinedAt: string;
}

export type PaceGroupLabel = 'Easy' | 'Moderate' | 'Steady';

export interface RidePaceGroup {
  id: string;
  label: PaceGroupLabel;
  note?: string;
  leaderName?: string;
}

export type RideRecurrence = 'none' | 'weekly' | 'biweekly';

export interface RideEvent {
  id: string;
  organizerId: string;
  groupId?: string;
  title: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  generalStartLocation: string; // never exact home address
  city: string;
  discipline: CyclingDiscipline;
  distanceMiles: number;
  expectedPace: PaceLabel;
  difficulty: Difficulty;
  terrain: Terrain;
  dropPolicy: DropPolicy;
  vibe: RideVibe;
  vibeTags?: string[];
  paceGroups?: RidePaceGroup[];
  recurrence?: RideRecurrence;
  plannedStops?: string[];
  description: string;
  routeLink?: string;
  participantLimit?: number;
  status: 'upcoming' | 'cancelled';
  createdAt: string;
  isSample?: boolean;
}

export interface RideParticipant {
  id: string;
  rideEventId: string;
  userId: string;
  status: 'going' | 'interested';
  paceGroupId?: string;
  joinedAt: string;
}

export interface RideComment {
  id: string;
  rideEventId: string;
  authorId: string;
  content: string;
  createdAt: string;
}

/**
 * Future-ready sponsored placement model (disabled / empty in V1).
 * Any future UI rendering a SponsoredPlacement MUST always display a clear
 * "Sponsored" badge and never mimic an organic rider post.
 */
export interface SponsoredPlacement {
  id: string;
  sponsorName: string;
  sponsorType: 'bike_shop' | 'cafe' | 'brand' | 'local_event';
  headline: string;
  body: string;
  ctaLabel: string;
  ctaUrl: string;
  imageUrl?: string;
  targetRegions?: string[];
  targetDisciplines?: CyclingDiscipline[];
  targetRiderLevels?: ('Casual' | 'Moderate' | 'Endurance')[];
  targetBrands?: string[];
  targetGearCategories?: GearCategory[];
  active: boolean;
}

export interface Message {
  id: string;
  threadId: string;
  senderId: string;
  recipientId: string;
  rideEventId?: string;
  content: string;
  createdAt: string;
  read: boolean;
}

export interface Notification {
  id: string;
  userId: string;
  actorId?: string;
  type:
    | 'new_follower'
    | 'connection_request'
    | 'post_comment'
    | 'ride_joined'
    | 'ride_updated'
    | 'ride_invitation';
  message: string;
  targetSection: AppSection;
  targetId?: string;
  read: boolean;
  createdAt: string;
}

export interface AppState {
  currentUserId: string;
  onboardingComplete?: boolean;
  users: User[];
  profiles: RiderProfile[];
  bikes: Bike[];
  gearItems: GearItem[];
  rideActivities: RideActivity[];
  rideJournals: RideJournal[];
  socialPosts: SocialPost[];
  comments: Comment[];
  reactions: Reaction[];
  follows: Follow[];
  connections: Connection[];
  groups: Group[];
  groupMemberships: GroupMembership[];
  rideEvents: RideEvent[];
  rideParticipants: RideParticipant[];
  rideComments: RideComment[];
  messages: Message[];
  notifications: Notification[];
  savedPostIds: string[];
  savedRideIdeaJournalIds: string[];
  sponsoredPlacements?: SponsoredPlacement[]; // intentionally empty / disabled in V1
}
