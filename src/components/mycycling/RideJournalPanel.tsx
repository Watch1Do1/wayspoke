import React, { useEffect, useState } from 'react';
import {
  Bookmark,
  BookOpen,
  CalendarPlus,
  Coffee,
  MapPin,
  PenLine,
  Sparkles,
  Users,
} from 'lucide-react';
import { JournalPhoto, RideJournal, Visibility } from '../../types/domain';
import { useApp } from '../../store/AppContext';
import { DEMO_PHOTO_LIBRARY } from '../../data/assets';
import {
  EmptyState,
  INPUT_CLASS,
  LABEL_CLASS,
  Modal,
  SafeImage,
  SELECT_CLASS,
  VisibilityMeta,
} from '../ui/Primitives';
import { formatDuration, formatEventDate, uid } from '../../utils/format';
import { RideDetailModal } from './RideDetailModal';

export function RideJournalPanel() {
  const {
    state,
    nav,
    pendingSavedJournalId,
    setPendingSavedJournalId,
    canViewVisibility,
    getProfile,
    saveRideJournal,
    publishJournalToFeed,
    toggleSaveRideIdeaJournal,
    navigate,
    showToast,
  } = useApp();

  const [subTab, setSubTab] = useState<'my-journals' | 'ride-ideas'>('my-journals');
  const [readingJournalId, setReadingJournalId] = useState<string | null>(null);
  const [detailActivityId, setDetailActivityId] = useState<string | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);

  // Share-to-feed preview step (after user explicitly selects SHARE TO FEED)
  const [sharePreviewJournalId, setSharePreviewJournalId] = useState<string | null>(null);
  const [sharePostText, setSharePostText] = useState('');
  const [shareIncludeStats, setShareIncludeStats] = useState(true);

  // Editor state
  const myActivities = state.rideActivities.filter((a) => a.ownerId === state.currentUserId);
  const activitiesWithoutJournal = myActivities.filter(
    (a) => !state.rideJournals.some((j) => j.rideActivityId === a.id)
  );
  const [editingJournalId, setEditingJournalId] = useState<string | null>(null);
  const [lockedActivityId, setLockedActivityId] = useState<string | null>(null);
  const [activityId, setActivityId] = useState<string>('');
  const [title, setTitle] = useState('');
  const [story, setStory] = useState('');
  const [selectedPhotos, setSelectedPhotos] = useState<JournalPhoto[]>([]);
  const [placesText, setPlacesText] = useState('');
  const [cafesText, setCafesText] = useState('');
  const [momentsText, setMomentsText] = useState('');
  const [companionsText, setCompanionsText] = useState('');
  const [generalLocation, setGeneralLocation] = useState('');
  const [visibility, setVisibility] = useState<Visibility>('private');
  const [editorError, setEditorError] = useState<string | null>(null);

  const openEditorForActivity = (targetActivityId: string) => {
    const existing = state.rideJournals.find((j) => j.rideActivityId === targetActivityId);
    const act = state.rideActivities.find((a) => a.id === targetActivityId);
    setLockedActivityId(targetActivityId);
    if (existing) {
      setEditingJournalId(existing.id);
      setActivityId(existing.rideActivityId);
      setTitle(existing.title);
      setStory(existing.story);
      setSelectedPhotos(existing.photos);
      setPlacesText(existing.placesVisited.join('\n'));
      setCafesText(existing.cafesAndRestaurants.join('\n'));
      setMomentsText(existing.favoriteMoments.join('\n'));
      setCompanionsText(existing.companions.join(', '));
      setGeneralLocation(existing.generalLocation);
      setVisibility(existing.visibility);
    } else {
      const fellowCompanions = act?.rideEventId
        ? state.rideParticipants
            .filter(
              (p) =>
                p.rideEventId === act.rideEventId &&
                p.status === 'going' &&
                p.userId !== state.currentUserId
            )
            .map((p) => getProfile(p.userId)?.displayName)
            .filter((name): name is string => Boolean(name))
        : [];
      setEditingJournalId(null);
      setActivityId(targetActivityId);
      setTitle(act ? `${act.title} — Ride Story` : '');
      setStory('');
      setSelectedPhotos([]);
      setPlacesText('');
      setCafesText('');
      setMomentsText('');
      setCompanionsText(fellowCompanions.join(', '));
      setGeneralLocation(act?.generalLocation ?? '');
      setVisibility('private');
    }
    setEditorError(null);
    setEditorOpen(true);
  };

  const openNewJournalPicker = () => {
    if (myActivities.length === 0) {
      showToast('Log a ride first so you can attach a Ride Journal.', 'info');
      return;
    }
    const firstAvailable = activitiesWithoutJournal[0];
    setLockedActivityId(null);
    setEditingJournalId(null);
    setActivityId(firstAvailable?.id ?? '');
    setTitle(firstAvailable ? `${firstAvailable.title} — Ride Story` : '');
    setStory('');
    setSelectedPhotos([]);
    setPlacesText('');
    setCafesText('');
    setMomentsText('');
    setCompanionsText('');
    setGeneralLocation(firstAvailable?.generalLocation ?? '');
    setVisibility('private');
    setEditorError(null);
    setEditorOpen(true);
  };

  useEffect(() => {
    if (nav.journalEditorActivityId) {
      openEditorForActivity(nav.journalEditorActivityId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nav.journalEditorActivityId]);

  useEffect(() => {
    if (nav.focusedJournalId) {
      const target = state.rideJournals.find((j) => j.id === nav.focusedJournalId);
      if (
        target &&
        (target.authorId === state.currentUserId ||
          canViewVisibility(target.authorId, target.visibility))
      ) {
        setReadingJournalId(target.id);
      } else {
        showToast("This journal isn't shared with you.", 'info');
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nav.focusedJournalId]);

  const togglePhoto = (photo: (typeof DEMO_PHOTO_LIBRARY)[number]) => {
    setSelectedPhotos((prev) => {
      const exists = prev.some((p) => p.url === photo.url);
      if (exists) return prev.filter((p) => p.url !== photo.url);
      return [...prev, { id: uid('jp'), url: photo.url, caption: photo.label }];
    });
  };

  const handleSaveJournal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activityId) return setEditorError('Please link this journal to a logged ride.');
    if (!title.trim()) return setEditorError('Please add a title for your ride story.');
    if (!story.trim()) return setEditorError('Write a few sentences about your experience.');

    const splitLines = (str: string) =>
      str
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);

    saveRideJournal({
      id: editingJournalId ?? undefined,
      rideActivityId: activityId,
      title: title.trim(),
      story: story.trim(),
      photos: selectedPhotos,
      placesVisited: splitLines(placesText),
      cafesAndRestaurants: splitLines(cafesText),
      favoriteMoments: splitLines(momentsText),
      companions: companionsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      generalLocation: generalLocation.trim() || 'Colorado',
      visibility,
    });
    setEditorOpen(false);
  };

  const myJournals = state.rideJournals
    .filter((j) => j.authorId === state.currentUserId)
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());

  const ideaJournals = state.rideJournals.filter(
    (j) =>
      state.savedRideIdeaJournalIds.includes(j.id) &&
      (j.authorId === state.currentUserId ||
        canViewVisibility(j.authorId, j.visibility))
  );

  const readingJournal = state.rideJournals.find((j) => j.id === readingJournalId);
  const savedChoiceJournal = state.rideJournals.find((j) => j.id === pendingSavedJournalId);
  const sharePreviewJournal = state.rideJournals.find((j) => j.id === sharePreviewJournalId);
  const sharePreviewActivity = sharePreviewJournal
    ? state.rideActivities.find((a) => a.id === sharePreviewJournal.rideActivityId)
    : undefined;

  const openSharePreview = (journal: RideJournal) => {
    const existingPost = journal.sharedPostId
      ? state.socialPosts.find((p) => p.id === journal.sharedPostId)
      : undefined;
    setSharePreviewJournalId(journal.id);
    setSharePostText(
      existingPost?.content ?? `Sharing a favorite story from my ride journal: ${journal.title}.`
    );
    setShareIncludeStats(existingPost ? Boolean(existingPost.journalPreview?.statsText) : true);
  };

  const renderJournalCard = (journal: RideJournal, isIdeaView = false) => {
    const act = state.rideActivities.find((a) => a.id === journal.rideActivityId);
    const canSeeRide =
      act && (act.ownerId === state.currentUserId || canViewVisibility(act.ownerId, act.visibility));
    const savedIdea = state.savedRideIdeaJournalIds.includes(journal.id);
    const hasExistingPost = Boolean(
      journal.sharedPostId && state.socialPosts.some((p) => p.id === journal.sharedPostId)
    );

    return (
      <article
        key={journal.id}
        className="bg-[#FDFBF7] border border-[#E4DDD0] rounded-2xl overflow-hidden flex flex-col justify-between"
      >
        <div>
          {journal.photos[0] && (
            <button
              type="button"
              onClick={() => setReadingJournalId(journal.id)}
              className="block w-full text-left"
            >
              <SafeImage
                src={journal.photos[0].url}
                alt={journal.title}
                className="w-full aspect-[16/9]"
              />
            </button>
          )}
          <div className="p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#6A645B]">
              <span>
                {journal.generalLocation}
                {act ? ` · ${formatEventDate(act.date)}` : ''}
                {journal.isSample ? ' · Sample demonstration story' : ''}
              </span>
              {!isIdeaView && <VisibilityMeta visibility={journal.visibility} />}
            </div>
            <button
              type="button"
              onClick={() => setReadingJournalId(journal.id)}
              className="text-left"
            >
              <h3 className="font-display text-2xl font-semibold text-[#222629] mt-2 leading-snug hover:text-[#1F4E3D] transition-colors">
                {journal.title}
              </h3>
            </button>
            {act && canSeeRide && (
              <button
                type="button"
                onClick={() => setDetailActivityId(act.id)}
                className="mt-2.5 text-left text-xs font-medium text-[#1F4E3D] hover:underline tabular-nums"
              >
                From ride: {act.title} · {formatEventDate(act.date)} · {act.distanceMiles.toFixed(1)} mi · {formatDuration(act.durationMinutes)}
              </button>
            )}
            <p className="text-sm text-[#4A4742] mt-2.5 leading-relaxed line-clamp-3">
              {journal.story}
            </p>
            {journal.cafesAndRestaurants.length > 0 && (
              <p className="text-xs text-[#8A5C12] mt-3 flex items-center gap-1.5">
                <Coffee className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">{journal.cafesAndRestaurants.join(' · ')}</span>
              </p>
            )}
          </div>
        </div>

        <div className="px-5 sm:px-6 py-4 border-t border-[#ECE6DA] flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setReadingJournalId(journal.id)}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-[#1F4E3D] text-white text-xs font-medium hover:bg-[#183D30] inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
              Read Journal
            </button>
            {!isIdeaView && (
              <button
                type="button"
                onClick={() => openEditorForActivity(journal.rideActivityId)}
                className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#D4CBB9] text-xs font-medium text-[#222629] hover:bg-[#EFEAE0] whitespace-nowrap"
              >
                Edit
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isIdeaView ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    const stops =
                      journal.cafesAndRestaurants.length > 0
                        ? journal.cafesAndRestaurants
                        : journal.placesVisited;
                    navigate('rides', {
                      draftRideFromIdea: {
                        title: journal.title,
                        generalStartLocation: journal.generalLocation,
                        city: journal.generalLocation,
                        discipline: act?.discipline,
                        distanceMiles: act?.distanceMiles,
                        plannedStops: stops.length > 0 ? stops : undefined,
                        description: `Inspired by "${journal.title}" (${journal.generalLocation}).${
                          stops.length > 0 ? ` Potential stop: ${stops[0]}.` : ''
                        }`,
                      },
                    });
                  }}
                  className="min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-medium text-[#1F4E3D] hover:bg-[#E8F0EC] inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <CalendarPlus className="w-3.5 h-3.5" aria-hidden="true" />
                  Plan a Ride from Idea
                </button>
                <button
                  type="button"
                  onClick={() => toggleSaveRideIdeaJournal(journal.id)}
                  className="min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-medium text-[#5C5852] hover:bg-[#EFEAE0] inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <Bookmark className="w-3.5 h-3.5" fill={savedIdea ? 'currentColor' : 'none'} aria-hidden="true" />
                  Remove Idea
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => openSharePreview(journal)}
                className="min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-medium text-[#1F4E3D] hover:bg-[#E8F0EC] whitespace-nowrap"
              >
                {hasExistingPost ? 'Update Shared Post' : 'Share story to feed'}
              </button>
            )}
          </div>
        </div>
      </article>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div
          className="inline-flex items-center p-1 bg-[#E9E3D8] rounded-xl self-start"
          role="tablist"
          aria-label="Journal view"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'my-journals'}
            onClick={() => setSubTab('my-journals')}
            className={`min-h-[38px] px-4 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap ${
              subTab === 'my-journals' ? 'bg-white text-[#222629] shadow-xs' : 'text-[#5C5852]'
            }`}
          >
            My Journals ({myJournals.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'ride-ideas'}
            onClick={() => setSubTab('ride-ideas')}
            className={`min-h-[38px] px-4 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap ${
              subTab === 'ride-ideas' ? 'bg-white text-[#222629] shadow-xs' : 'text-[#5C5852]'
            }`}
          >
            Ride Ideas ({ideaJournals.length})
          </button>
        </div>

        <button
          type="button"
          onClick={openNewJournalPicker}
          className="min-h-[42px] px-5 py-2 rounded-xl bg-[#1F4E3D] text-white text-sm font-medium hover:bg-[#183D30] inline-flex items-center gap-2 whitespace-nowrap self-start sm:self-auto"
        >
          <PenLine className="w-4 h-4" aria-hidden="true" />
          Write Journal
        </button>
      </div>

      {subTab === 'my-journals' ? (
        myJournals.length === 0 ? (
          <EmptyState
            icon={<BookOpen className="w-5 h-5" />}
            title="Capture the story, not just the miles"
            description="Attach a Ride Journal to any logged ride to remember cafés, scenic stops, photos, and friends."
          />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {myJournals.map((j) => renderJournalCard(j, false))}
          </div>
        )
      ) : ideaJournals.length === 0 ? (
        <EmptyState
          icon={<Bookmark className="w-5 h-5" />}
          title="No saved Ride Ideas yet"
          description="Save shared ride journals from the social feed to build your own collection of future riding inspiration."
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {ideaJournals.map((j) => renderJournalCard(j, true))}
        </div>
      )}

      {/* Journal Reading Experience Modal */}
      <Modal
        open={Boolean(readingJournal)}
        onClose={() => setReadingJournalId(null)}
        title={readingJournal?.title ?? 'Ride Journal'}
        subtitle={
          readingJournal
            ? `${readingJournal.generalLocation}${readingJournal.isSample ? ' · Sample Demonstration Journal' : ''}`
            : undefined
        }
        size="xl"
      >
        {readingJournal && (() => {
          const readingActivity = state.rideActivities.find(
            (a) => a.id === readingJournal.rideActivityId
          );
          const canSeeReadingActivity =
            readingActivity &&
            (readingActivity.ownerId === state.currentUserId ||
              canViewVisibility(readingActivity.ownerId, readingActivity.visibility));
          return (
          <article className="space-y-6">
            {((readingActivity && canSeeReadingActivity) ||
              readingJournal.authorId === state.currentUserId) && (
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#ECE6DA]">
                {readingActivity && canSeeReadingActivity ? (
                  <button
                    type="button"
                    onClick={() => {
                      setReadingJournalId(null);
                      setDetailActivityId(readingActivity.id);
                    }}
                    className="text-left text-xs font-medium text-[#1F4E3D] hover:underline tabular-nums"
                  >
                    From ride: {readingActivity.title} · {formatEventDate(readingActivity.date)} · {readingActivity.distanceMiles.toFixed(1)} mi · {formatDuration(readingActivity.durationMinutes)}
                  </button>
                ) : (
                  <span />
                )}
                {readingJournal.authorId === state.currentUserId && (
                  <div className="flex items-center gap-3">
                    {!(
                      readingJournal.sharedPostId &&
                      state.socialPosts.some((p) => p.id === readingJournal.sharedPostId)
                    ) && (
                      <button
                        type="button"
                        onClick={() => {
                          setReadingJournalId(null);
                          openSharePreview(readingJournal);
                        }}
                        className="text-xs font-medium text-[#1F4E3D] hover:underline"
                      >
                        Share story to feed
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setReadingJournalId(null);
                        openEditorForActivity(readingJournal.rideActivityId);
                      }}
                      className="text-xs font-medium text-[#4A4742] hover:text-[#222629] hover:underline"
                    >
                      Edit Journal
                    </button>
                  </div>
                )}
              </div>
            )}

            {readingJournal.photos.length > 0 && (
              <div className="space-y-3">
                <SafeImage
                  src={readingJournal.photos[0].url}
                  alt={readingJournal.photos[0].caption}
                  className="w-full aspect-[16/9] rounded-xl"
                />
                {readingJournal.photos[0].caption && (
                  <p className="text-xs text-[#6A645B]">{readingJournal.photos[0].caption}</p>
                )}
              </div>
            )}

            <div className="space-y-4 text-[15px] text-[#222629] leading-[1.75]">
              {readingJournal.story.split('\n\n').map((para, i) => (
                <p key={i}>{para}</p>
              ))}
            </div>

            {readingJournal.photos.length > 1 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2">
                {readingJournal.photos.slice(1).map((ph) => (
                  <figure key={ph.id}>
                    <SafeImage
                      src={ph.url}
                      alt={ph.caption}
                      className="w-full aspect-[4/3] rounded-xl"
                    />
                    <figcaption className="text-xs text-[#6A645B] mt-1.5">{ph.caption}</figcaption>
                  </figure>
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-5 border-t border-[#E4DDD0] text-sm">
              {readingJournal.placesVisited.length > 0 && (
                <div>
                  <h4 className="font-semibold text-[#222629] flex items-center gap-1.5 mb-2">
                    <MapPin className="w-4 h-4 text-[#1F4E3D]" aria-hidden="true" />
                    Places Visited
                  </h4>
                  <ul className="space-y-1 text-[#4A4742]">
                    {readingJournal.placesVisited.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}

              {readingJournal.cafesAndRestaurants.length > 0 && (
                <div>
                  <h4 className="font-semibold text-[#222629] flex items-center gap-1.5 mb-2">
                    <Coffee className="w-4 h-4 text-[#8A5C12]" aria-hidden="true" />
                    Cafés & Restaurants
                  </h4>
                  <ul className="space-y-1 text-[#4A4742]">
                    {readingJournal.cafesAndRestaurants.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}

              {readingJournal.favoriteMoments.length > 0 && (
                <div>
                  <h4 className="font-semibold text-[#222629] flex items-center gap-1.5 mb-2">
                    <Sparkles className="w-4 h-4 text-[#1F4E3D]" aria-hidden="true" />
                    Favorite Moments
                  </h4>
                  <ul className="space-y-1 text-[#4A4742]">
                    {readingJournal.favoriteMoments.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}

              {readingJournal.companions.length > 0 && (
                <div>
                  <h4 className="font-semibold text-[#222629] flex items-center gap-1.5 mb-2">
                    <Users className="w-4 h-4 text-[#1F4E3D]" aria-hidden="true" />
                    Riding Companions
                  </h4>
                  <p className="text-[#4A4742]">{readingJournal.companions.join(', ')}</p>
                </div>
              )}
            </div>
          </article>
          );
        })()}
      </Modal>

      {/* Journal Editor Modal */}
      <Modal
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        title={editingJournalId ? 'Edit Ride Journal' : 'New Ride Journal'}
        subtitle="Capture the places, food stops, and memories. Saving never auto-publishes to the feed."
        size="lg"
      >
        <form onSubmit={handleSaveJournal} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={LABEL_CLASS} htmlFor="jr-act">
                Linked ride activity
              </label>
              {editingJournalId || lockedActivityId ? (
                (() => {
                  const lockedAct = state.rideActivities.find(
                    (a) => a.id === (editingJournalId ? activityId : lockedActivityId)
                  );
                  return (
                    <div className="rounded-xl border border-[#E4DDD0] bg-[#F8F5EE] px-3.5 py-2.5 text-sm text-[#222629]">
                      {lockedAct
                        ? `Linked ride: ${lockedAct.title} (${formatEventDate(lockedAct.date)})`
                        : 'Linked ride unavailable'}
                    </div>
                  );
                })()
              ) : activitiesWithoutJournal.length === 0 ? (
                <div className="rounded-xl border border-[#E5C9A8] bg-[#FBF3E2] px-3.5 py-2.5 text-sm text-[#7A4213]">
                  All your rides already have journals. Open a ride to edit its journal.
                </div>
              ) : (
                <select
                  id="jr-act"
                  value={activityId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setActivityId(nextId);
                    const nextAct = activitiesWithoutJournal.find((a) => a.id === nextId);
                    if (nextAct) {
                      setGeneralLocation(nextAct.generalLocation);
                      if (!title.trim()) setTitle(`${nextAct.title} — Ride Story`);
                    }
                  }}
                  className={SELECT_CLASS}
                >
                  {activitiesWithoutJournal.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.title} ({formatEventDate(a.date)})
                    </option>
                  ))}
                </select>
              )}
            </div>
            <div>
              <label className={LABEL_CLASS} htmlFor="jr-vis">
                Journal visibility
              </label>
              <select
                id="jr-vis"
                value={visibility}
                onChange={(e) => setVisibility(e.target.value as Visibility)}
                className={SELECT_CLASS}
              >
                <option value="private">Private</option>
                <option value="connections">Connections</option>
                <option value="public">Public</option>
              </select>
            </div>
          </div>

          <div>
            <label className={LABEL_CLASS} htmlFor="jr-title">
              Journal title
            </label>
            <input
              id="jr-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Boulder Canyon Sunrise & Warm Croissants"
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label className={LABEL_CLASS} htmlFor="jr-loc">
              General location
            </label>
            <input
              id="jr-loc"
              type="text"
              value={generalLocation}
              onChange={(e) => setGeneralLocation(e.target.value)}
              placeholder="Boulder, CO"
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label className={LABEL_CLASS} htmlFor="jr-story">
              Written story
            </label>
            <textarea
              id="jr-story"
              rows={5}
              value={story}
              onChange={(e) => setStory(e.target.value)}
              placeholder="Tell the story of the ride—the scenery, laughs, weather, and what made it worth remembering."
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <p className={LABEL_CLASS}>Photographs (select one or more demo photos)</p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {DEMO_PHOTO_LIBRARY.map((photo) => {
                const picked = selectedPhotos.some((p) => p.url === photo.url);
                return (
                  <button
                    key={photo.id}
                    type="button"
                    onClick={() => togglePhoto(photo)}
                    className={`rounded-lg overflow-hidden border text-left transition-all ${
                      picked
                        ? 'border-[#1F4E3D] ring-2 ring-[#1F4E3D]/25'
                        : 'border-[#E4DDD0] hover:border-[#1F4E3D]/40'
                    }`}
                  >
                    <SafeImage src={photo.url} alt={photo.label} className="w-full aspect-[4/3]" />
                    <p className="text-[11px] font-medium text-[#222629] px-2 py-1.5 bg-white truncate">
                      {picked ? '✓ ' : ''}
                      {photo.label}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={LABEL_CLASS} htmlFor="jr-places">
                Places visited (one per line)
              </label>
              <textarea
                id="jr-places"
                rows={2}
                value={placesText}
                onChange={(e) => setPlacesText(e.target.value)}
                placeholder="Lookout Mountain overlook"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS} htmlFor="jr-cafes">
                Restaurants or cafés (one per line)
              </label>
              <textarea
                id="jr-cafes"
                rows={2}
                value={cafesText}
                onChange={(e) => setCafesText(e.target.value)}
                placeholder="Boxcar Coffee Roasters"
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={LABEL_CLASS} htmlFor="jr-moments">
                Favorite moments (one per line)
              </label>
              <textarea
                id="jr-moments"
                rows={2}
                value={momentsText}
                onChange={(e) => setMomentsText(e.target.value)}
                placeholder="Quiet sunrise descent before traffic woke up"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS} htmlFor="jr-comp">
                Riding companions (optional, comma-separated)
              </label>
              <input
                id="jr-comp"
                type="text"
                value={companionsText}
                onChange={(e) => setCompanionsText(e.target.value)}
                placeholder="Maya Chen, Carlos Morales"
                className={INPUT_CLASS}
              />
            </div>
          </div>

          {editorError && (
            <p className="text-sm text-[#9E3A2F]" role="alert">
              {editorError}
            </p>
          )}

          <div className="flex justify-end gap-3 pt-4 border-t border-[#E4DDD0]">
            <button
              type="button"
              onClick={() => setEditorOpen(false)}
              className="min-h-[44px] px-4 py-2 rounded-xl text-sm font-medium text-[#4A4742] hover:bg-[#EFEAE0]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!editingJournalId && !lockedActivityId && activitiesWithoutJournal.length === 0}
              className="min-h-[44px] px-6 py-2 rounded-xl bg-[#1F4E3D] text-white text-sm font-medium hover:bg-[#183D30] disabled:opacity-40"
            >
              Save Journal
            </button>
          </div>
        </form>
      </Modal>

      {/* Post-Save Explicit Choice Dialog — neither option preselected */}
      <Modal
        open={Boolean(savedChoiceJournal)}
        onClose={() => setPendingSavedJournalId(null)}
        title="Your Ride Story Is Saved!"
        subtitle="Your journal is safely stored in My Cycling. Nothing has been posted yet."
        size="md"
      >
        {savedChoiceJournal && (
          <div className="space-y-5">
            {/* Compact visual preview card */}
            <div className="rounded-xl border border-[#E4DDD0] bg-[#F8F5EE] overflow-hidden">
              {savedChoiceJournal.photos[0] && (
                <SafeImage
                  src={savedChoiceJournal.photos[0].url}
                  alt={savedChoiceJournal.title}
                  className="w-full aspect-[16/9]"
                />
              )}
              <div className="p-4">
                <p className="text-xs font-medium text-[#8A5C12]">
                  {savedChoiceJournal.generalLocation}
                </p>
                <h4 className="font-display text-lg font-semibold text-[#222629] mt-0.5 leading-snug">
                  {savedChoiceJournal.title}
                </h4>
                <p className="text-xs text-[#5C5852] mt-1.5 line-clamp-2 leading-relaxed">
                  {savedChoiceJournal.story}
                </p>
              </div>
            </div>

            <p className="text-sm text-[#4A4742] leading-relaxed">
              This looks inviting—would you like to share it with the community or keep it private in your journal?
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  const j = savedChoiceJournal;
                  setPendingSavedJournalId(null);
                  openSharePreview(j);
                }}
                className="w-full min-h-[46px] px-4 py-2.5 rounded-xl border border-[#D4CBB9] bg-white text-sm font-semibold text-[#222629] hover:bg-[#E8F0EC] hover:border-[#1F4E3D] transition-colors"
              >
                Share to Feed
              </button>
              <button
                type="button"
                onClick={() => {
                  setPendingSavedJournalId(null);
                  showToast('Kept privately in your Ride Journal.', 'info');
                }}
                className="w-full min-h-[46px] px-4 py-2.5 rounded-xl border border-[#D4CBB9] bg-white text-sm font-semibold text-[#222629] hover:bg-[#EFEAE0] transition-colors"
              >
                Keep in My Journal
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Share-to-Feed Editable Preview Modal */}
      <Modal
        open={Boolean(sharePreviewJournal)}
        onClose={() => setSharePreviewJournalId(null)}
        title="Preview Feed Post"
        subtitle="GPS coordinates and routes are never included in shared journal posts."
        size="md"
      >
        {sharePreviewJournal && (
          <div className="space-y-4">
            <div>
              <label className={LABEL_CLASS} htmlFor="share-caption">
                Edit your message before publishing
              </label>
              <textarea
                id="share-caption"
                rows={3}
                value={sharePostText}
                onChange={(e) => setSharePostText(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <label className="inline-flex items-center gap-2.5 text-sm text-[#222629] cursor-pointer">
              <input
                type="checkbox"
                checked={shareIncludeStats}
                onChange={(e) => setShareIncludeStats(e.target.checked)}
                className="w-4 h-4 accent-[#1F4E3D]"
              />
              Include optional ride statistics (distance & duration)
            </label>

            <div className="rounded-xl border border-[#E4DDD0] bg-[#F8F5EE] overflow-hidden">
              {sharePreviewJournal.photos[0] && (
                <SafeImage
                  src={sharePreviewJournal.photos[0].url}
                  alt={sharePreviewJournal.title}
                  className="w-full aspect-[16/9]"
                />
              )}
              <div className="p-4">
                <p className="text-xs font-medium text-[#8A5C12]">
                  {sharePreviewJournal.generalLocation}
                  {shareIncludeStats && sharePreviewActivity
                    ? ` · ${sharePreviewActivity.distanceMiles.toFixed(1)} mi · ${formatDuration(sharePreviewActivity.durationMinutes)}`
                    : ''}
                </p>
                <h4 className="font-display text-lg font-semibold text-[#222629] mt-1">
                  {sharePreviewJournal.title}
                </h4>
                <p className="text-xs text-[#5C5852] mt-1.5 line-clamp-3 leading-relaxed">
                  {sharePreviewJournal.story}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#E4DDD0]">
              <button
                type="button"
                onClick={() => setSharePreviewJournalId(null)}
                className="min-h-[44px] px-4 py-2 rounded-xl text-sm font-medium text-[#4A4742] hover:bg-[#EFEAE0]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  publishJournalToFeed({
                    journalId: sharePreviewJournal.id,
                    content: sharePostText,
                    includeStats: shareIncludeStats,
                  });
                  setSharePreviewJournalId(null);
                }}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-[#1F4E3D] text-white text-sm font-medium hover:bg-[#183D30]"
              >
                {sharePreviewJournal.sharedPostId &&
                state.socialPosts.some((p) => p.id === sharePreviewJournal.sharedPostId)
                  ? 'Confirm & Update Post'
                  : 'Confirm & Publish'}
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Two-way Ride Detail Modal */}
      <RideDetailModal
        activityId={detailActivityId}
        onClose={() => setDetailActivityId(null)}
        onReadJournal={(journalId) => setReadingJournalId(journalId)}
        onOpenJournalEditor={(actId) => openEditorForActivity(actId)}
      />
    </div>
  );
}
