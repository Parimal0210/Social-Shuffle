import React, { useState, useMemo } from 'react';
import {
  Calendar,
  MapPin,
  ArrowRight,
  Dices,
  CheckCircle2
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { ParticipantTab } from './ParticipantNav';
import { WeekendPhotoCarousel } from './WeekendPhotoCarousel';
import { MeetFoundersSection } from './MeetFoundersSection';
import { ParticipantFaqSection } from './ParticipantFaqSection';
import { GuestRegistrationPromptModal } from '../auth/GuestRegistrationPromptModal';
import { ShuffleEvent } from '../../types';
import { TactileReveal, StaggerContainer, StaggerItem } from '../common/MotionPrimitives';

interface ParticipantHomeProps {
  onNavigateTab: (tab: ParticipantTab) => void;
  onSelectEventForRegistration: (eventId: string) => void;
}

export const ParticipantHome: React.FC<ParticipantHomeProps> = ({
  onNavigateTab,
  onSelectEventForRegistration
}) => {
  const {
    currentParticipant,
    events,
    registrations,
    isAuthenticated,
    openAuthModal,
    communityStats
  } = useApp();

  const [promptEvent, setPromptEvent] = useState<ShuffleEvent | null>(null);
  const [showPromptModal, setShowPromptModal] = useState<boolean>(false);

  const nextEvent = events.find(e => e.status === 'upcoming');

  const nextEventRegsCount = registrations
    .filter(r => r.eventId === nextEvent?.id && r.attendanceStatus !== 'Cancelled')
    .reduce((acc, r) => acc + (r.paxCount || 1), 0);
  const spotsRemaining = Math.max(0, (nextEvent?.capacity || 30) - nextEventRegsCount);

  const isRegisteredForNext =
    isAuthenticated &&
    registrations.some(
      r =>
        r.eventId === nextEvent?.id &&
        r.participantId === currentParticipant.id &&
        r.attendanceStatus !== 'Cancelled'
    );

  const gamesPlayedCount = useMemo(() => {
    const libIds = new Set(currentParticipant?.gamesPlayedIds || []);
    const outsideNames = new Set(
      (currentParticipant?.conqueredGames || [])
        .filter(e => e.source === 'outside' && !e.libraryGameId)
        .map(e => e.name.trim().toLowerCase())
    );
    return libIds.size + outsideNames.size;
  }, [currentParticipant]);

  const handleBookEventClick = (event: ShuffleEvent) => {
    if (!isAuthenticated) {
      setPromptEvent(event);
      setShowPromptModal(true);
    } else {
      onSelectEventForRegistration(event.id);
    }
  };

  return (
    <div className="space-y-14 pb-20 md:pb-12">
      {/* 1. TOP HEADER / HERO (Guest vs Authenticated) */}
      {!isAuthenticated ? (
        <div className="pb-10 pt-3 border-b border-[#1B1D2A]/12 flex flex-col lg:flex-row lg:items-center justify-between gap-10">
          <div className="max-w-2xl space-y-5">
            <TactileReveal immediate y={8} delay={0}>
              <div className="flex items-center gap-2.5 text-xs font-bold flex-wrap text-[#4A4C5C]">
                <span className="text-[#E85D1A]">Pune Board Game Meetups</span>
                <span aria-hidden="true">·</span>
                <span>{communityStats?.heroSchedule || 'Every Sunday, 3 PM – 8 PM'}</span>
              </div>
            </TactileReveal>

            <TactileReveal immediate y={12} delay={0.04}>
              <h1 className="text-4xl sm:text-5xl lg:text-[3.35rem] font-extrabold text-[#1B1D2A] tracking-tight leading-[1.06] font-heading">
                {communityStats?.heroHeadline || "Pune's Coolest Board Game Meetups"}
              </h1>
            </TactileReveal>

            <TactileReveal immediate y={10} delay={0.08}>
              <p className="text-base sm:text-[1.0625rem] text-[#4A4C5C] leading-relaxed max-w-xl">
                {communityStats?.heroDescription ||
                  'Every Sunday, tables fill up across Koregaon Park, Baner, and Kalyani Nagar. Never played modern board games before? Table hosts walk you through the rules before the first turn.'}
              </p>
            </TactileReveal>

            {/* CTAs */}
            <TactileReveal immediate y={10} delay={0.12}>
              <div className="flex flex-wrap items-center gap-3.5 pt-2">
                <button
                  id="hero-btn-register"
                  onClick={() => openAuthModal('register')}
                  className="btn-tactile-orange px-7 py-3.5 font-heading font-extrabold text-sm cursor-pointer whitespace-nowrap"
                >
                  Join Community
                </button>

                <button
                  id="hero-btn-explore-events"
                  onClick={() => onNavigateTab('events')}
                  className="btn-tactile-cream px-6 py-3.5 font-bold text-sm cursor-pointer whitespace-nowrap"
                >
                  Browse Upcoming Meetups
                </button>

                <button
                  id="hero-btn-signin"
                  onClick={() => openAuthModal('login')}
                  className="link-wavy px-2 py-2 text-sm text-[#182A5C] font-bold cursor-pointer whitespace-nowrap"
                >
                  Sign in
                </button>
              </div>
            </TactileReveal>

            {/* Social Proof Metrics Strip */}
            <StaggerContainer delayChildren={0.14} staggerDelay={0.055} className="grid grid-cols-2 sm:grid-cols-4 gap-6 pt-7 border-t border-[#1B1D2A]/12">
              {communityStats?.metricCards && communityStats.metricCards.length > 0 ? (
                communityStats.metricCards.map((card, idx) => {
                  const fallbackColors = ['#182A5C', '#226F53', '#B87409', '#E85D1A'];
                  const safeColor =
                    card.color && card.color.toUpperCase() !== '#F8FAFC' && card.color.toUpperCase() !== '#FFFFFF' && card.color.toUpperCase() !== '#FFD230'
                      ? card.color
                      : fallbackColors[idx % fallbackColors.length];
                  return (
                    <StaggerItem key={card.id}>
                      <div
                        className="text-2xl sm:text-3xl font-extrabold font-heading tabular-nums"
                        style={{ color: safeColor }}
                      >
                        {card.value}
                      </div>
                      <div className="text-xs font-medium text-[#4A4C5C] mt-0.5">{card.label}</div>
                    </StaggerItem>
                  );
                })
              ) : (
                <>
                  <StaggerItem>
                    <div className="text-2xl sm:text-3xl font-extrabold text-[#182A5C] font-heading tabular-nums">
                      {communityStats?.membersCount || '2,400+'}
                    </div>
                    <div className="text-xs font-medium text-[#4A4C5C] mt-0.5">Pune members</div>
                  </StaggerItem>
                  <StaggerItem>
                    <div className="text-2xl sm:text-3xl font-extrabold text-[#226F53] font-heading tabular-nums">
                      {communityStats?.gamesTaught || '120+'}
                    </div>
                    <div className="text-xs font-medium text-[#4A4C5C] mt-0.5">Games in rotation</div>
                  </StaggerItem>
                  <StaggerItem>
                    <div className="text-2xl sm:text-3xl font-extrabold text-[#B87409] font-heading tabular-nums">
                      {communityStats?.soloPercentage || '60%'}
                    </div>
                    <div className="text-xs font-medium text-[#4A4C5C] mt-0.5">Join solo</div>
                  </StaggerItem>
                  <StaggerItem>
                    <div className="text-2xl sm:text-3xl font-extrabold text-[#E85D1A] font-heading tabular-nums">
                      {communityStats?.eventsHosted || '34'}
                    </div>
                    <div className="text-xs font-medium text-[#4A4C5C] mt-0.5">
                      {communityStats?.eventsHostedLabel || 'Editions hosted'}
                    </div>
                  </StaggerItem>
                </>
              )}
            </StaggerContainer>
          </div>

          {/* Tabletop Emblem Box Card */}
          <TactileReveal immediate y={16} delay={0.1} className="hidden lg:flex items-center justify-center shrink-0">
            <div className="animate-float-gentle">
              <div className="w-60 h-60 rounded-[30px] bg-[#0E153A] p-4 shadow-[0_18px_36px_-14px_rgba(12,23,64,0.38),0_6px_0_#0C1740] border-4 border-[#F7F1E3] flex items-center justify-center rotate-2 hover:rotate-0 hover:scale-[1.04] transition-transform duration-300 ease-out">
                <img
                  src="/assets/aistudio/Logo_-_Social_Shuffle__1__229a3c4a.png"
                  alt="Social Shuffle Pune"
                  className="w-full h-full object-contain rounded-[20px]"
                />
              </div>
            </div>
          </TactileReveal>
        </div>
      ) : (
        /* AUTHENTICATED PARTICIPANT GREETING */
        <TactileReveal immediate y={10}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#1B1D2A]/12">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-full bg-[#182A5C] flex items-center justify-center text-[#F8D987] font-extrabold text-lg font-heading shrink-0 shadow-[0_3px_0_#0C1740] transition-transform duration-200 hover:-rotate-6 hover:scale-105">
                {currentParticipant?.name?.[0] || 'S'}
              </div>
              <div>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1B1D2A] tracking-tight font-heading">
                  Welcome back, {currentParticipant?.name?.split(' ')[0] || 'Shuffler'}
                </h1>
                <p className="text-xs sm:text-sm text-[#4A4C5C] mt-0.5">
                  {currentParticipant?.area || 'Pune'} ·{' '}
                  <span className="text-[#182A5C] font-bold">
                    {gamesPlayedCount >= 20
                      ? 'Board Game Master'
                      : gamesPlayedCount >= 10
                      ? 'Table Veteran'
                      : 'Rising Shuffler'}
                  </span>
                </p>
              </div>
            </div>

            <button
              id="action-my-profile"
              onClick={() => onNavigateTab('profile')}
              className="btn-tactile-cream self-start sm:self-center px-5 py-2.5 text-xs font-heading font-extrabold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <Dices className="w-4 h-4 text-[#E85D1A]" />
              <span>Gaming Passport</span>
            </button>
          </div>
        </TactileReveal>
      )}

      {/* 2. NEXT UPCOMING EVENT SHOWCASE (High-contrast Royal Navy Tabletop Spotlight) */}
      {nextEvent && (
        <TactileReveal immediate y={14} delay={0.14}>
          <div className="rounded-[26px] bg-[#182A5C] text-[#FDFCF4] p-6 sm:p-8 shadow-[0_20px_38px_-18px_rgba(12,23,64,0.52),0_5px_0_#0C1740] transition-transform duration-200 hover:-translate-y-0.5">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div className="space-y-3 max-w-2xl">
                <div className="flex items-center gap-2 flex-wrap text-xs">
                  <span className="font-extrabold text-[#F8D987] font-heading tabular-nums">
                    Next meetup · #{nextEvent.number}
                  </span>
                <span className="text-[#94A3B8]" aria-hidden="true">·</span>
                <span className="text-[#E2E8F0] font-semibold">
                  {nextEvent.category}
                </span>
                {spotsRemaining <= 5 && (
                  <>
                    <span className="text-[#94A3B8]" aria-hidden="true">·</span>
                    <span className="text-[#FDE4CF] font-bold tabular-nums">
                      {spotsRemaining} seats left
                    </span>
                  </>
                )}
              </div>

              <div>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-[#FDFCF4] tracking-tight font-heading leading-tight">
                  {nextEvent.title}
                </h2>
                <p className="text-sm sm:text-[15px] text-[#DCE3F2] mt-2 line-clamp-2 leading-relaxed">
                  {nextEvent.description}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs sm:text-sm text-[#DCE3F2] pt-1">
                <div className="flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-[#F8D987] shrink-0" />
                  <span>{nextEvent.time}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-[#F8D987] shrink-0" />
                  <span className="truncate">
                    {nextEvent.venue}, {nextEvent.area}
                  </span>
                </div>
              </div>
            </div>

            {/* Action Callout */}
            <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end gap-3 shrink-0">
              {!isAuthenticated ? (
                <button
                  id="btn-register-participant-first-next"
                  onClick={() => openAuthModal('register', nextEvent.id)}
                  className="btn-tactile-orange px-6 py-3 font-heading font-extrabold text-sm cursor-pointer whitespace-nowrap"
                >
                  Reserve a Seat
                </button>
              ) : isRegisteredForNext ? (
                <div className="flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#226F53] text-[#FDFCF4] text-sm font-bold shadow-[0_3px_0_#144734]">
                  <CheckCircle2 className="w-4 h-4 text-[#F8D987]" />
                  <span>Registered</span>
                </div>
              ) : (
                <button
                  id="btn-register-next-event"
                  onClick={() => handleBookEventClick(nextEvent)}
                  className="btn-tactile-orange px-6 py-3 font-heading font-extrabold text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <span>Register Now</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}

              <button
                id="btn-view-event-details"
                onClick={() => onNavigateTab('events')}
                className="link-wavy px-2 py-1 text-xs font-bold text-[#F8D987] hover:text-white inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <span>All meetups &amp; games</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
          </div>
        </TactileReveal>
      )}

      {/* 4. PHOTO CAROUSEL */}
      <WeekendPhotoCarousel
        onExploreEvents={() => onNavigateTab('events')}
        onJoinClick={() => openAuthModal('register')}
        isAuthenticated={isAuthenticated}
      />

      {/* 5. MEET THE FOUNDERS SECTION */}
      <MeetFoundersSection
        onRegisterClick={() => openAuthModal('register')}
        onExploreEvents={() => onNavigateTab('events')}
        isAuthenticated={isAuthenticated}
      />

      {/* 6. FREQUENTLY ASKED QUESTIONS SECTION */}
      <ParticipantFaqSection
        onRegisterClick={() => openAuthModal('register')}
        onExploreEvents={() => onNavigateTab('events')}
        isAuthenticated={isAuthenticated}
      />

      {/* Guest Registration Intercept Modal */}
      <GuestRegistrationPromptModal
        isOpen={showPromptModal}
        onClose={() => setShowPromptModal(false)}
        event={promptEvent}
        featureName="Event Seat Booking"
      />
    </div>
  );
};

