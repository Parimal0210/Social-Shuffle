import React, { useEffect, useState, useMemo } from 'react';
import { motion } from 'motion/react';
import { Home, Calendar, Users, IdCard } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { SPRING_PLAYFUL } from '../common/MotionPrimitives';

export type ParticipantTab = 'home' | 'events' | 'progress' | 'community' | 'profile';

interface ParticipantNavProps {
  activeTab: ParticipantTab;
  setActiveTab: (tab: ParticipantTab) => void;
  upcomingCount?: number;
}

const EVENTS_VISITED_KEY = 'social_shuffle_visited_events_tab';

export const ParticipantNav: React.FC<ParticipantNavProps> = ({
  activeTab,
  setActiveTab,
  upcomingCount
}) => {
  const { isAuthenticated, events } = useApp();

  // Track whether user has visited the Events tab so green dot clears after visiting
  const [hasVisitedEvents, setHasVisitedEvents] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return sessionStorage.getItem(EVENTS_VISITED_KEY) === 'true';
    } catch {
      return false;
    }
  });

  // Compute live upcoming non-completed events count
  const activeUpcomingCount = useMemo(() => {
    if (typeof upcomingCount === 'number') return upcomingCount;
    return events.filter(e => e.status === 'upcoming' || e.status === 'active').length;
  }, [events, upcomingCount]);

  // Clear green dot as soon as Events tab is visited
  useEffect(() => {
    if (activeTab === 'events' && !hasVisitedEvents) {
      setHasVisitedEvents(true);
      try {
        sessionStorage.setItem(EVENTS_VISITED_KEY, 'true');
      } catch {}
    }
  }, [activeTab, hasVisitedEvents]);

  // Redirect 'progress' tab to 'profile' (merged view), and guest away from 'community'
  useEffect(() => {
    if (activeTab === 'progress') {
      setActiveTab('profile');
    }
    if (!isAuthenticated && activeTab === 'community') {
      setActiveTab('home');
    }
  }, [isAuthenticated, activeTab, setActiveTab]);

  // Ensure scroll to top on tab change
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  }, [activeTab]);

  const handleTabClick = (tabId: ParticipantTab) => {
    if (tabId === 'events' && !hasVisitedEvents) {
      setHasVisitedEvents(true);
      try {
        sessionStorage.setItem(EVENTS_VISITED_KEY, 'true');
      } catch {}
    }
    setActiveTab(tabId);
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  };

  const showEventsGreenDot = activeUpcomingCount > 0 && activeTab !== 'events' && !hasVisitedEvents;

  const allTabs = [
    { id: 'home' as ParticipantTab, label: 'Home', shortLabel: 'Home', icon: Home, showDot: false },
    { id: 'profile' as ParticipantTab, label: 'My Profile', shortLabel: 'My Profile', icon: IdCard, showDot: false },
    { id: 'events' as ParticipantTab, label: 'Events', shortLabel: 'Events', icon: Calendar, showDot: showEventsGreenDot },
    { id: 'community' as ParticipantTab, label: 'Community', shortLabel: 'Community', icon: Users, showDot: false }
  ];

  // Guest view: include My Profile tab to showcase features unlocked by joining
  const tabs = isAuthenticated
    ? allTabs
    : allTabs.filter(t => t.id !== 'community');

  return (
    <>
      {/* Desktop & Tablet Tab Bar */}
      <nav aria-label="Participant navigation" className="hidden md:flex items-center justify-center px-6 border-b border-[#1B1D2A]/10 bg-[#FDFCF4]/95 sticky top-[59px] z-30 backdrop-blur-md">
        <div className="flex items-center gap-2 py-2.5 max-w-4xl">
          {tabs.map(tab => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <motion.button
                key={tab.id}
                id={`tab-participant-${tab.id}`}
                onClick={() => handleTabClick(tab.id)}
                whileTap={{ scale: 0.95 }}
                className={`group relative flex items-center justify-center gap-2 py-2 px-4 rounded-full text-xs font-bold transition-colors font-heading cursor-pointer ${
                  isActive
                    ? 'text-[#FDFCF4]'
                    : 'text-[#4A4C5C] hover:text-[#1B1D2A] hover:bg-[#F7F1E3]'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="participant-desktop-nav-pill"
                    transition={SPRING_PLAYFUL}
                    className="absolute inset-0 rounded-full bg-[#182A5C] shadow-[0_3px_0_#0C1740]"
                    aria-hidden="true"
                  />
                )}
                <motion.span
                  animate={isActive ? { scale: [1, 1.18, 1], rotate: [0, -8, 4, 0] } : { scale: 1, rotate: 0 }}
                  transition={{ duration: 0.34, ease: 'easeOut' }}
                  className="relative z-10 inline-flex items-center"
                >
                  <Icon className={`w-4 h-4 transition-transform duration-200 group-hover:scale-110 ${isActive ? 'text-[#F8D987]' : 'text-[#4A4C5C]'}`} />
                </motion.span>
                <span className="relative z-10">{tab.label}</span>
                {tab.showDot && (
                  <span className="relative z-10 w-2 h-2 rounded-full bg-[#E85D1A] tab-badge-pop" aria-hidden="true" />
                )}
              </motion.button>
            );
          })}
        </div>
      </nav>

      {/* Mobile Bottom Navigation Bar */}
      <nav aria-label="Mobile participant navigation" className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-[#FDFCF4]/95 backdrop-blur-lg border-t border-[#1B1D2A]/12 px-3 pb-safe shadow-[0_-8px_24px_-12px_rgba(24,42,92,0.16)]">
        <div className="flex items-center justify-around">
          {tabs.map(tab => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <motion.button
                key={tab.id}
                id={`mobile-tab-participant-${tab.id}`}
                onClick={() => handleTabClick(tab.id)}
                whileTap={{ scale: 0.92 }}
                className={`flex flex-col items-center justify-center gap-1 py-2.5 px-3 relative transition-colors ${
                  isActive
                    ? 'text-[#182A5C] font-bold'
                    : 'text-[#4A4C5C] hover:text-[#1B1D2A]'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="participant-mobile-nav-bar"
                    transition={SPRING_PLAYFUL}
                    className="absolute top-0 left-2 right-2 h-0.5 rounded-full bg-[#E85D1A]"
                    aria-hidden="true"
                  />
                )}
                <motion.div
                  animate={isActive ? { y: [0, -3, 0], scale: [1, 1.15, 1.08] } : { y: 0, scale: 1 }}
                  transition={{ duration: 0.28 }}
                  className="relative"
                >
                  <Icon className={`w-5 h-5 ${isActive ? 'text-[#E85D1A]' : ''}`} />
                  {tab.showDot && (
                    <span className="absolute -top-0.5 -right-1 w-2 h-2 rounded-full bg-[#E85D1A] tab-badge-pop" aria-hidden="true" />
                  )}
                </motion.div>
                <span className="text-[10px] tracking-tight font-semibold">{tab.shortLabel || tab.label}</span>
              </motion.button>
            );
          })}
        </div>
      </nav>
    </>
  );
};
