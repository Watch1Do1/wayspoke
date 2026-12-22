import {
  AppState,
  CyclingDiscipline,
  GearCategory,
  RiderProfile,
  SocialPost,
  SponsoredPlacement,
} from '../types/domain';

export type RiderLevel = 'Casual' | 'Moderate' | 'Endurance';

/**
 * Privacy-safe rider signal summary used for feed personalization and future
 * sponsored-placement matching.
 *
 * STRICT PRIVACY RULES:
 * - Never includes exact GPS coordinates (`routePoints`), private ride notes,
 *   or private RideJournal stories.
 * - Ride-log signals (disciplines, general cities, average distance) are only
 *   included when `profile.privacy.useRideHistoryForPersonalization !== false`.
 */
export interface RiderSignalProfile {
  primaryRegion: string;
  primaryCity: string;
  rideLocations: string[];
  disciplines: CyclingDiscipline[];
  riderLevel: RiderLevel;
  bikeBrands: string[];
  componentBrands: string[];
  gearBrands: string[];
  gearCategories: GearCategory[];
  usedRideHistory: boolean;
}

export function buildRiderSignalProfile(state: AppState, userId: string): RiderSignalProfile {
  const profile = state.profiles.find((p) => p.userId === userId);
  const primaryRegion = profile?.region ?? '';
  const primaryCity = profile?.generalLocation.split(',')[0].trim() ?? '';
  const useRideHistory = profile?.privacy.useRideHistoryForPersonalization !== false;

  const disciplineSet = new Set<CyclingDiscipline>(profile?.interests ?? []);
  const locationSet = new Set<string>();
  if (primaryCity) locationSet.add(primaryCity);

  let avgRideDistance = profile
    ? (profile.preferredDistanceMin + profile.preferredDistanceMax) / 2
    : 20;

  if (useRideHistory) {
    const myActivities = state.rideActivities.filter((a) => a.ownerId === userId);
    if (myActivities.length > 0) {
      let totalDist = 0;
      for (const act of myActivities) {
        disciplineSet.add(act.discipline);
        const city = act.generalLocation.split(',')[0].trim();
        if (city) locationSet.add(city);
        totalDist += act.distanceMiles;
      }
      const loggedAvg = totalDist / myActivities.length;
      avgRideDistance = (avgRideDistance + loggedAvg) / 2;
    }
  }

  let riderLevel: RiderLevel = 'Moderate';
  if (avgRideDistance >= 38 || profile?.typicalPace.includes('19+')) {
    riderLevel = 'Endurance';
  } else if (avgRideDistance < 18 || profile?.typicalPace.includes('10–12')) {
    riderLevel = 'Casual';
  }

  const myBikes = state.bikes.filter((b) => b.ownerId === userId);
  const myGear = (state.gearItems ?? []).filter((g) => g.ownerId === userId);

  const bikeBrandSet = new Set<string>();
  const componentBrandSet = new Set<string>();
  for (const bike of myBikes) {
    if (bike.manufacturer.trim()) bikeBrandSet.add(bike.manufacturer.trim());
    for (const comp of bike.components) {
      if (comp.brand.trim()) componentBrandSet.add(comp.brand.trim());
    }
  }

  const gearBrandSet = new Set<string>();
  const gearCategorySet = new Set<GearCategory>();
  for (const item of myGear) {
    if (item.brand.trim()) gearBrandSet.add(item.brand.trim());
    gearCategorySet.add(item.category);
  }

  return {
    primaryRegion,
    primaryCity,
    rideLocations: Array.from(locationSet),
    disciplines: Array.from(disciplineSet),
    riderLevel,
    bikeBrands: Array.from(bikeBrandSet),
    componentBrands: Array.from(componentBrandSet),
    gearBrands: Array.from(gearBrandSet),
    gearCategories: Array.from(gearCategorySet),
    usedRideHistory: useRideHistory,
  };
}

export interface RankedPost {
  post: SocialPost;
  score: number;
  reason?: string;
}

/**
 * Transparent, rules-based feed ranking for the "For You" tab.
 * Uses buildRiderSignalProfile so opt-in ride-history signals, Garage bikes,
 * bike components, and gear items shape ranking without exposing exact GPS
 * routes or private ride notes.
 */
export function rankPostsForUser(state: AppState, posts: SocialPost[]): RankedPost[] {
  const me = state.profiles.find((p) => p.userId === state.currentUserId);
  if (!me) return posts.map((post) => ({ post, score: 0 }));

  const signals = buildRiderSignalProfile(state, state.currentUserId);
  const followingIds = new Set(
    state.follows
      .filter((f) => f.followerId === state.currentUserId)
      .map((f) => f.followingId)
  );
  const joinedGroupIds = new Set(
    state.groupMemberships
      .filter((m) => m.userId === state.currentUserId && m.status === 'joined')
      .map((m) => m.groupId)
  );
  const myBikes = state.bikes.filter((b) => b.ownerId === state.currentUserId);
  const myGear = (state.gearItems ?? []).filter((g) => g.ownerId === state.currentUserId);

  const normalizedRideLocations = signals.rideLocations.map((l) => l.toLowerCase());
  const normalizedRegion = signals.primaryRegion.toLowerCase();

  return posts
    .map((post) => {
      let score = 0;
      const reasons: { weight: number; text: string }[] = [];

      // Garage relevance: bikes, bike components, and gear brands
      if (post.brandsMentioned && post.brandsMentioned.length > 0) {
        const lowerBrands = post.brandsMentioned.map((b) => b.toLowerCase());
        const matchedBike = myBikes.find((bike) =>
          lowerBrands.some(
            (brand) =>
              bike.manufacturer.toLowerCase().includes(brand) ||
              bike.model.toLowerCase().includes(brand)
          )
        );
        if (matchedBike) {
          score += 50;
          reasons.push({
            weight: 50,
            text: `Relevant to your ${matchedBike.manufacturer} ${matchedBike.model.split(' ')[0]}.`,
          });
        } else {
          const matchedGear = myGear.find((item) =>
            lowerBrands.some(
              (brand) =>
                item.brand.toLowerCase().includes(brand) ||
                item.model.toLowerCase().includes(brand)
            )
          );
          if (matchedGear) {
            score += 46;
            reasons.push({
              weight: 46,
              text: `Relevant to your ${matchedGear.brand} ${matchedGear.category}.`,
            });
          } else {
            const matchedCompBrand = signals.componentBrands.find((cb) =>
              lowerBrands.some((brand) => cb.toLowerCase().includes(brand))
            );
            if (matchedCompBrand) {
              score += 42;
              reasons.push({
                weight: 42,
                text: `Matches ${matchedCompBrand} components in your Garage.`,
              });
            }
          }
        }
      }

      // Joined group
      if (post.groupId && joinedGroupIds.has(post.groupId)) {
        const grp = state.groups.find((g) => g.id === post.groupId);
        score += 32;
        if (grp) {
          reasons.push({ weight: 32, text: `From your group: ${grp.name}.` });
        }
      }

      // Discipline / rider-level match (uses opt-in ride history when enabled)
      const matchedDiscipline = signals.disciplines.find((disc) =>
        post.tags.some((tag) => tag.toLowerCase() === disc.toLowerCase())
      );
      if (matchedDiscipline) {
        score += 24;
        const isExplicitInterest = me.interests.includes(matchedDiscipline);
        reasons.push({
          weight: 24,
          text: isExplicitInterest
            ? `Suggested because you enjoy ${matchedDiscipline.toLowerCase()} riding.`
            : `Matched from your recent ${matchedDiscipline.toLowerCase()} rides.`,
        });
      } else if (
        post.tags.some((tag) => tag.toLowerCase() === signals.riderLevel.toLowerCase())
      ) {
        score += 12;
        reasons.push({
          weight: 12,
          text: `Matches your typical ${signals.riderLevel.toLowerCase()} ride distance.`,
        });
      }

      // General location match driven by RiderSignalProfile (no hardcoded cities)
      if (post.locationArea) {
        const postCity = post.locationArea.split(',')[0].trim();
        const postCityLower = postCity.toLowerCase();
        if (signals.primaryCity && postCityLower === signals.primaryCity.toLowerCase()) {
          score += 26;
          reasons.push({ weight: 26, text: `Popular among riders near ${signals.primaryCity}.` });
        } else if (normalizedRideLocations.includes(postCityLower)) {
          score += 18;
          reasons.push({ weight: 18, text: `In an area you've ridden: ${postCity}.` });
        } else if (normalizedRegion && post.locationArea.toLowerCase().includes(normalizedRegion)) {
          score += 14;
          reasons.push({ weight: 14, text: `Popular across ${signals.primaryRegion}.` });
        }
      }

      // Followed author
      if (followingIds.has(post.authorId)) {
        score += 20;
      }

      // Recency bonus
      const hoursOld = Math.max(0, (Date.now() - new Date(post.createdAt).getTime()) / 3600000);
      score += Math.max(0, 20 - hoursOld * 0.15);

      reasons.sort((a, b) => b.weight - a.weight);

      return {
        post,
        score,
        reason: reasons[0]?.text,
      };
    })
    .sort((a, b) => b.score - a.score);
}

/**
 * Future-ready matcher for SponsoredPlacements (disabled / empty in V1).
 *
 * IMPORTANT: Any future UI that renders results from this function MUST always
 * display a clear, unambiguous "Sponsored" badge and keep placements visually
 * distinct from organic rider posts.
 */
export function matchSponsoredPlacements(
  signals: RiderSignalProfile,
  placements: SponsoredPlacement[]
): { placement: SponsoredPlacement; matchReason: string }[] {
  const lowerLocations = [
    signals.primaryRegion.toLowerCase(),
    ...signals.rideLocations.map((c) => c.toLowerCase()),
  ].filter(Boolean);
  const lowerBrands = [
    ...signals.bikeBrands,
    ...signals.componentBrands,
    ...signals.gearBrands,
  ].map((b) => b.toLowerCase());

  return placements
    .filter((p) => p.active)
    .map((placement) => {
      const reasons: string[] = [];

      const matchedRegion = placement.targetRegions?.find((r) =>
        lowerLocations.some((loc) => loc.includes(r.toLowerCase()) || r.toLowerCase().includes(loc))
      );
      if (matchedRegion) reasons.push(`Local to ${matchedRegion}`);

      const matchedBrand = placement.targetBrands?.find((b) =>
        lowerBrands.some((owned) => owned.includes(b.toLowerCase()))
      );
      if (matchedBrand) reasons.push(`Matches your ${matchedBrand} gear`);

      const matchedGearCat = placement.targetGearCategories?.find((cat) =>
        signals.gearCategories.includes(cat)
      );
      if (matchedGearCat) reasons.push(`Relevant to your ${matchedGearCat}`);

      const matchedDisc = placement.targetDisciplines?.find((d) =>
        signals.disciplines.includes(d)
      );
      if (matchedDisc) reasons.push(`For ${matchedDisc.toLowerCase()} riders`);

      const matchedLevel = placement.targetRiderLevels?.includes(signals.riderLevel);
      if (matchedLevel) reasons.push(`Suited for ${signals.riderLevel.toLowerCase()} riding`);

      if (reasons.length === 0) return null;
      return {
        placement,
        matchReason: reasons[0],
      };
    })
    .filter((item): item is { placement: SponsoredPlacement; matchReason: string } => Boolean(item));
}

export interface RiderMatch {
  profile: RiderProfile;
  score: number;
  sharedInterests: string[];
  sharedDays: string[];
  explanation: string;
}

/**
 * Simple rules-based rider matching.
 * STRICT RULE: Only returns riders who have opted in (lookingForRiders === true)
 * and never exposes exact GPS coordinates.
 */
export function computeRiderMatches(
  me: RiderProfile,
  allProfiles: RiderProfile[]
): RiderMatch[] {
  const candidates = allProfiles.filter(
    (p) => p.userId !== me.userId && p.lookingForRiders === true
  );

  return candidates
    .map((candidate) => {
      let score = 0;
      const sharedInterests = candidate.interests.filter((i) => me.interests.includes(i));
      const sharedDays = candidate.preferredDays.filter((d) => me.preferredDays.includes(d));
      const sharedTerrain = candidate.terrainPreferences.filter((t) =>
        me.terrainPreferences.includes(t)
      );

      score += sharedInterests.length * 20;
      score += sharedDays.length * 14;
      score += sharedTerrain.length * 8;

      const sameRegion = candidate.region === me.region;
      if (sameRegion) score += 22;

      const samePace = candidate.typicalPace === me.typicalPace;
      if (samePace) score += 20;

      const sameVibe = candidate.rideStyle === me.rideStyle;
      if (sameVibe) score += 15;

      const overlapMin = Math.max(me.preferredDistanceMin, candidate.preferredDistanceMin);
      const overlapMax = Math.min(me.preferredDistanceMax, candidate.preferredDistanceMax);
      const hasDistanceOverlap = overlapMax >= overlapMin;
      if (hasDistanceOverlap) score += 18;

      // Build human-friendly compatibility sentence
      const parts: string[] = [];
      if (samePace && sharedInterests.length > 0) {
        parts.push(
          `You both enjoy ${candidate.typicalPace.split('(')[0].trim().toLowerCase()}-paced ${sharedInterests[0].toLowerCase()} rides`
        );
      } else if (sharedInterests.length > 0) {
        parts.push(`You share an interest in ${sharedInterests.slice(0, 2).join(' and ').toLowerCase()} cycling`);
      } else {
        parts.push(`You both ride in the ${candidate.region} area`);
      }

      if (hasDistanceOverlap) {
        parts.push(`${overlapMin}–${overlapMax} miles`);
      }

      if (sharedDays.length > 0) {
        parts.push(`on ${sharedDays[0].toLowerCase()}`);
      } else if (sameVibe) {
        parts.push(`with a ${candidate.rideStyle.toLowerCase()} vibe`);
      }

      return {
        profile: candidate,
        score,
        sharedInterests,
        sharedDays,
        explanation: `${parts.join(', ')}.`,
      };
    })
    .sort((a, b) => b.score - a.score);
}
