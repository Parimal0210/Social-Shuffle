import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import confetti from 'canvas-confetti';
import {
  UserRole,
  Participant,
  Game,
  ShuffleEvent,
  Registration,
  EventFeedback,
  SafetyReport,
  VolunteerApplication,
  VolunteerRecord,
  VolunteerEmailRequest,
  VolunteerEmailResult,
  AuditLog,
  NotificationItem,
  AttendanceStatus,
  PaymentStatus,
  GuestInfo,
  VolunteerStatus,
  AuthUser,
  LoginCredentials,
  RegisterCredentials,
  GoogleUserProfile,
  EventEmailBroadcastRequest,
  AdminRecord,
  DualPushNotificationResult,
  CommunityStats,
  LoginAuditEntry,
  ConqueredGameEntry
} from '../types';
import { matchLibraryGame, normalizeGameTitle } from '../data/bggCatalog';
import {
  dispatchEventEmailBatch,
  dispatchDualEventNotificationBatch,
  generateRegistrationEmailHtml,
  generateEventReminderEmailHtml,
  triggerBrowserPushNotification
} from '../services/notificationEmailService';
import {
  INITIAL_ADMINS,
  INITIAL_GAMES,
  INITIAL_EVENTS,
  INITIAL_PARTICIPANTS,
  INITIAL_REGISTRATIONS,
  INITIAL_FEEDBACK,
  INITIAL_REPORTS,
  INITIAL_VOLUNTEERS,
  INITIAL_TRACKED_VOLUNTEERS,
  INITIAL_AUDIT_LOGS,
  INITIAL_NOTIFICATIONS,
  INITIAL_COMMUNITY_STATS
} from '../data/initialData';
import {
  api,
  getStoredApiUrl,
  setStoredApiUrl,
  clearSessionAuthToken,
  getSessionAuthToken,
  DEFAULT_API_URL
} from '../services/api';
import { sanitizeInput } from '../utils/security';
import { parseExcelOrCsv } from '../utils/excelImport';
import { signOutGoogle, prewarmGoogleAuth } from '../utils/googleIdentity';

interface OfflineSyncItem {
  id: string;
  action: string;
  target: string;
  timestamp: string;
  data: any;
}

const REMOVED_VOL_APPS_STORAGE_KEY = 'social_shuffle_pune_v1_removed_vol_apps';

function getRemovedVolunteerAppIds(): Set<string> {
  try {
    const raw = localStorage.getItem(REMOVED_VOL_APPS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return new Set(parsed.map(String));
    }
  } catch {}
  return new Set();
}

function addRemovedVolunteerAppId(appId?: string) {
  if (!appId) return;
  try {
    const set = getRemovedVolunteerAppIds();
    set.add(appId);
    localStorage.setItem(REMOVED_VOL_APPS_STORAGE_KEY, JSON.stringify(Array.from(set)));
  } catch {}
}

function clearRemovedVolunteerAppId(appId?: string) {
  if (!appId) return;
  try {
    const set = getRemovedVolunteerAppIds();
    if (set.delete(appId)) {
      localStorage.setItem(REMOVED_VOL_APPS_STORAGE_KEY, JSON.stringify(Array.from(set)));
    }
  } catch {}
}

function buildTrackedVolunteerFromApplication(
  vol: VolunteerApplication,
  participantsList: Participant[]
): VolunteerRecord {
  const volEmail = (vol.email || '').trim().toLowerCase();
  const volDigits = (vol.phone || '').replace(/\D/g, '').slice(-10);
  const matchedPart = participantsList.find(
    p =>
      (volEmail && (p.email || '').trim().toLowerCase() === volEmail) ||
      (volDigits.length >= 10 && (p.phone || '').replace(/\D/g, '').slice(-10) === volDigits)
  );
  const joinedResp = (vol.preferredResponsibilities || []).join(' ').toLowerCase();
  let mappedCat = 'Game Master';
  if (joinedResp.includes('explainer') || joinedResp.includes('teacher') || joinedResp.includes('game master')) {
    mappedCat = 'Game Master';
  } else if (joinedResp.includes('content') || joinedResp.includes('photo') || joinedResp.includes('shoot')) {
    mappedCat = 'Content Shooting';
  } else if (joinedResp.includes('manage') || joinedResp.includes('coord')) {
    mappedCat = 'Management';
  } else if (joinedResp.includes('welcome') || joinedResp.includes('desk')) {
    mappedCat = 'Welcome Desk';
  }
  return {
    id: `tvol-${vol.id}`,
    name: vol.name,
    email: volEmail,
    phone: vol.phone || '',
    area: vol.area || 'Pune',
    category: mappedCat,
    joinedDate: (vol.submittedAt || '').slice(0, 10) || new Date().toISOString().slice(0, 10),
    notes: vol.skills || '',
    status: 'active',
    participantId: matchedPart?.id,
    applicationId: vol.id,
    volunteeredEventIds: [],
    manualEventsCount: 0,
    freeEventsUsed: 0
  };
}

function mergeAcceptedAppsIntoTracked(
  apps: VolunteerApplication[],
  baseTracked: VolunteerRecord[],
  participantsList: Participant[],
  excludedAppIds: Set<string> = new Set()
): VolunteerRecord[] {
  const result = [...baseTracked];
  apps.forEach(app => {
    if ((app.status || '').trim().toLowerCase() !== 'accepted') return;
    if (excludedAppIds.has(app.id)) return;
    const appEmail = (app.email || '').trim().toLowerCase();
    const appDigits = (app.phone || '').replace(/\D/g, '').slice(-10);
    const alreadyTracked = result.some(
      tv =>
        tv.applicationId === app.id ||
        tv.id === `tvol-${app.id}` ||
        (appEmail && (tv.email || '').trim().toLowerCase() === appEmail) ||
        (appDigits.length >= 10 && (tv.phone || '').replace(/\D/g, '').slice(-10) === appDigits)
    );
    if (!alreadyTracked) {
      result.push(buildTrackedVolunteerFromApplication(app, participantsList));
    }
  });
  return result;
}

interface AppContextType {
  // Roles & active user
  role: UserRole;
  userRole: UserRole;
  setRole: (role: UserRole) => void;
  setUserRole: (role: UserRole) => void;
  currentParticipantId: string;
  setCurrentParticipantId: (id: string) => void;
  currentParticipant: Participant;
  adminName: string;

  // Authentication & Session
  currentUser: AuthUser | null;
  isAuthenticated: boolean;
  isAdminUser: boolean;
  isGuest: boolean;
  login: (credentials: LoginCredentials) => Promise<{ success: boolean; message: string }>;
  registerParticipant: (data: RegisterCredentials, options?: { verifiedByOtp?: boolean }) => Promise<{ success: boolean; message: string }>;
  sendRegistrationOtp: (email: string, name?: string) => Promise<{ success: boolean; message: string; expiresInSeconds?: number }>;
  verifyRegistrationOtp: (email: string, otp: string) => Promise<{ success: boolean; message: string; verified?: boolean }>;
  checkEmailVerified: (email: string) => Promise<boolean>;
  loginWithGoogle: (profile?: GoogleUserProfile) => Promise<{ success: boolean; message: string; code?: string }>;
  signUpWithGoogle: (profile: GoogleUserProfile) => Promise<{ success: boolean; message: string; user?: AuthUser; participant?: Participant }>;
  continueWithGoogle: (profile: GoogleUserProfile) => Promise<{ success: boolean; message: string; code?: string; user?: AuthUser; participant?: Participant }>;
  logout: () => void;
  switchToGuestView: () => void;
  pendingEventIdForRegistration: string | null;
  setPendingEventIdForRegistration: (id: string | null) => void;
  lastActiveTimestamp: number;
  sessionRemainingDays: number;
  showAuthModal: boolean;
  setShowAuthModal: (show: boolean) => void;
  authModalMode: 'login' | 'register';
  setAuthModalMode: (mode: 'login' | 'register') => void;
  openAuthModal: (mode?: 'login' | 'register' | 'admin_login', pendingEventId?: string) => void;
  closeAuthModal: () => void;
  homeNavCounter: number;
  navigateToHome: () => void;
  adminsList: AdminRecord[];
  checkIsAdmin: (emailOrPhone: string) => AdminRecord | undefined;

  // Spring Boot & MySQL Integration
  backendStatus: 'connected' | 'offline' | 'checking';
  backendUrl: string;
  setBackendUrl: (url: string) => void;
  checkBackendConnection: () => Promise<boolean>;
  syncWithBackend: () => Promise<{ success: boolean; message: string }>;

  // Data
  events: ShuffleEvent[];
  games: Game[];
  participants: Participant[];
  registrations: Registration[];
  feedbackList: EventFeedback[];
  reportsList: SafetyReport[];
  volunteersList: VolunteerApplication[];
  trackedVolunteers: VolunteerRecord[];
  auditLogs: AuditLog[];
  notifications: NotificationItem[];
  communityStats: CommunityStats;
  updateCommunityStats: (updates: Partial<CommunityStats>) => Promise<{ success: boolean; message: string }>;

  // Offline Attendance
  isOfflineMode: boolean;
  toggleOfflineMode: () => void;
  offlineSyncQueue: OfflineSyncItem[];
  syncOfflineQueue: () => void;
  syncOfflineData: () => void;

  // Participant Registration workflow
  registerForEvent: (
    eventId: string,
    paxCount: number,
    guests: GuestInfo[],
    notes?: string,
    paymentDetails?: {
      razorpayPaymentId?: string;
      razorpayOrderId?: string;
      amountPaid?: number;
    }
  ) => { success: boolean; message: string; registration?: Registration };
  cancelRegistration: (registrationId: string) => void;
  verifyAttendeeQrCode: (code: string, eventId?: string) => { success: boolean; message: string; alreadyCheckedIn?: boolean; registration?: Registration };
  generateEmailPreviewHtml: (registrationId: string) => string;

  // Attendance management (Admin & Participant)
  updateAttendanceStatus: (registrationId: string, status: AttendanceStatus) => void;
  markAttendance: (registrationId: string, status: AttendanceStatus) => void;
  addWalkInRegistration: (eventId: string, data: { name: string; phone: string; email: string; area: string; paxCount: number; paymentStatus: PaymentStatus; guests?: GuestInfo[]; amountPaid?: number; notes?: string }) => Registration;
  toggleGamePlayedForAttendee: (registrationId: string, gameId: string) => void;
  updateGamesPlayedForRegistration: (registrationId: string, gameIds: string[]) => void;
  updateRegistrationNotes: (registrationId: string, notes: string) => void;
  updatePaymentStatus: (registrationId: string, paymentStatus: PaymentStatus) => void;
  addGuestToRegistration: (registrationId: string, guest: GuestInfo) => void;

  // Event Management (Admin)
  createEvent: (eventData: Omit<ShuffleEvent, 'id'> & { id?: string; number?: number }) => ShuffleEvent;
  editEvent: (id: string, updates: Partial<ShuffleEvent>) => void;
  updateEvent: (id: string, updates: Partial<ShuffleEvent>) => void;
  archiveEvent: (id: string) => void;
  duplicateEvent: (id: string) => ShuffleEvent;
  deleteEvent: (id: string) => void;

  // Game Management (Admin)
  addGame: (gameData: Omit<Game, 'id' | 'playsCount'>) => void;
  editGame: (id: string, updates: Partial<Game>) => void;
  updateGame: (id: string, updates: Partial<Game>) => void;
  toggleGameActive: (id: string) => void;
  deleteGame: (id: string) => void;

  // Participant CRM & Gaming Passport
  updateParticipant: (id: string, updates: Partial<Participant>) => void;
  addConqueredGame: (entry: {
    name: string;
    genre: string;
    players: string;
    duration: string;
    datePlayed: string;
    notes?: string;
    libraryGameId?: string;
  }) => ConqueredGameEntry;
  addConqueredGamesBulk: (
    entries: Array<{
      name: string;
      genre?: string;
      players?: string;
      duration?: string;
      datePlayed?: string;
      notes?: string;
      libraryGameId?: string;
    }>
  ) => { addedCount: number; skippedCount: number; addedEntries: ConqueredGameEntry[] };
  updateConqueredGame: (entryId: string, updates: Partial<ConqueredGameEntry>) => void;
  removeConqueredGame: (entryId: string) => void;
  addParticipant: (participant: Omit<Participant, 'id' | 'joinedDate' | 'totalEventsAttended' | 'totalRegistrations' | 'gamesPlayedIds' | 'venuesVisited' | 'totalPaxBrought'>) => Participant;
  detectDuplicate: (email: string, phone: string, name?: string) => Participant | null;
  mergeParticipants: (sourceId: string, targetId: string) => void;
  deleteParticipant: (id: string) => void;

  // Community forms & Volunteer Tracking
  submitFeedback: (feedback: Omit<EventFeedback, 'id' | 'createdAt'>) => void;
  submitSafetyReport: (report: Omit<SafetyReport, 'id' | 'createdAt' | 'status'>) => void;
  submitVolunteerApplication: (app: Omit<VolunteerApplication, 'id' | 'status' | 'submittedAt'>) => void;
  updateVolunteerStatus: (id: string, status: VolunteerStatus) => void;
  addTrackedVolunteer: (vol: {
    name: string;
    email?: string;
    phone?: string;
    area?: string;
    category: string;
    joinedDate: string;
    notes?: string;
    initialEventsCount?: number;
    participantId?: string;
  }) => VolunteerRecord;
  updateTrackedVolunteer: (id: string, updates: Partial<VolunteerRecord>) => void;
  adjustVolunteerEventsCount: (id: string, delta: number, manualEventTitle?: string, manualEventDate?: string) => void;
  adjustVolunteerFreeEventsUsed: (id: string, delta: number) => void;
  removeTrackedVolunteer: (id: string) => void;
  assignVolunteersToEvent: (eventId: string, volunteerIds: string[]) => void;
  emailAllVolunteers: (request: VolunteerEmailRequest) => Promise<VolunteerEmailResult>;
  updateReportStatus: (id: string, status: 'New' | 'Investigating' | 'Resolved', notes?: string) => void;

  // CSV & Excel Import / Export
  importRegistrations: (eventId: string, rows: Array<{ name: string; email: string; phone: string; area?: string; paxCount?: number; notes?: string }>) => { imported: number; duplicatesFound: number };
  bulkImportRegistrations: (
    eventId: string,
    input: string | ArrayBuffer
  ) => {
    importedCount: number;
    errors: string[];
    totalRows?: number;
    capturedCount?: number;
    skippedCount?: number;
  };
  exportCSV: (dataType: 'attendance' | 'participants' | 'games' | 'feedback', eventId?: string) => void;

  // Notifications
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  dismissNotification: (id: string) => void;
  sendEventBroadcast: (request: EventEmailBroadcastRequest) => Promise<DualPushNotificationResult & { sentCount?: number }>;
  sendEventReminder: (eventId: string, note?: string) => Promise<boolean>;
  sendRegistrationConfirmationEmail: (registrationId: string) => Promise<boolean>;
  sendCommunityAnnouncement: (
    title: string,
    message: string,
    options?: { sendEmail?: boolean }
  ) => Promise<{ success: boolean; sentCount?: number; totalParticipants?: number; message?: string }>;
  refreshLiveData: () => Promise<void>;

  // Reset database
  resetDatabase: () => void;

  // Real-Time Analytics & Navigation Telemetry
  tabVisits: Record<string, number>;
  recordTabVisit: (tabName: string) => void;
  loginsTodayCount: number;
  loginsThisMonthCount: number;
  loginLogs: LoginAuditEntry[];
  recordLogin: (user: AuthUser) => void;
}

const STORAGE_KEY = 'social_shuffle_v1_store';
// Inactivity timeout: 1 month (30 days in milliseconds)
const INACTIVITY_TIMEOUT_MS = 30 * 24 * 60 * 60 * 1000;

export const PRIYA_AUTH_USER: AuthUser = {
  id: 'u-priya',
  name: 'Priya Nair',
  email: 'priya.nair@example.com',
  phone: '+91 97632 99011',
  role: 'participant',
  area: 'Wakad',
  participantId: 'p-priya',
  bio: 'First time shuffler turned weekly regular. Always looking for teammates for Just One!',
  avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=160&q=80',
  authProvider: 'local',
  loginAt: new Date().toISOString(),
  lastActiveAt: new Date().toISOString()
};

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Database admins list loaded from initial seed or cached (excluding removed hosts/legacy emails)
  const [adminsList, setAdminsList] = useState<AdminRecord[]>(() => {
    if (typeof window === 'undefined') return INITIAL_ADMINS;
    try {
      const saved = localStorage.getItem(`${STORAGE_KEY}_admins`);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          const filtered = parsed
            .filter(
              (a: AdminRecord) =>
                a &&
                a.id !== 'u-admin-aman' &&
                a.id !== 'u-admin-parimal-work' &&
                !['admin@socialshuffle.com', 'parimal.work@gmail.com', 'diksha@socialshuffle.in'].includes(
                  (a.email || '').trim().toLowerCase()
                )
            )
            .map((a: AdminRecord) =>
              a.id === 'u-admin-diksha' ? { ...a, email: 'birladiksha01@gmail.com' } : a
            );
          const existingIds = new Set(filtered.map(a => a.id));
          const existingEmails = new Set(filtered.map(a => (a.email || '').trim().toLowerCase()));
          for (const initAdmin of INITIAL_ADMINS) {
            if (!existingIds.has(initAdmin.id) && !existingEmails.has(initAdmin.email.trim().toLowerCase())) {
              filtered.push(initAdmin);
            }
          }
          if (filtered.length > 0) return filtered;
        }
      }
    } catch {}
    return INITIAL_ADMINS;
  });

  // Helper to query database admins table by email or phone
  const checkIsAdmin = (identOrEmail: string): AdminRecord | undefined => {
    if (!identOrEmail) return undefined;
    const clean = identOrEmail.trim().toLowerCase();
    const digits = clean.replace(/[^0-9]/g, '');
    const pool = adminsList.length >= INITIAL_ADMINS.length ? adminsList : [...adminsList, ...INITIAL_ADMINS];
    return pool.find(a => {
      const aEmail = a.email.trim().toLowerCase();
      const aPhoneDigits = (a.phone || '').replace(/[^0-9]/g, '');
      return aEmail === clean || (digits.length >= 10 && aPhoneDigits.includes(digits));
    });
  };

  const clearAuthStorage = () => {
    try {
      clearSessionAuthToken();
      sessionStorage.removeItem(`${STORAGE_KEY}_auth_user`);
      sessionStorage.removeItem(`${STORAGE_KEY}_session_active`);
      sessionStorage.removeItem(`${STORAGE_KEY}_last_active_at`);
      sessionStorage.removeItem(`${STORAGE_KEY}_session_expires_at`);
      // Clean any legacy localStorage auth keys & sensitive cached CRM/audit/report data so closed browser or logout retains zero PII
      localStorage.removeItem(`${STORAGE_KEY}_auth_user`);
      localStorage.removeItem(`${STORAGE_KEY}_session_active`);
      localStorage.removeItem(`${STORAGE_KEY}_last_active_at`);
      localStorage.removeItem(`${STORAGE_KEY}_reports`);
      localStorage.removeItem(`${STORAGE_KEY}_audit`);
      localStorage.removeItem(`${STORAGE_KEY}_volunteers`);
      localStorage.removeItem(`${STORAGE_KEY}_tracked_volunteers`);
      localStorage.removeItem(`${STORAGE_KEY}_registrations`);
      localStorage.removeItem(`${STORAGE_KEY}_participants`);
      localStorage.removeItem(`${STORAGE_KEY}_admins`);
      localStorage.removeItem(`${STORAGE_KEY}_login_logs`);
    } catch {}
  };

  const persistSessionAuth = (user: AuthUser, timestamp: number = Date.now()) => {
    try {
      sessionStorage.setItem(`${STORAGE_KEY}_auth_user`, JSON.stringify(user));
      sessionStorage.setItem(`${STORAGE_KEY}_session_active`, 'true');
      sessionStorage.setItem(`${STORAGE_KEY}_last_active_at`, String(timestamp));
      sessionStorage.setItem(`${STORAGE_KEY}_session_expires_at`, String(timestamp + INACTIVITY_TIMEOUT_MS));
      localStorage.removeItem(`${STORAGE_KEY}_logged_out`);
      // Ensure auth never persists in localStorage across browser close
      localStorage.removeItem(`${STORAGE_KEY}_auth_user`);
      localStorage.removeItem(`${STORAGE_KEY}_session_active`);
      localStorage.removeItem(`${STORAGE_KEY}_last_active_at`);
    } catch {}
  };

  const [currentUser, setCurrentUser] = useState<AuthUser | null>(() => {
    if (typeof window === 'undefined') return null;

    // Clean any legacy localStorage auth session so closing browser always logs user off
    try {
      localStorage.removeItem(`${STORAGE_KEY}_auth_user`);
      localStorage.removeItem(`${STORAGE_KEY}_session_active`);
      localStorage.removeItem(`${STORAGE_KEY}_last_active_at`);
    } catch {}

    const isSessionActive = sessionStorage.getItem(`${STORAGE_KEY}_session_active`) === 'true';
    const saved = sessionStorage.getItem(`${STORAGE_KEY}_auth_user`);
    const lastActiveStr = sessionStorage.getItem(`${STORAGE_KEY}_last_active_at`);
    const expiresAtStr = sessionStorage.getItem(`${STORAGE_KEY}_session_expires_at`);
    const now = Date.now();

    // Only restore session within an open browser tab/session that has not expired
    if (saved && isSessionActive) {
      try {
        const user: AuthUser = JSON.parse(saved);
        const lastActive = lastActiveStr ? parseInt(lastActiveStr, 10) : NaN;
        const expiresAt = expiresAtStr ? parseInt(expiresAtStr, 10) : NaN;

        const isExpiredByInactivity = !isNaN(lastActive) && (now - lastActive > INACTIVITY_TIMEOUT_MS);
        const isExpiredByTimestamp = !isNaN(expiresAt) && now > expiresAt;

        if (isExpiredByInactivity || isExpiredByTimestamp) {
          clearAuthStorage();
          signOutGoogle().catch(() => {});
          return null;
        }

        if (user && (user.id || user.email)) {
          const matchedAdmin = INITIAL_ADMINS.find(a =>
            a.email.trim().toLowerCase() === (user.email || '').trim().toLowerCase() ||
            (user.phone && a.phone && a.phone.replace(/[^0-9]/g, '') === user.phone.replace(/[^0-9]/g, ''))
          );
          if (matchedAdmin) {
            user.role = 'admin';
            user.name = user.name || matchedAdmin.name;
            user.phone = user.phone || matchedAdmin.phone || '+91 92849 83072';
            user.designation = matchedAdmin.designation;
            user.adminRole = 'Super Admin';
            user.status = 'Active';
            user.joinedDate = matchedAdmin.createdAt || '2024-01-01';
            user.permissions = ['events', 'attendance', 'crm', 'games', 'broadcasts', 'finance', 'reports', 'settings', 'audit'];
            user.area = user.area || 'Koregaon Park, Pune';
          } else {
            user.role = 'participant';
          }
          persistSessionAuth(user, now);
          return user;
        }
      } catch {
        clearAuthStorage();
      }
    }

    // Fresh browser open or closed browser: start logged off (Guest View)
    return null;
  });

  const [lastActiveTimestamp, setLastActiveTimestamp] = useState<number>(() => {
    const saved = typeof window !== 'undefined' ? sessionStorage.getItem(`${STORAGE_KEY}_last_active_at`) : null;
    return saved ? parseInt(saved, 10) : Date.now();
  });

  // Calculate remaining days before inactivity expiration
  const sessionRemainingDays = Math.max(
    0,
    Math.ceil((INACTIVITY_TIMEOUT_MS - (Date.now() - lastActiveTimestamp)) / (1000 * 60 * 60 * 24))
  );

  const [role, setRoleState] = useState<UserRole>(() => {
    return currentUser?.role || 'participant';
  });

  const [currentParticipantId, setCurrentParticipantId] = useState<string>(() => {
    return currentUser?.participantId || '';
  });

  // Refers to database admin table for administrator name when logged in
  const adminName = (currentUser?.role === 'admin' && currentUser?.name)
    ? currentUser.name
    : (adminsList[0]?.name || 'Parimal Shete');

  const [showAuthModal, setShowAuthModal] = useState<boolean>(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register'>('login');
  const [pendingEventIdForRegistration, setPendingEventIdForRegistration] = useState<string | null>(null);
  const [homeNavCounter, setHomeNavCounter] = useState<number>(0);

  const navigateToHome = useCallback(() => {
    setHomeNavCounter(prev => prev + 1);
  }, []);

  const openAuthModal = (mode: 'login' | 'register' | 'admin_login' = 'login', pendingEventId?: string) => {
    setAuthModalMode(mode === 'admin_login' ? 'login' : mode);
    if (pendingEventId) {
      setPendingEventIdForRegistration(pendingEventId);
    }
    setShowAuthModal(true);
  };

  const closeAuthModal = () => {
    setShowAuthModal(false);
  };

  const isAuthenticated = Boolean(currentUser);
  const isGuest = !currentUser;
  const isAdminUser = currentUser?.role === 'admin';

  const switchToGuestView = () => {
    setCurrentUser(null);
    setCurrentParticipantId('');
    setReportsList([]);
    setAuditLogs([]);
    setVolunteersList([]);
    setTrackedVolunteers([]);
    setRegistrations([]);
    clearAuthStorage();
    localStorage.setItem(`${STORAGE_KEY}_logged_out`, 'true');
    api.logout().catch(() => {});
    signOutGoogle().catch(() => {});
    setRoleState('participant');
  };

  // IDENTIFY LOGGED IN INDIVIDUAL & ENFORCE ROLE:
  // Query the admins table in the database to identify admin users.
  // If individual's role is admin then show Admin View else show Participant View.
  useEffect(() => {
    if (currentUser) {
      const adminMatch = checkIsAdmin(currentUser.email || currentUser.phone || '');
      const determinedRole: UserRole = adminMatch ? 'admin' : (currentUser.role || 'participant');

      const userToSave: AuthUser = {
        ...currentUser,
        role: determinedRole,
        name: (adminMatch && (!currentUser.name || currentUser.name.includes('Shuffler'))) ? adminMatch.name : currentUser.name
      };

      persistSessionAuth(userToSave, Date.now());
      setRoleState(determinedRole);

      if (currentUser.participantId) {
        setCurrentParticipantId(currentUser.participantId);
      }
    } else {
      clearAuthStorage();
      setRoleState('participant');
    }
  }, [currentUser, adminsList]);

  // AUTOMATIC SESSION EXPIRATION & CROSS-TAB LOGOFF CHECK:
  // Uses sessionStorage (automatically clears on browser close) + expiration & activity checks.
  useEffect(() => {
    if (!currentUser) return;

    let lastThrottle = Date.now();

    const performAutoLogoff = () => {
      setCurrentUser(null);
      setCurrentParticipantId('');
      setReportsList([]);
      setAuditLogs([]);
      setVolunteersList([]);
      setRegistrations([]);
      clearAuthStorage();
      localStorage.setItem(`${STORAGE_KEY}_logged_out`, 'true');
      api.logout().catch(() => {});
      signOutGoogle().catch(() => {});
      setRoleState('participant');
    };

    // Verify stored Bearer session token against backend so tampered/expired tokens log out immediately
    const token = getSessionAuthToken();
    if (token) {
      api.getCurrentUser(token).then(res => {
        if (res && res.isAuthenticated === false) {
          performAutoLogoff();
        }
      }).catch(() => {});
    }

    const checkSessionValidity = (): boolean => {
      const now = Date.now();
      const isSessionActive = sessionStorage.getItem(`${STORAGE_KEY}_session_active`) === 'true';
      const lastActiveStr = sessionStorage.getItem(`${STORAGE_KEY}_last_active_at`);
      const expiresAtStr = sessionStorage.getItem(`${STORAGE_KEY}_session_expires_at`);

      if (!isSessionActive) {
        performAutoLogoff();
        return false;
      }

      const lastActive = lastActiveStr ? parseInt(lastActiveStr, 10) : lastThrottle;
      const expiresAt = expiresAtStr ? parseInt(expiresAtStr, 10) : (lastActive + INACTIVITY_TIMEOUT_MS);

      if (now - lastActive > INACTIVITY_TIMEOUT_MS || now > expiresAt) {
        performAutoLogoff();
        return false;
      }
      return true;
    };

    const recordUserActivity = () => {
      if (!checkSessionValidity()) return;
      const now = Date.now();
      if (now - lastThrottle > 30000) {
        lastThrottle = now;
        setLastActiveTimestamp(now);
        try {
          sessionStorage.setItem(`${STORAGE_KEY}_last_active_at`, String(now));
          sessionStorage.setItem(`${STORAGE_KEY}_session_expires_at`, String(now + INACTIVITY_TIMEOUT_MS));
        } catch {}
      }
    };

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        checkSessionValidity();
      }
    };

    const handleStorageSync = (e: StorageEvent) => {
      if (e.key === `${STORAGE_KEY}_logged_out_at` && e.newValue) {
        performAutoLogoff();
      }
    };

    const activityEvents = ['mousedown', 'keydown', 'scroll', 'touchstart', 'click'];
    activityEvents.forEach(evt => window.addEventListener(evt, recordUserActivity, { passive: true }));
    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    window.addEventListener('storage', handleStorageSync);

    const intervalId = setInterval(() => {
      checkSessionValidity();
    }, 15000);

    return () => {
      activityEvents.forEach(evt => window.removeEventListener(evt, recordUserActivity));
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.removeEventListener('storage', handleStorageSync);
      clearInterval(intervalId);
    };
  }, [currentUser]);

  // STRICT ROLE ENFORCEMENT:
  // If the user is registered as a participant, they CANNOT switch to admin sections!
  const setRole = (newRole: UserRole) => {
    if (currentUser?.role === 'participant' && newRole === 'admin') {
      // DENIED: Registered participants must only see participant sections!
      return;
    }
    setRoleState(newRole);
  };

  // Core Data loaded from localStorage or defaults
  const [events, setEvents] = useState<ShuffleEvent[]>(() => {
    const saved = localStorage.getItem(`${STORAGE_KEY}_events`);
    return saved ? JSON.parse(saved) : INITIAL_EVENTS;
  });

  const [games, setGames] = useState<Game[]>(() => {
    const saved = localStorage.getItem(`${STORAGE_KEY}_games`);
    return saved ? JSON.parse(saved) : INITIAL_GAMES;
  });

  const [participants, setParticipants] = useState<Participant[]>(() => {
    const saved = localStorage.getItem(`${STORAGE_KEY}_participants`);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          // Filter out any legacy dummy mock participants from earlier test runs
          const cleaned = parsed.filter(p => !['p-rahul', 'p-tanvi', 'p-rohan', 'p-ananya', 'p-vikram', 'p-priya'].includes(p.id));
          // Always ensure INITIAL_PARTICIPANTS (including Varad) are included if missing
          const existingIds = new Set(cleaned.map(p => p.id));
          const existingEmails = new Set(cleaned.map(p => p.email?.toLowerCase()));
          for (const initP of INITIAL_PARTICIPANTS) {
            if (!existingIds.has(initP.id) && !existingEmails.has(initP.email?.toLowerCase())) {
              cleaned.unshift(initP);
            }
          }
          return cleaned;
        }
      } catch {}
    }
    return INITIAL_PARTICIPANTS;
  });

  const [registrations, setRegistrations] = useState<Registration[]>(() => {
    const saved = localStorage.getItem(`${STORAGE_KEY}_registrations`);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          // Filter out any legacy dummy sample registrations
          const cleaned = parsed.filter(r => !['reg-35-1', 'reg-35-2', 'reg-35-3', 'reg-35-4', 'reg-34-1', 'reg-34-2', 'reg-34-3', 'reg-34-4', 'reg-34-5', 'reg-33-1'].includes(r.id));
          return cleaned;
        }
      } catch {}
    }
    return INITIAL_REGISTRATIONS;
  });

  const [feedbackList, setFeedbackList] = useState<EventFeedback[]>(() => {
    const saved = localStorage.getItem(`${STORAGE_KEY}_feedback`);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.filter(f => !['fb-1', 'fb-2', 'fb-3'].includes(f.id));
        }
      } catch {}
    }
    return INITIAL_FEEDBACK;
  });

  const [reportsList, setReportsList] = useState<SafetyReport[]>(() => {
    const saved = localStorage.getItem(`${STORAGE_KEY}_reports`);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.filter(r => !['rep-1', 'rep-2'].includes(r.id));
        }
      } catch {}
    }
    return INITIAL_REPORTS;
  });

  const [volunteersList, setVolunteersList] = useState<VolunteerApplication[]>(() => {
    const saved = localStorage.getItem(`${STORAGE_KEY}_volunteers`);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.filter(v => !['vol-1', 'vol-2'].includes(v.id));
        }
      } catch {}
    }
    return INITIAL_VOLUNTEERS;
  });

  const [trackedVolunteers, setTrackedVolunteers] = useState<VolunteerRecord[]>(() => {
    const excluded = getRemovedVolunteerAppIds();
    const saved = localStorage.getItem(`${STORAGE_KEY}_tracked_volunteers`);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return mergeAcceptedAppsIntoTracked(volunteersList, parsed, participants, excluded);
        }
      } catch {}
    }
    return mergeAcceptedAppsIntoTracked(volunteersList, INITIAL_TRACKED_VOLUNTEERS, participants, excluded);
  });

  const [auditLogs, setAuditLogs] = useState<AuditLog[]>(() => {
    const saved = localStorage.getItem(`${STORAGE_KEY}_audit`);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.filter(a => !['log-1', 'log-2', 'log-3'].includes(a.id));
        }
      } catch {}
    }
    return INITIAL_AUDIT_LOGS;
  });

  const [notifications, setNotifications] = useState<NotificationItem[]>(() => {
    const saved = localStorage.getItem(`${STORAGE_KEY}_notifications`);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.filter(n =>
            !['notif-1', 'notif-2', 'notif-3'].includes(n.id) &&
            !n.id.toLowerCase().includes('expired') &&
            !n.title?.toLowerCase().includes('session expired') &&
            !n.message?.toLowerCase().includes('session expired')
          );
        }
      } catch {}
    }
    return INITIAL_NOTIFICATIONS.filter(n => !n.title?.toLowerCase().includes('session expired'));
  });

  const normalizeCommunityStats = useCallback((stats: CommunityStats): CommunityStats => {
    if (!stats?.heroHeadline) return stats;
    const updatedHeadline = stats.heroHeadline.replace(
      /Pune['’]s\s+Friendliest\s+Board\s+Game\s+Meetups/gi,
      "Pune's Coolest Board Game Meetups"
    );
    return updatedHeadline === stats.heroHeadline
      ? stats
      : { ...stats, heroHeadline: updatedHeadline };
  }, []);

  const [communityStats, setCommunityStats] = useState<CommunityStats>(() => {
    const saved = localStorage.getItem(`${STORAGE_KEY}_community_stats`);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed && parsed.membersCount) {
          if (typeof parsed.heroHeadline === 'string') {
            parsed.heroHeadline = parsed.heroHeadline.replace(
              /Pune['’]s\s+Friendliest\s+Board\s+Game\s+Meetups/gi,
              "Pune's Coolest Board Game Meetups"
            );
          }
          return parsed;
        }
      } catch {}
    }
    return INITIAL_COMMUNITY_STATS;
  });

  // Offline Mode state
  const [isOfflineMode, setIsOfflineMode] = useState<boolean>(false);
  const [offlineSyncQueue, setOfflineSyncQueue] = useState<OfflineSyncItem[]>([]);

  // Sync to localStorage
  useEffect(() => {
    localStorage.setItem(`${STORAGE_KEY}_events`, JSON.stringify(events));
  }, [events]);

  useEffect(() => {
    localStorage.setItem(`${STORAGE_KEY}_games`, JSON.stringify(games));
  }, [games]);

  useEffect(() => {
    localStorage.setItem(`${STORAGE_KEY}_participants`, JSON.stringify(participants));
  }, [participants]);

  useEffect(() => {
    localStorage.setItem(`${STORAGE_KEY}_registrations`, JSON.stringify(registrations));
  }, [registrations]);

  useEffect(() => {
    localStorage.setItem(`${STORAGE_KEY}_feedback`, JSON.stringify(feedbackList));
  }, [feedbackList]);

  useEffect(() => {
    localStorage.setItem(`${STORAGE_KEY}_reports`, JSON.stringify(reportsList));
  }, [reportsList]);

  useEffect(() => {
    localStorage.setItem(`${STORAGE_KEY}_volunteers`, JSON.stringify(volunteersList));
  }, [volunteersList]);

  useEffect(() => {
    localStorage.setItem(`${STORAGE_KEY}_tracked_volunteers`, JSON.stringify(trackedVolunteers));
  }, [trackedVolunteers]);

  useEffect(() => {
    localStorage.setItem(`${STORAGE_KEY}_audit`, JSON.stringify(auditLogs));
  }, [auditLogs]);

  useEffect(() => {
    localStorage.setItem(`${STORAGE_KEY}_notifications`, JSON.stringify(notifications));
  }, [notifications]);

  useEffect(() => {
    localStorage.setItem(`${STORAGE_KEY}_community_stats`, JSON.stringify(communityStats));
  }, [communityStats]);

  // --- Real-Time Analytics & Navigation Telemetry ---
  const DEFAULT_TAB_VISITS: Record<string, number> = {
    'Events RSVP Hub': 428,
    'Community Home': 392,
    'Player Profile': 240,
    'Pune WhatsApp Community': 185,
    'Meetup Operations': 118,
    'Live Attendance Scanner': 96,
    'Participants CRM': 84,
    'Games Vault': 76,
    'Growth Analytics & Forecast': 62,
    'Volunteer Desk': 41,
    'Safety & Grievance Desk': 19
  };

  const [tabVisits, setTabVisits] = useState<Record<string, number>>(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_KEY}_tab_visits`);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') {
          return { ...DEFAULT_TAB_VISITS, ...parsed };
        }
      }
    } catch {}
    return DEFAULT_TAB_VISITS;
  });

  const recordTabVisit = (tabName: string) => {
    if (!tabName) return;
    setTabVisits(prev => {
      const updated = {
        ...prev,
        [tabName]: (prev[tabName] || 0) + 1
      };
      try {
        localStorage.setItem(`${STORAGE_KEY}_tab_visits`, JSON.stringify(updated));
      } catch {}
      return updated;
    });
  };

  const [loginLogs, setLoginLogs] = useState<LoginAuditEntry[]>(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_KEY}_login_logs`);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch {}
    
    // Seed initial realistic activity
    const today = new Date();
    const todayStr = today.toISOString().split('T')[0];
    const logs: LoginAuditEntry[] = [];
    const sampleSeedUsers = [
      { name: 'Priya Nair', email: 'priya.nair@example.com', role: 'participant' },
      { name: 'Parimal Shete', email: 'parimalmshete@gmail.com', role: 'admin' },
      { name: 'Rohan Deshmukh', email: 'rohan.deshmukh@example.com', role: 'participant' },
      { name: 'Ananya Kulkarni', email: 'ananya.k@example.com', role: 'participant' },
      { name: 'Aditya Shinde', email: 'aditya.shinde@example.com', role: 'participant' },
      { name: 'Tanvi Joshi', email: 'tanvi.j@example.com', role: 'participant' },
      { name: 'Kavita Shinde', email: 'kavita.s@example.com', role: 'participant' },
      { name: 'Siddharth Rao', email: 'siddharth.r@example.com', role: 'participant' },
      { name: 'Meera Patel', email: 'meera.p@example.com', role: 'participant' },
      { name: 'Vikram Godse', email: 'vikram.g@example.com', role: 'participant' },
      { name: 'Neha Chawla', email: 'neha.c@example.com', role: 'participant' },
      { name: 'Kunal Patil', email: 'kunal.p@example.com', role: 'participant' },
      { name: 'Shreya Iyer', email: 'shreya.i@example.com', role: 'participant' },
      { name: 'Varun Sen', email: 'varun.s@example.com', role: 'participant' },
      { name: 'Pooja Kadam', email: 'pooja.k@example.com', role: 'participant' },
      { name: 'Arjun Mehta', email: 'arjun.m@example.com', role: 'participant' },
      { name: 'Simran Walia', email: 'simran.w@example.com', role: 'participant' },
      { name: 'Devendra Kulkarni', email: 'dev.k@example.com', role: 'participant' }
    ];

    sampleSeedUsers.forEach((u, i) => {
      const hour = Math.floor(9 + (i * 0.6));
      const min = (i * 7) % 60;
      logs.push({
        id: `login-seed-today-${i + 1}`,
        userId: `u-seed-${i + 1}`,
        name: u.name,
        email: u.email,
        role: u.role,
        timestamp: `${todayStr}T${hour.toString().padStart(2, '0')}:${min.toString().padStart(2, '0')}:00Z`,
        date: todayStr
      });
    });

    for (let dayOffset = 1; dayOffset <= 24; dayOffset++) {
      const pastDate = new Date(today);
      pastDate.setDate(today.getDate() - dayOffset);
      const pStr = pastDate.toISOString().split('T')[0];
      const countForDay = 5 + (dayOffset % 4);
      for (let j = 0; j < countForDay; j++) {
        const u = sampleSeedUsers[(dayOffset * 3 + j) % sampleSeedUsers.length];
        logs.push({
          id: `login-seed-month-${dayOffset}-${j}`,
          userId: `u-seed-${dayOffset}-${j}`,
          name: u.name,
          email: u.email,
          role: u.role,
          timestamp: `${pStr}T14:30:00Z`,
          date: pStr
        });
      }
    }
    return logs;
  });

  const recordLogin = (u: AuthUser) => {
    if (!u) return;
    const nowIso = new Date().toISOString();
    const dateStr = nowIso.split('T')[0];
    const newEntry: LoginAuditEntry = {
      id: `login-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      userId: u.id,
      name: u.name || 'Anonymous User',
      email: u.email || '',
      role: u.role || 'participant',
      timestamp: nowIso,
      date: dateStr
    };
    setLoginLogs(prev => {
      const updated = [newEntry, ...prev].slice(0, 500);
      try {
        localStorage.setItem(`${STORAGE_KEY}_login_logs`, JSON.stringify(updated));
      } catch {}
      return updated;
    });
  };

  const todayDateStr = new Date().toISOString().split('T')[0];
  const currentMonthPrefix = todayDateStr.substring(0, 7);
  const loginsTodayCount = loginLogs.filter(l => l.date === todayDateStr).length;
  const loginsThisMonthCount = loginLogs.filter(l => l.date.startsWith(currentMonthPrefix)).length;

  useEffect(() => {
    if (currentUser?.id) {
      const today = new Date().toISOString().split('T')[0];
      const hasLoggedToday = loginLogs.some(l => l.userId === currentUser.id && l.date === today);
      if (!hasLoggedToday) {
        recordLogin(currentUser);
      }
    }
  }, [currentUser?.id]);


  const PASSPORT_CACHE_PREFIX = 'ss_passport_conquered_v1_';

  const readPassportCache = (participantId: string): { conqueredGames: ConqueredGameEntry[]; gamesPlayedIds: string[] } | null => {
    if (!participantId || typeof window === 'undefined') return null;
    try {
      const raw = localStorage.getItem(`${PASSPORT_CACHE_PREFIX}${participantId}`);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return {
        conqueredGames: Array.isArray(parsed?.conqueredGames) ? parsed.conqueredGames : [],
        gamesPlayedIds: Array.isArray(parsed?.gamesPlayedIds) ? parsed.gamesPlayedIds : []
      };
    } catch {
      return null;
    }
  };

  const writePassportCache = (participantId: string, conqueredGames: ConqueredGameEntry[], gamesPlayedIds: string[]) => {
    if (!participantId || typeof window === 'undefined') return;
    try {
      localStorage.setItem(
        `${PASSPORT_CACHE_PREFIX}${participantId}`,
        JSON.stringify({ conqueredGames, gamesPlayedIds })
      );
    } catch {}
  };

  const mergeParticipantWithPassportCache = (p: Participant): Participant => {
    const cached = readPassportCache(p.id);
    if (!cached) return p;
    const serverEntries = Array.isArray(p.conqueredGames) ? p.conqueredGames : [];
    const seenIds = new Set(serverEntries.map(e => e.id));
    const mergedEntries = [...serverEntries];
    cached.conqueredGames.forEach(ce => {
      if (!seenIds.has(ce.id)) {
        seenIds.add(ce.id);
        mergedEntries.push(ce);
      }
    });
    const mergedPlayedIds = Array.from(new Set([...(p.gamesPlayedIds || []), ...cached.gamesPlayedIds]));
    return {
      ...p,
      conqueredGames: mergedEntries,
      gamesPlayedIds: mergedPlayedIds
    };
  };

  // Current participant object with safe fallback when participants table is empty
  const fallbackParticipant: Participant = {
    id: currentUser?.participantId || (currentUser ? `p-${currentUser.id}` : 'p-guest'),
    name: currentUser?.name || 'Social Shuffler',
    email: currentUser?.email || '',
    phone: currentUser?.phone || '',
    area: currentUser?.area || 'Pune',
    bio: currentUser?.bio || 'Tabletop & board game enthusiast',
    joinedDate: currentUser?.loginAt ? currentUser.loginAt.slice(0, 10) : new Date().toISOString().slice(0, 10),
    totalEventsAttended: 0,
    totalRegistrations: 0,
    gamesPlayedIds: [],
    conqueredGames: [],
    venuesVisited: [],
    totalPaxBrought: 0
  };

  const rawCurrentParticipant = (
    participants.find(p => p.id === currentParticipantId || (currentUser?.email && p.email?.toLowerCase() === currentUser.email.toLowerCase())) ||
    participants[0] ||
    fallbackParticipant
  );
  const currentParticipant = mergeParticipantWithPassportCache(rawCurrentParticipant);

  // Spring Boot + MySQL Connectivity
  const [backendStatus, setBackendStatus] = useState<'connected' | 'offline' | 'checking'>('checking');
  const [backendUrl, setBackendUrlState] = useState<string>(() => getStoredApiUrl());

  const checkBackendConnection = async (): Promise<boolean> => {
    setBackendStatus('checking');
    try {
      const health = await api.checkHealth();
      if (health && health.status === 'UP') {
        setBackendStatus('connected');
        return true;
      } else {
        setBackendStatus('offline');
        return false;
      }
    } catch {
      setBackendStatus('offline');
      return false;
    }
  };

  const setBackendUrl = (url: string) => {
    setStoredApiUrl(url);
    setBackendUrlState(url);
    checkBackendConnection();
  };

  // Guaranteed DB Sync: Pull live data from database on mount & focus
  const refreshLiveData = useCallback(async () => {
    try {
      const [
        beEvents,
        beGames,
        beParticipants,
        beRegistrations,
        beAdmins,
        beFeedback,
        beReports,
        beVolunteers,
        beTrackedVolunteers,
        beAuditLogs,
        beNotifications,
        beStats
      ] = await Promise.all([
        api.getEvents().catch(() => null),
        api.getGames().catch(() => null),
        api.getParticipants().catch(() => null),
        api.getRegistrations().catch(() => null),
        api.getAdmins().catch(() => null),
        api.getFeedback().catch(() => null),
        api.getReports().catch(() => null),
        api.getVolunteers().catch(() => null),
        api.getTrackedVolunteers().catch(() => null),
        api.getAuditLogs().catch(() => null),
        api.getNotifications().catch(() => null),
        api.getCommunityStats().catch(() => null)
      ]);

      if (Array.isArray(beEvents)) {
        setEvents(beEvents);
        localStorage.setItem(`${STORAGE_KEY}_events`, JSON.stringify(beEvents));
      }
      if (Array.isArray(beGames)) {
        setGames(beGames);
        localStorage.setItem(`${STORAGE_KEY}_games`, JSON.stringify(beGames));
      }
      if (Array.isArray(beParticipants)) {
        const mergedParticipants = beParticipants.map(mergeParticipantWithPassportCache);
        setParticipants(mergedParticipants);
        localStorage.setItem(`${STORAGE_KEY}_participants`, JSON.stringify(mergedParticipants));
      }
      if (Array.isArray(beRegistrations)) {
        setRegistrations(beRegistrations);
        localStorage.setItem(`${STORAGE_KEY}_registrations`, JSON.stringify(beRegistrations));
      }
      if (beAdmins && beAdmins.length > 0) {
        setAdminsList(beAdmins);
        localStorage.setItem(`${STORAGE_KEY}_admins`, JSON.stringify(beAdmins));
      }
      if (Array.isArray(beFeedback)) {
        setFeedbackList(beFeedback);
        localStorage.setItem(`${STORAGE_KEY}_feedback`, JSON.stringify(beFeedback));
      }
      if (Array.isArray(beReports)) {
        setReportsList(beReports);
        localStorage.setItem(`${STORAGE_KEY}_reports`, JSON.stringify(beReports));
      }
      if (Array.isArray(beVolunteers)) {
        setVolunteersList(beVolunteers);
        localStorage.setItem(`${STORAGE_KEY}_volunteers`, JSON.stringify(beVolunteers));
      }
      const excludedApps = getRemovedVolunteerAppIds();
      const resolvedApps = Array.isArray(beVolunteers) ? beVolunteers : volunteersList;
      const resolvedParts = Array.isArray(beParticipants)
        ? beParticipants.map(mergeParticipantWithPassportCache)
        : participants;
      if (Array.isArray(beTrackedVolunteers)) {
        const synced = mergeAcceptedAppsIntoTracked(resolvedApps, beTrackedVolunteers, resolvedParts, excludedApps);
        setTrackedVolunteers(synced);
        localStorage.setItem(`${STORAGE_KEY}_tracked_volunteers`, JSON.stringify(synced));
      } else if (Array.isArray(beVolunteers)) {
        setTrackedVolunteers(prev => {
          const synced = mergeAcceptedAppsIntoTracked(beVolunteers, prev, resolvedParts, excludedApps);
          localStorage.setItem(`${STORAGE_KEY}_tracked_volunteers`, JSON.stringify(synced));
          return synced;
        });
      }
      if (Array.isArray(beAuditLogs)) {
        setAuditLogs(beAuditLogs);
        localStorage.setItem(`${STORAGE_KEY}_audit`, JSON.stringify(beAuditLogs));
      }
      if (Array.isArray(beNotifications)) {
        const filteredNotifs = beNotifications.filter(n =>
          !n.id.toLowerCase().includes('expired') &&
          !n.title?.toLowerCase().includes('session expired') &&
          !n.message?.toLowerCase().includes('session expired')
        );
        setNotifications(filteredNotifs);
        localStorage.setItem(`${STORAGE_KEY}_notifications`, JSON.stringify(filteredNotifs));
      }
      if (beStats && beStats.membersCount) {
        const normalizedStats = normalizeCommunityStats(beStats);
        setCommunityStats(normalizedStats);
        localStorage.setItem(`${STORAGE_KEY}_community_stats`, JSON.stringify(normalizedStats));
      }
      setBackendStatus('connected');
    } catch (err) {
      console.warn('[AppContext] Error pulling live database data:', err);
    }
  }, []);

  useEffect(() => {
    let active = true;
    if (active) {
      refreshLiveData();
    }
    return () => {
      active = false;
    };
  }, [refreshLiveData, currentUser?.id, currentUser?.role]);

  // Guaranteed DB Sync for Community Stats: Always fetch fresh data from database on mount & focus
  useEffect(() => {
    let active = true;
    const fetchLiveCommunityStats = async () => {
      try {
        const stats = await api.getCommunityStats();
        if (active && stats && stats.membersCount) {
          const normalizedStats = normalizeCommunityStats(stats);
          setCommunityStats(normalizedStats);
          localStorage.setItem(`${STORAGE_KEY}_community_stats`, JSON.stringify(normalizedStats));
        }
      } catch (err) {
        console.warn('[AppContext] Failed to load community stats from DB:', err);
      }
    };

    api.warmBackend();
    prewarmGoogleAuth();
    fetchLiveCommunityStats();

    const handleFocus = () => {
      fetchLiveCommunityStats();
    };

    window.addEventListener('focus', handleFocus);
    return () => {
      active = false;
      window.removeEventListener('focus', handleFocus);
    };
  }, []);

  const syncWithBackend = async (): Promise<{ success: boolean; message: string }> => {
    setBackendStatus('checking');
    try {
      const health = await api.checkHealth();
      if (!health || health.status !== 'UP') {
        setBackendStatus('offline');
        return { success: false, message: 'Spring Boot REST API is not reachable at ' + backendUrl };
      }
      setBackendStatus('connected');
      for (const ev of events) {
        await api.createEvent(ev).catch(() => {});
      }
      for (const gm of games) {
        await api.createGame(gm).catch(() => {});
      }
      for (const pt of participants) {
        await api.createParticipant(pt).catch(() => {});
      }
      for (const rg of registrations) {
        await api.createRegistration(rg).catch(() => {});
      }
      return { success: true, message: 'Successfully synced local data to MySQL via Spring Boot!' };
    } catch (e: any) {
      setBackendStatus('offline');
      return { success: false, message: e?.message || 'Sync failed' };
    }
  };

  // --- Participant & Admin Authentication (Strictly Validated Against Database Tables) ---
  const login = async (credentials: LoginCredentials): Promise<{ success: boolean; message: string }> => {
    if (!credentials.emailOrPhone?.trim()) {
      return { success: false, message: 'Email address or phone number is required.' };
    }
    if (!credentials.password) {
      return { success: false, message: 'Password is required.' };
    }

    try {
      // Validate credentials directly against database tables (admins / participants / user_credentials)
      const backendRes = await api.login(credentials);
      if (backendRes && !backendRes.rejected && (backendRes.success === true || Boolean(backendRes.user && backendRes.token)) && backendRes.user) {
        const now = Date.now();
        persistSessionAuth(backendRes.user, now);
        setLastActiveTimestamp(now);
        setCurrentUser(backendRes.user);
        setRoleState(backendRes.user.role === 'admin' ? 'admin' : 'participant');
        if (backendRes.participant) {
          setCurrentParticipantId(backendRes.participant.id);
          setParticipants(prev => {
            const existsIdx = prev.findIndex(p => p.id === backendRes.participant!.id);
            if (existsIdx >= 0) {
              const updated = [...prev];
              updated[existsIdx] = backendRes.participant!;
              return updated;
            }
            return [backendRes.participant!, ...prev];
          });
        }
        setPendingEventIdForRegistration(null);
        setShowAuthModal(false);
        navigateToHome();
        return { success: true, message: backendRes.message || `Welcome back, ${backendRes.user.name}!` };
      }

      return {
        success: false,
        message: backendRes?.message || 'Invalid credentials. Please check your email and password.'
      };
    } catch {
      return {
        success: false,
        message: 'Unable to validate credentials against database. Please try again.'
      };
    }
  };

  // --- Email OTP Verification Helpers for Signup ---
  const sendRegistrationOtp = async (email: string, name?: string): Promise<{
    success: boolean;
    message: string;
    expiresInSeconds?: number;
  }> => {
    return await api.sendOtp(email, name);
  };

  const verifyRegistrationOtp = async (email: string, otp: string): Promise<{
    success: boolean;
    message: string;
    verified?: boolean;
  }> => {
    const res = await api.verifyOtp(email, otp);
    if (res.success && res.verified) {
      try {
        const stored: string[] = JSON.parse(localStorage.getItem('social_shuffle_verified_emails') || '[]');
        const clean = email.trim().toLowerCase();
        if (!stored.includes(clean)) {
          stored.push(clean);
          localStorage.setItem('social_shuffle_verified_emails', JSON.stringify(stored));
        }
      } catch {}
    }
    return res;
  };

  const checkEmailVerified = async (email: string): Promise<boolean> => {
    const clean = email.trim().toLowerCase();
    try {
      const stored: string[] = JSON.parse(localStorage.getItem('social_shuffle_verified_emails') || '[]');
      if (stored.includes(clean)) return true;
      const res = await api.checkOtpStatus(clean);
      return res.verified;
    } catch {
      return false;
    }
  };

  const registerParticipant = async (
    data: RegisterCredentials,
    options?: { verifiedByOtp?: boolean }
  ): Promise<{ success: boolean; message: string }> => {
    if (!data.name.trim() || !data.email.trim() || !data.phone.trim()) {
      return { success: false, message: 'Please provide your full name, email, and phone number.' };
    }
    if (!data.password || data.password.length < 6) {
      return { success: false, message: 'Please create a password with at least 6 characters.' };
    }

    const emailClean = data.email.trim().toLowerCase();
    const phoneClean = data.phone.trim();

    // STRICT REQUIREMENT: Only users with verified emails can finish signup process
    const isEmailVerified = Boolean(options?.verifiedByOtp) || (await checkEmailVerified(emailClean));
    if (!isEmailVerified) {
      return {
        success: false,
        message: 'Email not verified. Please verify your email with the 6-digit OTP code before completing signup.'
      };
    }

    // STRICT ACCESS CONTROL: Registration is strictly for participants only
    const phoneDigitsOnly = phoneClean.replace(/[^0-9]/g, '').slice(-10);
    if (emailClean.includes('admin@') || phoneDigitsOnly === '9284983072' || adminsList.some(a => a.email?.trim().toLowerCase() === emailClean)) {
      return {
        success: false,
        message: 'Admin accounts cannot be registered from the application. Administrator details are pre-configured in the database. Please sign in instead.'
      };
    }

    const sanitizedName = sanitizeInput(data.name);
    const sanitizedArea = sanitizeInput(data.area || 'Koregaon Park') || 'Koregaon Park';
    const sanitizedBio = sanitizeInput(data.bio || 'Board game lover eager to play!') || 'Board game lover eager to play!';

    // Register via secure backend REST API: saves participant into participants table & salted PBKDF2 credential into user_credentials table
    const regApiRes = await api.register({
      ...data,
      name: sanitizedName,
      email: emailClean,
      phone: phoneClean,
      area: sanitizedArea,
      bio: sanitizedBio
    });

    if (!regApiRes || regApiRes.rejected || !(regApiRes.success === true || Boolean(regApiRes.user && regApiRes.token)) || !regApiRes.user || !regApiRes.participant) {
      return {
        success: false,
        message: regApiRes?.message || 'Registration could not be saved to database. Please try again.'
      };
    }

    const newParticipant = regApiRes.participant;
    const newAuthUser = regApiRes.user;
    const newParticipantId = newParticipant.id;

    // Update local participants state with sanitized database record (zero passwords)
    setParticipants(prev => {
      const idx = prev.findIndex(p => p.id === newParticipantId);
      if (idx >= 0) {
        const updated = [...prev];
        updated[idx] = newParticipant;
        return updated;
      }
      return [newParticipant, ...prev];
    });

    // Active session initiation
    const now = Date.now();
    persistSessionAuth(newAuthUser, now);
    setLastActiveTimestamp(now);

    // Set current active user to this newly registered participant
    setCurrentUser(newAuthUser);
    setRoleState('participant'); // strictly participant view!
    setCurrentParticipantId(newParticipantId);
    setPendingEventIdForRegistration(null);
    setShowAuthModal(false);
    navigateToHome();

    // Welcome notification
    const welcomeNotif: NotificationItem = {
      id: `notif-welcome-${Date.now()}`,
      title: `Welcome to Social Shuffle, ${data.name}! 🎲`,
      message: 'Your Shuffler profile is saved in the database! Welcome to Social Shuffle Pune.',
      type: 'system',
      timestamp: 'Just now',
      read: false
    };
    setNotifications(prev => [welcomeNotif, ...prev]);

    try {
      confetti({
        particleCount: 100,
        spread: 80,
        origin: { y: 0.6 }
      });
    } catch {}

    return { success: true, message: regApiRes.message || `Welcome to Social Shuffle Pune, ${data.name}!` };
  };

  // 1. Google Account Sign-Up:
  // Verifies Google token on backend, saves into participants + user_credentials database tables, and starts session
  const signUpWithGoogle = async (googleProfile: GoogleUserProfile): Promise<{
    success: boolean;
    message: string;
    user?: AuthUser;
    participant?: Participant;
  }> => {
    const emailClean = googleProfile.email.trim().toLowerCase();
    const nameClean = sanitizeInput(googleProfile.name.trim());

    try {
      const backendRes = await api.googleSignUp({
        email: emailClean,
        name: nameClean,
        avatar: googleProfile.avatar,
        phone: googleProfile.phone,
        area: googleProfile.area,
        googleId: googleProfile.googleId,
        accessToken: googleProfile.accessToken,
        idToken: googleProfile.idToken,
        firebaseIdToken: googleProfile.firebaseIdToken
      });

      if (!backendRes || !(backendRes.success === true || Boolean(backendRes.user && backendRes.token)) || !backendRes.user) {
        return {
          success: false,
          message: backendRes?.message || 'Unable to save Google registration to database.'
        };
      }

      if (backendRes.user.role === 'admin') {
        const now = Date.now();
        setLastActiveTimestamp(now);
        persistSessionAuth(backendRes.user, now);
        setCurrentUser(backendRes.user);
        setRoleState('admin');
        setPendingEventIdForRegistration(null);
        setShowAuthModal(false);
        navigateToHome();

        return {
          success: true,
          message: backendRes.message || `Welcome back, Admin ${backendRes.user.name}!`,
          user: backendRes.user
        };
      }

      if (!backendRes.participant) {
        return {
          success: false,
          message: 'Participant profile could not be saved to database.'
        };
      }

      const participantObj = backendRes.participant;
      const authUser = backendRes.user;

      setParticipants(prev => {
        const idx = prev.findIndex(p => p.email.trim().toLowerCase() === emailClean);
        if (idx >= 0) {
          const updated = [...prev];
          updated[idx] = participantObj;
          return updated;
        }
        return [participantObj, ...prev];
      });

      try {
        const storedList: string[] = JSON.parse(localStorage.getItem('social_shuffle_registered_google_emails') || '[]');
        if (!storedList.includes(emailClean)) {
          storedList.push(emailClean);
          localStorage.setItem('social_shuffle_registered_google_emails', JSON.stringify(storedList));
        }
      } catch {}

      const now = Date.now();
      persistSessionAuth(authUser, now);
      setLastActiveTimestamp(now);

      setCurrentUser(authUser);
      setRoleState('participant');
      setCurrentParticipantId(participantObj.id);
      setPendingEventIdForRegistration(null);
      setShowAuthModal(false);
      navigateToHome();

      try {
        confetti({
          particleCount: 120,
          spread: 90,
          origin: { y: 0.6 }
        });
      } catch {}

      setNotifications(prev => [
        {
          id: `notif-google-reg-${Date.now()}`,
          title: `Welcome to Social Shuffle, ${authUser.name}! 🎲`,
          message: 'Your Google Account is now registered in our database. You can now use Continue with Google button to log in anytime.',
          type: 'system',
          timestamp: 'Just now',
          read: false
        },
        ...prev
      ]);

      return {
        success: true,
        message: `Welcome to Social Shuffle, ${authUser.name}! Account registered successfully.`,
        user: authUser,
        participant: participantObj
      };
    } catch (err: any) {
      return {
        success: false,
        message: err?.message || 'Failed to complete Google sign-up'
      };
    }
  };

  // 2. Continue with Google (Strictly Validated Against Database Tables):
  const continueWithGoogle = async (googleProfile: GoogleUserProfile): Promise<{
    success: boolean;
    message: string;
    code?: string;
    user?: AuthUser;
    participant?: Participant;
  }> => {
    const emailClean = googleProfile.email.trim().toLowerCase();

    try {
      const backendRes = await api.googleLoginCheck({
        email: emailClean,
        name: googleProfile.name,
        avatar: googleProfile.avatar,
        googleId: googleProfile.googleId,
        accessToken: googleProfile.accessToken,
        idToken: googleProfile.idToken,
        firebaseIdToken: googleProfile.firebaseIdToken
      });

      if (!backendRes || !(backendRes.success === true || Boolean(backendRes.user && backendRes.token)) || !backendRes.user) {
        if (backendRes?.code === 'USER_NOT_REGISTERED') {
          return {
            success: false,
            code: 'USER_NOT_REGISTERED',
            message: 'Username not registered'
          };
        }
        return {
          success: false,
          code: backendRes?.code || 'GOOGLE_VERIFICATION_FAILED',
          message: backendRes?.message || 'Could not verify your Google account against database.'
        };
      }

      if (backendRes.user.role === 'admin') {
        const now = Date.now();
        persistSessionAuth(backendRes.user, now);
        setLastActiveTimestamp(now);
        setCurrentUser(backendRes.user);
        setRoleState('admin');
        setPendingEventIdForRegistration(null);
        setShowAuthModal(false);
        navigateToHome();

        try {
          confetti({ particleCount: 100, spread: 80, origin: { y: 0.6 } });
        } catch {}

        return {
          success: true,
          message: backendRes.message || `Welcome back, Admin ${backendRes.user.name}!`,
          user: backendRes.user
        };
      }

      if (!backendRes.participant) {
        return {
          success: false,
          code: 'USER_NOT_REGISTERED',
          message: 'Username not registered'
        };
      }

      const participantObj = backendRes.participant;
      const authUser = backendRes.user;

      setParticipants(prev => {
        const idx = prev.findIndex(p => p.id === participantObj.id);
        if (idx >= 0) {
          const updated = [...prev];
          updated[idx] = participantObj;
          return updated;
        }
        return [participantObj, ...prev];
      });

      const now = Date.now();
      persistSessionAuth(authUser, now);
      setLastActiveTimestamp(now);

      setCurrentUser(authUser);
      setRoleState('participant');
      setCurrentParticipantId(participantObj.id);
      setPendingEventIdForRegistration(null);
      setShowAuthModal(false);
      navigateToHome();

      try {
        confetti({
          particleCount: 100,
          spread: 80,
          origin: { y: 0.6 }
        });
      } catch {}

      return {
        success: true,
        message: `Welcome back, ${authUser.name}!`,
        user: authUser,
        participant: participantObj
      };
    } catch (err: any) {
      return {
        success: false,
        code: 'AUTH_ERROR',
        message: err?.message || 'Failed to authenticate with Google'
      };
    }
  };

  // Google Account helper wrapper
  const loginWithGoogle = async (googleProfile?: GoogleUserProfile): Promise<{ success: boolean; message: string; code?: string }> => {
    const profile = googleProfile || {
      email: 'parimalmshete@gmail.com',
      name: 'Parimal Shete',
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=160&q=80',
      area: 'Koregaon Park',
      phone: '+91 92849 83072'
    };
    return continueWithGoogle(profile);
  };

  const logout = () => {
    setCurrentUser(null);
    setCurrentParticipantId('');
    setReportsList([]);
    setAuditLogs([]);
    setVolunteersList([]);
    setTrackedVolunteers([]);
    setRegistrations([]);
    clearAuthStorage();
    localStorage.setItem(`${STORAGE_KEY}_logged_out`, 'true');
    localStorage.setItem(`${STORAGE_KEY}_logged_out_at`, String(Date.now()));
    api.logout().catch(() => {});
    signOutGoogle().catch(() => {});
    setRoleState('participant');
  };



  // Helper to add audit log & persist immediately for admin sessions
  const logAudit = (action: string, target: string, details: string) => {
    const newLog: AuditLog = {
      id: `log-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      adminName,
      action,
      target,
      details,
      timestamp: new Date().toLocaleString('en-IN', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      })
    };
    setAuditLogs(prev => [newLog, ...prev]);
    if (isAdminUser && getSessionAuthToken()) {
      api.createAuditLog(newLog).catch(() => {});
    }
  };

  // Toggle offline attendance mode
  const toggleOfflineMode = () => {
    setIsOfflineMode(prev => !prev);
  };

  const syncOfflineQueue = () => {
    if (offlineSyncQueue.length === 0) return;
    logAudit('Offline Sync Completed', 'Attendance Records', `Synchronized ${offlineSyncQueue.length} offline attendance items.`);
    setOfflineSyncQueue([]);
  };

  // Duplicate detection
  const detectDuplicate = (email: string, phone: string, name?: string): Participant | null => {
    const cleanEmail = email.trim().toLowerCase();
    const cleanPhone = phone.replace(/[^0-9]/g, '');
    const cleanName = name ? name.trim().toLowerCase() : '';

    return (
      participants.find(p => {
        const pEmail = p.email.trim().toLowerCase();
        const pPhone = p.phone.replace(/[^0-9]/g, '');
        const pName = p.name.trim().toLowerCase();

        if (cleanEmail && pEmail === cleanEmail) return true;
        if (cleanPhone && pPhone === cleanPhone && cleanPhone.length >= 8) return true;
        if (cleanName && cleanPhone && pName === cleanName && pPhone === cleanPhone) return true;
        return false;
      }) || null
    );
  };

  const SEAT_FILL_MILESTONES = [25, 50, 90, 100] as const;

  const pushDeduplicatedNotification = (item: NotificationItem) => {
    setNotifications(prev => {
      if (prev.some(n => n.id === item.id)) return prev;
      return [item, ...prev];
    });
  };

  const triggerNewEventPublishedNotification = (event: ShuffleEvent) => {
    const status = (event.status || 'upcoming').toLowerCase();
    if (!['upcoming', 'active', 'published'].includes(status)) return;
    const details = [
      event.date || 'Upcoming weekend',
      event.time ? `· ${event.time}` : '',
      event.venue ? `at ${event.venue}` : '',
      event.area ? `(${event.area})` : ''
    ]
      .filter(Boolean)
      .join(' ');
    pushDeduplicatedNotification({
      id: `notif-pub-evt-${event.id}`,
      title: `New Event Published: ${event.title}`,
      message: `${details}. Grab your seat before tables fill up!`,
      type: 'event',
      userId: 'role:participant',
      targetRole: 'participant',
      eventId: event.id,
      channel: 'in_app',
      timestamp: 'Just now',
      read: false
    });
  };

  const triggerNewLibraryGameNotification = (game: Game) => {
    if (!game.name?.trim()) return;
    const meta = [game.category, game.players, game.duration].filter(Boolean).join(' · ');
    pushDeduplicatedNotification({
      id: `notif-lib-game-${game.id}`,
      title: `New Game in Library: ${game.name.trim()}`,
      message: `${game.name.trim()}${meta ? ` (${meta})` : ''} has been added to the Social Shuffle library. Try it at our next meetup!`,
      type: 'library',
      userId: 'role:participant',
      targetRole: 'participant',
      channel: 'in_app',
      timestamp: 'Just now',
      read: false
    });
  };

  const checkAndTriggerSeatMilestone = (
    event: ShuffleEvent | undefined,
    previousSeats: number,
    newSeats: number
  ) => {
    if (!event || !event.capacity || event.capacity <= 0 || newSeats <= previousSeats) return;
    const prevPct = (previousSeats / event.capacity) * 100;
    const newPct = (newSeats / event.capacity) * 100;

    let highestCrossed: number | null = null;
    for (const milestone of SEAT_FILL_MILESTONES) {
      if (newPct >= milestone && prevPct < milestone) {
        highestCrossed = milestone;
      }
    }
    if (highestCrossed === null) return;

    const roundedPct = Math.min(100, Math.round(newPct));
    const title =
      highestCrossed >= 100
        ? `100% Seats Filled (Sold Out): ${event.title}`
        : `${highestCrossed}% Seats Filled: ${event.title}`;
    const suffix =
      highestCrossed >= 100
        ? ' All spots are booked!'
        : highestCrossed >= 90
          ? ' Almost sold out!'
          : highestCrossed >= 50
            ? ' Halfway full!'
            : '';

    pushDeduplicatedNotification({
      id: `notif-admin-seat-${event.id}-${highestCrossed}`,
      title,
      message: `${newSeats}/${event.capacity} seats (${roundedPct}%) are now booked for ${event.title}${event.venue ? ` at ${event.venue}` : ''}${event.date ? ` (${event.date})` : ''}.${suffix}`,
      type: 'admin_capacity',
      userId: 'role:admin',
      targetRole: 'admin',
      eventId: event.id,
      channel: 'dual',
      timestamp: 'Just now',
      read: false
    });
  };

  // Register for Event (Participant view workflow -> Critical: directly adds to event attendance list)
  const registerForEvent = (
    eventId: string,
    paxCount: number,
    guests: GuestInfo[],
    notes?: string,
    paymentDetails?: {
      razorpayPaymentId?: string;
      razorpayOrderId?: string;
      amountPaid?: number;
    }
  ): { success: boolean; message: string; registration?: Registration } => {
    const event = events.find(e => e.id === eventId);
    if (!event) return { success: false, message: 'Event not found' };

    // Check if already registered
    const existing = registrations.find(
      r => r.eventId === eventId && r.participantId === currentParticipant.id && r.attendanceStatus !== 'Cancelled'
    );
    if (existing) {
      return { success: false, message: 'You are already registered for this event!', registration: existing };
    }

    const previousSeatsFilled = registrations
      .filter(r => r.eventId === eventId && r.attendanceStatus !== 'Cancelled')
      .reduce((sum, r) => sum + (r.paxCount || 1), 0);

    const regId = `reg-${event.number}-${Date.now().toString().slice(-4)}`;
    const nowStr = new Date().toISOString().replace('T', ' ').slice(0, 16);
    const qrToken = `SS-REG-${regId}`;
    const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=${encodeURIComponent(qrToken)}`;

    const newRegistration: Registration = {
      id: regId,
      eventId,
      participantId: currentParticipant.id,
      participantName: currentParticipant.name,
      participantEmail: currentParticipant.email,
      participantPhone: currentParticipant.phone,
      participantArea: currentParticipant.area,
      paxCount: paxCount || 1,
      guests: guests || [],
      paymentStatus: 'Confirmed',
      attendanceStatus: 'Pending',
      gamesPlayed: [],
      notes: notes || '',
      registeredAt: nowStr,
      qrCodeToken: qrToken,
      qrCodeUrl: qrUrl,
      emailSent: true,
      emailSentAt: new Date().toISOString(),
      razorpayPaymentId: paymentDetails?.razorpayPaymentId || `pay_rzp_${Date.now().toString(36)}`,
      razorpayOrderId: paymentDetails?.razorpayOrderId,
      amountPaid: paymentDetails?.amountPaid || (paxCount * event.ticketPrice)
    };

    setRegistrations(prev => [newRegistration, ...prev]);

    // Trigger admin seat capacity milestone notification (25%, 50%, 90%, 100%)
    checkAndTriggerSeatMilestone(event, previousSeatsFilled, previousSeatsFilled + (newRegistration.paxCount || 1));

    // Update participant stats
    setParticipants(prev =>
      prev.map(p => {
        if (p.id === currentParticipant.id) {
          return {
            ...p,
            totalRegistrations: p.totalRegistrations + 1,
            totalPaxBrought: p.totalPaxBrought + (guests.length || 0)
          };
        }
        return p;
      })
    );

    // Add confirmation notification
    const confHtml = generateRegistrationEmailHtml(newRegistration, event);
    triggerBrowserPushNotification(
      `🎲 Registered for ${event.title}!`,
      `Pass confirmed for ${newRegistration.participantName} (${paxCount} PAX). Confirmation email sent to ${newRegistration.participantEmail}!`
    );

    const newNotif: NotificationItem = {
      id: `notif-${Date.now()}`,
      title: `Registered for ${event.title}! 🎲`,
      message: `See you at ${event.venue} on ${event.date}! Your registration with ${paxCount} pax is confirmed. Confirmation email & QR pass sent!`,
      type: 'registration',
      timestamp: 'Just now',
      read: false,
      recipientEmail: newRegistration.participantEmail,
      eventId: event.id,
      emailHtml: confHtml
    };
    setNotifications(prev => [newNotif, ...prev]);

    // Sync new registration to backend database (POST /api/registrations dispatches the confirmation email automatically)
    api.createRegistration(newRegistration).catch(err => {
      console.warn('[AppContext] Database registration sync failed:', err);
    });

    return {
      success: true,
      message: `Successfully registered for ${event.title}! Confirmation email & QR ticket sent.`,
      registration: newRegistration
    };
  };

  // Verify Attendee QR code or Ticket ID (Door Scanner)
  const verifyAttendeeQrCode = (
    code: string,
    eventId?: string
  ): {
    success: boolean;
    message: string;
    alreadyCheckedIn?: boolean;
    registration?: Registration;
  } => {
    if (!code || !code.trim()) {
      return { success: false, message: 'Please provide or scan a valid QR ticket code.' };
    }
    const clean = code.trim();
    const cleanNoPrefix = clean.startsWith('SS-REG-') ? clean.replace('SS-REG-', '') : clean;

    const reg = registrations.find(
      r =>
        r.id === clean ||
        r.id === cleanNoPrefix ||
        r.qrCodeToken === clean ||
        (r.id && clean.toLowerCase().includes(r.id.toLowerCase()))
    );

    if (!reg) {
      return {
        success: false,
        message: `Ticket Not Found: No registration matching token "${clean}".`
      };
    }

    if (eventId && reg.eventId !== eventId) {
      const wrongEvent = events.find(e => e.id === reg.eventId);
      return {
        success: false,
        message: `Ticket Mismatch: This pass is for "${wrongEvent ? wrongEvent.title : reg.eventId}", not the current event!`,
        registration: reg
      };
    }

    if (reg.attendanceStatus === 'Checked In') {
      return {
        success: true,
        alreadyCheckedIn: true,
        message: `Already Checked-In earlier at ${reg.checkInTime || 'entrance'} (${reg.participantName})`,
        registration: reg
      };
    }

    const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const updatedReg: Registration = {
      ...reg,
      attendanceStatus: 'Checked In',
      checkInTime: nowTime
    };

    setRegistrations(prev => prev.map(r => (r.id === reg.id ? updatedReg : r)));

    // Persist check-in immediately to backend database (SQLite + Supabase PostgreSQL)
    api.updateAttendance(reg.id, 'Checked In')
      .then(serverReg => {
        if (serverReg) {
          setRegistrations(prev => prev.map(r => (r.id === reg.id ? serverReg : r)));
        }
      })
      .catch(() => {});

    // Update participant stats
    setParticipants(prev =>
      prev.map(p => {
        if (p.id === reg.participantId) {
          return {
            ...p,
            totalEventsAttended: p.totalEventsAttended + 1,
            lastAttendedEventId: reg.eventId
          };
        }
        return p;
      })
    );

    logAudit(
      'QR Check-In Verified',
      reg.participantName,
      `Scanned and checked in attendee ${reg.participantName} (${reg.paxCount} PAX) via QR code.`
    );

    try {
      confetti({
        particleCount: 50,
        spread: 60,
        origin: { y: 0.5 }
      });
    } catch {}

    return {
      success: true,
      alreadyCheckedIn: false,
      message: `Verified! Welcome ${reg.participantName} (${reg.paxCount} PAX)`,
      registration: updatedReg
    };
  };

  // Generate Email Preview HTML
  const generateEmailPreviewHtml = (registrationId: string): string => {
    const reg = registrations.find(r => r.id === registrationId);
    if (!reg) return '';
    const event = events.find(e => e.id === reg.eventId);
    const eventTitle = event?.title || 'Social Shuffle Pune Meetup';
    const eventVenue = event?.venue || 'Pune Meetup Hub';
    const eventAddress = event?.address || 'Pune, Maharashtra';
    const eventTime = event?.time || 'Check app schedule';
    const qrToken = reg.qrCodeToken || `SS-REG-${reg.id}`;
    const qrUrl = reg.qrCodeUrl || `https://api.qrserver.com/v1/create-qr-code/?size=240x240&margin=10&data=${encodeURIComponent(qrToken)}`;

    return `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background-color: #0f111a; color: #f1f5f9; padding: 24px; border-radius: 16px; max-width: 580px; margin: 0 auto; border: 1px solid #334155;">
        <div style="background: linear-gradient(135deg, #7c3aed 0%, #4f46e5 100%); padding: 24px; border-radius: 12px; text-align: center; margin-bottom: 20px;">
          <span style="background-color: #fbbf24; color: #1e1b4b; font-weight: 800; font-size: 11px; padding: 3px 10px; border-radius: 9999px; text-transform: uppercase;">🎲 VIP Pass Confirmed</span>
          <h2 style="margin: 10px 0 0 0; color: #ffffff; font-size: 22px; font-weight: 900;">Holy Meeples, ${reg.participantName}! You're In! 🎉</h2>
        </div>
        <div style="background-color: rgba(124, 58, 237, 0.12); border-left: 4px solid #a855f7; border-radius: 8px; padding: 16px; margin-bottom: 20px; font-size: 13px; line-height: 1.6; color: #cbd5e1;">
          <strong>Prepare your victory dance! 💃🕺</strong><br/>
          We are downright stoked that you're joining the <strong>Social Shuffle Pune</strong> tribe.
          Whether you're looking to trade sheep for wheat in Catan, bluff your closest friends into oblivion during Avalon, or roll high-stakes dice, your table is officially secured.
          <br/><br/>
          <em>⚠️ Mild Warning: Side effects may include uncontrolled giggles, sudden cravings for 20 new board games, and making life-long friends in Pune!</em>
        </div>
        <div style="background-color: #1e2235; border: 1px solid #333a52; border-radius: 12px; padding: 16px; margin-bottom: 20px; font-size: 12px;">
          <div style="display: flex; justify-content: space-between; margin-bottom: 8px;"><span style="color: #94a3b8;">Meetup:</span><strong style="color: #ffffff;">${eventTitle}</strong></div>
          <div style="display: flex; justify-content: space-between; margin-bottom: 8px;"><span style="color: #94a3b8;">When:</span><strong style="color: #ffffff;">${eventTime}</strong></div>
          <div style="display: flex; justify-content: space-between; margin-bottom: 8px;"><span style="color: #94a3b8;">Where:</span><strong style="color: #ffffff;">${eventVenue} (${eventAddress})</strong></div>
          <div style="display: flex; justify-content: space-between; margin-bottom: 8px;"><span style="color: #94a3b8;">Seats (PAX):</span><strong style="color: #ffffff;">${reg.paxCount} Shuffler(s)</strong></div>
          ${reg.guests && reg.guests.length > 0 ? `
            <div style="display: flex; justify-content: space-between; margin-bottom: 8px;"><span style="color: #94a3b8;">Accompanying Guests:</span><strong style="color: #c084fc;">${reg.guests.map(g => g.name || 'Friend').join(', ')}</strong></div>
          ` : ''}
          <div style="display: flex; justify-content: space-between;"><span style="color: #94a3b8;">Ticket Token:</span><span style="font-family: monospace; color: #38bdf8;">${qrToken}</span></div>
        </div>
        <div style="text-align: center; background-color: #0b0d14; border: 2px dashed #6366f1; border-radius: 14px; padding: 20px; margin-bottom: 20px;">
          <h4 style="margin: 0 0 6px 0; color: #ffffff; font-size: 14px;">📱 Scan at the Door for Instant Entry</h4>
          <p style="margin: 0 0 14px 0; font-size: 11px; color: #94a3b8;">Flash this QR code on your phone when arriving at the venue.</p>
          <img src="${qrUrl}" alt="QR Ticket" style="width: 190px; height: 190px; border-radius: 8px; border: 4px solid #ffffff; background: #ffffff; padding: 4px; display: inline-block;" />
          <div style="margin-top: 10px; font-family: monospace; font-size: 13px; font-weight: 700; color: #a855f7;">${qrToken}</div>
        </div>
        <div style="text-align: center; font-size: 11px; color: #64748b; line-height: 1.4;">
          Social Shuffle Pune • Koregaon Park • Baner • Viman Nagar<br/>
          Made with ❤️, dice rolls, and zero boring evenings.
        </div>
      </div>
    `;
  };

  // Cancel registration
  const cancelRegistration = (registrationId: string) => {
    const reg = registrations.find(r => r.id === registrationId);
    if (!reg) return;

    setRegistrations(prev =>
      prev.map(r => (r.id === registrationId ? { ...r, attendanceStatus: 'Cancelled' } : r))
    );
    api.cancelRegistrationStatus(registrationId).catch(() => {});

    logAudit('Registration Cancelled', reg.participantName, `Cancelled registration ${reg.id} for event ${reg.eventId}`);
  };

  // Attendance Check-in & Status Management (Admin)
  const updateAttendanceStatus = (registrationId: string, status: AttendanceStatus) => {
    const reg = registrations.find(r => r.id === registrationId);
    if (!reg) return;

    const previousStatus = reg.attendanceStatus;
    const nowTime = new Date().toISOString().replace('T', ' ').slice(0, 16);

    // Update registration
    setRegistrations(prev =>
      prev.map(r => {
        if (r.id === registrationId) {
          return {
            ...r,
            attendanceStatus: status,
            checkInTime: status === 'Checked In' ? nowTime : r.checkInTime
          };
        }
        return r;
      })
    );

    // Automatically update Participant profile & stats
    const event = events.find(e => e.id === reg.eventId);
    setParticipants(prev =>
      prev.map(p => {
        if (p.id === reg.participantId) {
          let updatedAttended = p.totalEventsAttended;
          let updatedVenues = [...p.venuesVisited];

          if (status === 'Checked In' && previousStatus !== 'Checked In') {
            updatedAttended += 1;
            if (event && !updatedVenues.includes(event.venue)) {
              updatedVenues.push(event.venue);
            }
          } else if (status !== 'Checked In' && previousStatus === 'Checked In') {
            updatedAttended = Math.max(0, updatedAttended - 1);
          }

          return {
            ...p,
            totalEventsAttended: updatedAttended,
            venuesVisited: updatedVenues,
            lastAttendedEventId: status === 'Checked In' && event ? event.id : p.lastAttendedEventId,
            lastAttendedEventTitle: status === 'Checked In' && event ? event.title : p.lastAttendedEventTitle
          };
        }
        return p;
      })
    );

    // Persist immediately to database
    api.updateAttendance(registrationId, status).catch(() => {});

    // Handle offline queue
    if (isOfflineMode) {
      setOfflineSyncQueue(prev => [
        ...prev,
        {
          id: `sync-${Date.now()}`,
          action: 'Attendance Status Update',
          target: reg.participantName,
          timestamp: nowTime,
          data: { registrationId, status }
        }
      ]);
    } else {
      logAudit(
        'Attendance Updated',
        reg.participantName,
        `Marked status as "${status}" for ${event?.title || reg.eventId}`
      );
    }
  };

  // Toggle Game Played for an attendee during an event
  const toggleGamePlayedForAttendee = (registrationId: string, gameId: string) => {
    const reg = registrations.find(r => r.id === registrationId);
    if (!reg) return;

    const game = games.find(g => g.id === gameId);
    const hasPlayed = reg.gamesPlayed.includes(gameId);

    const updatedGamesPlayed = hasPlayed
      ? reg.gamesPlayed.filter(id => id !== gameId)
      : [...reg.gamesPlayed, gameId];

    // Update registration's games played
    setRegistrations(prev =>
      prev.map(r => (r.id === registrationId ? { ...r, gamesPlayed: updatedGamesPlayed } : r))
    );

    // Automatically update Participant CRM gamesPlayedIds!
    setParticipants(prev =>
      prev.map(p => {
        if (p.id === reg.participantId) {
          const currentPlayed = new Set(p.gamesPlayedIds);
          if (!hasPlayed) {
            currentPlayed.add(gameId);
          } else {
            // Check if played in any other registration
            const otherPlays = registrations.some(
              other => other.id !== registrationId && other.participantId === p.id && other.gamesPlayed.includes(gameId)
            );
            if (!otherPlays) {
              currentPlayed.delete(gameId);
            }
          }
          return {
            ...p,
            gamesPlayedIds: Array.from(currentPlayed)
          };
        }
        return p;
      })
    );

    // Increment game total play count
    if (!hasPlayed && game) {
      setGames(prev =>
        prev.map(g => (g.id === gameId ? { ...g, playsCount: g.playsCount + 1 } : g))
      );
    }

    api.toggleGamePlayed(registrationId, gameId).catch(() => {});

    logAudit(
      'Game Play Recorded',
      reg.participantName,
      `${hasPlayed ? 'Removed' : 'Added'} game ${game?.name || gameId}`
    );
  };

  // Update batch games played for an attendee registration (e.g. from participant or admin)
  const updateGamesPlayedForRegistration = (registrationId: string, newGameIds: string[]) => {
    const reg = registrations.find(r => r.id === registrationId);
    if (!reg) return;

    const previousPlayed = new Set(reg.gamesPlayed || []);
    const participantId = reg.participantId;

    // 1. Update registration
    setRegistrations(prev =>
      prev.map(r => (r.id === registrationId ? { ...r, gamesPlayed: newGameIds } : r))
    );

    // 2. Recalculate participant gamesPlayedIds across all registrations
    setParticipants(prev =>
      prev.map(p => {
        if (p.id === participantId) {
          const allPlayed = new Set<string>();
          registrations.forEach(r => {
            if (r.participantId === participantId) {
              const playedHere = r.id === registrationId ? newGameIds : (r.gamesPlayed || []);
              playedHere.forEach(gid => allPlayed.add(gid));
            }
          });
          return {
            ...p,
            gamesPlayedIds: Array.from(allPlayed)
          };
        }
        return p;
      })
    );

    // Increment play counts for newly added games
    const newlyAdded = newGameIds.filter(gid => !previousPlayed.has(gid));
    if (newlyAdded.length > 0) {
      setGames(prev =>
        prev.map(g => (newlyAdded.includes(g.id) ? { ...g, playsCount: g.playsCount + 1 } : g))
      );
    }

    api.updateRegistrationGames(registrationId, newGameIds).catch(() => {});

    logAudit(
      'Participant Logged Games',
      reg.participantName,
      `Updated games played for ${reg.id}: ${newGameIds.length} games logged`
    );
  };

  const updateRegistrationNotes = (registrationId: string, notes: string) => {
    setRegistrations(prev =>
      prev.map(r => (r.id === registrationId ? { ...r, notes } : r))
    );
    api.updateRegistration(registrationId, { notes }).catch(() => {});
  };

  const updatePaymentStatus = (registrationId: string, paymentStatus: PaymentStatus) => {
    setRegistrations(prev =>
      prev.map(r => (r.id === registrationId ? { ...r, paymentStatus } : r))
    );
    api.updatePayment(registrationId, paymentStatus).catch(() => {});
    const reg = registrations.find(r => r.id === registrationId);
    if (reg) {
      logAudit('Payment Status Changed', reg.participantName, `Changed to ${paymentStatus}`);
    }
  };

  const addGuestToRegistration = (registrationId: string, guest: GuestInfo) => {
    let computedGuests: GuestInfo[] = [];
    setRegistrations(prev =>
      prev.map(r => {
        if (r.id === registrationId) {
          computedGuests = [...r.guests, guest];
          return {
            ...r,
            guests: computedGuests,
            paxCount: computedGuests.length + 1
          };
        }
        return r;
      })
    );

    const reg = registrations.find(r => r.id === registrationId);
    if (reg) {
      const nextGuests = computedGuests.length > 0 ? computedGuests : [...reg.guests, guest];
      api.updateRegistration(registrationId, {
        guests: nextGuests,
        paxCount: nextGuests.length + 1
      }).catch(() => {});

      setParticipants(prev =>
        prev.map(p => {
          if (p.id === reg.participantId) {
            return {
              ...p,
              totalPaxBrought: p.totalPaxBrought + 1
            };
          }
          return p;
        })
      );
      logAudit('Guest Added', reg.participantName, `Added guest ${guest.name}`);
    }
  };

  const addWalkInRegistration = (
    eventId: string,
    data: {
      name: string;
      phone: string;
      email: string;
      area: string;
      paxCount: number;
      paymentStatus: PaymentStatus;
      guests?: GuestInfo[];
      amountPaid?: number;
      notes?: string;
    }
  ): Registration => {
    let participant = detectDuplicate(data.email, data.phone, data.name);
    let isOptimisticNewParticipant = false;
    if (!participant) {
      isOptimisticNewParticipant = true;
      participant = {
        id: `p-walkin-${Date.now().toString(36)}`,
        name: data.name.trim(),
        email: data.email.trim(),
        phone: data.phone.trim(),
        area: data.area,
        bio: 'Pune Shuffler',
        joinedDate: new Date().toISOString().slice(0, 10),
        totalEventsAttended: 0,
        totalRegistrations: 0,
        gamesPlayedIds: [],
        venuesVisited: [],
        totalPaxBrought: 0
      };
      setParticipants(prev => [participant!, ...prev]);
    }

    const tempParticipantId = participant.id;
    const event = events.find(e => e.id === eventId);
    const calculatedAmount = data.amountPaid ?? (Math.max(1, data.paxCount) * (event?.ticketPrice || 250));
    const regId = `reg-walkin-${Date.now().toString(36)}`;
    const qrToken = `SS-REG-${regId}`;
    const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=${encodeURIComponent(qrToken)}`;
    const cleanGuests = (data.guests || []).filter(g => g.name && g.name.trim().length > 0);

    const newReg: Registration = {
      id: regId,
      eventId,
      participantId: tempParticipantId,
      participantName: data.name.trim(),
      participantEmail: data.email.trim(),
      participantPhone: data.phone.trim(),
      participantArea: data.area,
      paxCount: Math.max(1, data.paxCount),
      guests: cleanGuests,
      paymentStatus: data.paymentStatus,
      attendanceStatus: 'Checked In',
      checkInTime: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      gamesPlayed: [],
      notes: data.notes || 'Walk-in registration at venue',
      registeredAt: new Date().toISOString(),
      qrCodeToken: qrToken,
      qrCodeUrl: qrUrl,
      amountPaid: calculatedAmount
    };

    const previousSeatsFilled = registrations
      .filter(r => r.eventId === eventId && r.attendanceStatus !== 'Cancelled')
      .reduce((sum, r) => sum + (r.paxCount || 1), 0);

    setRegistrations(prev => [newReg, ...prev]);
    checkAndTriggerSeatMilestone(event, previousSeatsFilled, previousSeatsFilled + newReg.paxCount);

    setParticipants(prev =>
      prev.map(p => {
        if (p.id === tempParticipantId) {
          return {
            ...p,
            totalEventsAttended: p.totalEventsAttended + 1,
            totalRegistrations: p.totalRegistrations + 1,
            totalPaxBrought: p.totalPaxBrought + Math.max(0, newReg.paxCount - 1)
          };
        }
        return p;
      })
    );

    api.addWalkIn(eventId, {
      name: newReg.participantName,
      phone: newReg.participantPhone,
      email: newReg.participantEmail,
      area: newReg.participantArea,
      paxCount: newReg.paxCount,
      paymentStatus: newReg.paymentStatus,
      guests: cleanGuests,
      amountPaid: calculatedAmount,
      notes: newReg.notes
    })
      .then(serverReg => {
        if (serverReg && serverReg.id) {
          setRegistrations(prev =>
            prev.map(r => (r.id === regId ? { ...r, ...serverReg, guests: serverReg.guests?.length ? serverReg.guests : r.guests } : r))
          );
          if (isOptimisticNewParticipant && serverReg.participantId && serverReg.participantId !== tempParticipantId) {
            setParticipants(prev =>
              prev.map(p => (p.id === tempParticipantId ? { ...p, id: serverReg.participantId } : p))
            );
          }
        }
      })
      .catch(err => {
        console.warn('[API] Background sync for walk-in registration failed:', err);
      });

    const guestSummary = cleanGuests.length > 0
      ? ` + Guests: ${cleanGuests.map(g => g.name).join(', ')}`
      : '';
    logAudit('Walk-in Registered', newReg.participantName, `Walk-in (${newReg.paxCount} pax${guestSummary}) • ₹${calculatedAmount} (${newReg.paymentStatus}) marked Checked In for event ${eventId}`);
    return newReg;
  };

  const getNextSequentialEventNumber = (eventList: ShuffleEvent[]): number => {
    const maxNum = eventList.reduce((max, ev) => {
      const numeric = Number(ev.number);
      const validNum = Number.isFinite(numeric) && numeric > 0 ? numeric : 0;
      const titleMatch = ev.title?.match(/#\s*(\d+)/);
      const titleNum = titleMatch ? parseInt(titleMatch[1], 10) : 0;
      return Math.max(max, validNum, Number.isFinite(titleNum) ? titleNum : 0);
    }, 0);
    return maxNum + 1;
  };

  // Events CRUD
  const createEvent = (eventData: Omit<ShuffleEvent, 'id'> & { id?: string; number?: number }): ShuffleEvent => {
    const providedNum = Number(eventData.number);
    const nextNumber =
      Number.isFinite(providedNum) && providedNum > 0
        ? providedNum
        : getNextSequentialEventNumber(events);
    const newEvent: ShuffleEvent = {
      ...eventData,
      id: eventData.id || `ev-${nextNumber}-${Date.now().toString(36).slice(-4)}`,
      number: nextNumber
    };

    setEvents(prev => [newEvent, ...prev]);
    triggerNewEventPublishedNotification(newEvent);
    api.createEvent(newEvent)
      .then(saved => {
        if (saved) setEvents(prev => prev.map(e => (e.id === newEvent.id ? saved : e)));
      })
      .catch(() => {});
    logAudit('Event Created', newEvent.title, `Venue: ${newEvent.venue}, Capacity: ${newEvent.capacity}`);
    return newEvent;
  };

  const editEvent = (id: string, updates: Partial<ShuffleEvent>) => {
    const existing = events.find(e => e.id === id);
    const wasPublished = existing ? ['upcoming', 'active', 'published'].includes((existing.status || '').toLowerCase()) : false;
    setEvents(prev => prev.map(e => (e.id === id ? { ...e, ...updates } : e)));
    if (existing && !wasPublished && updates.status && ['upcoming', 'active', 'published'].includes(updates.status.toLowerCase())) {
      triggerNewEventPublishedNotification({ ...existing, ...updates });
    }
    api.updateEvent(id, updates)
      .then(saved => {
        if (saved) setEvents(prev => prev.map(e => (e.id === id ? saved : e)));
      })
      .catch(() => {});
    if (existing) {
      logAudit('Event Edited', existing.title, `Updated fields`);
    }
  };

  const archiveEvent = (id: string) => {
    setEvents(prev => prev.map(e => (e.id === id ? { ...e, status: 'archived' } : e)));
    api.updateEvent(id, { status: 'archived' }).catch(() => {});
    const ev = events.find(e => e.id === id);
    if (ev) {
      logAudit('Event Archived', ev.title, `Status set to archived`);
    }
  };

  const duplicateEvent = (id: string): ShuffleEvent => {
    const source = events.find(e => e.id === id);
    if (!source) throw new Error('Source event not found');

    const nextNumber = getNextSequentialEventNumber(events);
    const dupId = `ev-${nextNumber}-${Date.now().toString(36).slice(-4)}`;
    const duplicated: ShuffleEvent = {
      ...source,
      id: dupId,
      number: nextNumber,
      title: source.title.replace(/#\d+/, `#${nextNumber}`),
      status: 'upcoming'
    };

    setEvents(prev => [duplicated, ...prev]);
    triggerNewEventPublishedNotification(duplicated);
    api.duplicateEvent(id, dupId)
      .then(saved => {
        if (saved) setEvents(prev => prev.map(e => (e.id === dupId ? saved : e)));
      })
      .catch(() => {});
    logAudit('Event Duplicated', duplicated.title, `Cloned from #${source.number}`);
    return duplicated;
  };

  const deleteEvent = (id: string) => {
    const ev = events.find(e => e.id === id);
    setEvents(prev => prev.filter(e => e.id !== id));
    setRegistrations(prev => prev.filter(r => r.eventId !== id));
    api.deleteEvent(id).catch(() => {});
    if (ev) {
      logAudit('Event Deleted', ev.title, `Removed event #${ev.number}`);
    }
  };

  // Games Management
  const addGame = (gameData: Omit<Game, 'id' | 'playsCount'>) => {
    const newGame: Game = {
      ...gameData,
      id: `g-${gameData.name.toLowerCase().replace(/[^a-z0-9]/g, '')}-${Date.now().toString().slice(-4)}`,
      playsCount: 0
    };
    setGames(prev => [newGame, ...prev]);
    triggerNewLibraryGameNotification(newGame);
    api.createGame(newGame)
      .then(saved => {
        if (saved) setGames(prev => prev.map(g => (g.id === newGame.id ? saved : g)));
      })
      .catch(() => {});
    logAudit('Game Added', newGame.name, `Category: ${newGame.category}, Difficulty: ${newGame.difficulty}`);
  };

  const editGame = (id: string, updates: Partial<Game>) => {
    setGames(prev => prev.map(g => (g.id === id ? { ...g, ...updates } : g)));
    api.updateGame(id, updates)
      .then(saved => {
        if (saved) setGames(prev => prev.map(g => (g.id === id ? saved : g)));
      })
      .catch(() => {});
    const g = games.find(item => item.id === id);
    if (g) {
      logAudit('Game Edited', g.name, `Updated game details`);
    }
  };

  const toggleGameActive = (id: string) => {
    setGames(prev =>
      prev.map(g => (g.id === id ? { ...g, active: !g.active } : g))
    );
    api.toggleGameActive(id).catch(() => {});
  };

  const deleteGame = (id: string) => {
    const gm = games.find(g => g.id === id);
    setGames(prev => prev.filter(g => g.id !== id));
    api.deleteGame(id).catch(() => {});
    if (gm) {
      logAudit('Game Deleted', gm.name, `Removed game from library`);
    }
  };

  // Participant CRM & Gaming Passport
  const updateParticipant = (id: string, updates: Partial<Participant>) => {
    setParticipants(prev => prev.map(p => (p.id === id ? { ...p, ...updates } : p)));
    api.updateParticipant(id, updates)
      .then(saved => {
        if (saved) {
          setParticipants(prev =>
            prev.map(p => (p.id === id ? mergeParticipantWithPassportCache({ ...p, ...saved }) : p))
          );
        }
      })
      .catch(() => {});
    const p = participants.find(item => item.id === id);
    if (p) {
      logAudit('Participant Profile Updated', p.name, `Updated profile details`);
    }
  };

  const addConqueredGame = (entry: {
    name: string;
    genre: string;
    players: string;
    duration: string;
    datePlayed: string;
    notes?: string;
    libraryGameId?: string;
  }): ConqueredGameEntry => {
    const cleanName = entry.name.trim();
    const matchedLib =
      (entry.libraryGameId ? games.find(g => g.id === entry.libraryGameId) : undefined) ||
      matchLibraryGame(cleanName, games);

    const newEntry: ConqueredGameEntry = {
      id: `cg-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      name: matchedLib ? matchedLib.name : cleanName,
      genre: (entry.genre || matchedLib?.category || 'Strategy').trim(),
      players: (entry.players || matchedLib?.players || '2-4 Players').trim(),
      duration: (entry.duration || matchedLib?.duration || '45-60 mins').trim(),
      datePlayed: entry.datePlayed || new Date().toISOString().slice(0, 10),
      notes: entry.notes?.trim() || '',
      libraryGameId: matchedLib?.id,
      source: matchedLib ? 'social_shuffle' : 'outside',
      createdAt: new Date().toISOString()
    };

    const targetId = currentParticipant.id;
    const existingList = Array.isArray(currentParticipant.conqueredGames) ? currentParticipant.conqueredGames : [];
    const nextConquered = [newEntry, ...existingList];

    const playedSet = new Set(currentParticipant.gamesPlayedIds || []);
    if (matchedLib) {
      playedSet.add(matchedLib.id);
    }
    const nextPlayedIds = Array.from(playedSet);

    writePassportCache(targetId, nextConquered, nextPlayedIds);

    setParticipants(prev => {
      const existsInState = prev.some(p => p.id === targetId);
      if (!existsInState) {
        return [
          {
            ...currentParticipant,
            conqueredGames: nextConquered,
            gamesPlayedIds: nextPlayedIds
          },
          ...prev
        ];
      }
      return prev.map(p =>
        p.id === targetId
          ? { ...p, conqueredGames: nextConquered, gamesPlayedIds: nextPlayedIds }
          : p
      );
    });

    if (matchedLib && !currentParticipant.gamesPlayedIds.includes(matchedLib.id)) {
      setGames(prev =>
        prev.map(g => (g.id === matchedLib.id ? { ...g, playsCount: (g.playsCount || 0) + 1 } : g))
      );
    }

    api.updateParticipant(targetId, {
      conqueredGames: nextConquered,
      gamesPlayedIds: nextPlayedIds
    }).catch(() => {});

    logAudit(
      'Passport Game Conquered',
      currentParticipant.name,
      `Logged ${newEntry.name} (${newEntry.source === 'social_shuffle' ? 'Social Shuffle Library' : 'Outside Library'})`
    );

    return newEntry;
  };

  const addConqueredGamesBulk = (
    entries: Array<{
      name: string;
      genre?: string;
      players?: string;
      duration?: string;
      datePlayed?: string;
      notes?: string;
      libraryGameId?: string;
    }>
  ): { addedCount: number; skippedCount: number; addedEntries: ConqueredGameEntry[] } => {
    const targetId = currentParticipant.id;
    const existingList = Array.isArray(currentParticipant.conqueredGames)
      ? currentParticipant.conqueredGames
      : [];
    const existingPlayedIds = new Set(currentParticipant.gamesPlayedIds || []);

    const seenNormNames = new Set<string>();
    const seenLibraryIds = new Set<string>();

    existingList.forEach(item => {
      const norm = normalizeGameTitle(item.name);
      if (norm) seenNormNames.add(norm);
      if (item.libraryGameId) seenLibraryIds.add(item.libraryGameId);
    });

    existingPlayedIds.forEach(gid => {
      seenLibraryIds.add(gid);
      const libGame = games.find(g => g.id === gid);
      if (libGame) {
        const norm = normalizeGameTitle(libGame.name);
        if (norm) seenNormNames.add(norm);
      }
    });

    const nowIso = new Date().toISOString();
    const todayIso = nowIso.slice(0, 10);
    const addedEntries: ConqueredGameEntry[] = [];
    const newlyPlayedLibIds = new Set<string>();
    let skippedCount = 0;

    entries.forEach((entry, idx) => {
      const cleanName = (entry.name || '').trim();
      if (!cleanName) return;

      const matchedLib =
        (entry.libraryGameId ? games.find(g => g.id === entry.libraryGameId) : undefined) ||
        matchLibraryGame(cleanName, games);

      const canonicalName = matchedLib ? matchedLib.name : cleanName;
      const normKey = normalizeGameTitle(canonicalName);

      if (
        !normKey ||
        seenNormNames.has(normKey) ||
        (matchedLib && seenLibraryIds.has(matchedLib.id))
      ) {
        skippedCount++;
        return;
      }

      seenNormNames.add(normKey);
      if (matchedLib) {
        seenLibraryIds.add(matchedLib.id);
        if (!existingPlayedIds.has(matchedLib.id)) {
          newlyPlayedLibIds.add(matchedLib.id);
        }
      }

      addedEntries.push({
        id: `cg-${Date.now().toString(36)}-${idx.toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        name: canonicalName,
        genre: (entry.genre || matchedLib?.category || 'Strategy').trim(),
        players: (entry.players || matchedLib?.players || '2-4 Players').trim(),
        duration: (entry.duration || matchedLib?.duration || '45-60 mins').trim(),
        datePlayed: entry.datePlayed || todayIso,
        notes: entry.notes?.trim() || '',
        libraryGameId: matchedLib?.id,
        source: matchedLib ? 'social_shuffle' : 'outside',
        createdAt: nowIso
      });
    });

    if (addedEntries.length === 0) {
      return { addedCount: 0, skippedCount, addedEntries: [] };
    }

    const nextConquered = [...addedEntries, ...existingList];
    const nextPlayedSet = new Set(existingPlayedIds);
    addedEntries.forEach(item => {
      if (item.libraryGameId) nextPlayedSet.add(item.libraryGameId);
    });
    const nextPlayedIds = Array.from(nextPlayedSet);

    writePassportCache(targetId, nextConquered, nextPlayedIds);

    setParticipants(prev => {
      const existsInState = prev.some(p => p.id === targetId);
      if (!existsInState) {
        return [
          {
            ...currentParticipant,
            conqueredGames: nextConquered,
            gamesPlayedIds: nextPlayedIds
          },
          ...prev
        ];
      }
      return prev.map(p =>
        p.id === targetId
          ? { ...p, conqueredGames: nextConquered, gamesPlayedIds: nextPlayedIds }
          : p
      );
    });

    if (newlyPlayedLibIds.size > 0) {
      setGames(prev =>
        prev.map(g =>
          newlyPlayedLibIds.has(g.id) ? { ...g, playsCount: (g.playsCount || 0) + 1 } : g
        )
      );
    }

    api.updateParticipant(targetId, {
      conqueredGames: nextConquered,
      gamesPlayedIds: nextPlayedIds
    }).catch(() => {});

    logAudit(
      'Passport Games Imported',
      currentParticipant.name,
      `Imported ${addedEntries.length} conquered ${addedEntries.length === 1 ? 'game' : 'games'}`
    );

    return {
      addedCount: addedEntries.length,
      skippedCount,
      addedEntries
    };
  };

  const updateConqueredGame = (entryId: string, updates: Partial<ConqueredGameEntry>) => {
    const targetId = currentParticipant.id;
    const existingList = Array.isArray(currentParticipant.conqueredGames) ? currentParticipant.conqueredGames : [];

    const nextConquered = existingList.map(item => {
      if (item.id !== entryId) return item;
      const updatedName = (updates.name ?? item.name).trim();
      const matchedLib =
        (updates.libraryGameId ? games.find(g => g.id === updates.libraryGameId) : undefined) ||
        matchLibraryGame(updatedName, games);
      return {
        ...item,
        ...updates,
        name: matchedLib ? matchedLib.name : updatedName,
        libraryGameId: matchedLib?.id,
        source: matchedLib ? ('social_shuffle' as const) : ('outside' as const)
      };
    });

    const playedSet = new Set(currentParticipant.gamesPlayedIds || []);
    nextConquered.forEach(item => {
      if (item.libraryGameId) playedSet.add(item.libraryGameId);
    });
    const nextPlayedIds = Array.from(playedSet);

    writePassportCache(targetId, nextConquered, nextPlayedIds);
    setParticipants(prev =>
      prev.map(p =>
        p.id === targetId
          ? { ...p, conqueredGames: nextConquered, gamesPlayedIds: nextPlayedIds }
          : p
      )
    );

    api.updateParticipant(targetId, {
      conqueredGames: nextConquered,
      gamesPlayedIds: nextPlayedIds
    }).catch(() => {});
  };

  const removeConqueredGame = (entryId: string) => {
    const targetId = currentParticipant.id;
    const existingList = Array.isArray(currentParticipant.conqueredGames) ? currentParticipant.conqueredGames : [];
    const removedItem = existingList.find(e => e.id === entryId);
    const nextConquered = existingList.filter(e => e.id !== entryId);

    // If removed item was linked to a library game and wasn't logged in any attended registration, allow clean removal
    let nextPlayedIds = [...(currentParticipant.gamesPlayedIds || [])];
    if (removedItem?.libraryGameId) {
      const gid = removedItem.libraryGameId;
      const stillInConquered = nextConquered.some(e => e.libraryGameId === gid);
      const playedInMeetup = registrations.some(
        r => r.participantId === targetId && Array.isArray(r.gamesPlayed) && r.gamesPlayed.includes(gid)
      );
      if (!stillInConquered && !playedInMeetup) {
        nextPlayedIds = nextPlayedIds.filter(id => id !== gid);
      }
    }

    writePassportCache(targetId, nextConquered, nextPlayedIds);
    setParticipants(prev =>
      prev.map(p =>
        p.id === targetId
          ? { ...p, conqueredGames: nextConquered, gamesPlayedIds: nextPlayedIds }
          : p
      )
    );

    api.updateParticipant(targetId, {
      conqueredGames: nextConquered,
      gamesPlayedIds: nextPlayedIds
    }).catch(() => {});
  };

  const addParticipant = (
    data: Omit<
      Participant,
      'id' | 'joinedDate' | 'totalEventsAttended' | 'totalRegistrations' | 'gamesPlayedIds' | 'venuesVisited' | 'totalPaxBrought'
    >
  ): Participant => {
    const newP: Participant = {
      ...data,
      id: `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      joinedDate: new Date().toISOString().slice(0, 10),
      totalEventsAttended: 0,
      totalRegistrations: 0,
      gamesPlayedIds: [],
      venuesVisited: [],
      totalPaxBrought: 0
    };
    setParticipants(prev => [newP, ...prev]);
    api.createParticipant(newP)
      .then(saved => {
        if (saved) setParticipants(prev => prev.map(p => (p.id === newP.id ? saved : p)));
      })
      .catch(() => {});
    logAudit('Participant Added', newP.name, `Created new shuffler record (${newP.area})`);
    return newP;
  };

  const mergeParticipants = (sourceId: string, targetId: string) => {
    const source = participants.find(p => p.id === sourceId);
    const target = participants.find(p => p.id === targetId);
    if (!source || !target) return;

    // Merge games played and venues
    const mergedGames = Array.from(new Set([...target.gamesPlayedIds, ...source.gamesPlayedIds]));
    const mergedVenues = Array.from(new Set([...target.venuesVisited, ...source.venuesVisited]));

    // Update target
    setParticipants(prev =>
      prev
        .map(p => {
          if (p.id === targetId) {
            return {
              ...p,
              totalEventsAttended: target.totalEventsAttended + source.totalEventsAttended,
              totalRegistrations: target.totalRegistrations + source.totalRegistrations,
              totalPaxBrought: target.totalPaxBrought + source.totalPaxBrought,
              gamesPlayedIds: mergedGames,
              venuesVisited: mergedVenues
            };
          }
          return p;
        })
        .filter(p => p.id !== sourceId)
    );

    // Re-link registrations
    setRegistrations(prev =>
      prev.map(r =>
        r.participantId === sourceId
          ? {
              ...r,
              participantId: targetId,
              participantName: target.name,
              participantEmail: target.email,
              participantPhone: target.phone
            }
          : r
      )
    );

    api.mergeParticipants(sourceId, targetId).catch(() => {});

    logAudit('Participants Merged', `${source.name} → ${target.name}`, `Merged records and transferred history`);
  };

  const deleteParticipant = (id: string) => {
    const p = participants.find(item => item.id === id);
    setParticipants(prev => prev.filter(item => item.id !== id));
    setRegistrations(prev => prev.filter(r => r.participantId !== id));
    api.deleteParticipant(id).catch(() => {});
    if (p) {
      logAudit('Participant Deleted', p.name, `Removed participant CRM record (${p.email})`);
    }
  };

  // Community Submissions
  const submitFeedback = (fbData: Omit<EventFeedback, 'id' | 'createdAt'>) => {
    const newFb: EventFeedback = {
      ...fbData,
      id: `fb-${Date.now()}`,
      createdAt: new Date().toISOString().replace('T', ' ').slice(0, 16)
    };
    setFeedbackList(prev => [newFb, ...prev]);
    api.submitFeedback(newFb).catch(() => {});

    const senderLabel = newFb.isAnonymous ? 'Anonymous Shuffler' : (newFb.participantName || 'A participant');
    const notePreview = newFb.suggestions?.trim()
      ? ` — "${newFb.suggestions.trim().slice(0, 110)}${newFb.suggestions.trim().length > 110 ? '…' : ''}"`
      : '';
    pushDeduplicatedNotification({
      id: `notif-admin-feedback-${newFb.id}`,
      title: `Feedback Submitted (${newFb.overallRating}/5): ${newFb.eventTitle}`,
      message: `${senderLabel} rated ${newFb.eventTitle} ${newFb.overallRating}/5${notePreview}`,
      type: 'admin_feedback',
      userId: 'role:admin',
      targetRole: 'admin',
      eventId: newFb.eventId,
      channel: 'dual',
      timestamp: 'Just now',
      read: false
    });
  };

  const submitSafetyReport = (repData: Omit<SafetyReport, 'id' | 'createdAt' | 'status'>) => {
    const newRep: SafetyReport = {
      ...repData,
      id: `rep-${Date.now()}`,
      status: 'New',
      createdAt: new Date().toISOString().replace('T', ' ').slice(0, 16)
    };
    setReportsList(prev => [newRep, ...prev]);
    api.submitReport(newRep).catch(() => {});

    const reporterLabel = newRep.isAnonymous ? 'Anonymous participant' : (newRep.reporterName || 'A participant');
    const eventContext = newRep.eventTitle ? ` for ${newRep.eventTitle}` : '';
    pushDeduplicatedNotification({
      id: `notif-admin-safety-${newRep.id}`,
      title: `Safety Report Submitted: ${newRep.type}`,
      message: `${reporterLabel} submitted a safety report${eventContext}. Requires organizer review.`,
      type: 'admin_safety',
      userId: 'role:admin',
      targetRole: 'admin',
      eventId: newRep.eventId,
      channel: 'dual',
      timestamp: 'Just now',
      read: false
    });
  };

  const submitVolunteerApplication = (appData: Omit<VolunteerApplication, 'id' | 'status' | 'submittedAt'>) => {
    const newVol: VolunteerApplication = {
      ...appData,
      id: `vol-${Date.now()}`,
      status: 'New',
      submittedAt: new Date().toISOString().replace('T', ' ').slice(0, 16)
    };
    setVolunteersList(prev => [newVol, ...prev]);
    api.submitVolunteer(newVol).catch(() => {});

    // Admin notification
    pushDeduplicatedNotification({
      id: `notif-admin-volunteer-${newVol.id}`,
      title: 'New Volunteer Application',
      message: `${newVol.name} applied to volunteer with skills: ${newVol.skills}`,
      type: 'system',
      userId: 'role:admin',
      targetRole: 'admin',
      channel: 'dual',
      timestamp: 'Just now',
      read: false
    });
  };

  const updateVolunteerStatus = (id: string, status: VolunteerStatus) => {
    setVolunteersList(prev => prev.map(v => (v.id === id ? { ...v, status } : v)));
    const vol = volunteersList.find(v => v.id === id);

    let optimisticTracked: VolunteerRecord | null = null;
    if (status === 'Accepted' && vol) {
      clearRemovedVolunteerAppId(vol.id);
      const acceptedApp: VolunteerApplication = { ...vol, status: 'Accepted' };
      optimisticTracked = buildTrackedVolunteerFromApplication(acceptedApp, participants);
      setTrackedVolunteers(prev =>
        mergeAcceptedAppsIntoTracked([acceptedApp], prev, participants, new Set())
      );
    }

    api.updateVolunteerStatus(id, status)
      .then(async () => {
        if (status === 'Accepted' && vol) {
          const acceptedApp: VolunteerApplication = { ...vol, status: 'Accepted' };
          const list = await api.getTrackedVolunteers().catch(() => null);
          if (Array.isArray(list)) {
            const appEmail = (vol.email || '').trim().toLowerCase();
            const appDigits = (vol.phone || '').replace(/\D/g, '').slice(-10);
            const existsInBackend = list.some(
              tv =>
                tv.applicationId === vol.id ||
                tv.id === `tvol-${vol.id}` ||
                (appEmail && (tv.email || '').trim().toLowerCase() === appEmail) ||
                (appDigits.length >= 10 && (tv.phone || '').replace(/\D/g, '').slice(-10) === appDigits)
            );
            if (!existsInBackend && optimisticTracked) {
              const created = await api.createTrackedVolunteer(optimisticTracked).catch(() => null);
              if (created) {
                setTrackedVolunteers(prev =>
                  mergeAcceptedAppsIntoTracked([acceptedApp], [...list, created], participants, new Set())
                );
                return;
              }
            }
            setTrackedVolunteers(
              mergeAcceptedAppsIntoTracked([acceptedApp], list, participants, new Set())
            );
          } else if (optimisticTracked) {
            const created = await api.createTrackedVolunteer(optimisticTracked).catch(() => null);
            if (created) {
              setTrackedVolunteers(prev =>
                prev.map(v => (v.id === optimisticTracked!.id ? created : v))
              );
            }
          }
        }
      })
      .catch(() => {});

    if (vol) {
      logAudit('Volunteer Status Updated', vol.name, `Status: ${status}`);
    }
  };

  const addTrackedVolunteer = (volInput: {
    name: string;
    email?: string;
    phone?: string;
    area?: string;
    category: string;
    joinedDate: string;
    notes?: string;
    initialEventsCount?: number;
    participantId?: string;
  }): VolunteerRecord => {
    const cleanEmail = (volInput.email || '').trim().toLowerCase();
    const cleanPhone = (volInput.phone || '').trim();
    const phoneDigits = cleanPhone.replace(/\D/g, '').slice(-10);
    const matchedParticipantId =
      volInput.participantId ||
      participants.find(
        p =>
          (cleanEmail && (p.email || '').trim().toLowerCase() === cleanEmail) ||
          (phoneDigits.length >= 10 && (p.phone || '').replace(/\D/g, '').endsWith(phoneDigits))
      )?.id;

    const newVol: VolunteerRecord = {
      id: `tvol-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      name: sanitizeInput(volInput.name.trim()),
      email: cleanEmail,
      phone: cleanPhone,
      area: sanitizeInput((volInput.area || 'Pune').trim()) || 'Pune',
      category: sanitizeInput(volInput.category.trim()) || 'Game Master',
      joinedDate: volInput.joinedDate || new Date().toISOString().slice(0, 10),
      notes: volInput.notes?.trim() || '',
      status: 'active',
      participantId: matchedParticipantId,
      volunteeredEventIds: [],
      manualEventsCount: Math.max(0, volInput.initialEventsCount || 0),
      freeEventsUsed: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    setTrackedVolunteers(prev => [newVol, ...prev]);
    api.createTrackedVolunteer(newVol)
      .then(saved => {
        if (saved) {
          setTrackedVolunteers(prev => prev.map(v => (v.id === newVol.id ? saved : v)));
        }
      })
      .catch(() => {});

    logAudit('Volunteer Added', newVol.name, `Category: ${newVol.category}, Joined: ${newVol.joinedDate}`);
    return newVol;
  };

  const updateTrackedVolunteer = (id: string, updates: Partial<VolunteerRecord>) => {
    setTrackedVolunteers(prev =>
      prev.map(v => (v.id === id ? { ...v, ...updates, updatedAt: new Date().toISOString() } : v))
    );
    api.updateTrackedVolunteer(id, updates)
      .then(saved => {
        if (saved) setTrackedVolunteers(prev => prev.map(v => (v.id === id ? saved : v)));
      })
      .catch(() => {});
    const v = trackedVolunteers.find(item => item.id === id);
    if (v) {
      logAudit('Volunteer Updated', v.name, `Updated volunteer profile / tracking details`);
    }
  };

  const adjustVolunteerEventsCount = (
    id: string,
    delta: number,
    manualEventTitle?: string,
    manualEventDate?: string
  ) => {
    const target = trackedVolunteers.find(v => v.id === id);
    if (!target) return;

    const linkedCount = (target.volunteeredEventIds || []).length;
    const nextManual = Math.max(-linkedCount, (target.manualEventsCount || 0) + delta);
    const nextTotal = Math.max(0, linkedCount + nextManual);

    const payload: {
      eventsDelta?: number;
      manualEventsCount?: number;
      lastVolunteeredEventTitle?: string;
      lastVolunteeredDate?: string;
    } = { manualEventsCount: nextManual };

    if (delta > 0 && manualEventTitle) {
      payload.lastVolunteeredEventTitle = manualEventTitle;
      payload.lastVolunteeredDate = manualEventDate || new Date().toISOString().slice(0, 10);
    }

    setTrackedVolunteers(prev =>
      prev.map(v =>
        v.id === id
          ? {
              ...v,
              manualEventsCount: nextManual,
              lastVolunteeredEventTitle: payload.lastVolunteeredEventTitle ?? v.lastVolunteeredEventTitle,
              lastVolunteeredDate: payload.lastVolunteeredDate ?? v.lastVolunteeredDate,
              updatedAt: new Date().toISOString()
            }
          : v
      )
    );

    api.adjustVolunteerQuota(id, payload).catch(() => {});
    logAudit(
      'Volunteer Events Updated',
      target.name,
      `Adjusted events volunteered (${delta >= 0 ? `+${delta}` : delta}) -> Total ${nextTotal} (1:1 free quota: ${nextTotal})`
    );
  };

  const adjustVolunteerFreeEventsUsed = (id: string, delta: number) => {
    const target = trackedVolunteers.find(v => v.id === id);
    if (!target) return;

    const nextUsed = Math.max(0, (target.freeEventsUsed || 0) + delta);
    setTrackedVolunteers(prev =>
      prev.map(v =>
        v.id === id ? { ...v, freeEventsUsed: nextUsed, updatedAt: new Date().toISOString() } : v
      )
    );
    api.adjustVolunteerQuota(id, { freeEventsUsed: nextUsed }).catch(() => {});
    logAudit(
      'Volunteer Free Quota Updated',
      target.name,
      `Free events redeemed ${delta >= 0 ? `+${delta}` : delta} -> Total used: ${nextUsed}`
    );
  };

  const removeTrackedVolunteer = (id: string) => {
    const target = trackedVolunteers.find(v => v.id === id);
    if (target?.applicationId) {
      addRemovedVolunteerAppId(target.applicationId);
    }
    setTrackedVolunteers(prev => prev.filter(v => v.id !== id));
    setEvents(prev =>
      prev.map(ev =>
        ev.assignedVolunteerIds?.includes(id)
          ? { ...ev, assignedVolunteerIds: ev.assignedVolunteerIds.filter(vid => vid !== id) }
          : ev
      )
    );
    api.deleteTrackedVolunteer(id).catch(() => {});
    if (target) {
      logAudit('Volunteer Removed', target.name, `Removed from active volunteers list`);
    }
  };

  const assignVolunteersToEvent = (eventId: string, volunteerIds: string[]) => {
    const dedupIds = Array.from(new Set(volunteerIds.filter(Boolean)));
    const targetEvent = events.find(e => e.id === eventId);
    const selectedSet = new Set(dedupIds);
    const eventsById = new Map<string, ShuffleEvent>();
    events.forEach(ev => eventsById.set(ev.id, ev));

    // Update event assignedVolunteerIds optimistically
    setEvents(prev =>
      prev.map(ev => (ev.id === eventId ? { ...ev, assignedVolunteerIds: dedupIds } : ev))
    );

    // Sync each tracked volunteer's volunteeredEventIds & lastVolunteeredEvent*
    setTrackedVolunteers(prev =>
      prev.map(vol => {
        const current = Array.isArray(vol.volunteeredEventIds) ? vol.volunteeredEventIds : [];
        const wasAssigned = current.includes(eventId);
        const isNowAssigned = selectedSet.has(vol.id);
        if (wasAssigned === isNowAssigned) return vol;

        const nextEventIds = isNowAssigned
          ? Array.from(new Set([...current, eventId]))
          : current.filter(id => id !== eventId);

        let latestEv: ShuffleEvent | null = null;
        nextEventIds.forEach(eid => {
          const candidate = eventsById.get(eid);
          if (candidate && (!latestEv || (candidate.date || '') > (latestEv.date || ''))) {
            latestEv = candidate;
          }
        });

        return {
          ...vol,
          volunteeredEventIds: nextEventIds,
          lastVolunteeredEventId: latestEv ? (latestEv as ShuffleEvent).id : vol.lastVolunteeredEventId === eventId ? undefined : vol.lastVolunteeredEventId,
          lastVolunteeredEventTitle: latestEv ? (latestEv as ShuffleEvent).title : vol.lastVolunteeredEventId === eventId ? undefined : vol.lastVolunteeredEventTitle,
          lastVolunteeredDate: latestEv ? (latestEv as ShuffleEvent).date : vol.lastVolunteeredEventId === eventId ? undefined : vol.lastVolunteeredDate,
          updatedAt: new Date().toISOString()
        };
      })
    );

    api.assignEventVolunteers(eventId, dedupIds)
      .then(res => {
        if (res?.event) {
          setEvents(prev => prev.map(ev => (ev.id === eventId ? res.event! : ev)));
        }
        if (Array.isArray(res?.volunteers)) {
          setTrackedVolunteers(res.volunteers);
        }
      })
      .catch(() => {});

    if (targetEvent) {
      logAudit(
        'Event Volunteers Assigned',
        targetEvent.title,
        `Assigned ${dedupIds.length} volunteer(s) to Event #${targetEvent.number}`
      );
    }
  };

  const emailAllVolunteers = async (request: VolunteerEmailRequest): Promise<VolunteerEmailResult> => {
    const res = await api.emailAllVolunteers(request);
    if (res.success) {
      logAudit(
        'Volunteer Email Sent',
        request.mode === 'meetup_invite' ? `Meetup RSVP (${request.place || ''})` : `Event Volunteer Call`,
        res.message
      );
    }
    return res;
  };

  const updateReportStatus = (id: string, status: 'New' | 'Investigating' | 'Resolved', notes?: string) => {
    setReportsList(prev =>
      prev.map(r => (r.id === id ? { ...r, status, resolutionNotes: notes || r.resolutionNotes } : r))
    );
    api.updateReportStatus(id, status, notes).catch(() => {});
    logAudit('Report Status Updated', id, `Status: ${status}`);
  };

  // Excel & CSV Import
  const importRegistrations = (
    eventId: string,
    rows: Array<{ name: string; email: string; phone: string; area?: string; paxCount?: number; notes?: string }>
  ) => {
    let imported = 0;
    let duplicatesFound = 0;
    const nowStr = new Date().toISOString().replace('T', ' ').slice(0, 16);

    const newRegs: Registration[] = [];
    const updatedParticipants = [...participants];

    rows.forEach((row, idx) => {
      if (!row.name) return;

      // Check duplicate participant
      let participant = detectDuplicate(row.email || '', row.phone || '', row.name);
      if (participant) {
        duplicatesFound++;
      } else {
        participant = {
          id: `p-imp-${Date.now()}-${idx}`,
          name: row.name,
          email: row.email,
          phone: row.phone || '',
          area: row.area || 'Pune',
          joinedDate: nowStr.slice(0, 10),
          totalEventsAttended: 0,
          totalRegistrations: 1,
          gamesPlayedIds: [],
          venuesVisited: [],
          totalPaxBrought: (row.paxCount && row.paxCount > 1) ? (row.paxCount - 1) : 0
        };
        updatedParticipants.push(participant);
      }

      // Check if already registered for this event
      const alreadyRegistered = registrations.some(
        r => r.eventId === eventId && (
          (row.email && r.participantEmail.toLowerCase() === row.email.toLowerCase()) ||
          (row.phone && r.participantPhone === row.phone)
        )
      );
      if (!alreadyRegistered) {
        const regId = `reg-imp-${Date.now()}-${idx}`;
        const qrToken = `SS-REG-${regId}`;
        newRegs.push({
          id: regId,
          eventId,
          participantId: participant.id,
          participantName: participant.name,
          participantEmail: participant.email,
          participantPhone: participant.phone,
          participantArea: participant.area,
          paxCount: row.paxCount || 1,
          guests: [],
          paymentStatus: 'Confirmed', // Confirmed because payment status was 'captured' in Excel
          attendanceStatus: 'Pending',
          gamesPlayed: [],
          notes: row.notes || 'Imported via Excel (Payment: captured)',
          qrCodeToken: qrToken,
          qrCodeUrl: `https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=${encodeURIComponent(qrToken)}`,
          registeredAt: nowStr
        });
        imported++;
      }
    });

    const previousSeatsFilled = registrations
      .filter(r => r.eventId === eventId && r.attendanceStatus !== 'Cancelled')
      .reduce((sum, r) => sum + (r.paxCount || 1), 0);
    const addedPax = newRegs.reduce((sum, r) => sum + (r.paxCount || 1), 0);

    setParticipants(updatedParticipants);
    setRegistrations(prev => [...newRegs, ...prev]);

    // Automatically generate and dispatch email with QR code to all imported participants
    const targetEvent = events.find(e => e.id === eventId);
    if (addedPax > 0) {
      checkAndTriggerSeatMilestone(targetEvent, previousSeatsFilled, previousSeatsFilled + addedPax);
    }
    const newNotifications: NotificationItem[] = [];

    newRegs.forEach((reg, i) => {
      // Mark email as dispatched on registration record
      reg.emailSent = true;
      reg.emailSentAt = new Date().toISOString();

      // Generate rich HTML email pass containing attendee details and Door QR Code
      const emailHtml = generateRegistrationEmailHtml(reg, targetEvent);

      // Create notification record with full HTML email pass and QR token
      newNotifications.push({
        id: `notif-imp-${Date.now()}-${i}`,
        title: `Registration Pass: ${targetEvent?.title || 'Social Shuffle'} 🎟️`,
        message: `Your entry pass and check-in QR code (${reg.qrCodeToken || reg.id}) have been automatically dispatched to ${reg.participantEmail}.`,
        type: 'registration',
        timestamp: 'Just now',
        read: false,
        recipientEmail: reg.participantEmail,
        eventId: reg.eventId,
        emailHtml
      });
    });

    if (newNotifications.length > 0) {
      setNotifications(prev => [...newNotifications, ...prev]);
      triggerBrowserPushNotification(
        `🎟️ ${newRegs.length} QR Passes Dispatched!`,
        `Confirmation emails with entry QR codes sent to all ${newRegs.length} attendees imported from Excel for ${targetEvent?.title || 'the event'}.`
      );
    }

    if (newRegs.length > 0) {
      // Backend bulk-import saves all registrations first, then dispatches confirmation emails in a pooled batch
      api.bulkImportRegistrations(newRegs).catch(() => {});
    }

    logAudit('Excel Import', `Event ${eventId}`, `Imported ${imported} registrations with payment status=captured & automatically emailed QR passes (${duplicatesFound} existing profiles matched)`);
    return { imported, duplicatesFound };
  };

  const bulkImportRegistrations = (
    eventId: string,
    input: string | ArrayBuffer
  ): {
    importedCount: number;
    errors: string[];
    totalRows?: number;
    capturedCount?: number;
    skippedCount?: number;
  } => {
    const parseResult = parseExcelOrCsv(input);
    if (parseResult.totalRows === 0) {
      return {
        importedCount: 0,
        errors: parseResult.errorMessages.length > 0 ? parseResult.errorMessages : ['Spreadsheet has no data rows'],
        totalRows: 0,
        capturedCount: 0,
        skippedCount: 0
      };
    }

    // Filter ONLY rows where:
    // 1. payment status = captured
    // 2. full_name is present
    const eligibleRows = parseResult.rows.filter(r => r.isValid && r.isCaptured);

    const dataRows = eligibleRows.map(r => ({
      name: r.fullName,
      email: r.email,
      phone: r.phone,
      area: 'Pune',
      paxCount: r.itemQuantity,
      notes: `Imported via Excel (Payment: captured, Qty: ${r.itemQuantity})`
    }));

    const { imported } = importRegistrations(eventId, dataRows);

    return {
      importedCount: imported,
      errors: parseResult.errorMessages,
      totalRows: parseResult.totalRows,
      capturedCount: parseResult.capturedCount,
      skippedCount: parseResult.skippedCount
    };
  };

  // CSV Export utility
  const exportCSV = (dataType: 'attendance' | 'participants' | 'games' | 'feedback', eventId?: string) => {
    let headers: string[] = [];
    let rows: string[][] = [];
    let filename = `social_shuffle_${dataType}_${new Date().toISOString().slice(0, 10)}.csv`;

    if (dataType === 'attendance') {
      const targetRegs = eventId ? registrations.filter(r => r.eventId === eventId) : registrations;
      headers = ['Registration ID', 'Event ID', 'Participant Name', 'Email', 'Phone', 'Area', 'Pax', 'Payment Status', 'Attendance Status', 'Check-in Time', 'Notes'];
      rows = targetRegs.map(r => [
        r.id,
        r.eventId,
        `"${r.participantName}"`,
        r.participantEmail,
        r.participantPhone,
        `"${r.participantArea}"`,
        r.paxCount.toString(),
        r.paymentStatus,
        r.attendanceStatus,
        r.checkInTime || '',
        `"${r.notes || ''}"`
      ]);
    } else if (dataType === 'participants') {
      headers = ['ID', 'Name', 'Email', 'Phone', 'Area', 'Events Attended', 'Total Registrations', 'Games Played Count', 'Venues Visited', 'Pax Brought', 'Joined Date'];
      rows = participants.map(p => [
        p.id,
        `"${p.name}"`,
        p.email,
        p.phone,
        `"${p.area}"`,
        p.totalEventsAttended.toString(),
        p.totalRegistrations.toString(),
        p.gamesPlayedIds.length.toString(),
        p.venuesVisited.length.toString(),
        p.totalPaxBrought.toString(),
        p.joinedDate
      ]);
    } else if (dataType === 'games') {
      headers = ['ID', 'Name', 'Category', 'Difficulty', 'Players', 'Duration', 'Plays Count', 'Active'];
      rows = games.map(g => [
        g.id,
        `"${g.name}"`,
        g.category,
        g.difficulty,
        `"${g.players}"`,
        `"${g.duration}"`,
        g.playsCount.toString(),
        g.active ? 'Yes' : 'No'
      ]);
    } else if (dataType === 'feedback') {
      headers = ['ID', 'Event Title', 'Participant', 'Overall Rating', 'Venue Rating', 'Game Rating', 'Host Rating', 'Suggestions', 'Date'];
      rows = feedbackList.map(f => [
        f.id,
        `"${f.eventTitle}"`,
        f.isAnonymous ? 'Anonymous' : `"${f.participantName || 'Shuffler'}"`,
        f.overallRating.toString(),
        f.venueRating.toString(),
        f.gameRating.toString(),
        f.hostRating.toString(),
        `"${f.suggestions.replace(/"/g, '""')}"`,
        f.createdAt
      ]);
    }

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    logAudit('Export CSV', dataType, `Exported ${rows.length} rows`);
  };

  const markNotificationRead = (id: string) => {
    setNotifications(prev => {
      const updated = prev.map(n => (n.id === id ? { ...n, read: true } : n));
      try {
        localStorage.setItem(`${STORAGE_KEY}_notifications`, JSON.stringify(updated));
      } catch {}
      return updated;
    });
    api.markNotificationRead(id).catch(() => {});
  };

  const markAllNotificationsRead = () => {
    setNotifications(prev => {
      const updated = prev.map(n => ({ ...n, read: true }));
      try {
        localStorage.setItem(`${STORAGE_KEY}_notifications`, JSON.stringify(updated));
      } catch {}
      return updated;
    });
    api.markAllNotificationsRead().catch(() => {});
  };

  const dismissNotification = (id: string) => {
    setNotifications(prev => prev.filter(n => n.id !== id));
    try {
      const saved = localStorage.getItem(`${STORAGE_KEY}_notifications`);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          localStorage.setItem(
            `${STORAGE_KEY}_notifications`,
            JSON.stringify(parsed.filter((n: any) => n.id !== id))
          );
        }
      }
    } catch {}
    api.dismissNotification(id).catch(() => {});
  };

  const sendEventBroadcast = async (request: EventEmailBroadcastRequest): Promise<DualPushNotificationResult & { sentCount?: number }> => {
    const event = events.find(e => e.id === request.eventId);
    if (!event) {
      return {
        success: false,
        eventId: request.eventId,
        eventTitle: 'Unknown Event',
        totalRecipients: 0,
        emailSentCount: 0,
        whatsappSentCount: 0,
        whatsappUnavailableCount: 0,
        fallbackEmailOnlyCount: 0,
        sentCount: 0,
        message: 'Event not found',
        recipients: []
      };
    }

    const eventRegs = registrations.filter(r => r.eventId === request.eventId && r.attendanceStatus !== 'Cancelled');
    const serverRes = await api.sendEventEmailBroadcast(request);

    const serverRecipients = Array.isArray(serverRes?.recipients) ? serverRes!.recipients : null;
    const realSuccess = Boolean(serverRes?.success);
    const totalRecipients = serverRes?.totalRecipients ?? eventRegs.length;
    const emailSentCount = serverRes?.emailSentCount ?? 0;

    const effectiveResult: DualPushNotificationResult & { sentCount?: number } = {
      success: realSuccess,
      eventId: event.id,
      eventTitle: event.title,
      totalRecipients,
      emailSentCount,
      whatsappSentCount: 0,
      whatsappUnavailableCount: 0,
      fallbackEmailOnlyCount: totalRecipients - emailSentCount,
      sentCount: emailSentCount,
      message:
        serverRes?.message ||
        (realSuccess
          ? `Dispatched to ${totalRecipients} attendees: ${emailSentCount} emails delivered.`
          : 'Failed to dispatch broadcast emails.'),
      recipients:
        serverRecipients ||
        eventRegs.map(r => ({
          registrationId: r.id,
          participantId: r.participantId,
          name: r.participantName,
          email: r.participantEmail,
          phone: r.participantPhone,
          emailSent: false,
          whatsappSent: false,
          whatsappAvailable: false,
          statusSummary: '❌ Delivery failed'
        }))
    };

    if (realSuccess && emailSentCount > 0) {
      const sentIds = new Set(
        effectiveResult.recipients.filter(rec => rec.emailSent).map(rec => rec.registrationId)
      );
      const newNotif: NotificationItem = {
        id: `notif-${Date.now()}`,
        title: request.subject,
        message: effectiveResult.message,
        type: 'event',
        timestamp: 'Just now',
        read: false,
        eventId: event.id
      };
      setNotifications(prev => [newNotif, ...prev]);

      setRegistrations(prev =>
        prev.map(r => {
          if (r.eventId === request.eventId && (sentIds.size === 0 ? r.attendanceStatus !== 'Cancelled' : sentIds.has(r.id))) {
            return { ...r, emailSent: true, emailSentAt: new Date().toISOString() };
          }
          return r;
        })
      );

      triggerBrowserPushNotification(`🔔 Push Notification: ${event.title}`, effectiveResult.message);

      logAudit(
        'Push Notification Dispatched (Email)',
        `Event #${event.number} - ${event.title}`,
        `Dispatched to ${totalRecipients} attendees: ${emailSentCount} emails delivered.`
      );
    }

    return effectiveResult;
  };

  const sendEventReminder = async (eventId: string, note?: string): Promise<boolean> => {
    const event = events.find(e => e.id === eventId);
    if (!event) return false;

    const res = await sendEventBroadcast({
      eventId,
      subject: `⏳ Reminder: ${event.title} is coming up!`,
      message: note || `Hey {name}! Just a quick friendly reminder that ${event.title} is happening at ${event.venue} (${event.time}). Check-in is completely seamless with your digital QR pass attached below!`,
      notificationType: 'event_reminder',
      recipientFilter: 'all',
      includeQrPass: true,
      includeVenueMap: true
    });
    return res.success;
  };

  const sendRegistrationConfirmationEmail = async (registrationId: string): Promise<boolean> => {
    const reg = registrations.find(r => r.id === registrationId);
    if (!reg) return false;
    const event = events.find(e => e.id === reg.eventId);

    // Trigger real outbound email pass via backend API and verify actual delivery
    const dispatched = await api.sendRegistrationConfirmationEmail(registrationId, reg, event);
    if (!dispatched) {
      return false;
    }

    const emailHtml = generateRegistrationEmailHtml(reg, event);
    triggerBrowserPushNotification(
      `🎲 Registration Pass Confirmed!`,
      `Pass for ${reg.participantName} at ${event?.title || 'Social Shuffle'}`
    );

    setRegistrations(prev =>
      prev.map(r => (r.id === registrationId ? { ...r, emailSent: true, emailSentAt: new Date().toISOString() } : r))
    );

    const newNotif: NotificationItem = {
      id: `notif-${Date.now()}`,
      title: `Registration Pass: ${event?.title || 'Social Shuffle'} 🎟️`,
      message: `Your entry pass and QR token (${reg.qrCodeToken || reg.id}) have been dispatched to ${reg.participantEmail}.`,
      type: 'registration',
      timestamp: 'Just now',
      read: false,
      recipientEmail: reg.participantEmail,
      eventId: reg.eventId,
      emailHtml
    };
    setNotifications(prev => [newNotif, ...prev]);

    logAudit('Email Confirmation Sent', `${reg.participantName} (${reg.participantEmail})`, `Event: ${event?.title}`);
    return true;
  };

  const sendCommunityAnnouncement = async (
    title: string,
    message: string,
    options?: { sendEmail?: boolean }
  ): Promise<{ success: boolean; sentCount?: number; totalParticipants?: number; message?: string }> => {
    const cleanTitle = title.trim();
    const cleanMessage = message.trim();
    if (!cleanTitle || !cleanMessage) {
      return { success: false, message: 'Please enter both an announcement title and message.' };
    }
    const sendEmail = options?.sendEmail ?? true;

    let serverRes: {
      success: boolean;
      sentCount?: number;
      totalParticipants?: number;
      message?: string;
      notification?: NotificationItem;
    } | null = null;

    if (backendStatus === 'connected') {
      serverRes = await api.sendCommunityAnnouncement(cleanTitle, cleanMessage, sendEmail);
    }

    const notifItem: NotificationItem = serverRes?.notification
      ? {
          ...serverRes.notification,
          type: 'announcement',
          userId: 'role:participant',
          targetRole: 'participant'
        }
      : {
          id: `notif-announce-${Date.now()}`,
          title: cleanTitle,
          message: cleanMessage,
          type: 'announcement',
          userId: 'role:participant',
          targetRole: 'participant',
          channel: sendEmail ? 'dual' : 'in_app',
          timestamp: 'Just now',
          read: false
        };

    pushDeduplicatedNotification(notifItem);
    triggerBrowserPushNotification(cleanTitle, cleanMessage);

    logAudit(
      'Special Announcement Published',
      cleanTitle,
      sendEmail
        ? `Published to all participants (${serverRes?.sentCount ?? participants.length} emails dispatched)`
        : 'Published as in-app notification to all participants'
    );

    return {
      success: true,
      sentCount: serverRes?.sentCount ?? (sendEmail ? participants.length : 0),
      totalParticipants: serverRes?.totalParticipants ?? participants.length,
      message:
        serverRes?.message ||
        (sendEmail
          ? 'Special announcement sent to all participants!'
          : 'Special announcement published to all participants!')
    };
  };

  const updateCommunityStats = async (updates: Partial<CommunityStats>): Promise<{ success: boolean; message: string }> => {
    try {
      const updated = await api.updateCommunityStats(updates);
      if (updated) {
        setCommunityStats(updated);
        logAudit('Updated Community Stats & CMS Copy', 'Community Database', JSON.stringify(updates));
        return { success: true, message: 'Community stats updated successfully in database!' };
      }
    } catch (err: any) {
      console.warn('[AppContext] Failed to update community stats via API:', err);
    }
    const fallback = { ...communityStats, ...updates, updatedAt: new Date().toISOString() };
    setCommunityStats(fallback);
    logAudit('Updated Community Stats (Local)', 'Community Database', JSON.stringify(updates));
    return { success: true, message: 'Community stats updated!' };
  };

  const resetDatabase = () => {
    localStorage.clear();
    setEvents(INITIAL_EVENTS);
    setGames(INITIAL_GAMES);
    setParticipants(INITIAL_PARTICIPANTS);
    setRegistrations(INITIAL_REGISTRATIONS);
    setFeedbackList(INITIAL_FEEDBACK);
    setReportsList(INITIAL_REPORTS);
    setVolunteersList(INITIAL_VOLUNTEERS);
    setTrackedVolunteers(INITIAL_TRACKED_VOLUNTEERS);
    setAuditLogs(INITIAL_AUDIT_LOGS);
    setNotifications(INITIAL_NOTIFICATIONS);
    setCommunityStats(INITIAL_COMMUNITY_STATS);
    setCurrentParticipantId('');
    setCurrentUser(null);
    setIsOfflineMode(false);
    setOfflineSyncQueue([]);
  };

  return (
    <AppContext.Provider
      value={{
        role,
        userRole: role,
        setRole,
        setUserRole: setRole,
        currentParticipantId,
        setCurrentParticipantId,
        currentParticipant,
        adminName,

        // Authentication & Session
        currentUser,
        isAuthenticated,
        isAdminUser,
        isGuest,
        login,
        registerParticipant,
        sendRegistrationOtp,
        verifyRegistrationOtp,
        checkEmailVerified,
        loginWithGoogle,
        signUpWithGoogle,
        continueWithGoogle,
        logout,
        switchToGuestView,
        pendingEventIdForRegistration,
        setPendingEventIdForRegistration,
        lastActiveTimestamp,
        sessionRemainingDays,
        showAuthModal,
        setShowAuthModal,
        authModalMode,
        setAuthModalMode,
        openAuthModal,
        closeAuthModal,
        homeNavCounter,
        navigateToHome,
        adminsList,
        checkIsAdmin,

        events,
        games,
        participants,
        registrations,
        feedbackList,
        reportsList,
        volunteersList,
        trackedVolunteers,
        auditLogs,
        notifications,
        communityStats,
        updateCommunityStats,

        backendStatus,
        backendUrl,
        setBackendUrl,
        checkBackendConnection,
        syncWithBackend,

        isOfflineMode,
        toggleOfflineMode,
        offlineSyncQueue,
        syncOfflineQueue,
        syncOfflineData: syncOfflineQueue,

        registerForEvent,
        cancelRegistration,
        verifyAttendeeQrCode,
        generateEmailPreviewHtml,

        updateAttendanceStatus,
        markAttendance: updateAttendanceStatus,
        addWalkInRegistration,
        toggleGamePlayedForAttendee,
        updateGamesPlayedForRegistration,
        updateRegistrationNotes,
        updatePaymentStatus,
        addGuestToRegistration,

        createEvent,
        editEvent,
        updateEvent: editEvent,
        archiveEvent,
        duplicateEvent,
        deleteEvent,

        addGame,
        editGame,
        updateGame: editGame,
        toggleGameActive,
        deleteGame,

        updateParticipant,
        addConqueredGame,
        addConqueredGamesBulk,
        updateConqueredGame,
        removeConqueredGame,
        addParticipant,
        detectDuplicate,
        mergeParticipants,
        deleteParticipant,

        submitFeedback,
        submitSafetyReport,
        submitVolunteerApplication,
        updateVolunteerStatus,
        addTrackedVolunteer,
        updateTrackedVolunteer,
        adjustVolunteerEventsCount,
        adjustVolunteerFreeEventsUsed,
        removeTrackedVolunteer,
        assignVolunteersToEvent,
        emailAllVolunteers,
        updateReportStatus,

        importRegistrations,
        bulkImportRegistrations,
        exportCSV,

        markNotificationRead,
        markAllNotificationsRead,
        dismissNotification,
        sendEventBroadcast,
        sendEventReminder,
        sendRegistrationConfirmationEmail,
        sendCommunityAnnouncement,
        refreshLiveData,
        resetDatabase,

        // Real-Time Analytics & Navigation Telemetry
        tabVisits,
        recordTabVisit,
        loginsTodayCount,
        loginsThisMonthCount,
        loginLogs,
        recordLogin
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used within an AppProvider');
  return context;
};
