import React from 'react';
import { MapPin } from 'lucide-react';
import parimalImg from '../../assets/images/founder_parimal_1793171702548.jpg';
import dikshaImg from '../../assets/images/founder_diksha_1793171722564.jpg';
import { useApp } from '../../context/AppContext';
import { TactileReveal } from '../common/MotionPrimitives';

interface MeetFoundersSectionProps {
  onRegisterClick?: () => void;
  onExploreEvents?: () => void;
  isAuthenticated?: boolean;
}

interface FounderData {
  id: string;
  name: string;
  role: string;
  image: string;
  tagline: string;
  quote: string;
  favoriteGames: string[];
  area: string;
  stats?: string;
}

const FOUNDERS: FounderData[] = [
  {
    id: 'parimal',
    name: 'Parimal',
    role: 'Co-founder & Host',
    image: parimalImg,
    tagline: 'Hosts good vibes, punchlines, and unforgettable Sundays across Pune.',
    quote:
      'We started Social Shuffle so people in Pune had a relaxed Sunday spot to put their phones away, play good board games over coffee, and get to know new people at the table.',
    favoriteGames: ['Shasn', 'Catan', '7 Wonders', 'Saboteur'],
    area: 'Koregaon Park & Baner'
  },
  {
    id: 'diksha',
    name: 'Diksha',
    role: 'Co-founder & Host',
    image: dikshaImg,
    tagline: 'Welcomes first-timers and pairs solo attendees with tables.',
    quote:
      'Walking into a meetup by yourself can feel awkward at first. We greet everyone at the door, introduce you to the table, and walk through the rules together before starting.',
    favoriteGames: ['Codenames', 'Ticket to Ride', 'Dixit', 'Cascadia', 'Just One'],
    area: 'Kalyani Nagar & Viman Nagar',
    stats: '600+ solo attendees welcomed'
  }
];

export const MeetFoundersSection: React.FC<MeetFoundersSectionProps> = ({
  onRegisterClick,
  onExploreEvents,
  isAuthenticated = false
}) => {
  const { communityStats } = useApp();

  return (
    <section aria-label="Meet the Founders" className="space-y-6">
      <TactileReveal>
        <div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-[#1B1D2A] tracking-tight font-heading">
            Meet the hosts
          </h2>
          <p className="text-sm text-[#4A4C5C] mt-1 max-w-2xl">
            Parimal and Diksha host the Sunday cafe tables across Pune and help match players at every session.
          </p>
        </div>
      </TactileReveal>

      <div className="space-y-5">
        {FOUNDERS.map((founder, idx) => {
          const isParimal = founder.id === 'parimal';
          const accentColor = isParimal ? '#E85D1A' : '#226F53';

          return (
            <TactileReveal key={founder.id} delay={idx * 0.08}>
              <div className="group card-cushion card-interactive overflow-hidden flex flex-col sm:flex-row">
                <div className="w-full sm:w-56 md:w-64 lg:w-72 h-64 sm:h-auto sm:min-h-[240px] shrink-0 relative bg-[#F7F1E3] overflow-hidden">
                  <img
                    src={founder.image}
                    alt={`${founder.name} — Co-founder of Social Shuffle`}
                    className="w-full h-full sm:absolute sm:inset-0 object-cover object-top transition-transform duration-500 ease-out group-hover:scale-[1.035]"
                  />
                </div>

                <div className="p-6 flex-1 flex flex-col justify-between space-y-4">
                  <div className="space-y-3">
                    <div>
                      <div className="flex flex-wrap items-baseline gap-2">
                        <h3 className="text-xl font-extrabold text-[#1B1D2A] font-heading">
                          {founder.name}
                        </h3>
                        <span className="text-xs font-semibold text-[#4A4C5C]">
                          {founder.role}
                        </span>
                      </div>
                      <p
                        className="text-xs sm:text-sm font-bold mt-0.5"
                        style={{ color: accentColor }}
                      >
                        {founder.tagline}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#4A4C5C] pt-1.5">
                        <span className="inline-flex items-center gap-1 font-medium">
                          <MapPin className="w-3.5 h-3.5" style={{ color: accentColor }} />
                          <span>{founder.area}</span>
                        </span>
                        {founder.stats && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#1B1D2A] font-semibold tabular-nums">{founder.stats}</span>
                          </>
                        )}
                      </div>
                    </div>

                    <p className="text-xs sm:text-sm text-[#4A4C5C] leading-relaxed">
                      {founder.quote}
                    </p>
                  </div>

                  <div className="pt-3.5 border-t border-[#1B1D2A]/10 text-xs">
                    <span className="font-bold text-[#1B1D2A] font-heading block mb-0.5">
                      Favorite games
                    </span>
                    <p className="text-[#1B1D2A] font-medium">{founder.favoriteGames.join(', ')}</p>
                  </div>
                </div>
              </div>
            </TactileReveal>
          );
        })}
      </div>

      {/* Warm cream closing strip */}
      <TactileReveal delay={0.08}>
        <div className="card-cream p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <p className="text-xs sm:text-sm text-[#1B1D2A] font-medium max-w-xl leading-relaxed">
            Over {communityStats?.soloPercentage || '60%'} of attendees come on their own. You&apos;ll be introduced to a table within minutes of arriving.
          </p>

          <div className="shrink-0">
            {!isAuthenticated ? (
              <button
                type="button"
                onClick={onRegisterClick}
                className="btn-tactile-orange px-6 py-2.5 text-xs sm:text-sm font-heading font-extrabold cursor-pointer whitespace-nowrap"
              >
                Join Community
              </button>
            ) : (
              <button
                type="button"
                onClick={onExploreEvents}
                className="btn-tactile-orange px-6 py-2.5 text-xs sm:text-sm font-heading font-extrabold cursor-pointer whitespace-nowrap"
              >
                RSVP for Sunday
              </button>
            )}
          </div>
        </div>
      </TactileReveal>
    </section>
  );
};

