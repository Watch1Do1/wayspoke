import React, { useState } from 'react';
import {
  Bookmark,
  BookOpen,
  Calendar,
  Heart,
  MessageCircle,
  Send,
  Share2,
} from 'lucide-react';
import { SocialPost } from '../../types/domain';
import { BRAND_NAME } from '../../config/brand';
import { useApp } from '../../store/AppContext';
import { Avatar, SafeImage, INPUT_CLASS } from '../ui/Primitives';
import { formatRelativeTime } from '../../utils/format';

export function PostCard({
  post,
  reason,
}: {
  post: SocialPost;
  reason?: string;
}) {
  const {
    state,
    getProfile,
    isFollowing,
    toggleFollow,
    toggleLikePost,
    addComment,
    toggleSavePost,
    toggleSaveRideIdeaJournal,
    canViewVisibility,
    navigate,
    showToast,
  } = useApp();

  const [showComments, setShowComments] = useState(false);
  const [commentText, setCommentText] = useState('');

  const author = getProfile(post.authorId);
  const isMe = post.authorId === state.currentUserId;
  const following = isFollowing(post.authorId);
  const liked = state.reactions.some(
    (r) => r.postId === post.id && r.userId === state.currentUserId
  );
  const likeCount = state.reactions.filter((r) => r.postId === post.id).length;
  const comments = state.comments.filter((c) => c.postId === post.id);
  const saved = state.savedPostIds.includes(post.id);
  const ideaSaved = post.journalId
    ? state.savedRideIdeaJournalIds.includes(post.journalId)
    : false;

  const linkedRide = post.rideEventId
    ? state.rideEvents.find((r) => r.id === post.rideEventId)
    : undefined;

  const sharedJournal = post.journalId
    ? state.rideJournals.find((j) => j.id === post.journalId)
    : undefined;

  const canViewSharedJournal = Boolean(
    sharedJournal &&
      (sharedJournal.authorId === state.currentUserId ||
        canViewVisibility(sharedJournal.authorId, sharedJournal.visibility))
  );

  // Safely derive discipline label for postcard milepost pill without exposing private activity data
  const postcardDiscipline = (() => {
    if (sharedJournal && canViewSharedJournal) {
      const linkedAct = state.rideActivities.find((a) => a.id === sharedJournal.rideActivityId);
      if (linkedAct && (linkedAct.ownerId === state.currentUserId || linkedAct.visibility === 'public' || canViewVisibility(linkedAct.ownerId, linkedAct.visibility))) {
        return linkedAct.discipline;
      }
    }
    const known = ['Gravel', 'Mountain', 'Road', 'Touring', 'Hybrid & Casual', 'E-Bike', 'Commuting'];
    return post.tags.find((t) => known.includes(t)) ?? (post.contextLabel && known.includes(post.contextLabel) ? post.contextLabel : undefined);
  })();

  const handleCommentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    addComment(post.id, commentText);
    setCommentText('');
    setShowComments(true);
  };

  const handleShare = () => {
    const shareText = `${author?.displayName ?? 'A rider'} on ${BRAND_NAME}: "${post.content.slice(0, 90)}${post.content.length > 90 ? '…' : ''}"`;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(shareText).catch(() => {});
    }
    showToast('Post link copied (demo share).', 'info');
  };

  const milepostParts = post.journalPreview
    ? [
        post.journalPreview.statsText,
        postcardDiscipline,
        post.journalPreview.generalLocation,
      ].filter((part): part is string => Boolean(part && part.trim()))
    : [];

  return (
    <article className="bg-[#FDFBF7] border border-[#E4DDD0] rounded-2xl overflow-hidden">
      {/* Subtle transparent relevance explanation */}
      {reason && (
        <div className="px-5 pt-3.5 pb-0 text-xs text-[#5C5852]">
          {reason}
        </div>
      )}

      {/* Header */}
      <div className="flex items-start justify-between gap-3 px-5 pt-4 pb-3">
        <div className="flex items-start gap-3 min-w-0">
          <button
            type="button"
            onClick={() => navigate('profile', { viewingProfileId: post.authorId })}
            className="shrink-0 rounded-full"
            aria-label={`View ${author?.displayName ?? 'rider'}'s profile`}
          >
            <Avatar profile={author} size="md" />
          </button>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <button
                type="button"
                onClick={() => navigate('profile', { viewingProfileId: post.authorId })}
                className="text-[15px] font-semibold text-[#222629] hover:text-[#1F4E3D] transition-colors truncate"
              >
                {author?.displayName ?? 'Rider'}
              </button>
              <span className="text-xs text-[#6A645B]" aria-hidden="true">
                ·
              </span>
              <span className="text-xs text-[#6A645B] whitespace-nowrap">
                {formatRelativeTime(post.createdAt)}
              </span>
            </div>
            <p className="text-xs text-[#5C5852] mt-0.5 truncate">
              {post.category}
              {post.contextLabel ? ` · ${post.contextLabel}` : ''}
            </p>
          </div>
        </div>

        {!isMe && (
          <button
            type="button"
            onClick={() => toggleFollow(post.authorId)}
            className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              following
                ? 'text-[#5C5852] bg-[#EFEAE0] hover:bg-[#E4DDD0]'
                : 'text-[#1F4E3D] hover:bg-[#E8F0EC]'
            }`}
          >
            {following ? 'Following' : 'Follow'}
          </button>
        )}
      </div>

      {/* Body text */}
      <div className="px-5 pb-3.5">
        <p className="text-[15px] text-[#222629] leading-relaxed whitespace-pre-line">
          {post.content}
        </p>
      </div>

      {/* Shared Ride Journal Postcard */}
      {post.journalPreview ? (
        <div className="border-t border-b border-[#ECE6DA] bg-[#F8F5EE]">
          {post.journalPreview.featuredPhotoUrl ? (
            <div className="relative">
              <SafeImage
                src={post.journalPreview.featuredPhotoUrl}
                alt={post.journalPreview.title}
                className="w-full aspect-[16/9]"
                fallbackTitle={post.journalPreview.title}
              />
              {milepostParts.length > 0 && (
                <div className="absolute bottom-3.5 left-4 right-4 flex items-center pointer-events-none">
                  <span className="inline-flex items-center gap-2 max-w-full px-3 py-1 rounded-full bg-[#222629]/80 backdrop-blur-xs text-[#F6F3EC] text-[11px] font-medium tracking-wide border border-[#F6F3EC]/15 shadow-xs">
                    <span className="w-2 h-2 rounded-full bg-[#E09F3E] shrink-0" aria-hidden="true" />
                    <span className="truncate">{milepostParts.join(' · ')}</span>
                  </span>
                </div>
              )}
              <div className="h-[3px] w-full bg-[#E09F3E]" aria-hidden="true" />
            </div>
          ) : (
            <div className="px-5 pt-4">
              {milepostParts.length > 0 && (
                <span className="inline-flex items-center gap-2 max-w-full px-2.5 py-1 rounded-full bg-[#222629] text-[#F6F3EC] text-[11px] font-medium">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#E09F3E] shrink-0" aria-hidden="true" />
                  <span className="truncate">{milepostParts.join(' · ')}</span>
                </span>
              )}
            </div>
          )}
          <div className="px-5 py-4">
            <p className="text-[11px] text-[#8A5C12] font-semibold uppercase tracking-[0.06em]">
              Shared Ride Journal
            </p>
            <h3 className="font-display text-xl font-semibold text-[#222629] mt-1 leading-snug">
              {post.journalPreview.title}
            </h3>
            <p className="text-sm text-[#4A4742] mt-1.5 leading-relaxed line-clamp-3">
              {post.journalPreview.excerpt}
            </p>
            <div className="flex flex-wrap items-center gap-3 mt-4">
              <button
                type="button"
                onClick={() => {
                  if (sharedJournal && canViewSharedJournal) {
                    navigate('my-cycling', {
                      activeMyCyclingTab: 'journal',
                      focusedJournalId: sharedJournal.id,
                    });
                  } else {
                    showToast("This journal isn't shared with you.", 'info');
                  }
                }}
                className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 rounded-lg bg-[#1F4E3D] text-[#FDFBF7] text-xs font-medium hover:bg-[#183D30] transition-colors whitespace-nowrap"
              >
                <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                Read Story
              </button>
              {post.journalId && (
                <button
                  type="button"
                  onClick={() => toggleSaveRideIdeaJournal(post.journalId!)}
                  className={`inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                    ideaSaved
                      ? 'bg-[#E8F0EC] text-[#1F4E3D]'
                      : 'border border-[#D4CBB9] bg-[#FDFBF7] text-[#222629] hover:bg-[#EFEAE0]'
                  }`}
                >
                  <Bookmark className="w-3.5 h-3.5" fill={ideaSaved ? 'currentColor' : 'none'} aria-hidden="true" />
                  {ideaSaved ? 'In Ride Ideas' : 'Save to Ride Ideas'}
                </button>
              )}
              {sharedJournal && sharedJournal.authorId === state.currentUserId && (
                <button
                  type="button"
                  onClick={() =>
                    navigate('my-cycling', {
                      activeMyCyclingTab: 'log',
                      focusedActivityId: sharedJournal.rideActivityId,
                    })
                  }
                  className="text-xs font-medium text-[#1F4E3D] hover:underline whitespace-nowrap py-1"
                >
                  View ride
                </button>
              )}
            </div>
          </div>
        </div>
      ) : (
        post.imageUrl && (
          <div className="mb-3">
            <SafeImage
              src={post.imageUrl}
              alt={post.imageCaption ?? 'Cycling photograph'}
              className="w-full aspect-[16/10]"
              fallbackTitle={post.imageCaption ?? post.category}
            />
            {post.imageCaption && (
              <p className="text-xs text-[#6A645B] px-5 pt-2">{post.imageCaption}</p>
            )}
          </div>
        )
      )}

      {/* Linked Ride Announcement */}
      {linkedRide && (
        <div className="mx-5 my-4 p-4 rounded-xl border border-[#E4DDD0] bg-[#F6F3EC] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#1F4E3D] flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
              Upcoming Ride · {linkedRide.city}
            </p>
            <p className="text-sm font-semibold text-[#222629] mt-0.5 truncate">
              {linkedRide.title}
            </p>
            <p className="text-xs text-[#5C5852] mt-0.5 tabular-nums">
              {linkedRide.distanceMiles} mi · {linkedRide.expectedPace} · {linkedRide.dropPolicy}
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('rides', { focusedRideId: linkedRide.id })}
            className="min-h-[40px] px-4 py-2 rounded-lg bg-[#1F4E3D] text-[#FDFBF7] text-xs font-medium hover:bg-[#183D30] transition-colors whitespace-nowrap shrink-0 self-start sm:self-center"
          >
            View Ride
          </button>
        </div>
      )}

      {/* Footer Actions */}
      <div className={`px-3 py-2 flex items-center justify-between gap-1 ${post.journalPreview ? '' : 'border-t border-[#ECE6DA]'}`}>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => toggleLikePost(post.id)}
            aria-label={liked ? 'Unlike post' : 'Like post'}
            className={`min-h-[44px] px-3 rounded-xl inline-flex items-center gap-1.5 text-sm font-medium transition-colors whitespace-nowrap ${
              liked
                ? 'text-[#8A5C12] bg-[#FBF3E2]'
                : 'text-[#4A4742] hover:bg-[#EFEAE0] hover:text-[#222629]'
            }`}
          >
            <Heart className="w-4 h-4" fill={liked ? 'currentColor' : 'none'} aria-hidden="true" />
            <span className="tabular-nums">{likeCount > 0 ? likeCount : 'Like'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowComments((v) => !v)}
            aria-label="Toggle comments"
            className="min-h-[44px] px-3 rounded-xl inline-flex items-center gap-1.5 text-sm font-medium text-[#4A4742] hover:bg-[#EFEAE0] hover:text-[#222629] transition-colors whitespace-nowrap"
          >
            <MessageCircle className="w-4 h-4" aria-hidden="true" />
            <span className="tabular-nums">{comments.length > 0 ? comments.length : 'Comment'}</span>
          </button>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => toggleSavePost(post.id)}
            aria-label={saved ? 'Remove saved post' : 'Save post'}
            className={`min-h-[44px] px-3 rounded-xl inline-flex items-center gap-1.5 text-sm font-medium transition-colors whitespace-nowrap ${
              saved
                ? 'text-[#1F4E3D] bg-[#E8F0EC]'
                : 'text-[#4A4742] hover:bg-[#EFEAE0] hover:text-[#222629]'
            }`}
          >
            <Bookmark className="w-4 h-4" fill={saved ? 'currentColor' : 'none'} aria-hidden="true" />
            <span className="hidden sm:inline">{saved ? 'Saved' : 'Save'}</span>
          </button>

          <button
            type="button"
            onClick={handleShare}
            aria-label="Share post"
            className="min-h-[44px] px-3 rounded-xl inline-flex items-center gap-1.5 text-sm font-medium text-[#4A4742] hover:bg-[#EFEAE0] hover:text-[#222629] transition-colors whitespace-nowrap"
          >
            <Share2 className="w-4 h-4" aria-hidden="true" />
            <span className="hidden sm:inline">Share</span>
          </button>
        </div>
      </div>

      {/* Comments Section */}
      {(showComments || comments.length > 0) && (
        <div
          className={`px-5 pb-4 pt-3 border-t border-[#ECE6DA] bg-[#F8F5EE] ${
            !showComments ? 'hidden' : 'block'
          }`}
        >
          {comments.length > 0 && (
            <div className="space-y-3 mb-3.5">
              {comments.map((cm) => {
                const cAuthor = getProfile(cm.authorId);
                return (
                  <div key={cm.id} className="flex items-start gap-2.5">
                    <Avatar profile={cAuthor} size="xs" className="mt-0.5" />
                    <div className="flex-1 min-w-0 bg-[#FDFBF7] border border-[#E4DDD0] rounded-xl px-3.5 py-2.5">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-[#222629]">
                          {cAuthor?.displayName ?? 'Rider'}
                        </span>
                        <span className="text-[11px] text-[#6A645B]">
                          {formatRelativeTime(cm.createdAt)}
                        </span>
                      </div>
                      <p className="text-sm text-[#222629] mt-1 leading-snug">{cm.content}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <form onSubmit={handleCommentSubmit} className="flex items-center gap-2">
            <input
              type="text"
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder="Write a helpful comment…"
              aria-label="Write a comment"
              className={INPUT_CLASS}
            />
            <button
              type="submit"
              disabled={!commentText.trim()}
              className="min-h-[42px] px-4 rounded-xl bg-[#1F4E3D] text-[#FDFBF7] text-sm font-medium hover:bg-[#183D30] disabled:opacity-40 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Send className="w-4 h-4" aria-hidden="true" />
              <span className="hidden sm:inline">Post</span>
            </button>
          </form>
        </div>
      )}
    </article>
  );
}
