/**
 * Social Shuffle — Dynamic API Service
 * Connects React frontend exclusively with the Java Spring Boot STS + Supabase PostgreSQL REST API.
 * Includes in-flight request deduplication and TTL read caching for sub-second UX.
 */

import {
  ShuffleEvent,
  Game,
  Participant,
  Registration,
  EventFeedback,
  SafetyReport,
  VolunteerApplication,
  AuditLog,
  NotificationItem,
  AttendanceStatus,
  PaymentStatus,
  GuestInfo,
  VolunteerStatus,
  VolunteerRecord,
  VolunteerEmailRequest,
  VolunteerEmailResult,
  LoginCredentials,
  RegisterCredentials,
  AuthResponse,
  EventEmailBroadcastRequest,
  CommunityStats
} from '../types';

const API_STORAGE_KEY = 'social_shuffle_api_url';
export const DEFAULT_API_URL =
  (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_BACKEND_API_URL)
    ? import.meta.env.VITE_BACKEND_API_URL
    : '/api';

export function getStoredApiUrl(): string {
  if (typeof window === 'undefined') return DEFAULT_API_URL;
  const stored = localStorage.getItem(API_STORAGE_KEY);
  if (stored && stored.trim().length > 0) {
    const trimmed = stored.trim().replace(/\/+$/, '');
    if (trimmed.includes('onrender.com')) {
      return DEFAULT_API_URL;
    }
    return trimmed;
  }
  return DEFAULT_API_URL;
}

export function setStoredApiUrl(url: string): void {
  if (typeof window !== 'undefined') {
    localStorage.setItem(API_STORAGE_KEY, url.trim().replace(/\/+$/, ''));
  }
}

const AUTH_TOKEN_SESSION_KEY = 'social_shuffle_auth_token';

export function getSessionAuthToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return sessionStorage.getItem(AUTH_TOKEN_SESSION_KEY);
  } catch {
    return null;
  }
}

export function setSessionAuthToken(token: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(AUTH_TOKEN_SESSION_KEY);
    if (token && token.trim()) {
      sessionStorage.setItem(AUTH_TOKEN_SESSION_KEY, token.trim());
    } else {
      sessionStorage.removeItem(AUTH_TOKEN_SESSION_KEY);
    }
  } catch {}
}

export function clearSessionAuthToken(): void {
  setSessionAuthToken(null);
}

export interface BackendHealthResponse {
  status: 'UP' | 'DOWN';
  service: string;
  version: string;
  database: string;
  databaseName?: string;
  timestamp?: string;
  counts?: {
    events: number;
    games: number;
    participants: number;
    registrations: number;
    feedback: number;
    safetyReports: number;
    volunteers: number;
  };
}

class ApiService {
  private timeoutMs = 25000;
  private authTimeoutMs = 75000;
  private cache = new Map<string, { data: any; expiry: number }>();
  private inFlight = new Map<string, Promise<any>>();
  private warmPromise: Promise<void> | null = null;
  private lastWarmAt = 0;

  private isTimeoutError(err: any): boolean {
    const raw = String(err?.message || err || '').trim().toLowerCase();
    return (
      err?.name === 'AbortError' ||
      err?.name === 'TimeoutError' ||
      raw.includes('aborted') ||
      raw.includes('timeout') ||
      raw.includes('timed out')
    );
  }

  private formatNetworkError(err: any, fallback: string): string {
    const raw = String(err?.message || err || '').trim();
    if (!raw || this.isTimeoutError(err)) {
      return 'The server took too long to respond. Please check your connection and try again.';
    }
    return raw || fallback;
  }

  public buildUrl(endpoint: string): string {
    const baseUrl = getStoredApiUrl().replace(/\/+$/, '');
    const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
    if (baseUrl.endsWith('/api') && cleanEndpoint.startsWith('/api/')) {
      return `${baseUrl.slice(0, -4)}${cleanEndpoint}`;
    }
    return `${baseUrl}${cleanEndpoint}`;
  }

  private buildSameOriginUrl(endpoint: string): string {
    const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
    return cleanEndpoint.startsWith('/api/') ? cleanEndpoint : `/api${cleanEndpoint}`;
  }

  /**
   * Invalidates specific cache entries by endpoint prefix or completely clears cache if no prefix passed.
   */
  public invalidateCache(...prefixes: string[]): void {
    if (prefixes.length === 0) {
      this.cache.clear();
      return;
    }
    for (const key of Array.from(this.cache.keys())) {
      if (prefixes.some(p => key.startsWith(p) || key.includes(p))) {
        this.cache.delete(key);
      }
    }
  }

  /**
   * High-performance cached GET with In-Flight Request Deduplication.
   * Avoids duplicate simultaneous network requests and eliminates redundant database queries.
   */
  private async cachedFetchJson<T>(endpoint: string, ttlMs: number = 15000): Promise<T | null> {
    const now = Date.now();
    const cached = this.cache.get(endpoint);
    if (cached && cached.expiry > now) {
      return cached.data as T;
    }

    // In-flight deduplication: return same active promise if already pending
    if (this.inFlight.has(endpoint)) {
      return (await this.inFlight.get(endpoint)) as T | null;
    }

    const promise = (async () => {
      try {
        const res = await this.fetchWithTimeout(endpoint);
        if (res.ok) {
          const json = await res.json();
          this.cache.set(endpoint, { data: json, expiry: Date.now() + ttlMs });
          return json as T;
        }
        return null;
      } catch {
        return null;
      } finally {
        this.inFlight.delete(endpoint);
      }
    })();

    this.inFlight.set(endpoint, promise);
    return await promise;
  }

  private async fetchWithTimeout(
    endpoint: string,
    options: RequestInit = {},
    customTimeoutMs?: number
  ): Promise<Response> {
    const url = this.buildUrl(endpoint);
    const sameOriginUrl = this.buildSameOriginUrl(endpoint);
    const isAuthEndpoint = endpoint.startsWith('/auth');
    const effectiveTimeout = customTimeoutMs ?? (isAuthEndpoint ? this.authTimeoutMs : this.timeoutMs);

    const token = getSessionAuthToken();
    const authHeaders: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};

    const executeFetch = async (targetUrl: string, timeoutForAttempt: number): Promise<Response> => {
      const controller = new AbortController();
      const id = setTimeout(() => {
        controller.abort(new Error('Request timed out. Please try again.'));
      }, timeoutForAttempt);

      try {
        const response = await fetch(targetUrl, {
          ...options,
          mode: 'cors',
          credentials: options.credentials || 'include',
          signal: controller.signal,
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            ...authHeaders,
            ...(options.headers || {})
          }
        });
        clearTimeout(id);
        return response;
      } catch (err) {
        clearTimeout(id);
        throw err;
      }
    };

    const isRetryableResponse = (res: Response): boolean => {
      const ct = (res.headers.get('content-type') || '').toLowerCase();
      return res.status === 502 || res.status === 503 || res.status === 504 || ct.includes('text/html');
    };

    const attemptOnce = async (timeoutForAttempt: number): Promise<Response> => {
      try {
        const res = await executeFetch(url, timeoutForAttempt);
        if ((res.status === 404 || res.status === 405 || res.status >= 500 || isRetryableResponse(res)) && url !== sameOriginUrl && /^https?:\/\//i.test(url)) {
          return await executeFetch(sameOriginUrl, timeoutForAttempt);
        }
        return res;
      } catch (err) {
        if (url !== sameOriginUrl && /^https?:\/\//i.test(url)) {
          try {
            return await executeFetch(sameOriginUrl, Math.min(timeoutForAttempt, 45000));
          } catch {
            // Fall through to outer retry / error handler
          }
        }
        throw err;
      }
    };

    try {
      const firstRes = await attemptOnce(effectiveTimeout);
      // Auth endpoints: automatically retry once if backend was waking up (502/503/504/HTML warmup)
      if (isAuthEndpoint && isRetryableResponse(firstRes)) {
        await new Promise(resolve => setTimeout(resolve, 1800));
        return await attemptOnce(45000);
      }
      return firstRes;
    } catch (err) {
      // Auth endpoints: automatically retry once on cold-start timeout or transient network drop
      if (isAuthEndpoint) {
        await new Promise(resolve => setTimeout(resolve, 1500));
        return await attemptOnce(45000);
      }
      throw err;
    }
  }

  // --- Health & Ping ---
  public warmBackend(force: boolean = false): void {
    const now = Date.now();
    if (this.warmPromise) return;
    if (!force && now - this.lastWarmAt < 90000) return;
    this.lastWarmAt = now;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 75000);
    this.warmPromise = fetch(this.buildUrl('/system/ping'), {
      method: 'GET',
      mode: 'cors',
      credentials: 'include',
      signal: controller.signal,
      headers: { Accept: 'application/json' }
    })
      .then(() => {})
      .catch(() => {})
      .finally(() => {
        clearTimeout(timer);
        this.warmPromise = null;
      });
  }

  async checkHealth(): Promise<BackendHealthResponse | null> {
    return this.cachedFetchJson<BackendHealthResponse>('/system/health', 10000);
  }

  // --- Authentication ---
  async login(credentials: LoginCredentials): Promise<AuthResponse> {
    try {
      const res = await this.fetchWithTimeout('/auth/login', {
        method: 'POST',
        body: JSON.stringify(credentials)
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data && data.rejected !== true && data.success !== false && (data.user || data.participant || data.success === true)) {
        const normalizedUser = data.user || (data.participant ? {
          id: `u-${data.participant.id}`,
          name: data.participant.name,
          email: data.participant.email,
          phone: data.participant.phone || '',
          role: 'participant' as const,
          area: data.participant.area || 'Koregaon Park',
          avatar: data.participant.avatar,
          bio: data.participant.bio,
          participantId: data.participant.id
        } : null);
        if (normalizedUser) {
          const resolvedToken = data.token || getSessionAuthToken() || `session-${Date.now()}`;
          setSessionAuthToken(resolvedToken);
          this.invalidateCache();
          return {
            ...data,
            user: normalizedUser,
            token: resolvedToken,
            success: true,
            rejected: false
          } as AuthResponse;
        }
      }
      return {
        token: '',
        user: null as any,
        success: false,
        rejected: true,
        message: data?.message || data?.error || 'Invalid credentials.'
      };
    } catch (err: any) {
      return {
        token: '',
        user: null as any,
        success: false,
        rejected: true,
        message: this.formatNetworkError(err, 'Unable to reach server database to verify credentials. Please try again.')
      };
    }
  }

  async register(data: RegisterCredentials): Promise<AuthResponse> {
    try {
      const res = await this.fetchWithTimeout('/auth/register', {
        method: 'POST',
        body: JSON.stringify(data)
      }, this.authTimeoutMs);
      const json = await res.json().catch(() => null);
      if (res.ok && json && json.rejected !== true && json.success !== false && (json.user || json.participant || json.success === true)) {
        const normalizedParticipant = json.participant || (json.user ? {
          id: json.user.participantId || `p-${Date.now().toString(36)}`,
          name: json.user.name || data.name,
          email: json.user.email || data.email,
          phone: json.user.phone || data.phone,
          area: json.user.area || data.area || 'Koregaon Park',
          avatar: json.user.avatar,
          bio: json.user.bio || data.bio || 'Board game lover eager to play!',
          joinedDate: new Date().toISOString().slice(0, 10),
          totalEventsAttended: 0,
          totalRegistrations: 0,
          gamesPlayedIds: [],
          venuesVisited: [],
          totalPaxBrought: 0
        } : undefined);
        const normalizedUser = json.user || (normalizedParticipant ? {
          id: `u-${normalizedParticipant.id}`,
          name: normalizedParticipant.name,
          email: normalizedParticipant.email,
          phone: normalizedParticipant.phone,
          role: 'participant' as const,
          area: normalizedParticipant.area,
          avatar: normalizedParticipant.avatar,
          bio: normalizedParticipant.bio,
          participantId: normalizedParticipant.id
        } : null);
        if (normalizedUser && normalizedParticipant) {
          const resolvedToken = json.token || getSessionAuthToken() || `session-${Date.now()}`;
          setSessionAuthToken(resolvedToken);
          this.invalidateCache();
          return {
            ...json,
            user: normalizedUser,
            participant: normalizedParticipant,
            token: resolvedToken,
            success: true,
            rejected: false
          } as AuthResponse;
        }
      }
      return {
        token: '',
        user: null as any,
        success: false,
        rejected: true,
        message: json?.message || json?.error || 'Registration failed.'
      };
    } catch (err: any) {
      return {
        token: '',
        user: null as any,
        success: false,
        rejected: true,
        message: this.formatNetworkError(err, 'Unable to reach server database to save registration. Please try again.')
      };
    }
  }

  async googleLogin(profile: {
    email: string;
    name: string;
    avatar?: string;
    phone?: string;
    area?: string;
    googleId?: string;
    accessToken?: string;
    idToken?: string;
    firebaseIdToken?: string;
  }): Promise<AuthResponse | null> {
    try {
      const res = await this.fetchWithTimeout('/auth/google/login', {
        method: 'POST',
        body: JSON.stringify(profile)
      });
      if (res.ok) {
        const data = (await res.json()) as AuthResponse;
        if (data.token) setSessionAuthToken(data.token);
        this.invalidateCache();
        return data;
      }
      return null;
    } catch {
      return null;
    }
  }

  async logout(): Promise<void> {
    try {
      const token = getSessionAuthToken();
      if (token) {
        await this.fetchWithTimeout('/auth/logout', { method: 'POST' }).catch(() => {});
      }
    } finally {
      clearSessionAuthToken();
      this.invalidateCache();
    }
  }

  async getCurrentUser(token?: string): Promise<(AuthResponse & { isAuthenticated?: boolean }) | null> {
    try {
      const activeToken = token || getSessionAuthToken();
      if (!activeToken) return null;
      const res = await this.fetchWithTimeout('/auth/me', {
        headers: {
          Authorization: `Bearer ${activeToken}`
        }
      });
      if (res.ok) {
        return await res.json();
      }
      return null;
    } catch {
      return null;
    }
  }

  // --- Events ---
  async getEvents(): Promise<ShuffleEvent[] | null> {
    return this.cachedFetchJson<ShuffleEvent[]>('/events', 20000);
  }

  async createEvent(event: ShuffleEvent): Promise<ShuffleEvent | null> {
    try {
      const res = await this.fetchWithTimeout('/events', {
        method: 'POST',
        body: JSON.stringify(event)
      });
      if (res.ok) {
        this.invalidateCache('/events');
        return (await res.json()) as ShuffleEvent;
      }
      return null;
    } catch {
      return null;
    }
  }

  async updateEvent(id: string, updates: Partial<ShuffleEvent>): Promise<ShuffleEvent | null> {
    try {
      const res = await this.fetchWithTimeout(`/events/${id}`, {
        method: 'PUT',
        body: JSON.stringify(updates)
      });
      if (res.ok) {
        this.invalidateCache('/events');
        return (await res.json()) as ShuffleEvent;
      }
      return null;
    } catch {
      return null;
    }
  }

  async duplicateEvent(id: string, newId?: string): Promise<ShuffleEvent | null> {
    try {
      const res = await this.fetchWithTimeout(`/events/${id}/duplicate`, {
        method: 'POST',
        body: newId ? JSON.stringify({ newId }) : undefined
      });
      if (res.ok) {
        this.invalidateCache('/events');
        return (await res.json()) as ShuffleEvent;
      }
      return null;
    } catch {
      return null;
    }
  }

  async deleteEvent(id: string): Promise<boolean> {
    try {
      const res = await this.fetchWithTimeout(`/events/${id}`, {
        method: 'DELETE'
      });
      if (res.ok) {
        this.invalidateCache('/events');
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }

  // --- Games ---
  async getGames(): Promise<Game[] | null> {
    return this.cachedFetchJson<Game[]>('/games', 30000);
  }

  async createGame(game: Game): Promise<Game | null> {
    try {
      const res = await this.fetchWithTimeout('/games', {
        method: 'POST',
        body: JSON.stringify(game)
      });
      if (res.ok) {
        this.invalidateCache('/games');
        return (await res.json()) as Game;
      }
      return null;
    } catch {
      return null;
    }
  }

  async updateGame(id: string, updates: Partial<Game>): Promise<Game | null> {
    try {
      const res = await this.fetchWithTimeout(`/games/${id}`, {
        method: 'PUT',
        body: JSON.stringify(updates)
      });
      if (res.ok) {
        this.invalidateCache('/games');
        return (await res.json()) as Game;
      }
      return null;
    } catch {
      return null;
    }
  }

  async toggleGameActive(id: string): Promise<Game | null> {
    try {
      const res = await this.fetchWithTimeout(`/games/${id}/toggle-active`, {
        method: 'PATCH'
      });
      if (res.ok) {
        this.invalidateCache('/games');
        return (await res.json()) as Game;
      }
      return null;
    } catch {
      return null;
    }
  }

  async deleteGame(id: string): Promise<boolean> {
    try {
      const res = await this.fetchWithTimeout(`/games/${id}`, {
        method: 'DELETE'
      });
      if (res.ok) {
        this.invalidateCache('/games');
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }

  // --- Participants ---
  async getParticipants(search?: string): Promise<Participant[] | null> {
    const query = search ? `?search=${encodeURIComponent(search)}` : '';
    return this.cachedFetchJson<Participant[]>(`/participants${query}`, 20000);
  }

  async createParticipant(participant: Participant): Promise<Participant | null> {
    try {
      const res = await this.fetchWithTimeout('/participants', {
        method: 'POST',
        body: JSON.stringify(participant)
      });
      if (res.ok) {
        this.invalidateCache('/participants');
        return (await res.json()) as Participant;
      }
      return null;
    } catch {
      return null;
    }
  }

  async updateParticipant(id: string, updates: Partial<Participant>): Promise<Participant | null> {
    try {
      const res = await this.fetchWithTimeout(`/participants/${id}`, {
        method: 'PUT',
        body: JSON.stringify(updates)
      });
      if (res.ok) {
        this.invalidateCache('/participants');
        return (await res.json()) as Participant;
      }
      return null;
    } catch {
      return null;
    }
  }

  async deleteParticipant(id: string): Promise<boolean> {
    try {
      const res = await this.fetchWithTimeout(`/participants/${id}`, {
        method: 'DELETE'
      });
      if (res.ok) {
        this.invalidateCache('/participants', '/registrations');
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }

  async checkDuplicateParticipant(email?: string, phone?: string): Promise<Participant | null> {
    try {
      const params = new URLSearchParams();
      if (email) params.append('email', email);
      if (phone) params.append('phone', phone);
      const res = await this.fetchWithTimeout(`/participants/check-duplicate?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        return data.duplicate || null;
      }
      return null;
    } catch {
      return null;
    }
  }

  async mergeParticipants(sourceId: string, targetId: string): Promise<Participant | null> {
    try {
      const res = await this.fetchWithTimeout(`/participants/merge?sourceId=${sourceId}&targetId=${targetId}`, {
        method: 'POST'
      });
      if (res.ok) {
        this.invalidateCache('/participants', '/registrations');
        return (await res.json()) as Participant;
      }
      return null;
    } catch {
      return null;
    }
  }

  // --- Registrations ---
  async getRegistrations(eventId?: string): Promise<Registration[] | null> {
    const query = eventId ? `?eventId=${encodeURIComponent(eventId)}` : '';
    return this.cachedFetchJson<Registration[]>(`/registrations${query}`, 10000);
  }

  async createRegistration(reg: Registration): Promise<Registration | null> {
    try {
      const res = await this.fetchWithTimeout('/registrations', {
        method: 'POST',
        body: JSON.stringify(reg)
      });
      if (res.ok) {
        this.invalidateCache('/registrations', '/participants');
        return (await res.json()) as Registration;
      }
      return null;
    } catch {
      return null;
    }
  }

  async bulkImportRegistrations(registrations: Registration[]): Promise<boolean> {
    try {
      const res = await this.fetchWithTimeout('/registrations/bulk-import', {
        method: 'POST',
        body: JSON.stringify(registrations)
      });
      if (res.ok) {
        this.invalidateCache('/registrations', '/participants');
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }

  async updateAttendance(registrationId: string, status: AttendanceStatus): Promise<Registration | null> {
    try {
      const res = await this.fetchWithTimeout(`/registrations/${registrationId}/attendance?status=${encodeURIComponent(status)}`, {
        method: 'PATCH'
      });
      if (res.ok) {
        this.invalidateCache('/registrations', '/participants');
        return (await res.json()) as Registration;
      }
      return null;
    } catch {
      return null;
    }
  }

  async updatePayment(registrationId: string, status: PaymentStatus): Promise<Registration | null> {
    try {
      const res = await this.fetchWithTimeout(`/registrations/${registrationId}/payment?status=${encodeURIComponent(status)}`, {
        method: 'PATCH'
      });
      if (res.ok) {
        this.invalidateCache('/registrations');
        return (await res.json()) as Registration;
      }
      return null;
    } catch {
      return null;
    }
  }

  async toggleGamePlayed(registrationId: string, gameId: string): Promise<Registration | null> {
    try {
      const res = await this.fetchWithTimeout(`/registrations/${registrationId}/toggle-game?gameId=${encodeURIComponent(gameId)}`, {
        method: 'POST'
      });
      if (res.ok) {
        this.invalidateCache('/registrations', '/games', '/participants');
        return (await res.json()) as Registration;
      }
      return null;
    } catch {
      return null;
    }
  }

  async updateRegistrationGames(registrationId: string, gameIds: string[]): Promise<Registration | null> {
    try {
      const res = await this.fetchWithTimeout(`/registrations/${registrationId}/games`, {
        method: 'POST',
        body: JSON.stringify({ gameIds })
      });
      if (res.ok) {
        this.invalidateCache('/registrations', '/games', '/participants');
        return (await res.json()) as Registration;
      }
      return null;
    } catch {
      return null;
    }
  }

  async updateRegistration(id: string, updates: Partial<Registration>): Promise<Registration | null> {
    try {
      const res = await this.fetchWithTimeout(`/registrations/${id}`, {
        method: 'PUT',
        body: JSON.stringify(updates)
      });
      if (res.ok) {
        this.invalidateCache('/registrations', '/participants');
        return (await res.json()) as Registration;
      }
      return null;
    } catch {
      return null;
    }
  }

  async cancelRegistrationStatus(id: string): Promise<Registration | null> {
    try {
      const res = await this.fetchWithTimeout(`/registrations/${id}/cancel`, {
        method: 'PATCH'
      });
      if (res.ok) {
        this.invalidateCache('/registrations', '/participants');
        return (await res.json()) as Registration;
      }
      return null;
    } catch {
      return null;
    }
  }

  async addWalkIn(eventId: string, data: { name: string; phone: string; email: string; area: string; paxCount: number; paymentStatus: PaymentStatus; guests?: { id: string; name: string }[]; amountPaid?: number; notes?: string }): Promise<Registration | null> {
    try {
      const res = await this.fetchWithTimeout(`/registrations/walk-in?eventId=${encodeURIComponent(eventId)}`, {
        method: 'POST',
        body: JSON.stringify(data)
      });
      if (res.ok) {
        this.invalidateCache('/registrations', '/participants');
        return (await res.json()) as Registration;
      }
      return null;
    } catch {
      return null;
    }
  }

  async cancelRegistration(id: string): Promise<boolean> {
    try {
      const res = await this.fetchWithTimeout(`/registrations/${id}`, {
        method: 'DELETE'
      });
      if (res.ok) {
        this.invalidateCache('/registrations', '/participants');
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }

  // --- Community: Feedback, Reports, Volunteers ---
  async getFeedback(): Promise<EventFeedback[] | null> {
    return this.cachedFetchJson<EventFeedback[]>('/community/feedback', 20000);
  }

  async submitFeedback(feedback: EventFeedback): Promise<EventFeedback | null> {
    try {
      const res = await this.fetchWithTimeout('/community/feedback', {
        method: 'POST',
        body: JSON.stringify(feedback)
      });
      if (res.ok) {
        this.invalidateCache('/community/feedback');
        return (await res.json()) as EventFeedback;
      }
      return null;
    } catch {
      return null;
    }
  }

  async getCommunityStats(): Promise<CommunityStats | null> {
    return this.cachedFetchJson<CommunityStats>('/community/stats', 5000);
  }

  async updateCommunityStats(updates: Partial<CommunityStats>): Promise<CommunityStats | null> {
    try {
      const res = await this.fetchWithTimeout('/community/stats', {
        method: 'PUT',
        body: JSON.stringify(updates)
      });
      if (res.ok) {
        this.invalidateCache('/community/stats');
        return (await res.json()) as CommunityStats;
      }
      return null;
    } catch {
      return null;
    }
  }

  async getReports(): Promise<SafetyReport[] | null> {
    return this.cachedFetchJson<SafetyReport[]>('/community/reports', 20000);
  }

  async submitReport(report: SafetyReport): Promise<SafetyReport | null> {
    try {
      const res = await this.fetchWithTimeout('/community/reports', {
        method: 'POST',
        body: JSON.stringify(report)
      });
      if (res.ok) {
        this.invalidateCache('/community/reports');
        return (await res.json()) as SafetyReport;
      }
      return null;
    } catch {
      return null;
    }
  }

  async updateReportStatus(id: string, status: string, notes?: string): Promise<SafetyReport | null> {
    try {
      const params = new URLSearchParams({ status });
      if (notes) params.append('notes', notes);
      const res = await this.fetchWithTimeout(`/community/reports/${id}/status?${params.toString()}`, {
        method: 'PATCH'
      });
      if (res.ok) {
        this.invalidateCache('/community/reports');
        return (await res.json()) as SafetyReport;
      }
      return null;
    } catch {
      return null;
    }
  }

  async getVolunteers(): Promise<VolunteerApplication[] | null> {
    return this.cachedFetchJson<VolunteerApplication[]>('/community/volunteers', 20000);
  }

  async submitVolunteer(app: VolunteerApplication): Promise<VolunteerApplication | null> {
    try {
      const res = await this.fetchWithTimeout('/community/volunteers', {
        method: 'POST',
        body: JSON.stringify(app)
      });
      if (res.ok) {
        this.invalidateCache('/community/volunteers');
        return (await res.json()) as VolunteerApplication;
      }
      return null;
    } catch {
      return null;
    }
  }

  async updateVolunteerStatus(id: string, status: VolunteerStatus): Promise<VolunteerApplication | null> {
    try {
      const res = await this.fetchWithTimeout(`/community/volunteers/${id}/status?status=${encodeURIComponent(status)}`, {
        method: 'PATCH'
      });
      if (res.ok) {
        this.invalidateCache('/community/volunteers', '/admin/volunteers');
        return (await res.json()) as VolunteerApplication;
      }
      return null;
    } catch {
      return null;
    }
  }

  // --- Volunteer Tracking & Roster Management ---
  async getTrackedVolunteers(): Promise<VolunteerRecord[] | null> {
    return this.cachedFetchJson<VolunteerRecord[]>('/admin/volunteers', 15000);
  }

  async createTrackedVolunteer(vol: Partial<VolunteerRecord>): Promise<VolunteerRecord | null> {
    try {
      const res = await this.fetchWithTimeout('/admin/volunteers', {
        method: 'POST',
        body: JSON.stringify(vol)
      });
      if (res.ok) {
        this.invalidateCache('/admin/volunteers');
        return (await res.json()) as VolunteerRecord;
      }
      return null;
    } catch {
      return null;
    }
  }

  async updateTrackedVolunteer(id: string, updates: Partial<VolunteerRecord>): Promise<VolunteerRecord | null> {
    try {
      const res = await this.fetchWithTimeout(`/admin/volunteers/${encodeURIComponent(id)}`, {
        method: 'PUT',
        body: JSON.stringify(updates)
      });
      if (res.ok) {
        this.invalidateCache('/admin/volunteers');
        return (await res.json()) as VolunteerRecord;
      }
      return null;
    } catch {
      return null;
    }
  }

  async adjustVolunteerQuota(
    id: string,
    payload: {
      eventsDelta?: number;
      manualEventsCount?: number;
      usedDelta?: number;
      freeEventsUsed?: number;
      lastVolunteeredEventTitle?: string;
      lastVolunteeredDate?: string;
    }
  ): Promise<VolunteerRecord | null> {
    try {
      const res = await this.fetchWithTimeout(`/admin/volunteers/${encodeURIComponent(id)}/quota`, {
        method: 'PATCH',
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        this.invalidateCache('/admin/volunteers');
        return (await res.json()) as VolunteerRecord;
      }
      return null;
    } catch {
      return null;
    }
  }

  async deleteTrackedVolunteer(id: string): Promise<boolean> {
    try {
      const res = await this.fetchWithTimeout(`/admin/volunteers/${encodeURIComponent(id)}`, {
        method: 'DELETE'
      });
      if (res.ok) {
        this.invalidateCache('/admin/volunteers', '/events');
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }

  async assignEventVolunteers(
    eventId: string,
    volunteerIds: string[]
  ): Promise<{ success: boolean; event?: ShuffleEvent; volunteers?: VolunteerRecord[] } | null> {
    try {
      const res = await this.fetchWithTimeout(`/events/${encodeURIComponent(eventId)}/volunteers`, {
        method: 'PUT',
        body: JSON.stringify({ volunteerIds })
      });
      if (res.ok) {
        this.invalidateCache('/events', '/admin/volunteers');
        return await res.json();
      }
      return null;
    } catch {
      return null;
    }
  }

  async emailAllVolunteers(payload: VolunteerEmailRequest): Promise<VolunteerEmailResult> {
    try {
      const res = await this.fetchWithTimeout(
        '/admin/volunteers/email-all',
        {
          method: 'POST',
          body: JSON.stringify(payload)
        },
        45000
      );
      const data = await res.json().catch(() => null);
      if (res.ok && data) {
        this.invalidateCache('/notifications', '/audit-logs');
        return data as VolunteerEmailResult;
      }
      return {
        success: false,
        totalRecipients: data?.totalRecipients || 0,
        emailSentCount: data?.emailSentCount || 0,
        failedCount: data?.failedCount || 0,
        recipients: Array.isArray(data?.recipients) ? data.recipients : [],
        message: data?.message || data?.error || `Failed to dispatch volunteer email (HTTP ${res.status})`
      };
    } catch (err: any) {
      return {
        success: false,
        totalRecipients: 0,
        emailSentCount: 0,
        failedCount: 0,
        recipients: [],
        message: this.formatNetworkError(err, 'Failed to dispatch volunteer emails. Please try again.')
      };
    }
  }

  // --- Audit Logs & Notifications ---
  async getAuditLogs(): Promise<AuditLog[] | null> {
    return this.cachedFetchJson<AuditLog[]>('/audit-logs', 15000);
  }

  async createAuditLog(log: AuditLog): Promise<AuditLog | null> {
    try {
      const res = await this.fetchWithTimeout('/audit-logs', {
        method: 'POST',
        body: JSON.stringify(log)
      });
      if (res.ok) {
        this.invalidateCache('/audit-logs');
        return (await res.json()) as AuditLog;
      }
      return null;
    } catch {
      return null;
    }
  }

  async getNotifications(): Promise<NotificationItem[] | null> {
    return this.cachedFetchJson<NotificationItem[]>('/notifications', 15000);
  }

  async markNotificationRead(id: string): Promise<boolean> {
    try {
      const res = await this.fetchWithTimeout(`/notifications/${id}/read`, {
        method: 'PATCH'
      });
      if (res.ok) {
        this.invalidateCache('/notifications');
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }

  async markAllNotificationsRead(): Promise<boolean> {
    try {
      const res = await this.fetchWithTimeout('/notifications/mark-all-read', {
        method: 'POST'
      });
      if (res.ok) {
        this.invalidateCache('/notifications');
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }

  async dismissNotification(id: string): Promise<boolean> {
    try {
      const res = await this.fetchWithTimeout(`/notifications/${id}`, {
        method: 'DELETE'
      });
      if (res.ok) {
        this.invalidateCache('/notifications');
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }

  async sendEventEmailBroadcast(req: EventEmailBroadcastRequest): Promise<{
    success: boolean;
    eventId?: string;
    eventTitle?: string;
    totalRecipients?: number;
    emailSentCount?: number;
    sentCount?: number;
    failedCount?: number;
    durationMs?: number;
    recipients?: any[];
    message?: string;
  } | null> {
    try {
      const res = await this.fetchWithTimeout(
        '/notifications/event-broadcast',
        {
          method: 'POST',
          body: JSON.stringify(req)
        },
        45000
      );
      const data = await res.json().catch(() => null);
      if (res.ok && data) {
        this.invalidateCache('/notifications', '/registrations');
        return data;
      }
      return {
        success: false,
        emailSentCount: data?.emailSentCount || 0,
        sentCount: data?.emailSentCount || 0,
        totalRecipients: data?.totalRecipients || 0,
        recipients: Array.isArray(data?.recipients) ? data.recipients : [],
        message: data?.message || data?.error || `Broadcast failed (HTTP ${res.status})`
      };
    } catch (err: any) {
      return {
        success: false,
        emailSentCount: 0,
        sentCount: 0,
        message: this.formatNetworkError(err, 'Broadcast request failed. Please try again.')
      };
    }
  }

  async pushEventNotification(eventId: string, req: EventEmailBroadcastRequest): Promise<{ success: boolean; message?: string; recipients?: any[]; emailSentCount?: number } | null> {
    try {
      const res = await this.fetchWithTimeout(
        `/events/${encodeURIComponent(eventId)}/push-notification`,
        {
          method: 'POST',
          body: JSON.stringify(req)
        },
        45000
      );
      const data = await res.json().catch(() => null);
      if (res.ok && data) {
        this.invalidateCache('/notifications', '/registrations');
        return data;
      }
      return {
        success: false,
        message: data?.message || data?.error || `Push notification failed (HTTP ${res.status})`
      };
    } catch (err: any) {
      return {
        success: false,
        message: this.formatNetworkError(err, 'Push notification request failed.')
      };
    }
  }

  async sendEventReminder(eventId: string, note?: string): Promise<boolean> {
    try {
      const res = await this.fetchWithTimeout(
        `/notifications/send-reminder/${eventId}${note ? `?note=${encodeURIComponent(note)}` : ''}`,
        {
          method: 'POST'
        },
        45000
      );
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success !== false) {
        this.invalidateCache('/notifications');
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }

  async sendRegistrationConfirmationEmail(registrationId: string, registrationData?: Registration, eventData?: ShuffleEvent): Promise<boolean> {
    try {
      const res = await this.fetchWithTimeout(`/notifications/registration-confirmation/${registrationId}`, {
        method: 'POST',
        body: JSON.stringify({ registration: registrationData, event: eventData })
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success === true) {
        this.invalidateCache('/notifications', '/registrations');
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }

  async sendCommunityAnnouncement(
    title: string,
    message: string,
    sendEmail: boolean = true
  ): Promise<{
    success: boolean;
    sentCount?: number;
    totalParticipants?: number;
    message?: string;
    notification?: NotificationItem;
  }> {
    try {
      const res = await this.fetchWithTimeout(
        '/notifications/community-announcement',
        {
          method: 'POST',
          body: JSON.stringify({ title, message, sendEmail })
        },
        45000
      );
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success !== false) {
        this.invalidateCache('/notifications');
        return {
          success: true,
          sentCount: data?.sentCount,
          totalParticipants: data?.totalParticipants,
          message: data?.message,
          notification: data?.notification
        };
      }
      return {
        success: false,
        message: data?.message || data?.error || `Announcement failed (HTTP ${res.status})`
      };
    } catch (err: any) {
      return {
        success: false,
        message: this.formatNetworkError(err, 'Failed to send announcement.')
      };
    }
  }

  // --- Backend Google Multi-Account & Registration Verification ---
  async getGoogleDeviceAccounts(): Promise<{ accounts: any[]; registeredEmails: string[] }> {
    try {
      const res = await this.fetchWithTimeout('/auth/google/device-accounts');
      if (res.ok) {
        return await res.json();
      }
    } catch {
      // fallback handled in caller
    }
    return { accounts: [], registeredEmails: [] };
  }

  async addGoogleDeviceAccount(account: {
    email: string;
    name: string;
    avatar?: string;
    phone?: string;
    area?: string;
  }): Promise<{ accounts: any[]; registeredEmails: string[] }> {
    try {
      const res = await this.fetchWithTimeout('/auth/google/device-accounts', {
        method: 'POST',
        body: JSON.stringify(account)
      });
      if (res.ok) {
        return await res.json();
      }
    } catch {
      // fallback
    }
    return { accounts: [], registeredEmails: [] };
  }

  async googleSignUp(profile: {
    email: string;
    name: string;
    avatar?: string;
    phone?: string;
    area?: string;
    bio?: string;
    googleId?: string;
    accessToken?: string;
    idToken?: string;
    firebaseIdToken?: string;
  }): Promise<{ success: boolean; message: string; token?: string; user?: any; participant?: any }> {
    try {
      const res = await this.fetchWithTimeout('/auth/google/signup', {
        method: 'POST',
        body: JSON.stringify(profile)
      }, this.authTimeoutMs);
      const data = await res.json().catch(() => null);
      if (res.ok && data && data.success !== false && data.user) {
        const resolvedToken = data.token || getSessionAuthToken() || `session-${Date.now()}`;
        setSessionAuthToken(resolvedToken);
        this.invalidateCache();
        return {
          ...data,
          token: resolvedToken,
          success: true
        };
      }
      return {
        success: false,
        message: data?.message || data?.error || 'Failed to sign up with Google. Please try again.'
      };
    } catch (e: any) {
      return { success: false, message: this.formatNetworkError(e, 'Failed to sign up with Google. Please try again.') };
    }
  }

  async googleLoginCheck(profileOrEmail: string | {
    email: string;
    name?: string;
    avatar?: string;
    googleId?: string;
    accessToken?: string;
    idToken?: string;
    firebaseIdToken?: string;
  }): Promise<{
    success: boolean;
    message: string;
    code?: string;
    token?: string;
    user?: any;
    participant?: any;
  }> {
    try {
      const payload = typeof profileOrEmail === 'string'
        ? { email: profileOrEmail }
        : profileOrEmail;
      const res = await this.fetchWithTimeout('/auth/google/login', {
        method: 'POST',
        body: JSON.stringify(payload)
      }, this.authTimeoutMs);
      const data = await res.json().catch(() => null);
      if (res.ok && data && data.success !== false && data.user) {
        const resolvedToken = data.token || getSessionAuthToken() || `session-${Date.now()}`;
        setSessionAuthToken(resolvedToken);
        this.invalidateCache();
        return {
          ...data,
          token: resolvedToken,
          success: true
        };
      }
      return {
        success: false,
        code: data?.code,
        message: data?.message || data?.error || 'Google login failed. Please try again.'
      };
    } catch (e: any) {
      return { success: false, message: this.formatNetworkError(e, 'Google login failed. Please try again.'), code: 'NETWORK_ERROR' };
    }
  }

  // --- Email OTP Verification API ---
  private async parseSafeJsonResponse(res: Response): Promise<{ isHtml: boolean; data: any }> {
    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    const rawText = await res.text().catch(() => '');
    const trimmed = rawText.trim().toLowerCase();
    const looksLikeHtml = contentType.includes('text/html') || trimmed.startsWith('<!doctype') || trimmed.startsWith('<html');
    if (looksLikeHtml) {
      return { isHtml: true, data: null };
    }
    try {
      return { isHtml: false, data: rawText ? JSON.parse(rawText) : null };
    } catch {
      return { isHtml: false, data: null };
    }
  }

  async sendOtp(email: string, name?: string): Promise<{
    success: boolean;
    message: string;
    email?: string;
    expiresInSeconds?: number;
    provider?: string;
    previewUrl?: string;
  }> {
    try {
      const res = await this.fetchWithTimeout('/auth/otp/send', {
        method: 'POST',
        body: JSON.stringify({ email, name })
      }, this.authTimeoutMs);
      const { isHtml, data } = await this.parseSafeJsonResponse(res);
      if (isHtml) {
        return {
          success: false,
          message: 'Server returned an unexpected HTML response while waking up. Please wait a few seconds and try again.'
        };
      }
      if (data && typeof data.success === 'boolean') {
        return {
          ...data,
          message: data.message || data.error || (data.success ? 'Verification email sent.' : 'Failed to send verification email.')
        };
      }
      return {
        success: false,
        message: data?.message || data?.error || `Failed to send verification email (HTTP ${res.status}). Please try again.`
      };
    } catch (e: any) {
      return { success: false, message: this.formatNetworkError(e, 'Failed to send verification email. Please try again.') };
    }
  }

  async verifyOtp(email: string, otp: string): Promise<{
    success: boolean;
    message: string;
    verified?: boolean;
    email?: string;
  }> {
    try {
      const res = await this.fetchWithTimeout('/auth/otp/verify', {
        method: 'POST',
        body: JSON.stringify({ email, otp })
      }, this.authTimeoutMs);
      const { isHtml, data } = await this.parseSafeJsonResponse(res);
      if (isHtml) {
        return {
          success: false,
          message: 'Server returned an unexpected HTML response while waking up. Please try again.'
        };
      }
      if (data && typeof data.success === 'boolean') {
        return {
          ...data,
          message: data.message || data.error || (data.success ? 'Email verified.' : 'Invalid verification code.')
        };
      }
      return {
        success: false,
        message: data?.message || data?.error || `Failed to verify OTP code (HTTP ${res.status}).`
      };
    } catch (e: any) {
      return { success: false, message: this.formatNetworkError(e, 'Failed to verify OTP code. Please try again.') };
    }
  }

  async checkOtpStatus(email: string): Promise<{ success: boolean; verified: boolean }> {
    try {
      const res = await this.fetchWithTimeout(`/auth/otp/status?email=${encodeURIComponent(email)}`);
      if (res.ok) {
        return await res.json();
      }
    } catch {
      // fallback
    }
    return { success: true, verified: false };
  }

  // --- Database Admins Table Verification ---
  async getAdmins(): Promise<any[]> {
    try {
      const res = await this.fetchWithTimeout('/admins');
      if (res.ok) {
        const json = await res.json();
        if (Array.isArray(json)) return json;
        if (json && Array.isArray(json.admins)) return json.admins;
      }
    } catch {}
    return [];
  }

  async checkAdmin(emailOrPhone: string): Promise<{ isAdmin: boolean; admin?: any }> {
    try {
      const res = await this.fetchWithTimeout(`/admins/check?email=${encodeURIComponent(emailOrPhone)}`);
      if (res.ok) {
        return await res.json();
      }
    } catch {}
    return { isAdmin: false };
  }

  // --- Identify Current Logged In Individual ---
  async identifyCurrentUser(): Promise<{ success: boolean; isAuthenticated?: boolean; user?: any; participant?: any; role?: string; isAdmin?: boolean }> {
    try {
      const token = getSessionAuthToken();
      if (!token) return { success: false, isAuthenticated: false };
      const res = await this.fetchWithTimeout('/auth/me', {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });
      if (res.ok) {
        return await res.json();
      }
      if (res.status === 401) {
        clearSessionAuthToken();
      }
    } catch {}
    return { success: false, isAuthenticated: false };
  }

  // --- Real Outbound Email & WhatsApp Communications ---
  async getCommunicationsConfig(): Promise<any> {
    try {
      const res = await this.fetchWithTimeout('/communications/config');
      const { isHtml, data } = await this.parseSafeJsonResponse(res);
      if (!isHtml && data) return data;
    } catch {}
    return null;
  }

  async updateCommunicationsConfig(config: any): Promise<{ success: boolean; message?: string; [key: string]: any }> {
    try {
      const res = await this.fetchWithTimeout('/communications/config', {
        method: 'POST',
        body: JSON.stringify(config)
      });
      const { isHtml, data } = await this.parseSafeJsonResponse(res);
      if (isHtml) {
        return { success: false, message: 'Server returned an unexpected HTML response.' };
      }
      if (data) return data;
      return { success: false, message: `Failed to save configuration (HTTP ${res.status})` };
    } catch (err: any) {
      return { success: false, message: this.formatNetworkError(err, 'Network error updating communications config') };
    }
  }

  async setGmailToken(accessToken: string, email: string, expiresIn: number = 3500): Promise<{
    success: boolean;
    gmailConnected?: boolean;
    gmailEmail?: string;
    message?: string;
  }> {
    try {
      const res = await this.fetchWithTimeout('/communications/set-gmail-token', {
        method: 'POST',
        body: JSON.stringify({ accessToken, email, expiresIn })
      });
      const { isHtml, data } = await this.parseSafeJsonResponse(res);
      if (isHtml) {
        return { success: false, message: 'Unexpected HTML response linking Gmail OAuth token.' };
      }
      if (data) return data;
      return { success: false, message: `Failed to link Gmail token (HTTP ${res.status})` };
    } catch (err: any) {
      return { success: false, message: this.formatNetworkError(err, 'Failed to link Gmail OAuth token.') };
    }
  }

  async getGmailStatus(): Promise<{ success: boolean; gmailConnected: boolean; gmailEmail?: string }> {
    try {
      const res = await this.fetchWithTimeout('/communications/gmail-status');
      if (res.ok) {
        return await res.json();
      }
    } catch {}
    return { success: false, gmailConnected: false };
  }

  async testSendEmail(toEmail: string, subject?: string, message?: string): Promise<any> {
    try {
      const res = await this.fetchWithTimeout('/communications/test-email', {
        method: 'POST',
        body: JSON.stringify({ toEmail, subject, message })
      }, this.authTimeoutMs);
      const { isHtml, data } = await this.parseSafeJsonResponse(res);
      if (isHtml) {
        return { success: false, error: 'Server returned HTML while waking up. Please try again.' };
      }
      if (data) return data;
      return { success: false, error: `Failed to send test email (HTTP ${res.status})` };
    } catch (err: any) {
      return { success: false, error: this.formatNetworkError(err, 'Failed to send test email') };
    }
  }

  async testSendWhatsApp(toPhone: string, messageText?: string): Promise<any> {
    try {
      const res = await this.fetchWithTimeout('/communications/test-whatsapp', {
        method: 'POST',
        body: JSON.stringify({ toPhone, messageText })
      });
      if (res.ok) return await res.json();
    } catch (err: any) {
      return { success: false, error: this.formatNetworkError(err, 'Failed to test WhatsApp') };
    }
    return { success: false, error: 'Failed to test WhatsApp' };
  }
}

export const api = new ApiService();

