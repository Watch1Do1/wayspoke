import React from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { useApp } from '../../store/AppContext';
import { Avatar, EmptyState } from '../ui/Primitives';
import { formatRelativeTime } from '../../utils/format';

export function NotificationsPanel() {
  const { state, getProfile, markNotificationRead, markAllNotificationsRead, navigate } = useApp();
  const unreadCount = state.notifications.filter((n) => !n.read).length;

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#222629] tracking-tight">
            Notifications
          </h1>
          <p className="text-sm text-[#5C5852] mt-1">
            {unreadCount > 0
              ? `${unreadCount} unread update${unreadCount === 1 ? '' : 's'} from your cycling community.`
              : 'You’re all caught up.'}
          </p>
        </div>

        {unreadCount > 0 && (
          <button
            type="button"
            onClick={markAllNotificationsRead}
            className="min-h-[40px] px-4 py-2 rounded-xl border border-[#D4CBB9] bg-white text-sm font-medium text-[#222629] hover:bg-[#EFEAE0] inline-flex items-center gap-1.5 whitespace-nowrap self-start sm:self-auto"
          >
            <CheckCheck className="w-4 h-4 text-[#1F4E3D]" aria-hidden="true" />
            Mark all read
          </button>
        )}
      </div>

      {state.notifications.length === 0 ? (
        <EmptyState
          icon={<Bell className="w-5 h-5" />}
          title="No notifications yet"
          description="Follows, connection requests, ride updates, and comments will appear here."
        />
      ) : (
        <div className="bg-[#FDFBF7] border border-[#E4DDD0] rounded-2xl divide-y divide-[#ECE6DA] overflow-hidden">
          {state.notifications.map((n) => {
            const actor = n.actorId ? getProfile(n.actorId) : undefined;
            return (
              <div
                key={n.id}
                className={`p-4 sm:p-5 flex items-start justify-between gap-4 transition-colors ${
                  n.read ? 'bg-white' : 'bg-[#F3F8F5]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    markNotificationRead(n.id);
                    navigate(n.targetSection, {
                      viewingProfileId:
                        n.targetSection === 'profile' ? n.targetId ?? null : undefined,
                      focusedRideId:
                        n.targetSection === 'rides' ? n.targetId ?? null : undefined,
                    });
                  }}
                  className="flex items-start gap-3.5 text-left min-w-0 flex-1"
                >
                  <Avatar profile={actor} size="sm" />
                  <div className="min-w-0">
                    <p
                      className={`text-sm leading-snug ${
                        n.read ? 'text-[#4A4742]' : 'text-[#222629] font-medium'
                      }`}
                    >
                      {n.message}
                    </p>
                    <p className="text-xs text-[#6A645B] mt-1">
                      {formatRelativeTime(n.createdAt)}
                      {!n.read ? ' · Unread' : ''}
                    </p>
                  </div>
                </button>
                {!n.read && (
                  <button
                    type="button"
                    onClick={() => markNotificationRead(n.id)}
                    className="text-xs font-medium text-[#1F4E3D] hover:underline whitespace-nowrap shrink-0 py-1"
                  >
                    Mark read
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
