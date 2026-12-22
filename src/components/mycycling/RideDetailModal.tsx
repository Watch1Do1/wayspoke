import { useState } from 'react';
import {
  BookOpen,
  CloudSun,
  Coffee,
  PenLine,
  ShieldAlert,
  Trash2,
  Users,
} from 'lucide-react';
import { RideActivity } from '../../types/domain';
import { useApp } from '../../store/AppContext';
import {
  ConfirmDialog,
  Modal,
  SafeImage,
  VisibilityMeta,
} from '../ui/Primitives';
import { calcAvgSpeedMph, formatDuration, formatEventDate } from '../../utils/format';

const GPS_LABELS: Record<RideActivity['gpsPrivacy'], string> = {
  keep_private: 'Keep route private',
  stats_only: 'Share statistics only',
  protected_route: 'Share protected route (demo preview)',
  full_route: 'Share full route (demo preview)',
};

export function RideDetailModal({
  activityId,
  onClose,
  onEditRide,
  onDeleteRide,
  onReadJournal,
  onOpenJournalEditor,
}: {
  activityId: string | null;
  onClose: () => void;
  onEditRide?: (activity: RideActivity) => void;
  onDeleteRide?: (activityId: string) => void;
  onReadJournal?: (journalId: string) => void;
  onOpenJournalEditor?: (activityId: string) => void;
}) {
  const {
    state,
    canViewVisibility,
    deleteRideActivity,
    navigate,
  } = useApp();

  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const activity = activityId
    ? state.rideActivities.find((a) => a.id === activityId)
    : undefined;

  if (!activity) return null;

  const isOwner = activity.ownerId === state.currentUserId;
  const canViewRide = isOwner || canViewVisibility(activity.ownerId, activity.visibility);
  if (!canViewRide) return null;

  const bike = state.bikes.find((b) => b.id === activity.bikeId);
  const avgSpeed = calcAvgSpeedMph(activity.distanceMiles, activity.durationMinutes);
  const rawJournal = state.rideJournals.find((j) => j.rideActivityId === activity.id);
  const journal =
    rawJournal && (isOwner || canViewVisibility(rawJournal.authorId, rawJournal.visibility))
      ? rawJournal
      : undefined;

  const handleReadJournal = () => {
    if (!journal) return;
    onClose();
    if (onReadJournal) {
      onReadJournal(journal.id);
    } else {
      navigate('my-cycling', {
        activeMyCyclingTab: 'journal',
        focusedJournalId: journal.id,
      });
    }
  };

  const handleOpenEditor = () => {
    onClose();
    if (onOpenJournalEditor) {
      onOpenJournalEditor(activity.id);
    } else {
      navigate('my-cycling', {
        activeMyCyclingTab: 'journal',
        journalEditorActivityId: activity.id,
      });
    }
  };

  const handleEditRide = () => {
    if (!onEditRide) return;
    onClose();
    onEditRide(activity);
  };

  const handleDeleteClick = () => {
    if (onDeleteRide) {
      onClose();
      onDeleteRide(activity.id);
    } else {
      setConfirmDeleteOpen(true);
    }
  };

  const storyExcerpt = journal
    ? journal.story.length > 200
      ? `${journal.story.slice(0, 197).trim()}…`
      : journal.story
    : '';

  return (
    <>
      <Modal
        open={Boolean(activity)}
        onClose={onClose}
        title={activity.title}
        subtitle={`${formatEventDate(activity.date)} · ${activity.discipline} · ${activity.generalLocation}${activity.isSample ? ' · Sample data' : ''}`}
        size="lg"
      >
        <div className="space-y-6">
          {/* Ride stats grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pb-5 border-b border-[#ECE6DA] text-sm">
            <div>
              <span className="block text-xs text-[#6A645B]">Distance</span>
              <span className="font-semibold text-[#222629] tabular-nums">
                {activity.distanceMiles.toFixed(1)} mi
              </span>
            </div>
            <div>
              <span className="block text-xs text-[#6A645B]">Duration</span>
              <span className="font-semibold text-[#222629] tabular-nums">
                {formatDuration(activity.durationMinutes)}
              </span>
            </div>
            <div>
              <span className="block text-xs text-[#6A645B]">Avg speed</span>
              <span className="font-semibold text-[#222629] tabular-nums">
                {avgSpeed ? `${avgSpeed} mph` : '—'}
              </span>
            </div>
            <div>
              <span className="block text-xs text-[#6A645B]">Elevation</span>
              <span className="font-semibold text-[#222629] tabular-nums">
                {activity.elevationFeet ? `${activity.elevationFeet.toLocaleString()} ft` : '—'}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div>
              <span className="block text-xs text-[#6A645B]">Bike used</span>
              <span className="font-medium text-[#222629]">
                {bike ? `${bike.manufacturer} ${bike.model}` : activity.otherBikeLabel || 'Not specified'}
              </span>
            </div>
            <div>
              <span className="block text-xs text-[#6A645B] mb-0.5">Visibility</span>
              <VisibilityMeta visibility={activity.visibility} />
            </div>
            {activity.weatherSummary && (
              <div className="sm:col-span-2">
                <span className="block text-xs text-[#6A645B] mb-1">Weather</span>
                <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[#2B5B84] bg-[#EDF3F8] border border-[#D4DFE8] px-3 py-1.5 rounded-lg">
                  <CloudSun className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{activity.weatherSummary}</span>
                </p>
              </div>
            )}
            {activity.hasGpsData && (
              <div className="sm:col-span-2 flex items-start gap-2 rounded-xl border border-[#E6CE9E] bg-[#FBF3E2] px-3.5 py-2.5 text-xs text-[#704C10]">
                <ShieldAlert className="w-4 h-4 text-[#E09F3E] shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  GPS privacy preference:{' '}
                  <span className="font-semibold text-[#5C3D0A]">
                    {GPS_LABELS[activity.gpsPrivacy]}
                  </span>
                </span>
              </div>
            )}
          </div>

          {activity.notes && (
            <div>
              <h3 className="text-xs font-medium text-[#6A645B] mb-1">Ride notes</h3>
              <p className="text-sm text-[#4A4742] leading-relaxed whitespace-pre-line">
                {activity.notes}
              </p>
            </div>
          )}

          {/* Attached Ride Journal section */}
          <section className="pt-5 border-t border-[#E4DDD0] space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-lg font-semibold text-[#222629] flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-[#1F4E3D]" aria-hidden="true" />
                Ride Journal
              </h3>
              {journal && <VisibilityMeta visibility={journal.visibility} />}
            </div>

            {journal ? (
              <div className="rounded-xl border border-[#E4DDD0] bg-[#F8F5EE] overflow-hidden">
                {journal.photos[0] && (
                  <SafeImage
                    src={journal.photos[0].url}
                    alt={journal.title}
                    className="w-full aspect-[16/9]"
                  />
                )}
                <div className="p-4 space-y-2.5">
                  <h4 className="font-display text-xl font-semibold text-[#222629] leading-snug">
                    {journal.title}
                  </h4>
                  <p className="text-sm text-[#4A4742] leading-relaxed">{storyExcerpt}</p>

                  {journal.cafesAndRestaurants.length > 0 && (
                    <p className="text-xs text-[#8A5C12] flex items-center gap-1.5">
                      <Coffee className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{journal.cafesAndRestaurants.join(' · ')}</span>
                    </p>
                  )}

                  {journal.companions.length > 0 && (
                    <p className="text-xs text-[#5C5852] flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>With {journal.companions.join(', ')}</span>
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-2 pt-2">
                    <button
                      type="button"
                      onClick={handleReadJournal}
                      className="min-h-[40px] px-4 py-2 rounded-xl bg-[#1F4E3D] text-white text-xs font-medium hover:bg-[#183D30] inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                      Read Journal
                    </button>
                    {isOwner && (
                      <button
                        type="button"
                        onClick={handleOpenEditor}
                        className="min-h-[40px] px-4 py-2 rounded-xl border border-[#D4CBB9] bg-white text-xs font-medium text-[#222629] hover:bg-[#EFEAE0] inline-flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <PenLine className="w-3.5 h-3.5" aria-hidden="true" />
                        Edit Journal
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ) : isOwner ? (
              <div className="rounded-xl border border-dashed border-[#D4CBB9] bg-[#F8F5EE] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <p className="text-sm text-[#4A4742] leading-relaxed">
                  Add the story behind this ride: places, cafés, photos, and friends.
                </p>
                <button
                  type="button"
                  onClick={handleOpenEditor}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-[#1F4E3D] text-white text-xs font-medium hover:bg-[#183D30] inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <PenLine className="w-3.5 h-3.5" aria-hidden="true" />
                  Add Ride Journal
                </button>
              </div>
            ) : (
              <p className="text-sm text-[#6A645B]">
                No journal is shared for this ride.
              </p>
            )}
          </section>

          {/* Owner Ride actions */}
          {isOwner && (onEditRide || onDeleteRide || true) && (
            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#E4DDD0]">
              <div className="flex items-center gap-2">
                {onEditRide && (
                  <button
                    type="button"
                    onClick={handleEditRide}
                    className="min-h-[40px] px-4 py-2 rounded-xl border border-[#D4CBB9] text-xs font-medium text-[#222629] hover:bg-[#EFEAE0]"
                  >
                    Edit Ride
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleDeleteClick}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-medium text-[#9E3A2F] hover:bg-[#FBECEA] inline-flex items-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  Delete Ride
                </button>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[40px] px-4 py-2 rounded-xl text-sm font-medium text-[#4A4742] hover:bg-[#EFEAE0]"
              >
                Close
              </button>
            </div>
          )}
        </div>
      </Modal>

      <ConfirmDialog
        open={confirmDeleteOpen}
        title="Delete this ride entry?"
        message="This permanently removes the ride activity, its attached Ride Journal, and any shared journal post from your local browser storage."
        confirmLabel="Delete Ride"
        destructive
        onConfirm={() => {
          deleteRideActivity(activity.id);
          onClose();
        }}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </>
  );
}
