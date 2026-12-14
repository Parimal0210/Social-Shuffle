import React, { useState } from 'react';
import { Star, EyeOff } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { motion } from 'motion/react';
import {
  EASE_SETTLE,
  SPRING_PLAYFUL,
  AnimatedBar,
  AnimatedNumber,
  StaggerContainer,
  StaggerItem
} from '../common/MotionPrimitives';

export const AdminCommunityFeedback: React.FC = () => {
  const { feedbackList, events } = useApp();
  const [selectedEventId, setSelectedEventId] = useState<string>('all');

  const filtered = feedbackList.filter(fb =>
    selectedEventId === 'all' ? true : fb.eventId === selectedEventId
  );

  // Compute averages
  const totalCount = feedbackList.length || 1;
  const avgOverallNum = feedbackList.length
    ? feedbackList.reduce((acc, curr) => acc + curr.overallRating, 0) / totalCount
    : 0;
  const avgVenueNum = feedbackList.length
    ? feedbackList.reduce((acc, curr) => acc + curr.venueRating, 0) / totalCount
    : 0;
  const avgGameNum = feedbackList.length
    ? feedbackList.reduce((acc, curr) => acc + curr.gameRating, 0) / totalCount
    : 0;
  const avgHostNum = feedbackList.length
    ? feedbackList.reduce((acc, curr) => acc + curr.hostRating, 0) / totalCount
    : 0;

  const ratingMetrics = [
    { label: 'Overall Rating', value: avgOverallNum },
    { label: 'Venue & Vibe', value: avgVenueNum },
    { label: 'Game Selection', value: avgGameNum },
    { label: 'Hosts & Rules', value: avgHostNum }
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-[#1B1D2A]/10">
        <div>
          <h2 className="text-2xl font-heading font-extrabold text-[#1B1D2A] tracking-tight tabular-nums">
            Feedback (<AnimatedNumber value={feedbackList.length} />)
          </h2>
          <p className="text-xs text-[#6B6E80] mt-1">
            Post-meetup ratings and comments from attendees
          </p>
        </div>

        <select
          value={selectedEventId}
          onChange={e => setSelectedEventId(e.target.value)}
          className="bg-white border border-[#1B1D2A]/15 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-[#1B1D2A] focus:outline-none focus:border-[#182A5C] transition-colors"
        >
          <option value="all">All Meetups</option>
          {events.map(ev => (
            <option key={ev.id} value={ev.id}>
              {ev.title}
            </option>
          ))}
        </select>
      </div>

      {/* Average Ratings Strip */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.24, ease: EASE_SETTLE }}
        className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#1B1D2A]/10 card-cushion py-5 text-center tabular-nums"
      >
        {ratingMetrics.map(metric => (
          <motion.div
            key={metric.label}
            whileHover={{ y: -2, scale: 1.02 }}
            transition={SPRING_PLAYFUL}
            className="group py-2 sm:py-0 px-4 flex flex-col items-center"
          >
            <span className="text-xs text-[#6B6E80] block font-semibold">{metric.label}</span>
            <div className="flex items-center justify-center gap-1.5 text-2xl font-heading font-extrabold text-[#945D06] mt-1.5">
              <Star className="w-5 h-5 fill-[#F4B63F] text-[#D97706] transition-transform duration-200 group-hover:scale-115 group-hover:rotate-12" />
              <AnimatedNumber value={metric.value} decimals={1} />
            </div>
            <div className="w-20 h-1.5 rounded-full bg-[#F7F1E3] mt-2 overflow-hidden">
              <AnimatedBar
                percent={Math.min(100, (metric.value / 5) * 100)}
                className="h-full rounded-full bg-gradient-to-r from-[#F4B63F] to-[#E85D1A]"
              />
            </div>
          </motion.div>
        ))}
      </motion.div>

      {/* Submissions List */}
      <StaggerContainer key={selectedEventId} className="space-y-3">
        {filtered.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.24, ease: EASE_SETTLE }}
            className="p-10 card-cushion text-center text-xs text-[#6B6E80]"
          >
            No feedback submissions recorded for this selection yet.
          </motion.div>
        ) : (
          filtered.map(fb => (
            <StaggerItem key={fb.id}>
              <motion.div
                whileHover={{ y: -2, scale: 1.005 }}
                transition={SPRING_PLAYFUL}
                className="p-5 card-cushion card-interactive space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-heading font-bold text-[#1B1D2A] inline-flex items-center gap-1.5">
                      {fb.isAnonymous ? (
                        <>
                          <EyeOff className="w-3.5 h-3.5 text-[#6B6E80]" />
                          <span>Anonymous Member</span>
                        </>
                      ) : (
                        fb.participantName
                      )}
                    </span>
                    <span className="text-xs text-[#6B6E80]">· {fb.eventTitle}</span>
                  </div>
                  <span className="text-[11px] font-mono text-[#8C8F9E] tabular-nums">{fb.submittedAt}</span>
                </div>

                {/* Clean Inline Ratings */}
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs tabular-nums text-[#4A4C5C]">
                  <span className="text-[#945D06] font-bold inline-flex items-center gap-1">
                    <Star className="w-3.5 h-3.5 fill-[#F4B63F] text-[#D97706]" /> Overall {fb.overallRating}/5
                  </span>
                  <span className="text-[#1B1D2A]/20" aria-hidden="true">·</span>
                  <span>Venue {fb.venueRating}/5</span>
                  <span className="text-[#1B1D2A]/20" aria-hidden="true">·</span>
                  <span>Games {fb.gameRating}/5</span>
                  <span className="text-[#1B1D2A]/20" aria-hidden="true">·</span>
                  <span>Hosts {fb.hostRating}/5</span>
                </div>

                {/* Feedback text */}
                {fb.suggestions && (
                  <p className="text-xs text-[#4A4C5C] pt-2.5 border-t border-[#1B1D2A]/8 leading-relaxed">
                    &ldquo;{fb.suggestions}&rdquo;
                  </p>
                )}
              </motion.div>
            </StaggerItem>
          ))
        )}
      </StaggerContainer>
    </div>
  );
};

