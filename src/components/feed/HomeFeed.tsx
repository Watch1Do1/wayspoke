import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ImagePlus, X } from 'lucide-react';
import { PostCategory, SocialPost } from '../../types/domain';
import { useApp } from '../../store/AppContext';
import { rankPostsForUser } from '../../services/personalization';
import { fetchRacingFeed, RacingItem } from '../../services/racing';
import { DEMO_PHOTO_LIBRARY } from '../../data/assets';
import { BRAND_NAME, BRAND_TAGLINE } from '../../config/brand';
import { WeatherStrip } from '../common/WeatherStrip';
import { ProRacingFeedCard } from '../racing/ProRacingFeedCard';
import { ProRacingTeaser } from '../racing/ProRacingTeaser';
import { Avatar, EmptyState, SafeImage, SELECT_CLASS } from '../ui/Primitives';
import { PostCard } from './PostCard';

type FeedStreamItem =
  | { type: 'post'; post: SocialPost; reason?: string }
  | { type: 'racing'; item: RacingItem };

function interleaveRacingStories(
  posts: { post: SocialPost; reason?: string }[],
  racingItems: RacingItem[],
  every = 3,
  maxRacing = 3
): FeedStreamItem[] {
  const stories = racingItems.slice(0, maxRacing);
  const stream: FeedStreamItem[] = [];
  let racingIndex = 0;

  posts.forEach((entry, idx) => {
    stream.push({ type: 'post', post: entry.post, reason: entry.reason });
    const shouldInsert =
      stories[racingIndex] &&
      ((idx + 1) % every === 0 || (idx === posts.length - 1 && racingIndex === 0 && posts.length < every));
    if (shouldInsert) {
      stream.push({ type: 'racing', item: stories[racingIndex] });
      racingIndex += 1;
    }
  });

  return stream;
}

const COMPOSER_CATEGORIES: PostCategory[] = [
  'General',
  'Question',
  'Equipment',
  'Experience',
  'Photo',
  'Ride Announcement',
];

export function HomeFeed() {
  const { state, currentUserProfile, createPost, navigate, nav } = useApp();
  const [tab, setTab] = useState<'for-you' | 'following'>('for-you');
  const [composerText, setComposerText] = useState('');
  const [composerCategory, setComposerCategory] = useState<PostCategory>('General');
  const [showPhotoPicker, setShowPhotoPicker] = useState(false);
  const [selectedPhotoUrl, setSelectedPhotoUrl] = useState<string | null>(null);
  const [selectedPhotoLabel, setSelectedPhotoLabel] = useState<string>('');
  const [formError, setFormError] = useState<string | null>(null);
  const composerRef = useRef<HTMLTextAreaElement | null>(null);
  const [racingStories, setRacingStories] = useState<RacingItem[]>([]);

  useEffect(() => {
    if (!nav.draftPostContent) return;
    setComposerText(nav.draftPostContent);
    setComposerCategory('General');
    setFormError(null);
    window.setTimeout(() => {
      const field = composerRef.current;
      if (!field) return;
      field.focus();
      field.setSelectionRange(0, 0);
      field.scrollTop = 0;
      field.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 50);
  }, [nav.draftPostContent]);

  useEffect(() => {
    let cancelled = false;
    fetchRacingFeed()
      .then((feed) => {
        if (!cancelled) setRacingStories(feed.items.slice(0, 3));
      })
      .catch(() => {
        if (!cancelled) setRacingStories([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const rankedForYou = useMemo(
    () => rankPostsForUser(state, state.socialPosts),
    [state]
  );

  const forYouStream = useMemo(
    () =>
      interleaveRacingStories(
        rankedForYou.map((item, idx) => ({
          post: item.post,
          reason: idx < 4 ? item.reason : undefined,
        })),
        racingStories
      ),
    [rankedForYou, racingStories]
  );

  const followingFeed = useMemo(() => {
    const followingIds = new Set(
      state.follows
        .filter((f) => f.followerId === state.currentUserId)
        .map((f) => f.followingId)
    );
    followingIds.add(state.currentUserId);
    return state.socialPosts
      .filter((p) => followingIds.has(p.authorId))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [state.socialPosts, state.follows, state.currentUserId]);

  const followingStream = useMemo(
    () =>
      interleaveRacingStories(
        followingFeed.map((post) => ({ post })),
        racingStories
      ),
    [followingFeed, racingStories]
  );

  const handlePublish = (e: React.FormEvent) => {
    e.preventDefault();
    if (!composerText.trim() && !selectedPhotoUrl) {
      setFormError('Share a quick note, question, or attach a demonstration photo first.');
      return;
    }
    setFormError(null);
    createPost({
      content: composerText.trim() || selectedPhotoLabel || 'Out enjoying the ride today.',
      category: composerCategory,
      imageUrl: selectedPhotoUrl ?? undefined,
      imageCaption: selectedPhotoUrl ? selectedPhotoLabel : undefined,
      tags: [composerCategory, ...currentUserProfile.interests.slice(0, 1)],
    });
    setComposerText('');
    setSelectedPhotoUrl(null);
    setSelectedPhotoLabel('');
    setShowPhotoPicker(false);
  };

  return (
    <div className="space-y-6">
      {/* Page Intro & Segmented Feed Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#222629] tracking-tight">
            {BRAND_NAME}
          </h1>
          <p className="text-sm text-[#5C5852] mt-1">
            {BRAND_TAGLINE}
          </p>
        </div>

        <div
          className="inline-flex items-center p-1 bg-[#E9E3D8] rounded-xl self-start sm:self-auto"
          role="tablist"
          aria-label="Feed view"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'for-you'}
            onClick={() => setTab('for-you')}
            className={`min-h-[38px] px-4 py-1.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
              tab === 'for-you'
                ? 'bg-[#FDFBF7] text-[#222629] shadow-xs'
                : 'text-[#5C5852] hover:text-[#222629]'
            }`}
          >
            For You
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'following'}
            onClick={() => setTab('following')}
            className={`min-h-[38px] px-4 py-1.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
              tab === 'following'
                ? 'bg-[#FDFBF7] text-[#222629] shadow-xs'
                : 'text-[#5C5852] hover:text-[#222629]'
            }`}
          >
            Following
          </button>
        </div>
      </div>

      {/* Live Local Ride Window */}
      <WeatherStrip city={currentUserProfile.generalLocation} />

      <ProRacingTeaser />

      {/* Post Composer */}
      <section className="bg-[#FDFBF7] border border-[#E4DDD0] rounded-2xl p-4 sm:p-5">
        <form onSubmit={handlePublish}>
          <div className="flex items-start gap-3">
            <Avatar profile={currentUserProfile} size="md" className="hidden sm:flex" />
            <div className="flex-1 min-w-0">
              <textarea
                ref={composerRef}
                rows={3}
                value={composerText}
                onChange={(e) => {
                  setComposerText(e.target.value);
                  if (formError) setFormError(null);
                }}
                placeholder="Share a ride story, ask a gear question, or mention a favorite coffee stop…"
                aria-label="Create a post"
                className="w-full resize-none rounded-xl border border-[#E4DDD0] bg-white px-3.5 py-2.5 text-[15px] text-[#222629] placeholder:text-[#867E72] focus:border-[#1F4E3D] focus:outline-none focus:ring-2 focus:ring-[#1F4E3D]/15 transition-colors"
              />

              {selectedPhotoUrl && (
                <div className="mt-3 relative rounded-xl overflow-hidden border border-[#E4DDD0] max-w-sm">
                  <SafeImage
                    src={selectedPhotoUrl}
                    alt={selectedPhotoLabel}
                    className="w-full aspect-[16/10]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedPhotoUrl(null);
                      setSelectedPhotoLabel('');
                    }}
                    aria-label="Remove attached photo"
                    className="absolute top-2 right-2 w-8 h-8 rounded-full bg-[#222629]/75 text-[#F6F3EC] flex items-center justify-center hover:bg-[#222629]"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {showPhotoPicker && (
                <div className="mt-3 p-3.5 rounded-xl bg-[#F6F3EC] border border-[#E4DDD0]">
                  <p className="text-xs font-medium text-[#4A4742] mb-2.5">
                    Select a demonstration photograph to attach
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {DEMO_PHOTO_LIBRARY.map((photo) => {
                      const active = selectedPhotoUrl === photo.url;
                      return (
                        <button
                          key={photo.id}
                          type="button"
                          onClick={() => {
                            setSelectedPhotoUrl(photo.url);
                            setSelectedPhotoLabel(photo.label);
                            setShowPhotoPicker(false);
                          }}
                          className={`group rounded-lg overflow-hidden border text-left transition-all ${
                            active
                              ? 'border-[#1F4E3D] ring-2 ring-[#1F4E3D]/20'
                              : 'border-[#E4DDD0] hover:border-[#1F4E3D]/50'
                          }`}
                        >
                          <SafeImage
                            src={photo.url}
                            alt={photo.label}
                            className="w-full aspect-[4/3]"
                          />
                          <p className="text-[11px] font-medium text-[#222629] px-2 py-1.5 bg-[#FDFBF7] truncate">
                            {photo.label}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {formError && (
                <p className="text-xs text-[#9E3A2F] mt-2" role="alert">
                  {formError}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 mt-3 pt-3 border-t border-[#ECE6DA]">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowPhotoPicker((v) => !v)}
                    className="min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-medium text-[#4A4742] hover:bg-[#EFEAE0] hover:text-[#222629] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                  >
                    <ImagePlus className="w-4 h-4 text-[#1F4E3D]" aria-hidden="true" />
                    Demo Photo
                  </button>
                  <div className="w-44">
                    <select
                      aria-label="Post category"
                      value={composerCategory}
                      onChange={(e) => setComposerCategory(e.target.value as PostCategory)}
                      className={`${SELECT_CLASS} py-1.5 text-xs min-h-[40px]`}
                    >
                      {COMPOSER_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <button
                  type="submit"
                  className="min-h-[40px] px-5 py-2 rounded-lg bg-[#1F4E3D] text-[#FDFBF7] text-sm font-medium hover:bg-[#183D30] transition-colors whitespace-nowrap shrink-0"
                >
                  Post
                </button>
              </div>
            </div>
          </div>
        </form>
        <p className="text-xs text-[#6A645B] mt-3 sm:pl-14">
          Personal Ride Log entries never post here automatically — only what you intentionally share.
        </p>
      </section>

      {/* Feed Items */}
      {tab === 'for-you' ? (
        <div className="space-y-5">
          {forYouStream.map((entry) =>
            entry.type === 'racing' ? (
              <ProRacingFeedCard key={`racing-${entry.item.id}`} item={entry.item} />
            ) : (
              <PostCard
                key={entry.post.id}
                post={entry.post}
                // Show occasional transparent explanations so it feels helpful, never noisy
                reason={entry.reason}
              />
            )
          )}
        </div>
      ) : followingFeed.length === 0 ? (
        <EmptyState
          icon={<ImagePlus className="w-5 h-5" />}
          title="Your Following feed is quiet"
          description="Follow riders you enjoy riding with or learning from to see their stories and discussions here."
          action={
            <button
              type="button"
              onClick={() => navigate('people')}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-[#1F4E3D] text-[#FDFBF7] text-sm font-medium hover:bg-[#183D30]"
            >
              Discover Riders
            </button>
          }
        />
      ) : (
        <div className="space-y-5">
          {followingStream.map((entry) =>
            entry.type === 'racing' ? (
              <ProRacingFeedCard key={`racing-${entry.item.id}`} item={entry.item} />
            ) : (
              <PostCard key={entry.post.id} post={entry.post} />
            )
          )}
        </div>
      )}
    </div>
  );
}
