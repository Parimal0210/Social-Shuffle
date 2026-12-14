import React from 'react';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { TactileReveal } from '../common/MotionPrimitives';

interface WhyJoinCommunitySectionProps {
  onRegisterClick?: () => void;
  showCta?: boolean;
}

const LiveAttendanceCustomIcon: React.FC<{ className?: string }> = ({ className = 'w-12 h-12' }) => (
  <svg className={className} viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="10" y="8" width="44" height="48" rx="10" fill="#10173E" stroke="#4AB4A4" strokeWidth="2.5" />
    <rect x="16" y="14" width="32" height="32" rx="6" fill="#0C1232" stroke="rgba(255,255,255,0.14)" strokeWidth="1.5" />
    <rect x="20" y="18" width="8" height="8" rx="2" fill="#4AB4A4" />
    <rect x="22" y="20" width="4" height="4" fill="#0C1232" />
    <rect x="36" y="18" width="8" height="8" rx="2" fill="#4AB4A4" />
    <rect x="38" y="20" width="4" height="4" fill="#0C1232" />
    <rect x="20" y="34" width="8" height="8" rx="2" fill="#4AB4A4" />
    <rect x="22" y="36" width="4" height="4" fill="#0C1232" />
    <path d="M34 32H38V36H34V32Z" fill="#4AB4A4" />
    <path d="M38 38H44V42H38V38Z" fill="#4AB4A4" />
    <path d="M32 38H36V42H32V38Z" fill="#4AB4A4" />
    <line x1="16" y1="30" x2="48" y2="30" stroke="#4AB4A4" strokeWidth="2" strokeLinecap="round" strokeDasharray="3 2" />
    <rect x="26" y="50" width="12" height="2.5" rx="1.25" fill="#4AB4A4" />
    <circle cx="48" cy="12" r="5" fill="#4AB4A4" />
    <circle cx="48" cy="12" r="8" stroke="#4AB4A4" strokeOpacity="0.35" strokeWidth="1.5" />
  </svg>
);

const GameTrackingCustomIcon: React.FC<{ className?: string }> = ({ className = 'w-12 h-12' }) => (
  <svg className={className} viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path
      d="M32 6L48 13V29C48 40.5 41.2 51.2 32 55C22.8 51.2 16 40.5 16 29V13L32 6Z"
      fill="#10173E"
      stroke="#FFD230"
      strokeWidth="2.5"
    />
    <g transform="translate(32, 28)">
      <polygon points="0,-14 14,-6 0,2 -14,-6" fill="#FFD230" stroke="#10173E" strokeWidth="1.5" />
      <circle cx="0" cy="-6" r="2" fill="#0C1232" />
      <polygon points="14,-6 14,10 0,18 0,2" fill="#E6B81A" stroke="#10173E" strokeWidth="1.5" />
      <circle cx="7" cy="4" r="1.5" fill="#0C1232" />
      <circle cx="7" cy="10" r="1.5" fill="#0C1232" />
      <polygon points="-14,-6 -14,10 0,18 0,2" fill="#C79B10" stroke="#10173E" strokeWidth="1.5" />
      <circle cx="-7" cy="4" r="1.5" fill="#0C1232" />
      <circle cx="-7" cy="10" r="1.5" fill="#0C1232" />
      <circle cx="0" cy="10" r="1.5" fill="#0C1232" />
    </g>
    <path d="M26 48L32 44L38 48" stroke="#4AB4A4" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M28 52L32 49L36 52" stroke="#4AB4A4" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const ExclusiveMeetupsCustomIcon: React.FC<{ className?: string }> = ({ className = 'w-12 h-12' }) => (
  <svg className={className} viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
    <polygon
      points="32,6 52,17.5 52,40.5 32,52 12,40.5 12,17.5"
      fill="#10173E"
      stroke="#FF751F"
      strokeWidth="2.5"
    />
    <path
      d="M20 38L22 24L28 30L32 20L36 30L42 24L44 38H20Z"
      fill="#FFD230"
      stroke="#FF751F"
      strokeWidth="1.5"
    />
    <circle cx="22" cy="23" r="1.5" fill="#F8FAFC" />
    <circle cx="32" cy="19" r="2" fill="#F8FAFC" />
    <circle cx="42" cy="23" r="1.5" fill="#F8FAFC" />
    <circle cx="32" cy="30" r="3" fill="#10173E" />
    <path d="M29 34H35L36 44H28L29 34Z" fill="#10173E" />
  </svg>
);

export const WhyJoinCommunitySection: React.FC<WhyJoinCommunitySectionProps> = ({
  onRegisterClick,
  showCta = true
}) => {
  const { openAuthModal, communityStats } = useApp();

  const handleCta = () => {
    if (onRegisterClick) {
      onRegisterClick();
    } else {
      openAuthModal('register');
    }
  };

  const gamesLabel = communityStats?.gamesTaught || '120+';
  const soloRate = communityStats?.soloPercentage || '60%';

  const benefits = [
    {
      id: 'attendance',
      title: '1-Tap Live Attendance',
      badge: 'Smart Check-In',
      accentText: 'text-[#226F53]',
      accentBorder: 'hover:border-[#226F53]/40',
      icon: <LiveAttendanceCustomIcon className="w-11 h-11" />,
      tagline: 'Skip queues with personal digital QR passes',
      description:
        'Zero paper checklists and zero waiting in line. Get your personalized QR pass directly on your phone with instant 1-tap table check-in at Pune cafes, real-time seat assignment, and priority waitlist alerts.',
      bulletPoints: [
        'Instant QR scanning at host entrance',
        'Real-time seat reservation confirmation',
        'Automatic waitlist drops before registrations close'
      ]
    },
    {
      id: 'tracking',
      title: 'Personal Board Gaming Passport',
      badge: 'Game Logbook',
      accentText: 'text-[#B87409]',
      accentBorder: 'hover:border-[#F4B63F]/60',
      icon: <GameTrackingCustomIcon className="w-11 h-11" />,
      tagline: `Log every board game you conquer across ${gamesLabel} library & external titles`,
      description:
        `Keep a complete log of games conquered from our ${gamesLabel} collection alongside games played anywhere else, complete with player counts, duration, genres, dates, and personal notes.`,
      bulletPoints: [
        `${gamesLabel} Social Shuffle titles plus any external board game`,
        'Instant game suggestions with genre, players, and duration details',
        'Permanent conquered dates and personal session notes'
      ]
    },
    {
      id: 'exclusive',
      title: 'Exclusive Meetups & VIP Access',
      badge: 'Members Only',
      accentText: 'text-[#E85D1A]',
      accentBorder: 'hover:border-[#E85D1A]/40',
      icon: <ExclusiveMeetupsCustomIcon className="w-11 h-11" />,
      tagline: 'Priority seats for sold-out weekend editions',
      description:
        'Get early-bird booking access to high-demand Sunday editions before tickets sell out. Enjoy heavy-strategy nights, themed deduction games, tournaments, and dedicated rule tutors at every table.',
      bulletPoints: [
        'Priority RSVP before public sold-out drops',
        `Curated matchmaking (${soloRate} come solo & make friends)`,
        'Friendly host mentors explain rules from scratch'
      ]
    }
  ];

  return (
    <TactileReveal>
      <section className="card-cream p-6 sm:p-8">
        <div className="space-y-6 sm:space-y-8">
          {/* Section Header */}
          <div className="text-center max-w-2xl mx-auto space-y-2">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#1B1D2A] tracking-tight font-heading">
              Why Join Social Shuffle Pune?
            </h2>

            <p className="text-sm text-[#4A4C5C] leading-relaxed">
              Whether you are rolling dice for the first time or you love deep strategy games, registering as a participant unlocks everything:
            </p>
          </div>

          {/* 3 Top Community Benefits Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {benefits.map((b, idx) => (
              <TactileReveal key={b.id} delay={idx * 0.07} className="h-full">
                <div
                  className={`group card-cushion card-interactive p-5 sm:p-6 ${b.accentBorder} flex flex-col justify-between h-full`}
                >
                  <div className="space-y-4">
                    {/* Custom Icon & Badge */}
                    <div className="flex items-center justify-between">
                      <div className="p-2 rounded-2xl bg-[#182A5C] transition-transform duration-300 ease-out group-hover:-rotate-6 group-hover:scale-105">
                        {b.icon}
                      </div>
                      <span className={`text-xs font-extrabold font-heading ${b.accentText}`}>
                        {b.badge}
                      </span>
                    </div>

                    {/* Title & Tagline */}
                    <div>
                      <h3 className="text-base font-extrabold text-[#1B1D2A] tracking-tight font-heading">
                        {b.title}
                      </h3>
                      <p className={`text-xs font-bold mt-0.5 ${b.accentText}`}>
                        {b.tagline}
                      </p>
                    </div>

                    {/* Description */}
                    <p className="text-xs text-[#4A4C5C] leading-relaxed">
                      {b.description}
                    </p>

                    {/* Feature checklist */}
                    <div className="space-y-2 pt-3 border-t border-[#1B1D2A]/10">
                      {b.bulletPoints.map((bp, i) => (
                        <div key={i} className="flex items-start gap-2 text-xs text-[#1B1D2A]">
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#226F53] shrink-0 mt-0.5" />
                          <span>{bp}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </TactileReveal>
            ))}
          </div>

          {/* Bottom Action Callout */}
          {showCta && (
            <div className="p-6 rounded-[22px] bg-[#182A5C] text-[#FDFCF4] flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-[0_14px_26px_-14px_rgba(12,23,64,0.45)] transition-transform duration-200 hover:-translate-y-0.5">
              <div className="space-y-1">
                <span className="text-base sm:text-lg font-extrabold text-[#FDFCF4] font-heading block">
                  Ready to experience Pune&apos;s friendliest board game gathering?
                </span>
                <p className="text-xs text-[#DCE3F2]">
                  {communityStats?.whyJoinText || `Registering as a participant is 100% free and takes less than 30 seconds. Over ${communityStats?.membersCount || '2,400+'} Pune shufflers are waiting to welcome you to the table.`}
                </p>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <button
                  id="btn-why-join-register"
                  onClick={handleCta}
                  className="btn-tactile-orange w-full sm:w-auto px-6 py-2.5 font-heading font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <span>Join Community Free</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      </section>
    </TactileReveal>
  );
};
