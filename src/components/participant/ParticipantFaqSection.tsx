import React, { useState } from 'react';
import {
  ChevronDown,
  Search
} from 'lucide-react';
import { motion } from 'motion/react';
import { useApp } from '../../context/AppContext';
import {
  TactileReveal,
  SPRING_PLAYFUL,
  SmoothAccordion,
  StaggerContainer,
  StaggerItem
} from '../common/MotionPrimitives';

interface FaqItem {
  id: string;
  question: string;
  shortAnswer: string;
  detailedAnswer: string;
  category: 'first-timers' | 'schedule' | 'etiquette' | 'games';
}

const FAQ_ITEMS: FaqItem[] = [
  {
    id: 'solo',
    question: 'Can I join solo?',
    shortAnswer: 'Yes — most people do.',
    detailedAnswer:
      'Over 60% of attendees come on their own. Parimal or Diksha will greet you at the entrance, introduce you to players at an open table, and help you settle into a game within a few minutes.',
    category: 'first-timers'
  },
  {
    id: 'experience',
    question: 'Do I need to know the rules beforehand?',
    shortAnswer: 'Not at all.',
    detailedAnswer:
      'Even if you have only played Ludo or Monopoly before, you are fine here. Hosts explain the rules at the table before every round and walk through the first couple of turns.',
    category: 'first-timers'
  },
  {
    id: 'timing',
    question: 'Can I drop in later during the event?',
    shortAnswer: 'Yes, tables rotate through the afternoon.',
    detailedAnswer:
      'Sunday meetups run from 3:00 PM to 8:00 PM. Arriving at 3:00 PM gives you first pick of longer games, while arriving at 4:30 PM or 5:30 PM still works since tables wrap up and restart every 15–20 minutes.',
    category: 'schedule'
  },
  {
    id: 'friends',
    question: 'Can I bring friends along?',
    shortAnswer: 'Yes, you can book multiple seats together.',
    detailedAnswer:
      'You can add guest seats when booking an event, or ask friends to create their own accounts so they can keep track of the games they play in their passport.',
    category: 'first-timers'
  },
  {
    id: 'etiquette',
    question: 'Any table rules or etiquette to keep in mind?',
    shortAnswer: 'Keep components clean and let everyone play their own turn.',
    detailedAnswer:
      'A few simple habits keep the games in good shape:\n• Keep drinks off the game table and avoid greasy snacks while handling cards.\n• Let other players make their own moves without coaching unless they ask.\n• Keep phones tucked away during turns so rounds stay brisk.',
    category: 'etiquette'
  },
  {
    id: 'games-library',
    question: 'What kinds of games are on the tables?',
    shortAnswer: 'Over 120 modern board and card games.',
    detailedAnswer:
      'We bring party and word games (Codenames, Dixit, Just One, Secret Hitler), lighter classics (Catan, Ticket to Ride, Azul, Cascadia), and heavier strategy games (Wingspan, Terraforming Mars, Dune: Imperium).',
    category: 'games'
  },
  {
    id: 'registration',
    question: 'How do bookings work?',
    shortAnswer: 'Pick an upcoming meetup in the Events tab.',
    detailedAnswer:
      'Select an upcoming session on Home or Events and reserve your seat. Cafe sessions are capped at 30–40 seats so tables stay comfortable. If you cannot make it, cancel from your Events tab so someone else can take the spot.',
    category: 'schedule'
  },
  {
    id: 'food-drinks',
    question: 'Are food and drinks available at the venue?',
    shortAnswer: 'Yes, you can order directly from the cafe.',
    detailedAnswer:
      'Meetups are hosted at partner cafes in Koregaon Park, Kalyani Nagar, and Baner with coffee, cold drinks, and snacks available on their regular menu.',
    category: 'etiquette'
  }
];

interface ParticipantFaqSectionProps {
  onRegisterClick?: () => void;
  onExploreEvents?: () => void;
  isAuthenticated?: boolean;
}

export const ParticipantFaqSection: React.FC<ParticipantFaqSectionProps> = () => {
  const { communityStats } = useApp();
  const [openIds, setOpenIds] = useState<string[]>(['solo', 'experience']);
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const toggleAccordion = (id: string) => {
    setOpenIds(prev =>
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  const dynamicFaqs = FAQ_ITEMS.map(faq => {
    if (faq.id === 'solo' && communityStats?.soloPercentage) {
      return {
        ...faq,
        detailedAnswer: `Over ${communityStats.soloPercentage} of attendees come on their own. Parimal or Diksha will greet you at the entrance, introduce you to players at an open table, and help you settle into a game within a few minutes.`
      };
    }
    if (faq.id === 'games-library' && communityStats?.gamesTaught) {
      return {
        ...faq,
        shortAnswer: `Over ${communityStats.gamesTaught} modern board and card games.`
      };
    }
    if (faq.id === 'timing' && communityStats?.heroSchedule) {
      return {
        ...faq,
        detailedAnswer: `Meetups run ${communityStats.heroSchedule}. Arriving at the start gives you first pick of longer games, while arriving later still works since tables wrap up and restart continuously.`
      };
    }
    return faq;
  });

  const filteredFaqs = dynamicFaqs.filter(faq => {
    const matchesCategory =
      activeCategory === 'all' || faq.category === activeCategory;
    const matchesSearch =
      faq.question.toLowerCase().includes(searchQuery.toLowerCase()) ||
      faq.shortAnswer.toLowerCase().includes(searchQuery.toLowerCase()) ||
      faq.detailedAnswer.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  return (
    <TactileReveal>
      <section aria-label="Frequently Asked Questions" className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#1B1D2A] tracking-tight font-heading">
              Common questions
            </h2>
            <p className="text-sm text-[#4A4C5C] mt-1">
              First-timer details, timings, and how tables run.
            </p>
          </div>

          <div className="relative w-full sm:w-64 shrink-0">
            <Search className="w-4 h-4 text-[#4A4C5C] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search questions..."
              className="w-full pl-10 pr-4 py-2.5 rounded-full bg-white border border-[#1B1D2A]/16 text-xs text-[#1B1D2A] placeholder-[#8C8F9E] focus:outline-none focus:border-[#182A5C] transition-colors"
            />
          </div>
        </div>

        {/* Category Filters with Sliding Royal Navy Pill */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
          {[
            { id: 'all', label: 'All' },
            { id: 'first-timers', label: 'Solo & First-Timers' },
            { id: 'schedule', label: 'Schedule & Booking' },
            { id: 'etiquette', label: 'Etiquette & Food' },
            { id: 'games', label: 'Games Library' }
          ].map(cat => {
            const isSelected = activeCategory === cat.id;
            return (
              <motion.button
                key={cat.id}
                type="button"
                whileTap={{ scale: 0.95 }}
                onClick={() => setActiveCategory(cat.id)}
                className={`relative px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap transition-colors font-heading cursor-pointer ${
                  isSelected
                    ? 'text-[#FDFCF4]'
                    : 'bg-[#F7F1E3] border border-[#1B1D2A]/10 text-[#4A4C5C] hover:text-[#1B1D2A] hover:bg-[#EFE6D2]'
                }`}
              >
                {isSelected && (
                  <motion.span
                    layoutId="faq-category-pill"
                    transition={SPRING_PLAYFUL}
                    className="absolute inset-0 rounded-full bg-[#182A5C]"
                  />
                )}
                <span className="relative z-10">{cat.label}</span>
              </motion.button>
            );
          })}
        </div>

        {/* Tactile Cushion Accordion List */}
        <div className="border-t border-[#1B1D2A]/14">
          {filteredFaqs.length === 0 ? (
            <div className="py-10 text-center text-[#4A4C5C] border-b border-[#1B1D2A]/14 view-settle-enter">
              <p className="text-sm font-medium">No matching questions found.</p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setActiveCategory('all');
                }}
                className="mt-2 text-xs text-[#E85D1A] font-bold hover:underline cursor-pointer"
              >
                Reset filters
              </button>
            </div>
          ) : (
            <StaggerContainer key={activeCategory} staggerDelay={0.035}>
              {filteredFaqs.map(faq => {
                const isOpen = openIds.includes(faq.id);
                return (
                  <StaggerItem
                    key={faq.id}
                    className={`transition-colors duration-200 ${
                      isOpen
                        ? 'my-2.5 rounded-[22px] bg-[#F7F1E3] border border-[#1B1D2A]/10 px-5'
                        : 'border-b border-[#1B1D2A]/14 px-2 hover:bg-[#F7F1E3]/45'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => toggleAccordion(faq.id)}
                      aria-expanded={isOpen}
                      className="w-full py-4 text-left flex items-center justify-between gap-4 transition-colors cursor-pointer"
                    >
                      <div>
                        <span className="text-sm sm:text-base font-bold text-[#1B1D2A] font-heading block">
                          {faq.question}
                        </span>
                        <p className="text-xs font-semibold text-[#226F53] mt-0.5">
                          {faq.shortAnswer}
                        </p>
                      </div>

                      <span className="text-[#182A5C] shrink-0">
                        <ChevronDown
                          className={`w-4 h-4 transition-transform duration-200 ${
                            isOpen ? 'rotate-180 text-[#E85D1A]' : ''
                          }`}
                        />
                      </span>
                    </button>

                    <SmoothAccordion isOpen={isOpen}>
                      <div className="pb-5 text-xs sm:text-sm text-[#4A4C5C] leading-relaxed whitespace-pre-line max-w-3xl">
                        {faq.detailedAnswer}
                      </div>
                    </SmoothAccordion>
                  </StaggerItem>
                );
              })}
            </StaggerContainer>
          )}
        </div>
      </section>
    </TactileReveal>
  );
};
