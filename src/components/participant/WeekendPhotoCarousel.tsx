import React, { useState, useEffect, useRef } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ArrowRight
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import cafeVibesImg from '../../assets/images/game_cafe_vibes_1793171611428.jpg';
import strategyDiceImg from '../../assets/images/game_strategy_dice_1793171652536.jpg';
import partyFunImg from '../../assets/images/game_party_fun_1793171683492.jpg';
import { useApp } from '../../context/AppContext';
import { TactileReveal, EASE_SETTLE } from '../common/MotionPrimitives';

interface WeekendPhotoCarouselProps {
  onExploreEvents?: () => void;
  onJoinClick?: () => void;
  isAuthenticated?: boolean;
}

interface Slide {
  id: string;
  image: string;
  title: string;
  subtitle: string;
  highlight: string;
  categoryLabel: string;
  tags: string[];
}

const SLIDES: Slide[] = [
  {
    id: 'cafe-meetup',
    image: cafeVibesImg,
    title: 'Sunday afternoon tables at Pune cafes',
    subtitle: 'Koregaon Park, Baner & Kalyani Nagar',
    highlight:
      'Grab a coffee, pull up a chair, and jump into games like Wingspan, Catan, or Cascadia. Table hosts stay nearby to teach the rules.',
    categoryLabel: 'Cafe sessions',
    tags: ['60% come solo', 'Beginners welcome', 'Hosts teach rules']
  },
  {
    id: 'strategy-dice',
    image: strategyDiceImg,
    title: 'Over 120 board games ready to play',
    subtitle: 'Quick 20-minute fillers to longer strategy games',
    highlight:
      'Whether you want a quick round of Azul or a two-hour strategy table, we match players by pace and experience.',
    categoryLabel: 'Game library',
    tags: ['120+ titles', 'No experience needed', 'Matched tables']
  },
  {
    id: 'party-laughter',
    image: partyFunImg,
    title: 'Easy to join solo or with friends',
    subtitle: 'Party games, word games & social deduction',
    highlight:
      'Most people walk in alone on their first Sunday. Icebreaker tables get everyone talking within the first ten minutes.',
    categoryLabel: 'Party tables',
    tags: ['Sunday 3–8 PM', 'Icebreaker tables', 'Solo friendly']
  }
];

const slideImageVariants = {
  enter: (direction: number) => ({
    opacity: 0,
    x: direction > 0 ? 28 : -28,
    scale: 1.03
  }),
  center: {
    opacity: 1,
    x: 0,
    scale: 1
  },
  exit: (direction: number) => ({
    opacity: 0,
    x: direction > 0 ? -24 : 24,
    scale: 0.99
  })
};

export const WeekendPhotoCarousel: React.FC<WeekendPhotoCarouselProps> = ({
  onExploreEvents,
  onJoinClick,
  isAuthenticated = false
}) => {
  const { communityStats } = useApp();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [direction, setDirection] = useState(1);
  const [isPaused, setIsPaused] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const dynamicSlides: Slide[] = SLIDES.map(slide => {
    if ((slide.id === 'cafe-meetup' || slide.id === 'cafe-vibes') && communityStats?.soloPercentage) {
      return {
        ...slide,
        tags: slide.tags.map(t => (t.includes('come solo') ? `${communityStats.soloPercentage} come solo` : t))
      };
    }
    if (slide.id === 'strategy-dice' && communityStats?.gamesTaught) {
      return {
        ...slide,
        title: `Over ${communityStats.gamesTaught} board games ready to play`,
        tags: slide.tags.map(t => (t.includes('titles') ? `${communityStats.gamesTaught} titles` : t))
      };
    }
    return slide;
  });

  const nextSlide = () => {
    setDirection(1);
    setCurrentIndex(prev => (prev + 1) % dynamicSlides.length);
  };

  const prevSlide = () => {
    setDirection(-1);
    setCurrentIndex(prev => (prev - 1 + dynamicSlides.length) % dynamicSlides.length);
  };

  useEffect(() => {
    if (isPaused) {
      if (timerRef.current) clearInterval(timerRef.current);
      return;
    }

    timerRef.current = setInterval(() => {
      setDirection(1);
      setCurrentIndex(prev => (prev + 1) % dynamicSlides.length);
    }, 3000);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isPaused, currentIndex, dynamicSlides.length]);

  const currentSlide = dynamicSlides[currentIndex];

  return (
    <TactileReveal>
      <section
        aria-label="Weekend Experience Gallery"
        className="space-y-5"
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
      >
        {/* Header bar directly on canvas */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#1B1D2A] tracking-tight font-heading">
              Around the tables
            </h2>
            <p className="text-sm text-[#4A4C5C] mt-1">
              What a typical Sunday afternoon looks like.
            </p>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
            <button
              type="button"
              onClick={prevSlide}
              aria-label="Previous photo"
              className="p-2.5 rounded-full bg-[#F7F1E3] border border-[#1B1D2A]/12 hover:bg-[#EFE6D2] text-[#182A5C] transition-all duration-150 hover:scale-105 active:scale-95 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={nextSlide}
              aria-label="Next photo"
              className="p-2.5 rounded-full bg-[#F7F1E3] border border-[#1B1D2A]/12 hover:bg-[#EFE6D2] text-[#182A5C] transition-all duration-150 hover:scale-105 active:scale-95 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Main Slide Spread (Single elevated cushioned card, no nested frames) */}
        <div className="card-cushion overflow-hidden min-h-[340px] lg:min-h-[390px] flex flex-col lg:flex-row">
          <div className="relative w-full lg:w-3/5 h-60 sm:h-72 lg:h-auto overflow-hidden bg-[#F7F1E3]">
            <AnimatePresence mode="wait" custom={direction}>
              <motion.img
                key={currentSlide.id}
                src={currentSlide.image}
                alt={currentSlide.title}
                custom={direction}
                variants={slideImageVariants}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ duration: 0.3, ease: EASE_SETTLE }}
                className="w-full h-full object-cover object-center"
              />
            </AnimatePresence>

            <div className="absolute bottom-3.5 left-3.5 px-3 py-1 rounded-full bg-[#182A5C]/90 text-[11px] font-bold text-[#FDFCF4] tabular-nums shadow-sm z-10">
              {currentIndex + 1} / {SLIDES.length}
            </div>

            {/* Subtle autoplay progress bar */}
            {!isPaused && (
              <motion.div
                key={`progress-${currentIndex}`}
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ duration: 3, ease: 'linear' }}
                className="absolute bottom-0 left-0 right-0 h-1 bg-[#F8D987] origin-left z-10"
              />
            )}
          </div>

          <div className="w-full lg:w-2/5 p-6 sm:p-8 flex flex-col justify-between space-y-5 bg-white">
            <AnimatePresence mode="wait">
              <motion.div
                key={currentSlide.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.24, ease: EASE_SETTLE }}
                className="space-y-3"
              >
                <div className="space-y-1.5">
                  <span className="text-xs font-extrabold text-[#E85D1A] font-heading block">
                    {currentSlide.categoryLabel}
                  </span>
                  <h3 className="text-2xl font-extrabold text-[#1B1D2A] tracking-tight leading-snug font-heading">
                    {currentSlide.title}
                  </h3>
                </div>

                <p className="text-sm text-[#4A4C5C] leading-relaxed">
                  {currentSlide.highlight}
                </p>

                <p className="text-xs font-semibold text-[#226F53] pt-1">
                  {currentSlide.tags.join(' · ')}
                </p>
              </motion.div>
            </AnimatePresence>

            <div className="pt-4 border-t border-[#1B1D2A]/10 flex flex-wrap items-center gap-3.5">
              {!isAuthenticated ? (
                <button
                  type="button"
                  onClick={onJoinClick}
                  className="btn-tactile-navy px-5 py-2.5 font-heading font-extrabold text-xs sm:text-sm cursor-pointer whitespace-nowrap"
                >
                  Save a Seat This Weekend
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onExploreEvents}
                  className="btn-tactile-navy px-5 py-2.5 font-heading font-extrabold text-xs sm:text-sm cursor-pointer whitespace-nowrap"
                >
                  Browse Meetups
                </button>
              )}

              <button
                type="button"
                onClick={onExploreEvents}
                className="link-wavy px-1 py-1.5 text-xs font-bold text-[#182A5C] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <span>All events</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </section>
    </TactileReveal>
  );
};

