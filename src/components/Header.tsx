import React, { useState, useRef, useCallback } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Bell,
  Calendar,
  ChevronDown,
  Dices,
  LogIn,
  LogOut,
  Mail,
  Megaphone,
  MessageSquare,
  ShieldAlert,
  Ticket,
  UserPlus,
  Users,
  X
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { NotificationItem } from '../types';
import { SocialShuffleLogo } from './SocialShuffleLogo';
import { useDropdownDismiss, useEscapeKey } from '../hooks/useEscapeKey';
import { EASE_SETTLE, SPRING_POP, SmoothAccordion } from './common/MotionPrimitives';

interface HeaderProps {
  onSelectNotification?: (notification: NotificationItem) => void;
  onOpenAnnouncementModal?: () => void;
}

const isAdminScopedNotification = (n: NotificationItem): boolean => {
  if (n.targetRole === 'admin') return true;
  if (n.userId === 'role:admin') return true;
  if (n.id.toLowerCase().startsWith('notif-admin-')) return true;
  if (n.type === 'admin_safety' || n.type === 'admin_feedback' || n.type === 'admin_capacity' || n.type === 'system') {
    return true;
  }
  const titleLower = (n.title || '').toLowerCase();
  if (
    titleLower.includes('confidential report') ||
    titleLower.includes('safety report') ||
    titleLower.includes('new feedback') ||
    titleLower.includes('feedback submitted') ||
    titleLower.includes('volunteer application') ||
    titleLower.includes('seats filled')
  ) {
    return true;
  }
  return false;
};

const formatNotifTimestamp = (raw?: string): string => {
  if (!raw) return 'Just now';
  if (!raw.includes('T') && !/^\d{4}-\d{2}-\d{2}/.test(raw)) return raw;
  const parsed = Date.parse(raw);
  if (Number.isNaN(parsed)) return raw;
  const diffSec = Math.max(0, Math.floor((Date.now() - parsed) / 1000));
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  if (diffSec < 7 * 86400) return `${Math.floor(diffSec / 86400)}d ago`;
  return new Date(parsed).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
};

const renderNotificationIcon = (n: NotificationItem) => {
  const titleLower = (n.title || '').toLowerCase();
  if (n.type === 'admin_safety' || titleLower.includes('safety report') || titleLower.includes('confidential report')) {
    return (
      <span className="w-7 h-7 rounded-xl bg-[#FDE8E8] border border-[#D61E26]/20 flex items-center justify-center shrink-0 mt-0.5">
        <ShieldAlert className="w-3.5 h-3.5 text-[#D61E26]" />
      </span>
    );
  }
  if (n.type === 'admin_feedback' || titleLower.includes('feedback')) {
    return (
      <span className="w-7 h-7 rounded-xl bg-[#FEF4D6] border border-[#F4B63F]/35 flex items-center justify-center shrink-0 mt-0.5">
        <MessageSquare className="w-3.5 h-3.5 text-[#945D06]" />
      </span>
    );
  }
  if (n.type === 'admin_capacity' || titleLower.includes('seats filled')) {
    const isUrgent = titleLower.includes('90%') || titleLower.includes('100%') || titleLower.includes('sold out');
    return (
      <span
        className={`w-7 h-7 rounded-xl border flex items-center justify-center shrink-0 mt-0.5 ${
          isUrgent
            ? 'bg-[#FDE4CF] border-[#E85D1A]/30 text-[#E85D1A]'
            : 'bg-[#E6F4EE] border-[#226F53]/25 text-[#226F53]'
        }`}
      >
        <Users className="w-3.5 h-3.5" />
      </span>
    );
  }
  if (n.type === 'library' || n.id.startsWith('notif-lib-game-')) {
    return (
      <span className="w-7 h-7 rounded-xl bg-[#E6F4EE] border border-[#226F53]/25 flex items-center justify-center shrink-0 mt-0.5">
        <Dices className="w-3.5 h-3.5 text-[#226F53]" />
      </span>
    );
  }
  if (n.type === 'announcement' || n.id.startsWith('notif-announce-')) {
    return (
      <span className="w-7 h-7 rounded-xl bg-[#E8ECF8] border border-[#182A5C]/20 flex items-center justify-center shrink-0 mt-0.5">
        <Megaphone className="w-3.5 h-3.5 text-[#182A5C]" />
      </span>
    );
  }
  if (n.type === 'registration' || Boolean(n.registrationId)) {
    return (
      <span className="w-7 h-7 rounded-xl bg-[#E6F4EE] border border-[#226F53]/25 flex items-center justify-center shrink-0 mt-0.5">
        <Ticket className="w-3.5 h-3.5 text-[#226F53]" />
      </span>
    );
  }
  return (
    <span className="w-7 h-7 rounded-xl bg-[#FDE4CF] border border-[#E85D1A]/25 flex items-center justify-center shrink-0 mt-0.5">
      <Calendar className="w-3.5 h-3.5 text-[#E85D1A]" />
    </span>
  );
};

export const Header: React.FC<HeaderProps> = ({
  onSelectNotification,
  onOpenAnnouncementModal
}) => {
  const {
    currentParticipant,
    currentUser,
    isAuthenticated,
    isAdminUser,
    logout,
    openAuthModal,
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
    dismissNotification,
    events,
    registrations
  } = useApp();

  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showNotifMenu, setShowNotifMenu] = useState(false);
  const [viewingEmailNotif, setViewingEmailNotif] = useState<NotificationItem | null>(null);
  const [isEmailModalCollapsed, setIsEmailModalCollapsed] = useState(false);

  React.useEffect(() => {
    if (viewingEmailNotif) setIsEmailModalCollapsed(false);
  }, [viewingEmailNotif?.id]);

  const pulseRef = useRef<HTMLDivElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);

  const closeNotifMenu = useCallback(() => setShowNotifMenu(false), []);
  const closeUserMenu = useCallback(() => setShowUserMenu(false), []);
  const closeEmailNotif = useCallback(() => setViewingEmailNotif(null), []);

  // Collapse Pulse & User dropdowns on outside click, lost focus, window blur, or Escape
  useDropdownDismiss(pulseRef, showNotifMenu, closeNotifMenu);
  useDropdownDismiss(userMenuRef, showUserMenu, closeUserMenu);
  useEscapeKey(Boolean(viewingEmailNotif), closeEmailNotif);

  const userStorageSlug = (
    currentUser?.id ||
    currentUser?.email ||
    currentParticipant?.id ||
    'anon'
  )
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '_');

  const bellSeenStorageKey = `social_shuffle_bell_seen_${userStorageSlug}`;
  const localReadStorageKey = `social_shuffle_notif_read_${userStorageSlug}`;
  const localDismissedStorageKey = `social_shuffle_notif_dismissed_${userStorageSlug}`;

  const readStoredIdList = (key: string): string[] => {
    try {
      const saved = localStorage.getItem(key);
      const parsed = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  };

  const [seenBellIds, setSeenBellIds] = useState<string[]>(() => readStoredIdList(bellSeenStorageKey));
  const [localReadIds, setLocalReadIds] = useState<string[]>(() => readStoredIdList(localReadStorageKey));
  const [localDismissedIds, setLocalDismissedIds] = useState<string[]>(() => readStoredIdList(localDismissedStorageKey));

  React.useEffect(() => {
    setSeenBellIds(readStoredIdList(bellSeenStorageKey));
    setLocalReadIds(readStoredIdList(localReadStorageKey));
    setLocalDismissedIds(readStoredIdList(localDismissedStorageKey));
  }, [bellSeenStorageKey, localReadStorageKey, localDismissedStorageKey]);

  const seenBellSet = React.useMemo(() => new Set(seenBellIds), [seenBellIds]);
  const localReadSet = React.useMemo(() => new Set(localReadIds), [localReadIds]);
  const localDismissedSet = React.useMemo(() => new Set(localDismissedIds), [localDismissedIds]);

  const isSharedParticipantBroadcast = (n: NotificationItem): boolean =>
    n.userId === 'role:participant' ||
    n.type === 'announcement' ||
    n.type === 'library' ||
    (n.type === 'event' && !n.recipientEmail && !n.registrationId);

  // Filter notifications strictly by role and exclude any notification already opened/read or dismissed:
  // - Admins see: safety reports, participant feedback, 25/50/90/100% event seat milestones, and admin system alerts
  // - Participants see: new published events, new games added to library, special announcements, and their own registrations
  const userPulseNotifications = notifications.filter(n => {
    if (localDismissedSet.has(n.id) || localReadSet.has(n.id)) return false;
    if (!isSharedParticipantBroadcast(n) && n.read) return false;

    // 1. Suppress Session Expired & OTP rows
    const idLower = n.id.toLowerCase();
    const isExpiredOrOtp =
      idLower.startsWith('notif-otp-') ||
      idLower.includes('expired') ||
      n.title?.toLowerCase().includes('session expired') ||
      n.message?.toLowerCase().includes('session expired') ||
      n.message?.toLowerCase().includes('logged out after 30 days');
    if (isExpiredOrOtp) return false;

    const isAdminNotif = isAdminScopedNotification(n);

    if (isAdminUser) {
      // Admin bell displays admin triggers only (safety reports, feedback, seat capacity milestones, admin alerts)
      return isAdminNotif;
    }

    // Participant bell NEVER displays admin-only alerts
    if (isAdminNotif) return false;

    // 2. Remove participant event notifications after event is completed/archived
    if (n.eventId && n.type === 'event') {
      const ev = events.find(e => e.id === n.eventId);
      if (
        ev &&
        (ev.status === 'completed' ||
          ev.status === 'archived' ||
          new Date(ev.date).getTime() < Date.now() - 24 * 3600 * 1000)
      ) {
        return false;
      }
    }

    // 3. Registration notifications: show ONLY if this participant owns the registration
    const isRegistrationNotif =
      n.type === 'registration' ||
      Boolean(n.registrationId) ||
      idLower.includes('registration') ||
      n.title?.toLowerCase().includes('registered for') ||
      n.title?.toLowerCase().includes('registration confirmed');

    if (isRegistrationNotif) {
      const userEmail = (currentUser?.email || currentParticipant?.email || '').toLowerCase().trim();
      const userId = currentUser?.id || '';
      const participantId = currentUser?.participantId || currentParticipant?.id || '';

      if (!userEmail && !userId && !participantId) {
        return false;
      }

      const matchesEmail = Boolean(n.recipientEmail && userEmail && n.recipientEmail.toLowerCase().trim() === userEmail);
      const matchesUserId = Boolean(
        n.userId && (n.userId === userId || n.userId === participantId || n.userId.toLowerCase() === userEmail)
      );

      let matchesUserReg = false;
      if (n.registrationId) {
        matchesUserReg = registrations.some(
          r =>
            r.id === n.registrationId &&
            ((userEmail && r.participantEmail.toLowerCase().trim() === userEmail) ||
              (participantId && r.participantId === participantId))
        );
      } else if (n.eventId) {
        matchesUserReg = registrations.some(
          r =>
            r.eventId === n.eventId &&
            ((userEmail && r.participantEmail.toLowerCase().trim() === userEmail) ||
              (participantId && r.participantId === participantId))
        );
      }

      if (!matchesEmail && !matchesUserId && !matchesUserReg) {
        return false;
      }
    }

    return true;
  });

  const isNotifRead = (n: NotificationItem) =>
    localReadSet.has(n.id) || localDismissedSet.has(n.id) || (!isSharedParticipantBroadcast(n) && n.read);
  const unreadCount = userPulseNotifications.filter(n => !isNotifRead(n)).length;
  const bellBadgeCount = userPulseNotifications.filter(n => !isNotifRead(n) && !seenBellSet.has(n.id)).length;

  const markLocalRead = (ids: string[]) => {
    if (ids.length === 0) return;
    setLocalReadIds(prev => {
      const merged = Array.from(new Set([...prev, ...ids])).slice(-300);
      try {
        localStorage.setItem(localReadStorageKey, JSON.stringify(merged));
      } catch {}
      return merged;
    });
  };

  const markLocalDismissed = (ids: string[]) => {
    if (ids.length === 0) return;
    setLocalDismissedIds(prev => {
      const merged = Array.from(new Set([...prev, ...ids])).slice(-300);
      try {
        localStorage.setItem(localDismissedStorageKey, JSON.stringify(merged));
      } catch {}
      return merged;
    });
  };

  const handleOpenOrReadSingle = (n: NotificationItem) => {
    markLocalRead([n.id]);
    markLocalDismissed([n.id]);
    // Keep shared participant broadcasts intact in global state/backend for other users & admin history
    if (isAdminUser || !isSharedParticipantBroadcast(n)) {
      markNotificationRead(n.id);
      dismissNotification(n.id);
    }
  };

  const handleMarkAllVisibleRead = () => {
    const visible = [...userPulseNotifications];
    const ids = visible.map(n => n.id);
    markLocalRead(ids);
    markLocalDismissed(ids);
    if (isAdminUser) {
      markAllNotificationsRead();
    }
    visible.forEach(n => {
      if (isAdminUser || !isSharedParticipantBroadcast(n)) {
        markNotificationRead(n.id);
        dismissNotification(n.id);
      }
    });
  };

  const handleDismissSingle = (n: NotificationItem) => {
    markLocalDismissed([n.id]);
    // Shared participant broadcasts stay intact in state for other roles; dismiss on backend safely
    if (isAdminUser || !isSharedParticipantBroadcast(n)) {
      dismissNotification(n.id);
    }
  };

  const handleBellClick = () => {
    const currentIds = userPulseNotifications.map(n => n.id);
    if (currentIds.length > 0) {
      setSeenBellIds(prev => {
        const merged = Array.from(new Set([...prev, ...currentIds])).slice(-200);
        try {
          localStorage.setItem(bellSeenStorageKey, JSON.stringify(merged));
        } catch {}
        return merged;
      });
    }
    setShowNotifMenu(prev => !prev);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#FDFCF4]/95 backdrop-blur-md border-b border-[#1B1D2A]/12 px-4 sm:px-6 py-3">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
        {/* Brand */}
        <div className="flex items-center gap-2 sm:gap-3">
          <SocialShuffleLogo size="sm" showWordmark={true} showTagline={false} variant="light" />
        </div>

        {/* Right side controls */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Quick Special Announcement trigger for logged-in admins */}
          {isAuthenticated && isAdminUser && onOpenAnnouncementModal && (
            <motion.button
              id="btn-header-announcement"
              type="button"
              whileTap={{ scale: 0.94 }}
              onClick={onOpenAnnouncementModal}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-[#FDE4CF] border border-[#E85D1A]/25 text-[#9A3412] hover:bg-[#FCD5B5] hover:-translate-y-0.5 text-xs font-heading font-bold transition-all duration-150 cursor-pointer"
              title="Send special announcement to all participants"
            >
              <Megaphone className="w-3.5 h-3.5 text-[#E85D1A]" />
              <span>Announce</span>
            </motion.button>
          )}

          {/* Notifications: Shown ONLY to logged-in participants and admins */}
          {isAuthenticated && (
            <div ref={pulseRef} className="relative">
              <motion.button
                id="btn-notifications"
                whileTap={{ scale: 0.92 }}
                onClick={handleBellClick}
                className="group relative p-2.5 rounded-full bg-[#F7F1E3] border border-[#1B1D2A]/12 text-[#182A5C] hover:bg-[#FDE4CF] hover:-translate-y-0.5 transition-all duration-150 cursor-pointer"
                aria-label="Notifications"
              >
                <Bell className="w-4 h-4 group-hover-bell-wiggle" />
                <AnimatePresence>
                  {bellBadgeCount > 0 && (
                    <motion.span
                      initial={{ scale: 0.4, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 0.4, opacity: 0 }}
                      transition={SPRING_POP}
                      className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#D61E26] text-white text-[10px] font-bold flex items-center justify-center tabular-nums shadow-sm"
                    >
                      {bellBadgeCount > 99 ? '99+' : bellBadgeCount}
                    </motion.span>
                  )}
                </AnimatePresence>
              </motion.button>

              <AnimatePresence>
                {showNotifMenu && (
                  <motion.div
                    initial={{ opacity: 0, y: -6, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -4, scale: 0.97 }}
                    transition={{ duration: 0.16, ease: EASE_SETTLE }}
                    style={{ transformOrigin: 'top right' }}
                    className="absolute right-0 mt-2.5 w-80 sm:w-96 bg-white border border-[#1B1D2A]/14 rounded-[22px] shadow-[0_18px_36px_-14px_rgba(24,42,92,0.22)] z-50 p-3.5"
                  >
                    <div className="flex items-center justify-between pb-2.5 mb-2 border-b border-[#1B1D2A]/10">
                      <div>
                        <span className="text-sm font-bold text-[#1B1D2A] font-heading block leading-tight">
                          {isAdminUser ? 'Admin Alerts' : 'Notifications'}
                        </span>
                        <span className="text-[10px] text-[#6B6E80]">
                          {isAdminUser
                            ? 'Safety reports, feedback & seat milestones'
                            : 'New events, library additions & announcements'}
                        </span>
                      </div>
                      <div className="flex items-center gap-2.5">
                        {unreadCount > 0 && (
                          <button
                            type="button"
                            onClick={handleMarkAllVisibleRead}
                            className="text-[11px] font-bold text-[#E85D1A] hover:underline cursor-pointer whitespace-nowrap"
                          >
                            Mark all read
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="max-h-80 overflow-y-auto divide-y divide-[#1B1D2A]/8">
                      {userPulseNotifications.length === 0 ? (
                        <div className="p-6 text-center text-xs text-[#4A4C5C]">
                          {isAdminUser
                            ? 'All caught up — no unread admin alerts.'
                            : 'All caught up — no unread notifications.'}
                        </div>
                      ) : (
                        <AnimatePresence initial={false}>
                          {userPulseNotifications.map(n => {
                            const read = isNotifRead(n);
                            return (
                              <motion.div
                                key={n.id}
                                layout
                                initial={{ opacity: 0, y: -4 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, x: 18, height: 0, paddingTop: 0, paddingBottom: 0, overflow: 'hidden' }}
                                transition={{ duration: 0.18, ease: EASE_SETTLE }}
                                onClick={() => {
                                  handleOpenOrReadSingle(n);
                                  if (onSelectNotification) {
                                    onSelectNotification(n);
                                    setShowNotifMenu(false);
                                  }
                                }}
                                className={`py-2.5 px-2 text-left transition-colors cursor-pointer relative group rounded-xl hover:bg-[#F7F1E3]/70 ${
                                  read ? 'text-[#4A4C5C]' : 'text-[#1B1D2A]'
                                }`}
                                title="Click to open and clear"
                              >
                                <div className="flex items-start gap-2.5">
                                  {renderNotificationIcon(n)}
                                  <div className="min-w-0 flex-1">
                                    <div className="flex items-start justify-between gap-2">
                                      <h4 className="text-xs font-bold flex items-center gap-1.5 font-heading leading-snug">
                                        {!read && (
                                          <span className="w-1.5 h-1.5 rounded-full bg-[#E85D1A] shrink-0" aria-hidden="true" />
                                        )}
                                        <span>{n.title}</span>
                                      </h4>
                                      <div className="flex items-center gap-1 shrink-0">
                                        <span className="text-[10px] text-[#6B6E80] whitespace-nowrap">
                                          {formatNotifTimestamp(n.timestamp)}
                                        </span>
                                        <button
                                          type="button"
                                          onClick={e => {
                                            e.stopPropagation();
                                            handleDismissSingle(n);
                                          }}
                                          className="p-0.5 rounded text-[#6B6E80] hover:text-[#D61E26] transition-colors cursor-pointer"
                                          title="Dismiss"
                                          aria-label="Dismiss notification"
                                        >
                                          <X className="w-3.5 h-3.5" />
                                        </button>
                                      </div>
                                    </div>
                                    <p className="text-[11px] text-[#4A4C5C] mt-1 leading-relaxed">{n.message}</p>
                                    {n.emailHtml && (
                                      <button
                                        type="button"
                                        onClick={e => {
                                          e.stopPropagation();
                                          handleOpenOrReadSingle(n);
                                          setShowNotifMenu(false);
                                          setViewingEmailNotif(n);
                                        }}
                                        className="mt-1.5 inline-flex items-center gap-1.5 text-[11px] font-bold text-[#226F53] hover:underline cursor-pointer"
                                      >
                                        <Mail className="w-3 h-3 shrink-0" />
                                        <span>View pass / email</span>
                                      </button>
                                    )}
                                  </div>
                                </div>
                              </motion.div>
                            );
                          })}
                        </AnimatePresence>
                      )}
                    </div>

                    {isAdminUser && onOpenAnnouncementModal && (
                      <div className="pt-2.5 mt-2 border-t border-[#1B1D2A]/10">
                        <button
                          type="button"
                          onClick={() => {
                            setShowNotifMenu(false);
                            onOpenAnnouncementModal();
                          }}
                          className="w-full py-2 px-3 rounded-xl bg-[#F7F1E3] hover:bg-[#FDE4CF] text-[#182A5C] text-xs font-heading font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <Megaphone className="w-3.5 h-3.5 text-[#E85D1A]" />
                          <span>Send Special Announcement to Participants</span>
                        </button>
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}

          {/* User Profile / Auth State Menu */}
          {isAuthenticated ? (
            <div ref={userMenuRef} className="relative">
              <motion.button
                id="btn-user-switch"
                whileTap={{ scale: 0.96 }}
                onClick={() => setShowUserMenu(!showUserMenu)}
                className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-full bg-[#F7F1E3] border border-[#1B1D2A]/12 hover:bg-[#EFE6D2] hover:-translate-y-0.5 transition-all duration-150 cursor-pointer"
                title={isAdminUser ? `${currentUser?.name} (${currentUser?.designation || 'Admin'})` : undefined}
              >
                <div className="relative shrink-0">
                  <div className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold text-white uppercase overflow-hidden bg-[#182A5C]">
                    {currentUser?.avatar ? (
                      <img src={currentUser.avatar} alt={currentUser.name} className="w-full h-full object-cover" />
                    ) : (
                      currentUser?.name?.[0] || 'U'
                    )}
                  </div>
                </div>

                <div className="text-left hidden sm:block pr-0.5">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-bold text-[#1B1D2A] truncate max-w-[130px] font-heading">
                      {currentUser?.name}
                    </span>
                    {isAdminUser && (
                      <span className="text-[10px] font-semibold text-[#4A4C5C]">
                        · {currentUser?.adminRole || 'Admin'}
                      </span>
                    )}
                  </div>
                  <div className="text-[10px] text-[#4A4C5C] -mt-0.5 truncate max-w-[160px]">
                    {isAdminUser
                      ? (currentUser?.designation || 'Host')
                      : (currentUser?.area || 'Pune')}
                  </div>
                </div>

                <ChevronDown className={`w-3.5 h-3.5 text-[#4A4C5C] mr-0.5 transition-transform duration-200 ${showUserMenu ? 'rotate-180' : ''}`} />
              </motion.button>

              <AnimatePresence>
                {showUserMenu && (
                  <motion.div
                    initial={{ opacity: 0, y: -6, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -4, scale: 0.97 }}
                    transition={{ duration: 0.16, ease: EASE_SETTLE }}
                    style={{ transformOrigin: 'top right' }}
                    className="absolute right-0 mt-2.5 w-64 bg-white border border-[#1B1D2A]/14 rounded-[20px] shadow-[0_18px_36px_-14px_rgba(24,42,92,0.22)] z-50 p-2 text-left"
                  >
                    <div className="px-3 py-2.5 mb-1 border-b border-[#1B1D2A]/10">
                      <div className="flex items-center gap-2.5">
                        {currentUser?.avatar ? (
                          <img
                            src={currentUser.avatar}
                            alt={currentUser.name}
                            className="w-8 h-8 rounded-full border border-[#1B1D2A]/12 object-cover shrink-0"
                          />
                        ) : (
                          <div className="w-8 h-8 rounded-full bg-[#182A5C] flex items-center justify-center text-xs font-bold text-[#FDFCF4] shrink-0">
                            {currentUser?.name?.[0] || 'A'}
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-bold text-[#1B1D2A] truncate font-heading">
                            {currentUser?.name}
                          </div>
                          <div className="text-[11px] text-[#4A4C5C] truncate">{currentUser?.email}</div>
                          <div className="text-[10px] font-semibold text-[#226F53] mt-0.5 truncate">
                            {isAdminUser
                              ? `${currentUser?.adminRole || 'Admin'} · ${currentUser?.area || 'Pune'}`
                              : currentUser?.area || 'Pune'}
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-0.5">
                      <button
                        onClick={() => {
                          openAuthModal('register');
                          setShowUserMenu(false);
                        }}
                        className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-[#1B1D2A] hover:bg-[#F7F1E3] transition-colors cursor-pointer"
                      >
                        <UserPlus className="w-3.5 h-3.5 text-[#182A5C]" />
                        <span>Register New Participant</span>
                      </button>

                      <button
                        onClick={() => {
                          logout();
                          setShowUserMenu(false);
                        }}
                        className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-[#D61E26] hover:bg-[#FDE8E8] transition-colors cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>Log Out</span>
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          ) : (
            <div className="flex items-center gap-2.5">
              <button
                id="btn-header-signin"
                onClick={() => openAuthModal('login')}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold text-[#182A5C] hover:bg-[#F7F1E3] transition-colors cursor-pointer whitespace-nowrap"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Sign In</span>
              </button>

              <button
                onClick={() => openAuthModal('register')}
                className="btn-tactile-navy flex items-center gap-1.5 px-4 py-2 text-xs font-extrabold cursor-pointer whitespace-nowrap"
              >
                <span className="hidden sm:inline">Join Community</span>
                <span className="sm:hidden">Join</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Email Pass / Notification Viewer Modal */}
      <AnimatePresence>
        {viewingEmailNotif && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => setViewingEmailNotif(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C1740]/60 backdrop-blur-sm p-4 cursor-pointer"
          >
            <motion.div
              initial={{ opacity: 0, y: 14, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.97 }}
              transition={SPRING_POP}
              onClick={e => e.stopPropagation()}
              className="w-full max-w-2xl bg-[#FDFCF4] border border-[#1B1D2A]/15 rounded-[24px] shadow-2xl overflow-hidden flex flex-col max-h-[90vh] cursor-default"
            >
              <div className="p-4 bg-[#F7F1E3] border-b border-[#1B1D2A]/10 flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-[#1B1D2A] text-sm font-heading">{viewingEmailNotif.title}</h3>
                  <p className="text-[11px] text-[#4A4C5C]">Sent to {viewingEmailNotif.recipientEmail || 'your email'}</p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setIsEmailModalCollapsed(prev => !prev)}
                    title={isEmailModalCollapsed ? 'Expand modal' : 'Collapse modal'}
                    className="p-1.5 text-[#4A4C5C] hover:text-[#1B1D2A] rounded-full hover:bg-[#1B1D2A]/8 transition-colors"
                  >
                    <ChevronDown className={`w-4 h-4 transition-transform duration-150 ${isEmailModalCollapsed ? '' : 'rotate-180'}`} />
                  </button>
                  <button
                    onClick={() => setViewingEmailNotif(null)}
                    className="p-1.5 text-[#4A4C5C] hover:text-[#1B1D2A] rounded-full hover:bg-[#1B1D2A]/8 transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <SmoothAccordion isOpen={!isEmailModalCollapsed}>
                <div className="p-3 bg-[#FDFCF4] overflow-y-auto flex-1">
                  <iframe
                    title="Email Content"
                    srcDoc={viewingEmailNotif.emailHtml || `<div style="color:#1B1D2A;padding:20px;font-family:sans-serif;">${viewingEmailNotif.message}</div>`}
                    className="w-full h-[520px] rounded-2xl border border-[#1B1D2A]/12 bg-white"
                  />
                </div>

                <div className="p-3.5 bg-[#F7F1E3] border-t border-[#1B1D2A]/10 flex justify-end">
                  <button
                    onClick={() => setViewingEmailNotif(null)}
                    className="btn-tactile-cream px-5 py-2 text-xs font-bold cursor-pointer"
                  >
                    Close
                  </button>
                </div>
              </SmoothAccordion>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

    </header>
  );
};


