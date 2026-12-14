import React from 'react';
import {
  Users,
  Calendar,
  CheckCircle2,
  Dices,
  MapPin,
  TrendingUp,
  HeartHandshake,
  ShieldAlert,
  PlusCircle,
  FileSpreadsheet,
  ArrowRight,
  Clock,
  Megaphone
} from 'lucide-react';
import { motion } from 'motion/react';
import { useApp } from '../../context/AppContext';
import { AdminViewSection } from './AdminSidebar';
import {
  EASE_SETTLE,
  SPRING_PLAYFUL,
  SPRING_POP,
  StaggerContainer,
  StaggerItem,
  AnimatedBar,
  AnimatedNumber
} from '../common/MotionPrimitives';

interface AdminDashboardProps {
  onNavigate: (section: AdminViewSection) => void;
  onOpenCreateEvent: () => void;
  onOpenAddGame: () => void;
  onOpenAnnouncement?: () => void;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  onNavigate,
  onOpenCreateEvent,
  onOpenAddGame,
  onOpenAnnouncement
}) => {
  const {
    participants,
    registrations,
    events,
    games,
    feedbackList,
    reportsList,
    volunteersList
  } = useApp();

  // Metrics calculations
  const totalParticipants = participants.length;
  const totalRegistrations = registrations.length;
  const totalCheckedIn = registrations.filter(r => r.attendanceStatus === 'Checked In').length;
  const attendanceRate = totalRegistrations > 0 ? Math.round((totalCheckedIn / totalRegistrations) * 100) : 0;
  const upcomingEvents = events.filter(e => e.status === 'upcoming');
  const nextEvent = upcomingEvents[0] || events[0];

  // Repeat participants: participants with > 1 registration
  const repeatParticipants = participants.filter(p => p.totalRegistrations > 1).length;
  const repeatRate = totalParticipants > 0 ? Math.round((repeatParticipants / totalParticipants) * 100) : 0;

  // Average attendance for completed events
  const completedEvents = events.filter(e => e.status === 'completed');
  const avgAttendance =
    completedEvents.length > 0
      ? Math.round(
          completedEvents.reduce((acc, ev) => {
            const count = registrations.filter(
              r => r.eventId === ev.id && r.attendanceStatus === 'Checked In'
            ).length;
            return acc + count;
          }, 0) / completedEvents.length
        )
      : 0;

  // Total venues visited across community
  const uniqueVenues = Array.from(new Set(events.map(e => e.venue))).length;

  const pendingReports = reportsList.filter(r => r.status === 'New').length;
  const pendingVolunteers = volunteersList.filter(v => v.status === 'New' || v.status === 'Under Review').length;
  const activeGamesCount = games.filter(g => g.active).length;
  const avgFeedbackRatingNum =
    feedbackList.length > 0
      ? feedbackList.reduce((acc, f) => acc + f.overallRating, 0) / feedbackList.length
      : null;

  // Registrations for next event
  const nextEventRegs = nextEvent ? registrations.filter(r => r.eventId === nextEvent.id && r.attendanceStatus !== 'Cancelled') : [];
  const nextEventExpectedPax = nextEventRegs.reduce((acc, curr) => acc + curr.paxCount, 0);

  return (
    <div className="space-y-6">
      {/* Top Banner / Event Day Callout */}
      {nextEvent && (
        <motion.div
          initial={{ opacity: 0, y: 12, scale: 0.985 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          whileHover={{ y: -2 }}
          transition={{ duration: 0.3, ease: EASE_SETTLE }}
          className="p-6 sm:p-7 rounded-[24px] bg-[#182A5C] border border-[#0C1740] shadow-[0_6px_0_#0C1740] flex flex-col md:flex-row md:items-center justify-between gap-5 text-[#FDFCF4]"
        >
          <div className="space-y-2">
            <div className="flex items-center gap-2 flex-wrap text-xs text-[#C8D1E8] tabular-nums">
              <span className="font-bold text-[#F8D987]">Next Meetup</span>
              <span aria-hidden="true">·</span>
              <span>Event #{nextEvent.number} · {nextEvent.category}</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-heading font-bold text-[#FDFCF4] tracking-tight">
              {nextEvent.title}
            </h2>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#E2E8F6]">
              <span className="flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[#F8D987]" />
                {nextEvent.time}
              </span>
              <span className="flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#6EE7B7]" />
                {nextEvent.venue} ({nextEvent.area})
              </span>
              <span className="flex items-center gap-1.5 font-bold text-[#6EE7B7] tabular-nums">
                <Users className="w-3.5 h-3.5" />
                <AnimatedNumber value={nextEventExpectedPax} /> Expected Pax / {nextEvent.capacity} Capacity
              </span>
            </div>
            <div className="h-1.5 w-full max-w-md rounded-full bg-white/15 overflow-hidden pt-0">
              <AnimatedBar
                percent={nextEvent.capacity > 0 ? Math.round((nextEventExpectedPax / nextEvent.capacity) * 100) : 0}
                className="h-full rounded-full bg-[#F8D987]"
              />
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <motion.button
              id="dash-open-live-attendance"
              whileHover={{ scale: 1.03, y: -1 }}
              whileTap={{ scale: 0.96 }}
              transition={SPRING_PLAYFUL}
              onClick={() => onNavigate('attendance')}
              className="btn-tactile-green px-5 py-3 text-xs sm:text-sm flex items-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <span>Open Live Attendance</span>
              <ArrowRight className="w-4 h-4" />
            </motion.button>
          </div>
        </motion.div>
      )}

      {/* 8 KEY KPI CARDS */}
      <div>
        <div className="flex items-baseline justify-between mb-3.5">
          <h3 className="text-base font-heading font-bold text-[#1B1D2A]">
            Overview
          </h3>
          <span className="text-xs text-[#6B6E80]">
            Pune Meetups
          </span>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          {[
            {
              key: 'participants',
              label: 'Participants',
              icon: <Users className="w-4 h-4 text-[#E85D1A]" />,
              valueNode: <AnimatedNumber value={totalParticipants} />,
              sub: `${repeatRate}% repeat (${repeatParticipants} returning)`,
              subClass: 'text-[#226F53] font-semibold tabular-nums',
              target: 'participants' as AdminViewSection
            },
            {
              key: 'checkin',
              label: 'Check-In Rate',
              icon: <CheckCircle2 className="w-4 h-4 text-[#226F53]" />,
              valueNode: <AnimatedNumber value={attendanceRate} suffix="%" />,
              sub: `${totalCheckedIn} / ${totalRegistrations} bookings`,
              subClass: 'text-[#6B6E80] tabular-nums',
              target: 'attendance' as AdminViewSection
            },
            {
              key: 'upcoming',
              label: 'Upcoming Meetups',
              icon: <Clock className="w-4 h-4 text-[#945D06]" />,
              valueNode: <AnimatedNumber value={upcomingEvents.length} />,
              sub: upcomingEvents[0] ? `Next: ${upcomingEvents[0].date}` : 'No upcoming date',
              subClass: 'text-[#6B6E80] truncate block',
              target: 'events' as AdminViewSection
            },
            {
              key: 'turnout',
              label: 'Avg Turnout',
              icon: <TrendingUp className="w-4 h-4 text-[#226F53]" />,
              valueNode: <AnimatedNumber value={avgAttendance} />,
              sub: 'Players per meetup',
              subClass: 'text-[#6B6E80]',
              target: 'analytics' as AdminViewSection
            },
            {
              key: 'library',
              label: 'Games Library',
              icon: <Dices className="w-4 h-4 text-[#182A5C]" />,
              valueNode: <AnimatedNumber value={games.length} />,
              sub: `${activeGamesCount} active titles`,
              subClass: 'text-[#6B6E80] tabular-nums',
              target: 'games' as AdminViewSection
            },
            {
              key: 'venues',
              label: 'Pune Venues',
              icon: <MapPin className="w-4 h-4 text-[#E85D1A]" />,
              valueNode: <AnimatedNumber value={uniqueVenues} />,
              sub: 'Partner venues hosted',
              subClass: 'text-[#6B6E80]',
              target: 'events' as AdminViewSection
            },
            {
              key: 'volunteers',
              label: 'Volunteer Apps',
              icon: <HeartHandshake className="w-4 h-4 text-[#226F53]" />,
              valueNode: <AnimatedNumber value={volunteersList.length} />,
              sub: `${pendingVolunteers} pending review`,
              subClass: `font-semibold tabular-nums ${pendingVolunteers > 0 ? 'text-[#945D06]' : 'text-[#6B6E80]'}`,
              target: 'volunteers' as AdminViewSection
            },
            {
              key: 'feedback',
              label: 'Feedback & Safety',
              icon: <ShieldAlert className="w-4 h-4 text-[#E85D1A]" />,
              valueNode: avgFeedbackRatingNum !== null ? (
                <AnimatedNumber value={avgFeedbackRatingNum} decimals={1} suffix="/5" />
              ) : (
                <AnimatedNumber value={feedbackList.length} />
              ),
              sub: pendingReports > 0 ? `${pendingReports} open reports` : `${feedbackList.length} ratings · No open reports`,
              subClass: `font-semibold tabular-nums ${pendingReports > 0 ? 'text-[#D61E26]' : 'text-[#226F53]'}`,
              target: pendingReports > 0 ? ('reports' as AdminViewSection) : ('feedback' as AdminViewSection)
            }
          ].map((kpi, idx) => (
            <motion.button
              key={kpi.key}
              type="button"
              onClick={() => onNavigate(kpi.target)}
              initial={{ opacity: 0, y: 12, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              whileHover={{ y: -3, scale: 1.015 }}
              whileTap={{ scale: 0.98 }}
              transition={{
                opacity: { duration: 0.24, delay: idx * 0.032, ease: EASE_SETTLE },
                y: SPRING_POP,
                scale: SPRING_POP
              }}
              className="group card-cushion p-4 text-left hover:border-[#182A5C]/28 cursor-pointer"
            >
              <div className="flex items-center justify-between text-[#6B6E80] mb-1.5">
                <span className="text-xs font-semibold group-hover:text-[#182A5C] transition-colors">{kpi.label}</span>
                <span className="inline-flex transition-transform duration-200 group-hover:scale-125 group-hover:-rotate-12">
                  {kpi.icon}
                </span>
              </div>
              <div className="text-2xl font-heading font-bold text-[#1B1D2A] tabular-nums">{kpi.valueNode}</div>
              <span className={`text-[11px] ${kpi.subClass}`}>{kpi.sub}</span>
            </motion.button>
          ))}
        </div>
      </div>

      {/* ESSENTIAL QUICK ACTIONS */}
      <div>
        <h3 className="text-base font-heading font-bold text-[#1B1D2A] mb-3.5">Quick Actions</h3>
        <StaggerContainer delayChildren={0.08} staggerDelay={0.045} className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
          <StaggerItem>
            <motion.button
              id="dash-action-create-event"
              whileHover={{ y: -3, scale: 1.015 }}
              whileTap={{ scale: 0.96 }}
              transition={SPRING_PLAYFUL}
              onClick={onOpenCreateEvent}
              className="w-full h-full group card-cushion p-4 hover:bg-[#F7F1E3] hover:border-[#E85D1A]/40 text-left cursor-pointer"
            >
              <PlusCircle className="w-5 h-5 text-[#E85D1A] mb-2 transition-transform duration-200 group-hover:scale-125 group-hover:-rotate-12" />
              <div className="text-sm font-heading font-bold text-[#1B1D2A]">Create Event</div>
              <div className="text-xs text-[#6B6E80] mt-0.5">Schedule new meetup</div>
            </motion.button>
          </StaggerItem>

          <StaggerItem>
            <motion.button
              id="dash-action-open-attendance"
              whileHover={{ y: -3, scale: 1.015 }}
              whileTap={{ scale: 0.96 }}
              transition={SPRING_PLAYFUL}
              onClick={() => onNavigate('attendance')}
              className="w-full h-full group card-cushion p-4 hover:bg-[#F7F1E3] hover:border-[#226F53]/40 text-left cursor-pointer"
            >
              <CheckCircle2 className="w-5 h-5 text-[#226F53] mb-2 transition-transform duration-200 group-hover:scale-125 group-hover:-rotate-12" />
              <div className="text-sm font-heading font-bold text-[#1B1D2A]">Open Attendance</div>
              <div className="text-xs text-[#6B6E80] mt-0.5">Door check-in</div>
            </motion.button>
          </StaggerItem>

          <StaggerItem>
            <motion.button
              id="dash-action-import-csv"
              whileHover={{ y: -3, scale: 1.015 }}
              whileTap={{ scale: 0.96 }}
              transition={SPRING_PLAYFUL}
              onClick={() => onNavigate('import_export')}
              className="w-full h-full group card-cushion p-4 hover:bg-[#F7F1E3] hover:border-[#182A5C]/40 text-left cursor-pointer"
            >
              <FileSpreadsheet className="w-5 h-5 text-[#182A5C] mb-2 transition-transform duration-200 group-hover:scale-125 group-hover:-rotate-12" />
              <div className="text-sm font-heading font-bold text-[#1B1D2A]">Import / Export</div>
              <div className="text-xs text-[#6B6E80] mt-0.5">CSV &amp; attendance sheets</div>
            </motion.button>
          </StaggerItem>

          <StaggerItem>
            <motion.button
              id="dash-action-add-game"
              whileHover={{ y: -3, scale: 1.015 }}
              whileTap={{ scale: 0.96 }}
              transition={SPRING_PLAYFUL}
              onClick={onOpenAddGame}
              className="w-full h-full group card-cushion p-4 hover:bg-[#F7F1E3] hover:border-[#945D06]/40 text-left cursor-pointer"
            >
              <Dices className="w-5 h-5 text-[#945D06] mb-2 transition-transform duration-200 group-hover:scale-125 group-hover:rotate-12" />
              <div className="text-sm font-heading font-bold text-[#1B1D2A]">Add Board Game</div>
              <div className="text-xs text-[#6B6E80] mt-0.5">Add to games library</div>
            </motion.button>
          </StaggerItem>

          {onOpenAnnouncement && (
            <StaggerItem>
              <motion.button
                id="dash-action-special-announcement"
                whileHover={{ y: -3, scale: 1.015 }}
                whileTap={{ scale: 0.96 }}
                transition={SPRING_PLAYFUL}
                onClick={onOpenAnnouncement}
                className="w-full h-full group card-cushion p-4 hover:bg-[#F7F1E3] hover:border-[#E85D1A]/40 text-left cursor-pointer"
              >
                <Megaphone className="w-5 h-5 text-[#E85D1A] mb-2 transition-transform duration-200 group-hover:scale-125 group-hover:-rotate-12" />
                <div className="text-sm font-heading font-bold text-[#1B1D2A]">Announcement</div>
                <div className="text-xs text-[#6B6E80] mt-0.5">Notify all participants</div>
              </motion.button>
            </StaggerItem>
          )}
        </StaggerContainer>
      </div>
    </div>
  );
};

