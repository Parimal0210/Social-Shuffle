import React, { useState, useEffect, useRef, Suspense, lazy, ComponentType, useCallback } from 'react';
import { MotionConfig } from 'motion/react';
import { AppProvider, useApp } from './context/AppContext';
import { Header } from './components/Header';
import { AdminSidebar, AdminViewSection } from './components/admin/AdminSidebar';
import { AdminVolunteers } from './components/admin/AdminVolunteers';
import { DirectionalTabPanel } from './components/common/MotionPrimitives';
import { NotificationItem } from './types';

const PARTICIPANT_TAB_ORDER: ParticipantTab[] = ['home', 'profile', 'events', 'community'];
const ADMIN_SECTION_ORDER: AdminViewSection[] = [
  'dashboard',
  'events',
  'attendance',
  'participants',
  'games',
  'analytics',
  'feedback',
  'reports',
  'volunteers',
  'import_export',
  'audit'
];

const lazyWithRetry = <T extends ComponentType<any>>(
  importer: () => Promise<{ default: T }>
) =>
  lazy(async () => {
    let lastError: unknown;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        return await importer();
      } catch (err) {
        lastError = err;
        if (attempt < 2) {
          await new Promise(resolve => setTimeout(resolve, 250 * (attempt + 1)));
        }
      }
    }
    throw lastError;
  });

// Lazy-loaded Admin Components (split out recharts/xlsx/admin code from participant initial load)
const AdminDashboard = lazyWithRetry(() => import('./components/admin/AdminDashboard').then(m => ({ default: m.AdminDashboard })));
const AdminEvents = lazyWithRetry(() => import('./components/admin/AdminEvents').then(m => ({ default: m.AdminEvents })));
const AdminAttendance = lazyWithRetry(() => import('./components/admin/AdminAttendance').then(m => ({ default: m.AdminAttendance })));
const AdminParticipants = lazyWithRetry(() => import('./components/admin/AdminParticipants').then(m => ({ default: m.AdminParticipants })));
const AdminGames = lazyWithRetry(() => import('./components/admin/AdminGames').then(m => ({ default: m.AdminGames })));
const AdminAnalytics = lazyWithRetry(() => import('./components/admin/AdminAnalytics').then(m => ({ default: m.AdminAnalytics })));
const AdminCommunityFeedback = lazyWithRetry(() => import('./components/admin/AdminCommunityFeedback').then(m => ({ default: m.AdminCommunityFeedback })));
const AdminSafetyReports = lazyWithRetry(() => import('./components/admin/AdminSafetyReports').then(m => ({ default: m.AdminSafetyReports })));
const AdminImportExport = lazyWithRetry(() => import('./components/admin/AdminImportExport').then(m => ({ default: m.AdminImportExport })));
const AdminAuditLog = lazyWithRetry(() => import('./components/admin/AdminAuditLog').then(m => ({ default: m.AdminAuditLog })));
const AdminAnnouncementModal = lazyWithRetry(() => import('./components/admin/AdminAnnouncementModal').then(m => ({ default: m.AdminAnnouncementModal })));

// Participant Components
import { ParticipantNav, ParticipantTab } from './components/participant/ParticipantNav';
import { ParticipantHome } from './components/participant/ParticipantHome';
import { ParticipantEvents } from './components/participant/ParticipantEvents';
import { ParticipantCommunity } from './components/participant/ParticipantCommunity';
import { ParticipantProfile } from './components/participant/ParticipantProfile';
import { ParticipantFooter } from './components/participant/ParticipantFooter';
const AuthModal = lazyWithRetry(() => import('./components/auth/AuthModal').then(m => ({ default: m.AuthModal })));

const AppContent: React.FC = () => {
  const { userRole, role, isAdminUser, isAuthenticated, currentUser, homeNavCounter, reportsList, volunteersList, recordTabVisit } = useApp();

  // Admin Navigation State
  const [adminSection, setAdminSectionState] = useState<AdminViewSection>('dashboard');
  const [adminDirection, setAdminDirection] = useState<number>(1);
  const [targetAttendanceEventId, setTargetAttendanceEventId] = useState<string | undefined>();
  const [targetImportEventId, setTargetImportEventId] = useState<string | undefined>();
  const [triggerCreateEvent, setTriggerCreateEvent] = useState(false);
  const [triggerAddGame, setTriggerAddGame] = useState(false);
  const [isAnnouncementModalOpen, setIsAnnouncementModalOpen] = useState(false);

  // Participant Navigation State
  const [participantTab, setParticipantTabState] = useState<ParticipantTab>('home');
  const [participantDirection, setParticipantDirection] = useState<number>(1);
  const [preselectedEventId, setPreselectedEventId] = useState<string | undefined>();

  const setParticipantTab = useCallback((nextTab: ParticipantTab) => {
    setParticipantTabState(prev => {
      const prevKey = prev === 'progress' ? 'profile' : prev;
      const nextKey = nextTab === 'progress' ? 'profile' : nextTab;
      if (prevKey !== nextKey) {
        const prevIdx = PARTICIPANT_TAB_ORDER.indexOf(prevKey);
        const nextIdx = PARTICIPANT_TAB_ORDER.indexOf(nextKey);
        setParticipantDirection(nextIdx >= prevIdx ? 1 : -1);
      }
      return nextTab;
    });
  }, []);

  const setAdminSection = useCallback((nextSection: AdminViewSection) => {
    setAdminSectionState(prev => {
      if (prev !== nextSection) {
        const prevIdx = ADMIN_SECTION_ORDER.indexOf(prev);
        const nextIdx = ADMIN_SECTION_ORDER.indexOf(nextSection);
        setAdminDirection(nextIdx >= prevIdx ? 1 : -1);
      }
      return nextSection;
    });
  }, []);

  // After login, registration, or auto-logoff: go straight to homepage (Home tab / Dashboard)
  const prevAuthStateRef = useRef<boolean>(isAuthenticated);
  useEffect(() => {
    if (isAuthenticated || prevAuthStateRef.current !== isAuthenticated) {
      setParticipantTab('home');
      setAdminSection('dashboard');
      setPreselectedEventId(undefined);
      prevAuthStateRef.current = isAuthenticated;
    }
  }, [isAuthenticated, currentUser?.id, setParticipantTab, setAdminSection]);

  useEffect(() => {
    if (homeNavCounter > 0) {
      setParticipantTab('home');
      setAdminSection('dashboard');
      setPreselectedEventId(undefined);
      window.scrollTo({ top: 0, left: 0, behavior: 'smooth' });
    }
  }, [homeNavCounter, setParticipantTab, setAdminSection]);

  // Ensure guest view cannot access community tab (profile tab displays guest showcase)
  useEffect(() => {
    if (!isAuthenticated && participantTab === 'community') {
      setParticipantTab('home');
    }
  }, [isAuthenticated, participantTab, setParticipantTab]);

  // STRICT ACCESS RULE:
  // - If individual's role is admin in the database admins table: show Admin View
  // - Otherwise (participant): show Participant View
  const showAdminView = isAuthenticated && isAdminUser;

  // Real-Time Tab Navigation Telemetry
  useEffect(() => {
    if (showAdminView) {
      const adminTabNames: Record<AdminViewSection, string> = {
        dashboard: 'Dashboard',
        events: 'Events & Meetups',
        attendance: 'Live Attendance',
        participants: 'Participants',
        games: 'Games Library',
        analytics: 'Analytics',
        feedback: 'Feedback',
        reports: 'Safety Reports',
        volunteers: 'Volunteers',
        import_export: 'Import / Export',
        audit: 'Audit Log'
      };
      recordTabVisit(adminTabNames[adminSection] || 'Dashboard');
    } else {
      const participantTabNames: Record<ParticipantTab, string> = {
        home: 'Community Home',
        events: 'Events RSVP Hub',
        progress: 'Player Profile',
        community: 'Pune WhatsApp Community',
        profile: 'Player Profile'
      };
      recordTabVisit(participantTabNames[participantTab] || 'Community Home');
    }
  }, [participantTab, adminSection, showAdminView]);

  // Scroll to top on actual tab/view changes without locking document scroll
  const prevTabRef = useRef(participantTab);
  const prevSectionRef = useRef(adminSection);

  useEffect(() => {
    if (prevTabRef.current !== participantTab || prevSectionRef.current !== adminSection) {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      prevTabRef.current = participantTab;
      prevSectionRef.current = adminSection;
    }
  }, [participantTab, adminSection]);

  const pendingReportsCount = reportsList.filter(r => r.status === 'New').length;
  const newVolunteersCount = volunteersList.filter(v => v.status === 'New' || v.status === 'Under Review').length;

  const handleOpenAttendanceForEvent = (eventId: string) => {
    setTargetAttendanceEventId(eventId);
    setAdminSection('attendance');
  };

  const handleOpenImportForEvent = (eventId: string) => {
    setTargetImportEventId(eventId);
    setAdminSection('import_export');
  };

  const handleSelectEventForRegistration = (eventId: string) => {
    setPreselectedEventId(eventId);
    setParticipantTab('events');
  };

  const handleSelectNotification = useCallback(
    (notif: NotificationItem) => {
      if (showAdminView) {
        const titleLower = (notif.title || '').toLowerCase();
        if (notif.type === 'admin_safety' || titleLower.includes('safety report') || titleLower.includes('confidential report')) {
          setAdminSection('reports');
        } else if (notif.type === 'admin_feedback' || titleLower.includes('feedback')) {
          setAdminSection('feedback');
        } else if (notif.type === 'admin_capacity' || titleLower.includes('seats filled')) {
          if (notif.eventId) {
            setTargetAttendanceEventId(notif.eventId);
          }
          setAdminSection('events');
        } else if (titleLower.includes('volunteer')) {
          setAdminSection('volunteers');
        }
      } else {
        if (notif.type === 'event' || notif.type === 'registration') {
          if (notif.eventId) {
            setPreselectedEventId(notif.eventId);
          }
          setParticipantTab('events');
        } else if (notif.type === 'library') {
          setParticipantTab('home');
        }
      }
    },
    [showAdminView, setAdminSection, setParticipantTab]
  );

  const resolvedParticipantKey = participantTab === 'progress' ? 'profile' : participantTab;

  return (
    <div className="min-h-screen bg-[#FDFCF4] text-[#1B1D2A] flex flex-col font-sans selection:bg-[#F8D987] selection:text-[#1B1D2A]">
      {/* Top Global Header with Role Switcher, Offline status, Persona selector */}
      <Header
        onSelectNotification={handleSelectNotification}
        onOpenAnnouncementModal={showAdminView ? () => setIsAnnouncementModalOpen(true) : undefined}
      />

      {/* Main App Body */}
      {showAdminView ? (
        <div className="flex-1 flex flex-col w-full">
          <div className="flex-1 flex flex-col lg:flex-row w-full max-w-7xl mx-auto">
          {/* Admin Sidebar Navigation (Responsive & Desktop optimized) */}
          <AdminSidebar
            currentSection={adminSection}
            onSelectSection={sec => setAdminSection(sec)}
            pendingReportsCount={pendingReportsCount}
            newVolunteersCount={newVolunteersCount}
          />

          {/* Admin Screen Container */}
          <main className="flex-1 p-4 sm:p-6 lg:p-8 overflow-x-clip">
            <Suspense
              fallback={
                <div className="space-y-4 py-4 animate-pulse">
                  <div className="h-28 rounded-[24px] bg-[#F7F1E3] border border-[#1B1D2A]/8" />
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                    {[0, 1, 2, 3].map(i => (
                      <div key={i} className="h-24 rounded-[22px] bg-[#F7F1E3] border border-[#1B1D2A]/8" />
                    ))}
                  </div>
                </div>
              }
            >
              <DirectionalTabPanel tabKey={adminSection} direction={adminDirection} axis="y">
                {adminSection === 'dashboard' && (
                  <AdminDashboard
                    onNavigate={sec => setAdminSection(sec)}
                    onOpenCreateEvent={() => {
                      setAdminSection('events');
                      setTriggerCreateEvent(true);
                    }}
                    onOpenAddGame={() => {
                      setAdminSection('games');
                      setTriggerAddGame(true);
                    }}
                    onOpenAnnouncement={() => setIsAnnouncementModalOpen(true)}
                  />
                )}

                {adminSection === 'events' && (
                  <AdminEvents
                    onOpenAttendanceForEvent={handleOpenAttendanceForEvent}
                    onOpenImportForEvent={handleOpenImportForEvent}
                    showCreateModalInitially={triggerCreateEvent}
                    onCloseCreateModalInitially={() => setTriggerCreateEvent(false)}
                  />
                )}

                {adminSection === 'attendance' && (
                  <AdminAttendance initialEventId={targetAttendanceEventId} />
                )}

                {adminSection === 'participants' && <AdminParticipants />}

                {adminSection === 'games' && (
                  <AdminGames
                    showAddModalInitially={triggerAddGame}
                    onCloseAddModalInitially={() => setTriggerAddGame(false)}
                  />
                )}

                {adminSection === 'analytics' && <AdminAnalytics />}

                {adminSection === 'feedback' && <AdminCommunityFeedback />}

                {adminSection === 'reports' && <AdminSafetyReports />}

                {adminSection === 'volunteers' && <AdminVolunteers />}

                {adminSection === 'import_export' && (
                  <AdminImportExport initialEventId={targetImportEventId} />
                )}

                {adminSection === 'audit' && <AdminAuditLog />}
              </DirectionalTabPanel>
            </Suspense>
          </main>
        </div>
      </div>
    ) : (
        <div className="flex-1 flex flex-col w-full">
          <div className="flex-1 flex flex-col w-full max-w-5xl mx-auto">
            {/* Participant Tab Navigation (Desktop top pills + mobile bottom bar) */}
            <ParticipantNav
              activeTab={participantTab}
              setActiveTab={tab => setParticipantTab(tab)}
            />

            {/* Participant Screens */}
            <main className="flex-1 p-4 sm:p-6 md:p-8 overflow-x-clip">
              <DirectionalTabPanel tabKey={resolvedParticipantKey} direction={participantDirection} axis="x">
                {participantTab === 'home' && (
                  <ParticipantHome
                    onNavigateTab={tab => setParticipantTab(tab)}
                    onSelectEventForRegistration={handleSelectEventForRegistration}
                  />
                )}

                {participantTab === 'events' && (
                  <ParticipantEvents preselectedEventId={preselectedEventId} />
                )}

                {participantTab === 'community' && <ParticipantCommunity />}

                {(participantTab === 'profile' || participantTab === 'progress') && (
                  <ParticipantProfile />
                )}
              </DirectionalTabPanel>
            </main>
          </div>

          {/* Common Footer across all participant pages (with bottom clearance for mobile nav) */}
          <div className="pb-16 md:pb-0">
            <ParticipantFooter onNavigateTab={tab => setParticipantTab(tab)} />
          </div>
        </div>
      )}

      {/* Global Participant Login & Registration Modal */}
      <Suspense fallback={null}>
        <AuthModal />
      </Suspense>

      {/* Admin Special Announcement Composer Modal */}
      {showAdminView && (
        <Suspense fallback={null}>
          <AdminAnnouncementModal
            isOpen={isAnnouncementModalOpen}
            onClose={() => setIsAnnouncementModalOpen(false)}
          />
        </Suspense>
      )}
    </div>
  );
};

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <AppProvider>
        <AppContent />
      </AppProvider>
    </MotionConfig>
  );
}
