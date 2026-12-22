import React, { useState } from 'react';
import { Bike, Check, Globe, Lock, Users, X } from 'lucide-react';
import { RiderProfile, Visibility } from '../../types/domain';
import { ToastMessage } from '../../store/AppContext';

export function Avatar({
  profile,
  size = 'md',
  className = '',
}: {
  profile?: Pick<RiderProfile, 'displayName' | 'avatarInitials' | 'avatarTone' | 'avatarImage'>;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}) {
  const sizeClasses = {
    xs: 'w-7 h-7 text-[11px]',
    sm: 'w-9 h-9 text-xs',
    md: 'w-11 h-11 text-sm',
    lg: 'w-14 h-14 text-base',
    xl: 'w-20 h-20 text-xl sm:w-24 sm:h-24 sm:text-2xl',
  }[size];

  if (profile?.avatarImage) {
    return (
      <img
        src={profile.avatarImage}
        alt={profile.displayName}
        referrerPolicy="no-referrer"
        className={`${sizeClasses} rounded-full object-cover shrink-0 bg-[#EFEAE0] ${className}`}
      />
    );
  }

  return (
    <div
      style={{ backgroundColor: profile?.avatarTone ?? '#1F4E3D' }}
      className={`${sizeClasses} rounded-full flex items-center justify-center font-medium text-[#FDFBF7] shrink-0 select-none ${className}`}
      aria-label={profile?.displayName ?? 'Rider'}
    >
      {profile?.avatarInitials ?? 'WS'}
    </div>
  );
}

export function SafeImage({
  src,
  alt,
  className = '',
  fallbackTitle,
}: {
  src?: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#E8F0EC] via-[#F2EDE3] to-[#FBF3E2] text-[#4A4742] p-6 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <Bike className="w-7 h-7 text-[#1F4E3D]/60" strokeWidth={1.6} />
        <span className="text-xs font-medium text-[#4A4742] max-w-[200px]">
          {fallbackTitle ?? alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      loading="lazy"
      onError={() => setFailed(true)}
      className={`object-cover ${className}`}
    />
  );
}

export function VisibilityMeta({ visibility }: { visibility: Visibility }) {
  const Icon = visibility === 'private' ? Lock : visibility === 'connections' ? Users : Globe;
  const label =
    visibility === 'private'
      ? 'Private'
      : visibility === 'connections'
        ? 'Connections'
        : 'Public';

  return (
    <span className="inline-flex items-center gap-1 text-xs text-[#6A645B]">
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  size = 'md',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}) {
  if (!open) return null;
  const widthClass = {
    sm: 'max-w-md',
    md: 'max-w-xl',
    lg: 'max-w-2xl',
    xl: 'max-w-3xl',
  }[size];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#222629]/55 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`animate-modal-in w-full ${widthClass} bg-[#FDFBF7] rounded-t-3xl sm:rounded-2xl max-h-[92vh] flex flex-col border border-[#E4DDD0] shadow-xl overflow-hidden`}
      >
        <div className="sm:hidden w-10 h-1 bg-[#D4CBB9] rounded-full mx-auto mt-2.5 shrink-0" />
        <div className="flex items-start justify-between gap-4 px-5 sm:px-6 pt-4 sm:pt-5 pb-4 border-b border-[#E4DDD0] shrink-0">
          <div className="min-w-0">
            <h2 id="modal-title" className="text-xl font-semibold text-[#222629] leading-snug">
              {title}
            </h2>
            {subtitle && <p className="text-sm text-[#5C5852] mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="min-h-[40px] min-w-[40px] -mr-2 -mt-1 flex items-center justify-center rounded-full text-[#5C5852] hover:bg-[#EFEAE0] hover:text-[#222629] transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="overflow-y-auto px-5 sm:px-6 py-5 flex-1">{children}</div>
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  destructive = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Modal open={open} onClose={onCancel} title={title} size="sm">
      <p className="text-sm text-[#4A4742] leading-relaxed">{message}</p>
      <div className="flex items-center justify-end gap-3 mt-6 pt-4 border-t border-[#E4DDD0]">
        <button
          type="button"
          onClick={onCancel}
          className="min-h-[44px] px-4 py-2 text-sm font-medium text-[#4A4742] hover:text-[#222629] hover:bg-[#EFEAE0] rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={() => {
            onConfirm();
            onCancel();
          }}
          className={`min-h-[44px] px-5 py-2 text-sm font-medium text-white rounded-lg transition-colors whitespace-nowrap shrink-0 ${
            destructive
              ? 'bg-[#9E3A2F] hover:bg-[#822E25]'
              : 'bg-[#1F4E3D] hover:bg-[#183D30]'
          }`}
        >
          {confirmLabel}
        </button>
      </div>
    </Modal>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="bg-[#FDFBF7] border border-[#E4DDD0] rounded-2xl p-8 sm:p-10 text-center">
      <div className="w-11 h-11 rounded-full bg-[#EFEAE0] text-[#1F4E3D] flex items-center justify-center mx-auto mb-4">
        {icon}
      </div>
      <h3 className="text-lg font-semibold text-[#222629]">{title}</h3>
      <p className="text-sm text-[#5C5852] mt-1.5 max-w-md mx-auto leading-relaxed">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ToastStack({
  toasts,
  onDismiss,
}: {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}) {
  if (toasts.length === 0) return null;
  return (
    <div
      className="fixed bottom-20 lg:bottom-6 right-4 left-4 sm:left-auto z-[60] flex flex-col gap-2 items-center sm:items-end pointer-events-none"
      aria-live="polite"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="animate-modal-in pointer-events-auto flex items-center gap-2.5 bg-[#222629] text-[#F6F3EC] text-sm px-4 py-3 rounded-xl shadow-lg max-w-sm w-full sm:w-auto border border-[#363C40]"
        >
          <Check className="w-4 h-4 text-[#E09F3E] shrink-0" aria-hidden="true" />
          <span className="flex-1 leading-snug">{toast.text}</span>
          <button
            type="button"
            onClick={() => onDismiss(toast.id)}
            aria-label="Dismiss notification"
            className="text-[#F6F3EC]/70 hover:text-[#F6F3EC] p-1 -mr-1"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}

export const INPUT_CLASS =
  'w-full rounded-xl border border-[#D4CBB9] bg-white px-3.5 py-2.5 text-sm text-[#222629] placeholder:text-[#8A8378] focus:border-[#1F4E3D] focus:outline-none focus:ring-2 focus:ring-[#1F4E3D]/15 transition-colors';

export const SELECT_CLASS =
  'w-full rounded-xl border border-[#D4CBB9] bg-white px-3.5 py-2.5 text-sm text-[#222629] focus:border-[#1F4E3D] focus:outline-none focus:ring-2 focus:ring-[#1F4E3D]/15 transition-colors';

export const LABEL_CLASS = 'block text-sm font-medium text-[#222629] mb-1.5';
