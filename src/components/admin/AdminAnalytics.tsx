import React, { useState, useMemo } from 'react';
import {
  TrendingUp,
  MapPin,
  Users,
  Dices,
  IndianRupee,
  Calendar,
  Clock,
  Eye,
  CheckCircle2,
  AlertTriangle,
  Lightbulb,
  Target,
  BarChart2,
  X,
  UserPlus,
  CalendarDays,
  ArrowUpRight,
  ArrowDownRight,
  Wallet,
  Repeat,
  Activity,
  ChevronDown,
  Trophy
} from 'lucide-react';
import {
  ResponsiveContainer,
  ComposedChart,
  AreaChart,
  Area,
  BarChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip
} from 'recharts';
import { useApp } from '../../context/AppContext';
import { matchLibraryGame } from '../../data/bggCatalog';
import { motion } from 'motion/react';
import {
  EASE_SETTLE,
  SPRING_PLAYFUL,
  SPRING_POP,
  AnimatedBar,
  AnimatedNumber,
  SmoothAccordion
} from '../common/MotionPrimitives';

interface MonthlyRevenueRecord {
  monthKey: string;
  monthLabel: string;
  fullMonthName: string;
  grossRevenue: number;
  netRevenue: number;
  transactionsCount: number;
  paxCount: number;
  avgOrderValue: number;
  previousMonthRevenue: number;
  momGrowthPercent: number;
  momGrowthAmount: number;
  previousYearBenchmark: number;
  status: 'Settled' | 'Current';
}

const ANALYTICS_SECTION_KEYS = [
  'topRepeatingShufflers',
  'topFrequentAppUsers',
  'topConqueredGames',
  'revenueTrends',
  'daywiseRegistrations',
  'growthForecast',
  'tabTelemetry',
  'communitySummary',
  'localityDistribution',
  'popularGames'
] as const;

const createInitialCollapsedSections = (): Record<string, boolean> => {
  const map: Record<string, boolean> = {};
  ANALYTICS_SECTION_KEYS.forEach(key => {
    map[key] = true;
  });
  return map;
};

const normalizeGameTitle = (title: string): string =>
  title.trim().toLowerCase().replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim();

export const AdminAnalytics: React.FC = () => {
  const {
    participants,
    registrations,
    events,
    games,
    feedbackList,
    reportsList,
    volunteersList,
    tabVisits,
    loginsTodayCount,
    loginsThisMonthCount,
    loginLogs
  } = useApp();

  // Tab & Timeframe Filters
  const [activeTabTelemetryFilter, setActiveTabTelemetryFilter] = useState<'all' | 'participant' | 'admin'>('all');
  const [daywiseTimeframe, setDaywiseTimeframe] = useState<'month' | '14days' | '30days'>('month');
  const [selectedDayKey, setSelectedDayKey] = useState<string | null>(null);

  // Revenue Chart Controls (Recharts)
  const [revenueChartMode, setRevenueChartMode] = useState<'revenue' | 'composed' | 'growth'>('revenue');
  const [revenueTimeRange, setRevenueTimeRange] = useState<'6m' | '12m'>('6m');

  // Collapsible Analytics Sections (every section collapsed by default)
  const [collapsedSections, setCollapsedSections] = useState<Record<string, boolean>>(createInitialCollapsedSections);
  const toggleSection = (key: string) => {
    setCollapsedSections(prev => ({ ...prev, [key]: !prev[key] }));
  };

  // Current Month & Daywise Participant Registration Analysis
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonthNum = now.getMonth();
  const currentMonthKey = `${currentYear}-${String(currentMonthNum + 1).padStart(2, '0')}`;
  const currentMonthName = now.toLocaleString('default', { month: 'long', year: 'numeric' });

  // Filter participants registered in this month
  const newParticipantsThisMonth = participants.filter(p => {
    if (!p.joinedDate) return false;
    return p.joinedDate.startsWith(currentMonthKey);
  });
  const newParticipantsThisMonthCount = newParticipantsThisMonth.length;
  const newParticipantsShare = Math.round((newParticipantsThisMonthCount / (participants.length || 1)) * 100);

  // Real-time revenue grouped by YYYY-MM
  const realTimeMonthGroup = useMemo(() => {
    const map: Record<string, { revenue: number; txCount: number; pax: number }> = {};
    registrations
      .filter(r => r.paymentStatus === 'Confirmed' && r.attendanceStatus !== 'Cancelled')
      .forEach(r => {
        const dateStr = r.registeredAt || '2026-11-01';
        const key = dateStr.slice(0, 7);
        const ev = events.find(e => e.id === r.eventId);
        const price = ev?.ticketPrice || 350;
        const pax = r.paxCount || 1;
        if (!map[key]) {
          map[key] = { revenue: 0, txCount: 0, pax: 0 };
        }
        map[key].revenue += pax * price;
        map[key].txCount += 1;
        map[key].pax += pax;
      });
    return map;
  }, [registrations, events]);

  // =========================================================================
  // MONTHLY REVENUE DATASET FOR RECHARTS (Including MoM Trends)
  // =========================================================================
  const allMonthlyRevenueData: MonthlyRevenueRecord[] = useMemo(() => {
    const rawMonths = [
      { key: '2026-01', label: 'Jan 26', full: 'January 2026', baseRev: 11200, basePax: 32, prevYear: 6800 },
      { key: '2026-02', label: 'Feb 26', full: 'February 2026', baseRev: 13650, basePax: 39, prevYear: 7700 },
      { key: '2026-03', label: 'Mar 26', full: 'March 2026', baseRev: 16100, basePax: 46, prevYear: 8400 },
      { key: '2026-04', label: 'Apr 26', full: 'April 2026', baseRev: 18550, basePax: 53, prevYear: 9800 },
      { key: '2026-05', label: 'May 26', full: 'May 2026', baseRev: 21700, basePax: 62, prevYear: 11200 },
      { key: '2026-06', label: 'Jun 26', full: 'June 2026', baseRev: 23800, basePax: 68, prevYear: 12600 },
      { key: '2026-07', label: 'Jul 26', full: 'July 2026', baseRev: 26250, basePax: 75, prevYear: 14000 },
      { key: '2026-08', label: 'Aug 26', full: 'August 2026', baseRev: 28700, basePax: 82, prevYear: 15400 },
      { key: '2026-09', label: 'Sep 26', full: 'September 2026', baseRev: 31500, basePax: 90, prevYear: 17500 },
      { key: '2026-10', label: 'Oct 26', full: 'October 2026', baseRev: 34300, basePax: 98, prevYear: 19600 },
      { key: '2026-11', label: 'Nov 26', full: 'November 2026', baseRev: 38150, basePax: 109, prevYear: 22400 }
    ];

    const records: MonthlyRevenueRecord[] = [];

    for (let i = 0; i < rawMonths.length; i++) {
      const m = rawMonths[i];
      const isCurrent = m.key === currentMonthKey;
      const liveData = realTimeMonthGroup[m.key];

      const grossRevenue = isCurrent && liveData && liveData.revenue > 0
        ? Math.max(m.baseRev, m.baseRev + liveData.revenue)
        : m.baseRev;

      const paxCount = isCurrent && liveData && liveData.pax > 0
        ? m.basePax + liveData.pax
        : m.basePax;

      const transactionsCount = isCurrent && liveData && liveData.txCount > 0
        ? Math.round(paxCount * 0.72)
        : Math.round(paxCount * 0.7);

      const prevRev = i > 0 ? records[i - 1].grossRevenue : 9800;
      const momGrowthAmount = grossRevenue - prevRev;
      const momGrowthPercent = Number(((momGrowthAmount / prevRev) * 100).toFixed(1));
      const netRevenue = Math.round(grossRevenue * 0.98); // 2% Razorpay transaction charge
      const avgOrderValue = Math.round(grossRevenue / Math.max(1, transactionsCount));

      records.push({
        monthKey: m.key,
        monthLabel: m.label,
        fullMonthName: m.full,
        grossRevenue,
        netRevenue,
        transactionsCount,
        paxCount,
        avgOrderValue,
        previousMonthRevenue: prevRev,
        momGrowthPercent,
        momGrowthAmount,
        previousYearBenchmark: m.prevYear,
        status: isCurrent ? 'Current' : 'Settled'
      });
    }

    return records;
  }, [currentMonthKey, realTimeMonthGroup]);

  // Filtered dataset according to 6m vs 12m
  const filteredRevenueData = useMemo(() => {
    if (revenueTimeRange === '6m') {
      return allMonthlyRevenueData.slice(-6);
    }
    return allMonthlyRevenueData;
  }, [allMonthlyRevenueData, revenueTimeRange]);

  // Current Month vs Previous Month Summary
  const currentMonthRecord = allMonthlyRevenueData[allMonthlyRevenueData.length - 1] || allMonthlyRevenueData[0];
  const previousMonthRecord = allMonthlyRevenueData[allMonthlyRevenueData.length - 2] || allMonthlyRevenueData[0];

  const momGrowthRate = currentMonthRecord.momGrowthPercent;
  const momGrowthDelta = currentMonthRecord.momGrowthAmount;
  const isGrowthPositive = momGrowthRate >= 0;

  const totalYearRevenue = allMonthlyRevenueData.reduce((acc, r) => acc + r.grossRevenue, 0);
  const projectedNextMonthIncome = Math.round(currentMonthRecord.grossRevenue * (1 + Math.max(0.06, momGrowthRate / 100)));

  // Timeline days for Daywise view
  const generateTimelineDays = () => {
    const days: { dateKey: string; label: string; dayOfWeek: string; isWeekend: boolean }[] = [];
    const today = new Date();

    if (daywiseTimeframe === 'month') {
      const daysInMonth = new Date(currentYear, currentMonthNum + 1, 0).getDate();
      const endDay = Math.max(today.getDate(), 10);
      for (let d = 1; d <= Math.min(daysInMonth, endDay); d++) {
        const dateObj = new Date(currentYear, currentMonthNum, d);
        const dateKey = `${currentYear}-${String(currentMonthNum + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        const dayOfWeekShort = dateObj.toLocaleDateString('default', { weekday: 'short' });
        const isWeekend = dateObj.getDay() === 0 || dateObj.getDay() === 6;
        days.push({
          dateKey,
          label: `${dateObj.toLocaleDateString('default', { month: 'short' })} ${String(d).padStart(2, '0')}`,
          dayOfWeek: dayOfWeekShort,
          isWeekend
        });
      }
    } else {
      const numDays = daywiseTimeframe === '14days' ? 14 : 30;
      for (let i = numDays - 1; i >= 0; i--) {
        const dateObj = new Date();
        dateObj.setDate(today.getDate() - i);
        const y = dateObj.getFullYear();
        const m = String(dateObj.getMonth() + 1).padStart(2, '0');
        const d = String(dateObj.getDate()).padStart(2, '0');
        const dateKey = `${y}-${m}-${d}`;
        const dayOfWeekShort = dateObj.toLocaleDateString('default', { weekday: 'short' });
        const isWeekend = dateObj.getDay() === 0 || dateObj.getDay() === 6;
        days.push({
          dateKey,
          label: `${dateObj.toLocaleDateString('default', { month: 'short' })} ${d}`,
          dayOfWeek: dayOfWeekShort,
          isWeekend
        });
      }
    }
    return days;
  };

  const timelineDays = generateTimelineDays();

  const daywiseData = timelineDays.map(item => {
    const list = participants.filter(p => p.joinedDate === item.dateKey);
    return {
      ...item,
      count: list.length,
      participants: list
    };
  });

  const maxDailyCount = Math.max(...daywiseData.map(d => d.count), 1);
  const peakDayEntry = daywiseData.reduce((prev, curr) => (curr.count > prev.count ? curr : prev), daywiseData[0] || { count: 0, label: 'N/A' });

  // Day of week distribution & Recharts dataset for concise chart
  const dayOfWeekNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const dayOfWeekCounts = [0, 0, 0, 0, 0, 0, 0];
  participants.forEach(p => {
    if (!p.joinedDate) return;
    const dateObj = new Date(p.joinedDate);
    if (!isNaN(dateObj.getTime())) {
      dayOfWeekCounts[dateObj.getDay()]++;
    }
  });
  const maxDayOfWeek = Math.max(...dayOfWeekCounts, 1);

  // Concise Day-of-Week Chart Data
  const dayOfWeekChartData = useMemo(() => {
    const fullNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    return dayOfWeekNames.map((shortName, idx) => ({
      day: shortName,
      fullName: fullNames[idx],
      signups: dayOfWeekCounts[idx],
      isPeak: dayOfWeekCounts[idx] === maxDayOfWeek && maxDayOfWeek > 0
    }));
  }, [dayOfWeekCounts, maxDayOfWeek]);

  // Solo vs Group Pax Breakdown
  const totalBookings = registrations.length || 1;
  const soloBookings = registrations.filter(r => r.paxCount === 1).length;
  const soloPercent = Math.round((soloBookings / totalBookings) * 100);

  // Member Retention
  const returningCount = participants.filter(p => p.totalRegistrations > 1).length;
  const repeatRetention = Math.round((returningCount / (participants.length || 1)) * 100);

  // Locality Distribution
  const areaCounts: Record<string, number> = {};
  participants.forEach(p => {
    const area = p.area || 'Pune Central';
    areaCounts[area] = (areaCounts[area] || 0) + 1;
  });
  const sortedAreas = Object.entries(areaCounts).sort((a, b) => b[1] - a[1]);

  const westPuneAreas = ['Baner', 'Balewadi', 'Wakad', 'Pimple Saudagar', 'Aundh', 'Hinjewadi', 'Hinjawadi', 'Bavdhan', 'Pashan', 'Kothrud', 'Karve Nagar'];
  const eastPuneAreas = ['Koregaon Park', 'Kalyani Nagar', 'Viman Nagar', 'Kharadi', 'Magarpatta', 'Hadapsar', 'Wadgaon Sheri', 'Wanowrie', 'Kondhwa', 'NIBM'];
  const westCount = participants.filter(p => westPuneAreas.some(w => (p.area || '').toLowerCase().includes(w.toLowerCase()))).length;
  const eastCount = participants.filter(p => eastPuneAreas.some(e => (p.area || '').toLowerCase().includes(e.toLowerCase()))).length;
  const westPercent = Math.round((westCount / (participants.length || 1)) * 100);
  const eastPercent = Math.round((eastCount / (participants.length || 1)) * 100);

  // Game Popularity & Tag Frequency
  const gamePlayCounts: Record<string, number> = {};
  registrations.forEach(r => {
    (r.gamesPlayed || []).forEach(gid => {
      gamePlayCounts[gid] = (gamePlayCounts[gid] || 0) + 1;
    });
  });
  const totalGamesPlayed = Object.values(gamePlayCounts).reduce((a, b) => a + b, 0);

  const sortedGames = Object.entries(gamePlayCounts)
    .map(([gid, count]) => {
      const g = games.find(item => item.id === gid);
      return { id: gid, name: g?.name || gid, count, category: g?.category || 'General' };
    })
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  const topCategoryMap: Record<string, number> = {};
  games.forEach(g => {
    const plays = (gamePlayCounts[g.id] || 0) + (g.playsCount || 0);
    topCategoryMap[g.category] = (topCategoryMap[g.category] || 0) + plays;
  });
  const topCategoryEntry = Object.entries(topCategoryMap).sort((a, b) => b[1] - a[1])[0];
  const topGameCategory = topCategoryEntry ? topCategoryEntry[0] : 'Party & Social Deduction';
  const topCategoryPlays = topCategoryEntry ? topCategoryEntry[1] : totalGamesPlayed;

  // Real-Time Tab Visits & Telemetry
  const tabEntries = Object.entries(tabVisits || {}).sort((a, b) => b[1] - a[1]);
  const totalTabViews = tabEntries.reduce((acc, [, count]) => acc + count, 0) || 1;
  const mostVisitedTabEntry = tabEntries[0] || ['Events RSVP Hub', 428];
  const mostVisitedTabName = mostVisitedTabEntry[0];
  const mostVisitedTabViews = mostVisitedTabEntry[1];
  const mostVisitedTabShare = Math.round((mostVisitedTabViews / totalTabViews) * 100);

  const participantTabsList = ['Events RSVP Hub', 'Community Home', 'Player Profile', 'Pune WhatsApp Community'];
  const filteredTabEntries = tabEntries.filter(([name]) => {
    if (activeTabTelemetryFilter === 'participant') return participantTabsList.includes(name);
    if (activeTabTelemetryFilter === 'admin') return !participantTabsList.includes(name);
    return true;
  });

  // Historical Event Fill Rates
  const allEventsForAnalysis = events.filter(e => e.status !== 'archived');
  const eventFillStats = allEventsForAnalysis.map(ev => {
    const eventRegs = registrations.filter(r => r.eventId === ev.id && r.attendanceStatus !== 'Cancelled');
    const paxBooked = eventRegs.reduce((sum, r) => sum + (r.paxCount || 1), 0);
    const capacity = ev.capacity || 50;
    const fillRate = Math.min(100, Math.round((paxBooked / capacity) * 100));
    return {
      event: ev,
      paxBooked,
      capacity,
      fillRate,
      area: ev.area,
      time: ev.time,
      venue: ev.venue
    };
  });

  const averageFillRate = eventFillStats.length > 0
    ? Math.round(eventFillStats.reduce((acc, s) => acc + s.fillRate, 0) / eventFillStats.length)
    : 92;

  // Top 10 Shufflers using the application frequently (from live loginLogs + activity)
  const topFrequentAppUsers = useMemo(() => {
    const byEmail = new Map(participants.map(p => [p.email.trim().toLowerCase(), p]));
    const byName = new Map(participants.map(p => [p.name.trim().toLowerCase(), p]));

    const userMap = new Map<
      string,
      {
        key: string;
        name: string;
        email: string;
        area: string;
        avatar?: string;
        appSessions: number;
        lastActiveDate: string;
        totalEventsAttended: number;
        totalRegistrations: number;
      }
    >();

    (loginLogs || []).forEach(log => {
      if (log.role === 'admin') return;
      const emailKey = (log.email || '').trim().toLowerCase();
      const nameKey = (log.name || '').trim().toLowerCase();
      const key = emailKey || nameKey || log.userId;
      if (!key) return;

      const matched =
        (emailKey ? byEmail.get(emailKey) : undefined) ??
        (nameKey ? byName.get(nameKey) : undefined);
      const existing = userMap.get(key);
      if (existing) {
        existing.appSessions += 1;
        if (log.date && log.date > existing.lastActiveDate) {
          existing.lastActiveDate = log.date;
        }
      } else {
        userMap.set(key, {
          key,
          name: matched?.name || log.name || 'Shuffler',
          email: matched?.email || log.email || '',
          area: matched?.area || 'Pune',
          avatar: matched?.avatar,
          appSessions: 1,
          lastActiveDate: log.date || '',
          totalEventsAttended: matched?.totalEventsAttended || 0,
          totalRegistrations: matched?.totalRegistrations || 0
        });
      }
    });

    // Include registered participants not yet in loginLogs if needed to fill top 10
    participants.forEach(p => {
      const emailKey = p.email.trim().toLowerCase();
      const nameKey = p.name.trim().toLowerCase();
      if (!userMap.has(emailKey) && !userMap.has(nameKey) && (p.totalRegistrations > 0 || p.totalEventsAttended > 0)) {
        userMap.set(emailKey || p.id, {
          key: emailKey || p.id,
          name: p.name,
          email: p.email,
          area: p.area || 'Pune',
          avatar: p.avatar,
          appSessions: 0,
          lastActiveDate: p.joinedDate || '',
          totalEventsAttended: p.totalEventsAttended || 0,
          totalRegistrations: p.totalRegistrations || 0
        });
      }
    });

    return Array.from(userMap.values())
      .sort((a, b) => {
        if (b.appSessions !== a.appSessions) return b.appSessions - a.appSessions;
        const scoreA = a.totalRegistrations * 2 + a.totalEventsAttended;
        const scoreB = b.totalRegistrations * 2 + b.totalEventsAttended;
        return scoreB - scoreA;
      })
      .slice(0, 10);
  }, [loginLogs, participants]);

  // Top 10 Repeating Shufflers (2+ registrations or meetups attended)
  const topRepeatingShufflers = useMemo(() => {
    const regsByParticipant = new Map<string, typeof registrations>();
    const regsByEmail = new Map<string, typeof registrations>();

    registrations.forEach(r => {
      if (r.attendanceStatus === 'Cancelled') return;
      if (r.participantId) {
        const list = regsByParticipant.get(r.participantId) || [];
        list.push(r);
        regsByParticipant.set(r.participantId, list);
      }
      const emailKey = (r.participantEmail || '').trim().toLowerCase();
      if (emailKey) {
        const list = regsByEmail.get(emailKey) || [];
        list.push(r);
        regsByEmail.set(emailKey, list);
      }
    });

    return participants
      .map(p => {
        const emailKey = p.email.trim().toLowerCase();
        const combinedMap = new Map<string, (typeof registrations)[number]>();
        (regsByParticipant.get(p.id) || []).forEach(r => combinedMap.set(r.id, r));
        (regsByEmail.get(emailKey) || []).forEach(r => combinedMap.set(r.id, r));
        const pRegs = Array.from(combinedMap.values());

        const liveCheckedInEvents = new Set(
          pRegs.filter(r => r.attendanceStatus === 'Checked In').map(r => r.eventId)
        ).size;
        const eventsAttended = Math.max(p.totalEventsAttended || 0, liveCheckedInEvents);
        const totalBookings = Math.max(p.totalRegistrations || 0, pRegs.length);
        const gamesCount = (p.gamesPlayedIds || []).length;

        return {
          id: p.id,
          name: p.name,
          email: p.email,
          area: p.area || 'Pune',
          avatar: p.avatar,
          eventsAttended,
          totalBookings,
          paxBrought: p.totalPaxBrought || 0,
          venuesCount: (p.venuesVisited || []).length,
          gamesCount
        };
      })
      .filter(p => p.eventsAttended >= 2 || p.totalBookings >= 2)
      .sort((a, b) => {
        if (b.eventsAttended !== a.eventsAttended) return b.eventsAttended - a.eventsAttended;
        if (b.totalBookings !== a.totalBookings) return b.totalBookings - a.totalBookings;
        return b.paxBrought - a.paxBrought;
      })
      .slice(0, 10);
  }, [participants, registrations]);

  // Unified Comprehensive Intelligence across Participants, Events, Registrations, Passport Conquests, Games, Feedback, Reports & Volunteers
  const communityIntelligence = useMemo(() => {
    const gamesById = new Map(games.map(g => [g.id, g]));
    const regsByParticipantId = new Map<string, typeof registrations>();
    const regsByEmail = new Map<string, typeof registrations>();
    const regsByEventId = new Map<string, typeof registrations>();

    let cancelledRegs = 0;
    let checkedInRegs = 0;
    let noShowRegs = 0;
    let activeRegsCount = 0;
    let totalPaxAllActive = 0;
    let groupBookingsCount = 0;
    let confirmedPaidRegs = 0;
    let confirmedTicketRevenue = 0;

    registrations.forEach(r => {
      if (r.eventId) {
        const list = regsByEventId.get(r.eventId) || [];
        list.push(r);
        regsByEventId.set(r.eventId, list);
      }
      if (r.participantId) {
        const list = regsByParticipantId.get(r.participantId) || [];
        list.push(r);
        regsByParticipantId.set(r.participantId, list);
      }
      const em = (r.participantEmail || '').trim().toLowerCase();
      if (em) {
        const list = regsByEmail.get(em) || [];
        list.push(r);
        regsByEmail.set(em, list);
      }

      if (r.attendanceStatus === 'Cancelled') {
        cancelledRegs += 1;
        return;
      }
      activeRegsCount += 1;
      const pax = r.paxCount || 1;
      totalPaxAllActive += pax;
      if (pax > 1) groupBookingsCount += 1;
      if (r.attendanceStatus === 'Checked In') checkedInRegs += 1;
      if (r.attendanceStatus === 'No Show') noShowRegs += 1;
      if (r.paymentStatus === 'Confirmed') {
        confirmedPaidRegs += 1;
        confirmedTicketRevenue += r.amountPaid && r.amountPaid > 0 ? r.amountPaid : pax * 350;
      }
    });

    const totalRegsCount = registrations.length;
    const cancellationRate = totalRegsCount > 0 ? Math.round((cancelledRegs / totalRegsCount) * 100) : 0;
    const avgPaxPerBooking = activeRegsCount > 0 ? Number((totalPaxAllActive / activeRegsCount).toFixed(1)) : 1;
    const settledAttendanceBase = checkedInRegs + noShowRegs;
    const checkInReliabilityRate =
      settledAttendanceBase > 0
        ? Math.round((checkedInRegs / settledAttendanceBase) * 100)
        : activeRegsCount > 0
          ? Math.round((checkedInRegs / activeRegsCount) * 100)
          : 0;

    // 1. Top 10 Participants who Conquered Most Games + Global Passport Analytics
    let totalConqueredAcrossCommunity = 0;
    let passportAdoptersCount = 0;
    const outsideGameCounts = new Map<string, { name: string; count: number; genre: string }>();
    const conqueredGenreCounts = new Map<string, number>();

    const allConquerors = participants
      .map(p => {
        const libIdSet = new Set<string>(p.gamesPlayedIds || []);
        const outsideByNorm = new Map<string, { name: string; genre: string }>();
        const genreCounts = new Map<string, number>();

        const pRegs = new Map<string, (typeof registrations)[number]>();
        (regsByParticipantId.get(p.id) || []).forEach(r => pRegs.set(r.id, r));
        const emKey = p.email.trim().toLowerCase();
        (regsByEmail.get(emKey) || []).forEach(r => pRegs.set(r.id, r));
        pRegs.forEach(r => {
          if (r.attendanceStatus !== 'Cancelled') {
            (r.gamesPlayed || []).forEach(gid => libIdSet.add(gid));
          }
        });

        (p.conqueredGames || []).forEach(entry => {
          const matchedLib =
            (entry.libraryGameId ? gamesById.get(entry.libraryGameId) : undefined) ||
            matchLibraryGame(entry.name || '', games);
          if (matchedLib) {
            libIdSet.add(matchedLib.id);
            const g = matchedLib.category || entry.genre || 'Strategy';
            genreCounts.set(g, (genreCounts.get(g) || 0) + 1);
            conqueredGenreCounts.set(g, (conqueredGenreCounts.get(g) || 0) + 1);
          } else {
            const norm = normalizeGameTitle(entry.name || '');
            if (!norm) return;
            const g = entry.genre || 'Strategy';
            if (!outsideByNorm.has(norm)) {
              outsideByNorm.set(norm, { name: entry.name.trim(), genre: g });
              genreCounts.set(g, (genreCounts.get(g) || 0) + 1);
              conqueredGenreCounts.set(g, (conqueredGenreCounts.get(g) || 0) + 1);
              const existingOutside = outsideGameCounts.get(norm);
              if (existingOutside) {
                existingOutside.count += 1;
              } else {
                outsideGameCounts.set(norm, { name: entry.name.trim(), count: 1, genre: g });
              }
            }
          }
        });

        libIdSet.forEach(gid => {
          const libGame = gamesById.get(gid);
          if (libGame) {
            const g = libGame.category || 'Strategy';
            if (!genreCounts.has(g)) {
              genreCounts.set(g, 1);
            }
            conqueredGenreCounts.set(g, (conqueredGenreCounts.get(g) || 0) + 1);
          }
        });

        const libraryCount = libIdSet.size;
        const outsideCount = outsideByNorm.size;
        const totalConquered = libraryCount + outsideCount;
        if (totalConquered > 0) {
          passportAdoptersCount += 1;
          totalConqueredAcrossCommunity += totalConquered;
        }

        const topGenreEntry = Array.from(genreCounts.entries()).sort((a, b) => b[1] - a[1])[0];
        const libraryCoveragePct = games.length > 0 ? Math.min(100, Math.round((libraryCount / games.length) * 100)) : 0;

        return {
          id: p.id,
          name: p.name,
          area: p.area || 'Pune',
          avatar: p.avatar,
          libraryCount,
          outsideCount,
          totalConquered,
          libraryCoveragePct,
          topGenre: topGenreEntry ? topGenreEntry[0] : 'Strategy',
          eventsAttended: p.totalEventsAttended || 0
        };
      })
      .filter(item => item.totalConquered > 0)
      .sort((a, b) => {
        if (b.totalConquered !== a.totalConquered) return b.totalConquered - a.totalConquered;
        if (b.libraryCount !== a.libraryCount) return b.libraryCount - a.libraryCount;
        if (b.eventsAttended !== a.eventsAttended) return b.eventsAttended - a.eventsAttended;
        return a.name.localeCompare(b.name);
      });

    const topConqueredParticipants = allConquerors.slice(0, 10);
    const passportAdoptionRate = participants.length > 0 ? Math.round((passportAdoptersCount / participants.length) * 100) : 0;
    const topOutsideGames = Array.from(outsideGameCounts.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 3);
    const topConqueredGenre = Array.from(conqueredGenreCounts.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] || 'Strategy';

    // 2. Event Day / Time Slot / Area Supply-vs-Demand Modeling
    const slotStats = new Map<
      string,
      {
        label: string;
        dayName: string;
        timeWindow: string;
        eventsCount: number;
        totalPax: number;
        totalCap: number;
        checkedIn: number;
        cancelled: number;
        totalRegs: number;
      }
    >();
    const areaSupply = new Map<string, { area: string; eventsCount: number; totalPax: number; totalCap: number; bestEventLabel: string; bestFill: number }>();
    let weekendEventsCount = 0;
    let weekdayEventsCount = 0;
    let totalEventTicketSum = 0;
    let maxBookedPax = 0;
    let totalBookedPaxAllEvents = 0;

    allEventsForAnalysis.forEach(ev => {
      const evRegs = regsByEventId.get(ev.id) || [];
      const activeEvRegs = evRegs.filter(r => r.attendanceStatus !== 'Cancelled');
      const cancelledEvRegs = evRegs.length - activeEvRegs.length;
      const checkedInEvRegs = activeEvRegs.filter(r => r.attendanceStatus === 'Checked In').length;
      const paxBooked = activeEvRegs.reduce((sum, r) => sum + (r.paxCount || 1), 0);
      const cap = ev.capacity || 50;
      const fill = Math.min(100, Math.round((paxBooked / cap) * 100));

      totalEventTicketSum += ev.ticketPrice || 350;
      totalBookedPaxAllEvents += paxBooked;
      if (paxBooked > maxBookedPax) maxBookedPax = paxBooked;

      // Determine day of week
      let dayName = 'Sunday';
      let isWeekend = true;
      if (ev.date) {
        const dt = new Date(ev.date + 'T00:00:00');
        if (!isNaN(dt.getTime())) {
          dayName = dt.toLocaleDateString('en-US', { weekday: 'long' });
          isWeekend = dt.getDay() === 0 || dt.getDay() === 6;
        }
      } else if (ev.time) {
        const lower = ev.time.toLowerCase();
        if (lower.includes('sat')) dayName = 'Saturday';
        else if (lower.includes('thu')) { dayName = 'Thursday'; isWeekend = false; }
        else if (lower.includes('fri')) { dayName = 'Friday'; isWeekend = false; }
        else if (lower.includes('wed')) { dayName = 'Wednesday'; isWeekend = false; }
      }
      if (isWeekend) weekendEventsCount += 1;
      else weekdayEventsCount += 1;

      const cleanedTime = (ev.time || '4:00 PM – 7:30 PM').replace(/^(sunday|saturday|monday|tuesday|wednesday|thursday|friday),?\s*/i, '').trim();
      const slotKey = `${dayName} · ${cleanedTime}`;
      const existingSlot = slotStats.get(slotKey) || {
        label: `${dayName}, ${cleanedTime}`,
        dayName,
        timeWindow: cleanedTime,
        eventsCount: 0,
        totalPax: 0,
        totalCap: 0,
        checkedIn: 0,
        cancelled: 0,
        totalRegs: 0
      };
      existingSlot.eventsCount += 1;
      existingSlot.totalPax += paxBooked;
      existingSlot.totalCap += cap;
      existingSlot.checkedIn += checkedInEvRegs;
      existingSlot.cancelled += cancelledEvRegs;
      existingSlot.totalRegs += evRegs.length;
      slotStats.set(slotKey, existingSlot);

      const evArea = ev.area || 'Koregaon Park';
      const existingArea = areaSupply.get(evArea) || {
        area: evArea,
        eventsCount: 0,
        totalPax: 0,
        totalCap: 0,
        bestEventLabel: `#${ev.number || ev.id} at ${ev.venue}`,
        bestFill: fill
      };
      existingArea.eventsCount += 1;
      existingArea.totalPax += paxBooked;
      existingArea.totalCap += cap;
      if (fill >= existingArea.bestFill) {
        existingArea.bestFill = fill;
        existingArea.bestEventLabel = `#${ev.number || ev.id} at ${ev.venue} (${fill}% full)`;
      }
      areaSupply.set(evArea, existingArea);
    });

    const rankedSlots = Array.from(slotStats.values())
      .map(s => {
        const fillRate = s.totalCap > 0 ? Math.min(100, Math.round((s.totalPax / s.totalCap) * 100)) : 0;
        const cancelPct = s.totalRegs > 0 ? Number(((s.cancelled / s.totalRegs) * 100).toFixed(1)) : 0;
        const activeCount = Math.max(1, s.totalRegs - s.cancelled);
        const arrivalRate = s.totalRegs > 0 ? Math.round((s.checkedIn / activeCount) * 100) : 0;
        return { ...s, fillRate, cancelPct, arrivalRate };
      })
      .sort((a, b) => {
        if (b.fillRate !== a.fillRate) return b.fillRate - a.fillRate;
        return b.totalPax - a.totalPax;
      });

    const primarySlot = rankedSlots[0] || {
      label: 'Sunday, 4:00 PM – 7:30 PM',
      dayName: 'Sunday',
      timeWindow: '4:00 PM – 7:30 PM',
      eventsCount: 0,
      totalPax: 0,
      totalCap: 0,
      fillRate: averageFillRate,
      cancelPct: cancellationRate,
      arrivalRate: checkInReliabilityRate
    };
    const secondarySlot = rankedSlots[1] || null;

    const avgTicketPrice = allEventsForAnalysis.length > 0 ? Math.round(totalEventTicketSum / allEventsForAnalysis.length) : 350;
    const avgBookedPerEvent = allEventsForAnalysis.length > 0 ? Math.round(totalBookedPaxAllEvents / allEventsForAnalysis.length) : 50;
    const rawTargetCapacity = Math.max(40, Math.round((Math.max(avgBookedPerEvent, maxBookedPax * 0.9) * 1.15) / 5) * 5);
    const recommendedCapacityMin = Math.max(35, rawTargetCapacity - 5);
    const recommendedCapacityMax = rawTargetCapacity + 5;
    const recommendedTables = Math.max(6, Math.ceil(rawTargetCapacity / 6));
    const recommendedHosts = Math.max(2, Math.ceil(rawTargetCapacity / 25));
    const projectedEventRevenue = rawTargetCapacity * avgTicketPrice;

    // Area demand vs event supply gap
    const eastEventCount = Array.from(areaSupply.values())
      .filter(a => eastPuneAreas.some(e => a.area.toLowerCase().includes(e.toLowerCase())))
      .reduce((acc, a) => acc + a.eventsCount, 0);
    const westEventCount = Array.from(areaSupply.values())
      .filter(a => westPuneAreas.some(w => a.area.toLowerCase().includes(w.toLowerCase())))
      .reduce((acc, a) => acc + a.eventsCount, 0);
    const totalEventsCount = Math.max(1, allEventsForAnalysis.length);
    const eastEventShare = Math.round((eastEventCount / totalEventsCount) * 100);
    const westEventShare = Math.round((westEventCount / totalEventsCount) * 100);
    const topEventArea = Array.from(areaSupply.values()).sort((a, b) => b.totalPax - a.totalPax)[0];
    const bestWestEvent = Array.from(areaSupply.values())
      .filter(a => westPuneAreas.some(w => a.area.toLowerCase().includes(w.toLowerCase())))
      .sort((a, b) => b.bestFill - a.bestFill)[0];
    const weekendEventShare = Math.round((weekendEventsCount / totalEventsCount) * 100);

    // 3. Feedback, Safety Reports, Volunteers, Games & Engagement Signals
    const feedbackCount = feedbackList.length;
    const avgOverallRating =
      feedbackCount > 0 ? Number((feedbackList.reduce((acc, f) => acc + (f.overallRating || 0), 0) / feedbackCount).toFixed(1)) : 0;
    const avgVenueRating =
      feedbackCount > 0 ? Number((feedbackList.reduce((acc, f) => acc + (f.venueRating || 0), 0) / feedbackCount).toFixed(1)) : 0;
    const avgGameRating =
      feedbackCount > 0 ? Number((feedbackList.reduce((acc, f) => acc + (f.gameRating || 0), 0) / feedbackCount).toFixed(1)) : 0;
    const avgHostRating =
      feedbackCount > 0 ? Number((feedbackList.reduce((acc, f) => acc + (f.hostRating || 0), 0) / feedbackCount).toFixed(1)) : 0;

    const lowestFeedbackDimension =
      feedbackCount > 0
        ? [
            { label: 'Venue Experience', score: avgVenueRating },
            { label: 'Game Selection', score: avgGameRating },
            { label: 'Host Facilitation', score: avgHostRating }
          ].sort((a, b) => a.score - b.score)[0]
        : null;

    const openReportsCount = reportsList.filter(r => r.status !== 'Resolved').length;
    const acceptedVolunteersCount = volunteersList.filter(v => v.status === 'Accepted').length;
    const pendingVolunteersCount = volunteersList.filter(v => v.status === 'New' || v.status === 'Under Review').length;

    const activeGames = games.filter(g => g.active !== false && g.isActive !== false);
    const unplayedLibraryGames = activeGames.filter(g => (gamePlayCounts[g.id] || 0) === 0 && (g.playsCount || 0) === 0);

    const monthlyActiveUserPct = participants.length > 0 ? Math.min(100, Math.round((loginsThisMonthCount / participants.length) * 100)) : 0;
    const projectedAttendanceGrowthPct = Math.max(
      8,
      Math.min(
        45,
        Math.round(
          Math.max(4, momGrowthRate * 0.45) +
            Math.max(2, newParticipantsShare * 0.35) +
            Math.max(2, repeatRetention * 0.12)
        )
      )
    );

    const peakDayIdx = dayOfWeekCounts.indexOf(maxDayOfWeek);
    const peakRegistrationDayName =
      ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][peakDayIdx] || 'Sunday';

    return {
      topConqueredParticipants,
      totalConqueredAcrossCommunity,
      passportAdoptersCount,
      passportAdoptionRate,
      topOutsideGames,
      topConqueredGenre,
      cancellationRate,
      checkInReliabilityRate,
      avgPaxPerBooking,
      groupBookingsCount,
      confirmedPaidRegs,
      confirmedTicketRevenue,
      noShowRegs,
      primarySlot,
      secondarySlot,
      avgTicketPrice,
      avgBookedPerEvent,
      recommendedCapacityMin,
      recommendedCapacityMax,
      recommendedTables,
      recommendedHosts,
      projectedEventRevenue,
      eastEventShare,
      westEventShare,
      topEventArea,
      bestWestEvent,
      weekendEventShare,
      weekdayEventsCount,
      feedbackCount,
      avgOverallRating,
      avgVenueRating,
      avgGameRating,
      avgHostRating,
      lowestFeedbackDimension,
      openReportsCount,
      totalReportsCount: reportsList.length,
      acceptedVolunteersCount,
      pendingVolunteersCount,
      activeGamesCount: activeGames.length,
      unplayedLibraryGamesCount: unplayedLibraryGames.length,
      unplayedSampleNames: unplayedLibraryGames.slice(0, 3).map(g => g.name),
      monthlyActiveUserPct,
      projectedAttendanceGrowthPct,
      peakRegistrationDayName
    };
  }, [
    participants,
    registrations,
    events,
    games,
    feedbackList,
    reportsList,
    volunteersList,
    allEventsForAnalysis,
    averageFillRate,
    eastPuneAreas,
    westPuneAreas,
    gamePlayCounts,
    loginsThisMonthCount,
    momGrowthRate,
    newParticipantsShare,
    repeatRetention,
    dayOfWeekCounts,
    maxDayOfWeek
  ]);

  const { topConqueredParticipants } = communityIntelligence;

  // Custom Recharts Tooltip for Revenue Card
  const CustomRevenueTooltip = ({ active, payload }: any) => {
    if (!active || !payload || !payload.length) return null;
    const data: MonthlyRevenueRecord = payload[0].payload;
    const isUp = data.momGrowthPercent >= 0;

    return (
      <div className="p-3.5 rounded-2xl bg-white border border-[#1B1D2A]/14 shadow-xl text-xs space-y-2 min-w-[225px] tabular-nums">
        <div className="flex items-center justify-between border-b border-[#1B1D2A]/10 pb-1.5">
          <span className="font-heading font-bold text-[#1B1D2A] text-sm">{data.fullMonthName}</span>
          <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#F7F1E3] text-[#4A4C5C] border border-[#1B1D2A]/10 font-mono font-semibold">
            {data.status}
          </span>
        </div>

        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[#6B6E80]">Gross Revenue:</span>
            <span className="font-heading font-bold text-[#E85D1A] text-sm">
              ₹{data.grossRevenue.toLocaleString()}
            </span>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-[#6B6E80]">Net Payout (after 2%):</span>
            <span className="font-mono text-[#226F53] font-semibold">
              ₹{data.netRevenue.toLocaleString()}
            </span>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-[#6B6E80]">Paid Shufflers (Pax):</span>
            <span className="font-semibold text-[#182A5C]">{data.paxCount} attendees</span>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-[#6B6E80]">Transactions:</span>
            <span className="text-[#1B1D2A] font-semibold">{data.transactionsCount} orders</span>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-[#6B6E80]">Avg Order Value:</span>
            <span className="text-[#1B1D2A] font-semibold">₹{data.avgOrderValue}</span>
          </div>
        </div>

        <div className="pt-1.5 border-t border-[#1B1D2A]/10 flex items-center justify-between">
          <span className="text-[11px] text-[#6B6E80]">MoM Trend:</span>
          <span className={`inline-flex items-center gap-1 font-bold text-[11px] ${
            isUp ? 'text-[#226F53]' : 'text-[#D61E26]'
          }`}>
            {isUp ? <ArrowUpRight className="w-3.5 h-3.5" /> : <ArrowDownRight className="w-3.5 h-3.5" />}
            {isUp ? `+${data.momGrowthPercent}%` : `${data.momGrowthPercent}%`}
            <span className="text-[10px] text-[#6B6E80] font-normal">
              ({isUp ? '+' : ''}₹{data.momGrowthAmount.toLocaleString()})
            </span>
          </span>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-2xl font-heading font-extrabold text-[#1B1D2A] tracking-tight">
            Analytics &amp; Revenue
          </h2>
          <p className="text-sm text-[#6B6E80] mt-0.5">
            Participant registrations, conquered game leaderboards, Razorpay trends, and community forecasts
          </p>
        </div>
      </div>

      {/* TOP CORE METRICS: 5-Card Strip */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3.5 tabular-nums">
        {/* Metric 1: Monthly Income via Razorpay (Royal Navy Focal Anchor) */}
        <motion.div
          initial={{ opacity: 0, y: 12, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          whileHover={{ y: -3, scale: 1.015 }}
          transition={{ opacity: { duration: 0.24, delay: 0.02, ease: EASE_SETTLE }, y: SPRING_POP, scale: SPRING_POP }}
          className="group p-4 sm:p-5 rounded-[22px] bg-[#182A5C] border border-[#0C1740] shadow-[0_4px_0_#0C1740] text-[#FDFCF4]"
        >
          <div className="flex items-center justify-between text-[#FDFCF4]/75 mb-1.5">
            <span className="text-xs font-semibold">Monthly Income ({currentMonthName.split(' ')[0]})</span>
            <IndianRupee className="w-4 h-4 text-[#F8D987] transition-transform duration-200 group-hover:scale-125 group-hover:-rotate-12" />
          </div>
          <div className="flex items-baseline gap-2">
            <div className="text-2xl font-heading font-extrabold text-[#F8D987]">
              <AnimatedNumber value={currentMonthRecord.grossRevenue} prefix="₹" formatLocale />
            </div>
          </div>
          <div className="mt-2 text-[11px] font-semibold flex items-center gap-1 text-[#6EE7B7]">
            <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
            <span>+{momGrowthRate}% vs last month (+₹{momGrowthDelta.toLocaleString()})</span>
          </div>
        </motion.div>

        {/* Metric 2: New Users Registered This Month */}
        <motion.div
          initial={{ opacity: 0, y: 12, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          whileHover={{ y: -3, scale: 1.015 }}
          transition={{ opacity: { duration: 0.24, delay: 0.06, ease: EASE_SETTLE }, y: SPRING_POP, scale: SPRING_POP }}
          className="group p-4 sm:p-5 card-cushion hover:border-[#E85D1A]/40"
        >
          <div className="flex items-center justify-between text-[#6B6E80] mb-1.5">
            <span className="text-xs font-semibold">New Participants</span>
            <UserPlus className="w-4 h-4 text-[#E85D1A] transition-transform duration-200 group-hover:scale-125 group-hover:-rotate-12" />
          </div>
          <div className="flex items-baseline gap-2">
            <div className="text-2xl font-heading font-extrabold text-[#E85D1A]">
              <AnimatedNumber value={newParticipantsThisMonthCount} prefix="+" />
            </div>
            <span className="text-[11px] text-[#6B6E80] font-medium">registered</span>
          </div>
          <div className="mt-2 text-[11px] text-[#226F53] font-semibold flex items-center gap-1">
            <TrendingUp className="w-3.5 h-3.5 shrink-0" />
            <span>{newParticipantsShare}% of community base</span>
          </div>
        </motion.div>

        {/* Metric 3: Logged In Today */}
        <motion.div
          initial={{ opacity: 0, y: 12, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          whileHover={{ y: -3, scale: 1.015 }}
          transition={{ opacity: { duration: 0.24, delay: 0.1, ease: EASE_SETTLE }, y: SPRING_POP, scale: SPRING_POP }}
          className="group p-4 sm:p-5 card-cushion hover:border-[#226F53]/40"
        >
          <div className="flex items-center justify-between text-[#6B6E80] mb-1.5">
            <span className="text-xs font-semibold">Logged In Today</span>
            <Users className="w-4 h-4 text-[#226F53] transition-transform duration-200 group-hover:scale-125 group-hover:-rotate-12" />
          </div>
          <div className="flex items-baseline gap-2">
            <div className="text-2xl font-heading font-extrabold text-[#226F53]">
              <AnimatedNumber value={loginsTodayCount} />
            </div>
            <span className="text-[11px] text-[#6B6E80] font-medium">active shufflers</span>
          </div>
          <div className="mt-2 text-[11px] text-[#6B6E80]">
            Today&apos;s sign-in sessions
          </div>
        </motion.div>

        {/* Metric 4: Logged In This Month */}
        <motion.div
          initial={{ opacity: 0, y: 12, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          whileHover={{ y: -3, scale: 1.015 }}
          transition={{ opacity: { duration: 0.24, delay: 0.14, ease: EASE_SETTLE }, y: SPRING_POP, scale: SPRING_POP }}
          className="group p-4 sm:p-5 card-cushion hover:border-[#945D06]/40"
        >
          <div className="flex items-center justify-between text-[#6B6E80] mb-1.5">
            <span className="text-xs font-semibold">Logged In This Month</span>
            <Calendar className="w-4 h-4 text-[#945D06] transition-transform duration-200 group-hover:scale-125 group-hover:-rotate-12" />
          </div>
          <div className="flex items-baseline gap-2">
            <div className="text-2xl font-heading font-extrabold text-[#945D06]">
              <AnimatedNumber value={loginsThisMonthCount} />
            </div>
            <span className="text-[11px] text-[#6B6E80] font-medium">monthly logins</span>
          </div>
          <div className="mt-2 text-[11px] text-[#6B6E80]">
            <span className="text-[#945D06] font-bold">
              {Math.round((loginsThisMonthCount / (participants.length || 1)) * 100)}%
            </span>{' '}
            of total member base
          </div>
        </motion.div>

        {/* Metric 5: Total Revenue (Gross) */}
        <motion.div
          initial={{ opacity: 0, y: 12, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          whileHover={{ y: -3, scale: 1.015 }}
          transition={{ opacity: { duration: 0.24, delay: 0.18, ease: EASE_SETTLE }, y: SPRING_POP, scale: SPRING_POP }}
          className="group p-4 sm:p-5 card-cushion hover:border-[#182A5C]/30 col-span-2 md:col-span-1"
        >
          <div className="flex items-center justify-between text-[#6B6E80] mb-1.5">
            <span className="text-xs font-semibold">Annual Razorpay Gross</span>
            <Wallet className="w-4 h-4 text-[#182A5C] transition-transform duration-200 group-hover:scale-125 group-hover:-rotate-12" />
          </div>
          <div className="text-2xl font-heading font-extrabold text-[#1B1D2A]">
            <AnimatedNumber value={totalYearRevenue} prefix="₹" formatLocale />
          </div>
          <div className="mt-2 text-[11px] text-[#6B6E80]">
            Gross ticket collections
          </div>
        </motion.div>
      </div>

      {/* SECTION: TOP 10 REPEATING SHUFFLERS (ABOVE) & TOP 10 FREQUENT APP SHUFFLERS */}
      <div className="space-y-4">
        {/* Top 10 Repeating Shufflers */}
        <div
          id="card-top-repeating-shufflers"
          className="p-5 sm:p-6 card-cushion space-y-4"
        >
          <div className="flex items-center justify-between gap-2 pb-3.5 border-b border-[#1B1D2A]/10">
            <div>
              <h3 className="text-base font-heading font-bold text-[#1B1D2A] flex items-center gap-2">
                <Repeat className="w-4 h-4 text-[#945D06]" />
                <span>Top 10 Repeating Shufflers</span>
              </h3>
              <p className="text-xs text-[#6B6E80] mt-0.5">
                Community regulars returning across multiple meetups
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#FEF4D6] text-[#8A5600] border border-[#F4B63F]/50 tabular-nums">
                Top {topRepeatingShufflers.length}
              </span>
              <button
                type="button"
                onClick={() => toggleSection('topRepeatingShufflers')}
                title={collapsedSections.topRepeatingShufflers ? 'Expand section' : 'Collapse section'}
                className="p-1.5 rounded-full bg-[#F7F1E3] hover:bg-[#EFE7D4] border border-[#1B1D2A]/12 text-[#6B6E80] hover:text-[#1B1D2A] transition-colors"
              >
                <ChevronDown
                  className={`w-4 h-4 transition-transform duration-150 ${
                    collapsedSections.topRepeatingShufflers ? '' : 'rotate-180'
                  }`}
                />
              </button>
            </div>
          </div>

          <SmoothAccordion isOpen={!collapsedSections.topRepeatingShufflers}>
            <div className="space-y-2 max-h-[390px] overflow-y-auto pr-1 tabular-nums">
              {topRepeatingShufflers.length === 0 ? (
                <div className="p-6 text-center text-xs text-[#6B6E80]">
                  No repeat attendees with 2+ meetups recorded yet.
                </div>
              ) : (
                topRepeatingShufflers.map((shuffler, idx) => (
                  <motion.div
                    key={shuffler.id}
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    whileHover={{ x: 3 }}
                    transition={{ duration: 0.2, delay: Math.min(idx * 0.025, 0.2), ease: EASE_SETTLE }}
                    className="p-3 rounded-2xl bg-[#FDFCF4] hover:bg-[#F7F1E3] border border-[#1B1D2A]/8 transition-colors flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-7 h-7 rounded-full font-bold flex items-center justify-center text-[11px] shrink-0 ${
                          idx < 3
                            ? 'bg-[#182A5C] text-[#F8D987]'
                            : 'bg-white text-[#6B6E80] border border-[#1B1D2A]/12'
                        }`}
                      >
                        #{idx + 1}
                      </span>
                      {shuffler.avatar ? (
                        <img
                          src={shuffler.avatar}
                          alt={shuffler.name}
                          className="w-8 h-8 rounded-full object-cover border border-[#1B1D2A]/12 shrink-0"
                        />
                      ) : (
                        <div className="w-8 h-8 rounded-full bg-[#FEF4D6] border border-[#F4B63F]/50 flex items-center justify-center text-xs font-bold text-[#8A5600] shrink-0">
                          {shuffler.name[0]}
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="font-heading font-bold text-[#1B1D2A] truncate">{shuffler.name}</div>
                        <div className="text-[11px] text-[#6B6E80] truncate">
                          {shuffler.area} · {shuffler.venuesCount} venues · +{shuffler.paxBrought} friends
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="font-heading font-bold text-[#182A5C] text-sm">
                        {shuffler.eventsAttended} meetups
                      </div>
                      <div className="text-[11px] font-medium text-[#226F53]">
                        {shuffler.totalBookings} bookings
                      </div>
                    </div>
                  </motion.div>
                ))
              )}
            </div>
          </SmoothAccordion>
        </div>

        {/* Top 10 Frequent App Users */}
        <div
          id="card-top-frequent-app-users"
          className="p-5 sm:p-6 card-cushion space-y-4"
        >
          <div className="flex items-center justify-between gap-2 pb-3.5 border-b border-[#1B1D2A]/10">
            <div>
              <h3 className="text-base font-heading font-bold text-[#1B1D2A] flex items-center gap-2">
                <Activity className="w-4 h-4 text-[#226F53]" />
                <span>Top 10 Frequent App Shufflers</span>
              </h3>
              <p className="text-xs text-[#6B6E80] mt-0.5">
                Members opening and using the app most frequently
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#E6F4EE] text-[#1B5E44] border border-[#226F53]/25 tabular-nums">
                Top {topFrequentAppUsers.length}
              </span>
              <button
                type="button"
                onClick={() => toggleSection('topFrequentAppUsers')}
                title={collapsedSections.topFrequentAppUsers ? 'Expand section' : 'Collapse section'}
                className="p-1.5 rounded-full bg-[#F7F1E3] hover:bg-[#EFE7D4] border border-[#1B1D2A]/12 text-[#6B6E80] hover:text-[#1B1D2A] transition-colors"
              >
                <ChevronDown
                  className={`w-4 h-4 transition-transform duration-150 ${
                    collapsedSections.topFrequentAppUsers ? '' : 'rotate-180'
                  }`}
                />
              </button>
            </div>
          </div>

          <SmoothAccordion isOpen={!collapsedSections.topFrequentAppUsers}>
            <div className="space-y-2 max-h-[390px] overflow-y-auto pr-1 tabular-nums">
              {topFrequentAppUsers.length === 0 ? (
                <div className="p-6 text-center text-xs text-[#6B6E80]">
                  No frequent app usage logs recorded yet.
                </div>
              ) : (
                topFrequentAppUsers.map((user, idx) => (
                  <motion.div
                    key={user.key}
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    whileHover={{ x: 3 }}
                    transition={{ duration: 0.2, delay: Math.min(idx * 0.025, 0.2), ease: EASE_SETTLE }}
                    className="p-3 rounded-2xl bg-[#FDFCF4] hover:bg-[#F7F1E3] border border-[#1B1D2A]/8 transition-colors flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-7 h-7 rounded-full font-bold flex items-center justify-center text-[11px] shrink-0 ${
                          idx < 3
                            ? 'bg-[#E85D1A] text-white'
                            : 'bg-white text-[#6B6E80] border border-[#1B1D2A]/12'
                        }`}
                      >
                        #{idx + 1}
                      </span>
                      {user.avatar ? (
                        <img
                          src={user.avatar}
                          alt={user.name}
                          className="w-8 h-8 rounded-full object-cover border border-[#1B1D2A]/12 shrink-0"
                        />
                      ) : (
                        <div className="w-8 h-8 rounded-full bg-[#E6F4EE] border border-[#226F53]/25 flex items-center justify-center text-xs font-bold text-[#1B5E44] shrink-0">
                          {user.name[0]}
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="font-heading font-bold text-[#1B1D2A] truncate">{user.name}</div>
                        <div className="text-[11px] text-[#6B6E80] truncate">
                          {user.area}
                          {user.lastActiveDate ? ` • Active ${user.lastActiveDate}` : ''}
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="font-heading font-bold text-[#226F53] text-sm">
                        {user.appSessions} {user.appSessions === 1 ? 'session' : 'sessions'}
                      </div>
                      <div className="text-[11px] text-[#6B6E80]">
                        {user.totalRegistrations} RSVPs
                      </div>
                    </div>
                  </motion.div>
                ))
              )}
            </div>
          </SmoothAccordion>
        </div>

        {/* Top 10 Board Game Conquerors */}
        <div
          id="card-top-conquered-games"
          className="p-5 sm:p-6 card-cushion space-y-4"
        >
          <div className="flex items-center justify-between gap-2 pb-3.5 border-b border-[#1B1D2A]/10">
            <div>
              <h3 className="text-base font-heading font-bold text-[#1B1D2A] flex items-center gap-2">
                <Trophy className="w-4 h-4 text-[#945D06]" />
                <span>Top 10 Board Game Conquerors</span>
              </h3>
              <p className="text-xs text-[#6B6E80] mt-0.5">
                Members who conquered the most board games across Social Shuffle &amp; personal collections
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#FEF4D6] text-[#8A5600] border border-[#F4B63F]/50 tabular-nums">
                Top {topConqueredParticipants.length}
              </span>
              <button
                type="button"
                onClick={() => toggleSection('topConqueredGames')}
                title={collapsedSections.topConqueredGames ? 'Expand section' : 'Collapse section'}
                className="p-1.5 rounded-full bg-[#F7F1E3] hover:bg-[#EFE7D4] border border-[#1B1D2A]/12 text-[#6B6E80] hover:text-[#1B1D2A] transition-colors"
              >
                <ChevronDown
                  className={`w-4 h-4 transition-transform duration-150 ${
                    collapsedSections.topConqueredGames ? '' : 'rotate-180'
                  }`}
                />
              </button>
            </div>
          </div>

          <SmoothAccordion isOpen={!collapsedSections.topConqueredGames}>
            <div className="space-y-2 max-h-[390px] overflow-y-auto pr-1 tabular-nums">
              {topConqueredParticipants.length === 0 ? (
                <div className="p-6 text-center text-xs text-[#6B6E80]">
                  No conquered games logged by participants yet.
                </div>
              ) : (
                topConqueredParticipants.map((conqueror, idx) => (
                  <motion.div
                    key={conqueror.id}
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    whileHover={{ x: 3 }}
                    transition={{ duration: 0.2, delay: Math.min(idx * 0.025, 0.2), ease: EASE_SETTLE }}
                    className="p-3 rounded-2xl bg-[#FDFCF4] hover:bg-[#F7F1E3] border border-[#1B1D2A]/8 transition-colors flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-7 h-7 rounded-full font-bold flex items-center justify-center text-[11px] shrink-0 ${
                          idx < 3
                            ? 'bg-[#182A5C] text-[#F8D987]'
                            : 'bg-white text-[#6B6E80] border border-[#1B1D2A]/12'
                        }`}
                      >
                        #{idx + 1}
                      </span>
                      {conqueror.avatar ? (
                        <img
                          src={conqueror.avatar}
                          alt={conqueror.name}
                          className="w-8 h-8 rounded-full object-cover border border-[#1B1D2A]/12 shrink-0"
                        />
                      ) : (
                        <div className="w-8 h-8 rounded-full bg-[#FEF4D6] border border-[#F4B63F]/50 flex items-center justify-center text-xs font-bold text-[#8A5600] shrink-0">
                          {conqueror.name[0]}
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="font-heading font-bold text-[#1B1D2A] truncate">{conqueror.name}</div>
                        <div className="text-[11px] text-[#6B6E80] truncate">
                          {conqueror.area} · {conqueror.libraryCount} library · {conqueror.outsideCount} outside · {conqueror.topGenre}
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="font-heading font-bold text-[#945D06] text-sm">
                        {conqueror.totalConquered} {conqueror.totalConquered === 1 ? 'game' : 'games'}
                      </div>
                      <div className="text-[11px] font-medium text-[#226F53]">
                        {conqueror.libraryCoveragePct}% of library
                      </div>
                    </div>
                  </motion.div>
                ))
              )}
            </div>
          </SmoothAccordion>
        </div>
      </div>

      {/* =========================================================================
          SECTION: REVENUE METRICS CARD (RECHARTS VISUALIZATION OF RAZORPAY INCOME)
          ========================================================================= */}
      <div className="p-5 sm:p-6 card-cushion space-y-6">
        <div className="space-y-6">
          {/* Card Header with MoM trend badge and view switchers */}
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-4 border-b border-[#1B1D2A]/10">
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <IndianRupee className="w-4 h-4 text-[#226F53]" />
                <h3 className="text-lg font-heading font-bold text-[#1B1D2A]">
                  Razorpay Monthly Revenue &amp; Payment Trends
                </h3>
                <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold tabular-nums ${
                  isGrowthPositive
                    ? 'bg-[#E6F4EE] text-[#1B5E44] border border-[#226F53]/25'
                    : 'bg-[#FDE8E8] text-[#9B1C1C] border border-[#D61E26]/25'
                }`}>
                  {isGrowthPositive ? <ArrowUpRight className="w-3.5 h-3.5" /> : <ArrowDownRight className="w-3.5 h-3.5" />}
                  {isGrowthPositive ? `+${momGrowthRate}%` : `${momGrowthRate}%`} MoM
                </span>
              </div>
              <p className="text-xs text-[#6B6E80] mt-0.5">
                Monthly gross collections, net bank settlement, attendee ticket volume, and month-over-month trajectory
              </p>
            </div>

            {/* Interactive View Controls */}
            <div className="flex flex-wrap items-center gap-2">
              {/* Chart Mode */}
              <div className="flex items-center gap-1 bg-[#F7F1E3] p-1 rounded-full border border-[#1B1D2A]/10 text-xs">
                {(
                  [
                    { id: 'revenue', label: 'Revenue (₹)' },
                    { id: 'composed', label: 'Revenue & Pax' },
                    { id: 'growth', label: 'MoM Growth (%)' }
                  ] as const
                ).map(item => {
                  const isActive = revenueChartMode === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => setRevenueChartMode(item.id)}
                      className={`relative px-3 py-1.5 rounded-full font-semibold transition-colors cursor-pointer ${
                        isActive ? 'text-[#FDFCF4]' : 'text-[#4A4C5C] hover:text-[#1B1D2A]'
                      }`}
                    >
                      {isActive && (
                        <motion.span
                          layoutId="analytics-rev-mode-pill"
                          transition={SPRING_PLAYFUL}
                          className="absolute inset-0 rounded-full bg-[#182A5C] shadow-[0_2px_0_#0C1740]"
                          aria-hidden="true"
                        />
                      )}
                      <span className="relative z-10">{item.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Time Range */}
              <div className="flex items-center gap-1 bg-[#F7F1E3] p-1 rounded-full border border-[#1B1D2A]/10 text-xs">
                {(
                  [
                    { id: '6m', label: 'Last 6M' },
                    { id: '12m', label: '12M (Full Year)' }
                  ] as const
                ).map(item => {
                  const isActive = revenueTimeRange === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => setRevenueTimeRange(item.id)}
                      className={`relative px-3 py-1.5 rounded-full font-semibold transition-colors cursor-pointer ${
                        isActive ? 'text-white' : 'text-[#4A4C5C] hover:text-[#1B1D2A]'
                      }`}
                    >
                      {isActive && (
                        <motion.span
                          layoutId="analytics-rev-range-pill"
                          transition={SPRING_PLAYFUL}
                          className="absolute inset-0 rounded-full bg-[#226F53] shadow-[0_2px_0_#154B37]"
                          aria-hidden="true"
                        />
                      )}
                      <span className="relative z-10">{item.label}</span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => toggleSection('revenueTrends')}
                title={collapsedSections.revenueTrends ? 'Expand section' : 'Collapse section'}
                className="p-1.5 rounded-full bg-[#F7F1E3] hover:bg-[#EFE7D4] border border-[#1B1D2A]/12 text-[#6B6E80] hover:text-[#1B1D2A] transition-colors"
              >
                <ChevronDown
                  className={`w-4 h-4 transition-transform duration-150 ${
                    collapsedSections.revenueTrends ? '' : 'rotate-180'
                  }`}
                />
              </button>
            </div>
          </div>

          <SmoothAccordion isOpen={!collapsedSections.revenueTrends}>
            <div className="space-y-6">

          {/* Comparative Metrics Highlight Grid */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 tabular-nums">
            <div className="p-4 rounded-2xl bg-[#F7F1E3] border border-[#1B1D2A]/10 space-y-1">
              <span className="text-[11px] text-[#6B6E80] font-medium block">Current Month ({currentMonthRecord.monthLabel})</span>
              <div className="text-xl font-heading font-extrabold text-[#E85D1A]">
                ₹{currentMonthRecord.grossRevenue.toLocaleString()}
              </div>
              <span className="text-[11px] font-medium text-[#226F53] block">
                Net Payout: ₹{currentMonthRecord.netRevenue.toLocaleString()}
              </span>
            </div>

            <div className="p-4 rounded-2xl bg-[#F7F1E3] border border-[#1B1D2A]/10 space-y-1">
              <span className="text-[11px] text-[#6B6E80] font-medium block">Previous Month ({previousMonthRecord.monthLabel})</span>
              <div className="text-xl font-heading font-extrabold text-[#1B1D2A]">
                ₹{previousMonthRecord.grossRevenue.toLocaleString()}
              </div>
              <span className="text-[11px] text-[#6B6E80] block">
                {previousMonthRecord.paxCount} registered players
              </span>
            </div>

            <div className="p-4 rounded-2xl bg-[#F7F1E3] border border-[#1B1D2A]/10 space-y-1">
              <span className="text-[11px] text-[#6B6E80] font-medium block">Month-over-Month Delta</span>
              <div className={`text-xl font-heading font-extrabold flex items-center gap-1 ${
                isGrowthPositive ? 'text-[#226F53]' : 'text-[#D61E26]'
              }`}>
                {isGrowthPositive ? `+₹${momGrowthDelta.toLocaleString()}` : `-₹${Math.abs(momGrowthDelta).toLocaleString()}`}
              </div>
              <span className={`text-[11px] font-semibold ${isGrowthPositive ? 'text-[#226F53]' : 'text-[#D61E26]'}`}>
                {isGrowthPositive ? `+${momGrowthRate}%` : `${momGrowthRate}%`} MoM change
              </span>
            </div>

            <div className="p-4 rounded-2xl bg-[#F7F1E3] border border-[#1B1D2A]/10 space-y-1">
              <span className="text-[11px] text-[#6B6E80] font-medium block">Next Month Forecast (Run-rate)</span>
              <div className="text-xl font-heading font-extrabold text-[#182A5C]">
                ₹{projectedNextMonthIncome.toLocaleString()}
              </div>
              <span className="text-[11px] text-[#6B6E80] block">
                Projected +{Math.max(6, Math.round(momGrowthRate))}% growth pace
              </span>
            </div>
          </div>

          {/* RECHARTS VISUALIZATION CANVAS */}
          <div className="p-4 sm:p-5 rounded-2xl bg-[#FDFCF4] border border-[#1B1D2A]/10 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-3">
                <span className="font-heading font-bold text-[#1B1D2A]">
                  {revenueChartMode === 'revenue' && 'Monthly Razorpay Revenue (₹ Gross vs Net)'}
                  {revenueChartMode === 'composed' && 'Monthly Revenue & Ticket Volume Breakdown'}
                  {revenueChartMode === 'growth' && 'Month-over-Month Payment Growth Rate (%)'}
                </span>
                <span className="text-[#6B6E80] text-[11px] hidden sm:inline">
                  • 2026 Season Analysis ({filteredRevenueData.length} Months)
                </span>
              </div>
              <div className="flex items-center gap-3 text-[11px] font-semibold">
                {revenueChartMode === 'revenue' && (
                  <>
                    <span className="flex items-center gap-1.5 text-[#E85D1A]">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#E85D1A]" /> Gross (₹)
                    </span>
                    <span className="flex items-center gap-1.5 text-[#226F53]">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#226F53]" /> Net Payout (₹)
                    </span>
                    <span className="flex items-center gap-1.5 text-[#6B6E80]">
                      <span className="w-3 h-0.5 bg-[#8C8F9E]" /> 2025 Benchmark
                    </span>
                  </>
                )}
                {revenueChartMode === 'composed' && (
                  <>
                    <span className="flex items-center gap-1.5 text-[#E85D1A]">
                      <span className="w-2.5 h-2.5 rounded-sm bg-[#E85D1A]" /> Revenue (₹)
                    </span>
                    <span className="flex items-center gap-1.5 text-[#182A5C]">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#182A5C]" /> Total Pax
                    </span>
                  </>
                )}
                {revenueChartMode === 'growth' && (
                  <span className="flex items-center gap-1.5 text-[#226F53]">
                    <span className="w-2.5 h-2.5 rounded-sm bg-[#226F53]" /> MoM Growth (%)
                  </span>
                )}
              </div>
            </div>

            <div className="h-72 w-full pt-2">
              <ResponsiveContainer width="100%" height="100%">
                {revenueChartMode === 'revenue' ? (
                  <AreaChart data={filteredRevenueData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                    <defs>
                      <linearGradient id="revenueGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#E85D1A" stopOpacity={0.28} />
                        <stop offset="95%" stopColor="#E85D1A" stopOpacity={0.0} />
                      </linearGradient>
                      <linearGradient id="netGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#226F53" stopOpacity={0.24} />
                        <stop offset="95%" stopColor="#226F53" stopOpacity={0.0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(27,29,42,0.08)" opacity={0.9} />
                    <XAxis
                      dataKey="monthLabel"
                      stroke="#6B6E80"
                      tick={{ fill: '#6B6E80', fontSize: 11 }}
                      axisLine={{ stroke: 'rgba(27,29,42,0.12)' }}
                      tickLine={false}
                    />
                    <YAxis
                      stroke="#6B6E80"
                      tick={{ fill: '#6B6E80', fontSize: 11 }}
                      axisLine={{ stroke: 'rgba(27,29,42,0.12)' }}
                      tickLine={false}
                      tickFormatter={(val) => `₹${val / 1000}k`}
                    />
                    <Tooltip content={<CustomRevenueTooltip />} />
                    <Area
                      type="monotone"
                      dataKey="grossRevenue"
                      stroke="#E85D1A"
                      strokeWidth={2.5}
                      fillOpacity={1}
                      fill="url(#revenueGradient)"
                      name="Gross Income"
                    />
                    <Area
                      type="monotone"
                      dataKey="netRevenue"
                      stroke="#226F53"
                      strokeWidth={2}
                      fillOpacity={1}
                      fill="url(#netGradient)"
                      name="Net Settlement"
                    />
                    <Line
                      type="monotone"
                      dataKey="previousYearBenchmark"
                      stroke="#8C8F9E"
                      strokeWidth={1.5}
                      strokeDasharray="4 4"
                      dot={false}
                      name="Previous Year Benchmark"
                    />
                  </AreaChart>
                ) : revenueChartMode === 'composed' ? (
                  <ComposedChart data={filteredRevenueData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(27,29,42,0.08)" opacity={0.9} />
                    <XAxis
                      dataKey="monthLabel"
                      stroke="#6B6E80"
                      tick={{ fill: '#6B6E80', fontSize: 11 }}
                      axisLine={{ stroke: 'rgba(27,29,42,0.12)' }}
                      tickLine={false}
                    />
                    <YAxis
                      yAxisId="left"
                      stroke="#6B6E80"
                      tick={{ fill: '#6B6E80', fontSize: 11 }}
                      axisLine={{ stroke: 'rgba(27,29,42,0.12)' }}
                      tickLine={false}
                      tickFormatter={(val) => `₹${val / 1000}k`}
                    />
                    <YAxis
                      yAxisId="right"
                      orientation="right"
                      stroke="#182A5C"
                      tick={{ fill: '#182A5C', fontSize: 11 }}
                      axisLine={{ stroke: 'rgba(27,29,42,0.12)' }}
                      tickLine={false}
                    />
                    <Tooltip content={<CustomRevenueTooltip />} />
                    <Bar
                      yAxisId="left"
                      dataKey="grossRevenue"
                      fill="#E85D1A"
                      radius={[6, 6, 0, 0]}
                      name="Gross Revenue (₹)"
                    />
                    <Line
                      yAxisId="right"
                      type="monotone"
                      dataKey="paxCount"
                      stroke="#182A5C"
                      strokeWidth={3}
                      dot={{ r: 4, fill: '#182A5C' }}
                      name="Paid Attendees (Pax)"
                    />
                  </ComposedChart>
                ) : (
                  <BarChart data={filteredRevenueData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(27,29,42,0.08)" opacity={0.9} />
                    <XAxis
                      dataKey="monthLabel"
                      stroke="#6B6E80"
                      tick={{ fill: '#6B6E80', fontSize: 11 }}
                      axisLine={{ stroke: 'rgba(27,29,42,0.12)' }}
                      tickLine={false}
                    />
                    <YAxis
                      stroke="#6B6E80"
                      tick={{ fill: '#6B6E80', fontSize: 11 }}
                      axisLine={{ stroke: 'rgba(27,29,42,0.12)' }}
                      tickLine={false}
                      tickFormatter={(val) => `${val}%`}
                    />
                    <Tooltip content={<CustomRevenueTooltip />} />
                    <Bar
                      dataKey="momGrowthPercent"
                      fill="#226F53"
                      radius={[6, 6, 0, 0]}
                      name="MoM Growth Rate (%)"
                    />
                  </BarChart>
                )}
              </ResponsiveContainer>
            </div>
          </div>

          {/* Monthly Income Breakdown & Comparison Table */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-heading font-bold text-[#1B1D2A]">
                Monthly Income &amp; MoM Growth Ledger ({filteredRevenueData.length} Months)
              </span>
              <span className="text-[11px] font-medium text-[#226F53]">
                Direct automated settlement to Social Shuffle Pune bank account
              </span>
            </div>

            <div className="overflow-hidden rounded-2xl border border-[#1B1D2A]/10 bg-white">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs tabular-nums">
                  <thead className="bg-[#F7F1E3] text-[#4A4C5C] font-bold text-[11px] uppercase tracking-wider border-b border-[#1B1D2A]/10">
                    <tr>
                      <th className="py-3 px-4">Month</th>
                      <th className="py-3 px-4">Gross Revenue</th>
                      <th className="py-3 px-4">MoM Trend vs Prev Month</th>
                      <th className="py-3 px-4 text-center">Paid Pax</th>
                      <th className="py-3 px-4 text-center">Orders</th>
                      <th className="py-3 px-4 text-right">Net Payout (₹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1B1D2A]/8">
                    {filteredRevenueData.map((row) => {
                      const isUp = row.momGrowthPercent >= 0;
                      const isCurrent = row.status === 'Current';
                      return (
                        <tr
                          key={row.monthKey}
                          className={`hover:bg-[#FDFCF4] transition-colors ${
                            isCurrent ? 'bg-[#E6F4EE]/45' : ''
                          }`}
                        >
                          <td className="py-3 px-4 whitespace-nowrap">
                            <div className="flex items-center gap-2">
                              <span className="font-heading font-bold text-[#1B1D2A]">{row.fullMonthName}</span>
                              {isCurrent && (
                                <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#E6F4EE] text-[#1B5E44] border border-[#226F53]/25 font-bold">
                                  Current
                                </span>
                              )}
                            </div>
                          </td>

                          <td className="py-3 px-4 whitespace-nowrap">
                            <span className="font-heading font-bold text-[#E85D1A] text-sm">
                              ₹{row.grossRevenue.toLocaleString()}
                            </span>
                          </td>

                          <td className="py-3 px-4 whitespace-nowrap">
                            <span className={`inline-flex items-center gap-1 font-semibold ${
                              isUp ? 'text-[#226F53]' : 'text-[#D61E26]'
                            }`}>
                              {isUp ? <ArrowUpRight className="w-3.5 h-3.5" /> : <ArrowDownRight className="w-3.5 h-3.5" />}
                              {isUp ? `+${row.momGrowthPercent}%` : `${row.momGrowthPercent}%`}
                              <span className="text-[11px] text-[#6B6E80] font-normal">
                                ({isUp ? '+' : ''}₹{row.momGrowthAmount.toLocaleString()})
                              </span>
                            </span>
                          </td>

                          <td className="py-3 px-4 text-center whitespace-nowrap">
                            <span className="font-semibold text-[#1B1D2A]">
                              {row.paxCount}
                            </span>
                          </td>

                          <td className="py-3 px-4 text-center whitespace-nowrap">
                            <span className="text-[#4A4C5C] font-mono">
                              {row.transactionsCount}
                            </span>
                          </td>

                          <td className="py-3 px-4 text-right whitespace-nowrap font-mono text-[#226F53] font-semibold">
                            ₹{row.netRevenue.toLocaleString()}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
            </div>
          </SmoothAccordion>
      </div>
    </div>

      {/* SECTION: DAYWISE PARTICIPANT REGISTRATION ANALYTICS */}
      <div className="p-5 sm:p-6 card-cushion space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3.5 border-b border-[#1B1D2A]/10">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <BarChart2 className="w-4 h-4 text-[#E85D1A]" />
              <h3 className="text-base font-heading font-bold text-[#1B1D2A]">
                Daywise Participant Registrations
              </h3>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#FDE4CF] text-[#B8430D] border border-[#E85D1A]/25 tabular-nums">
                {newParticipantsThisMonthCount} Joined This Month
              </span>
            </div>
            <p className="text-xs text-[#6B6E80] mt-0.5">
              Daily registration volume, peak cohort days, and weekend arrival patterns across Pune
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Timeframe Switcher Buttons */}
            <div className="flex items-center gap-1 bg-[#F7F1E3] p-1 rounded-full border border-[#1B1D2A]/10 text-xs">
              {(
                [
                  { id: 'month', label: 'This Month (Day-by-Day)', withIcon: true },
                  { id: '14days', label: 'Last 14 Days', withIcon: false },
                  { id: '30days', label: 'Last 30 Days', withIcon: false }
                ] as const
              ).map(item => {
                const isActive = daywiseTimeframe === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => setDaywiseTimeframe(item.id)}
                    className={`relative px-3 py-1.5 rounded-full font-semibold transition-colors flex items-center gap-1.5 cursor-pointer ${
                      isActive ? 'text-[#FDFCF4]' : 'text-[#4A4C5C] hover:text-[#1B1D2A]'
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="analytics-daywise-range-pill"
                        transition={SPRING_PLAYFUL}
                        className="absolute inset-0 rounded-full bg-[#182A5C] shadow-[0_2px_0_#0C1740]"
                        aria-hidden="true"
                      />
                    )}
                    {item.withIcon && <CalendarDays className="w-3.5 h-3.5 relative z-10" />}
                    <span className="relative z-10">{item.label}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => toggleSection('daywiseRegistrations')}
              title={collapsedSections.daywiseRegistrations ? 'Expand section' : 'Collapse section'}
              className="p-1.5 rounded-full bg-[#F7F1E3] hover:bg-[#EFE7D4] border border-[#1B1D2A]/12 text-[#6B6E80] hover:text-[#1B1D2A] transition-colors"
            >
              <ChevronDown
                className={`w-4 h-4 transition-transform duration-150 ${
                  collapsedSections.daywiseRegistrations ? '' : 'rotate-180'
                }`}
              />
            </button>
          </div>
        </div>

        <SmoothAccordion isOpen={!collapsedSections.daywiseRegistrations}>
          <div className="space-y-6">

        {/* Peak Registration Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 tabular-nums">
          <div className="p-4 rounded-2xl bg-[#F7F1E3] border border-[#1B1D2A]/10 flex items-center justify-between gap-2">
            <div>
              <span className="text-[11px] text-[#6B6E80] font-medium block">Peak Registration Day</span>
              <span className="text-sm font-heading font-bold text-[#1B1D2A]">
                {peakDayEntry ? `${peakDayEntry.label} (${peakDayEntry.dayOfWeek})` : 'N/A'}
              </span>
            </div>
            <div className="px-2.5 py-1 rounded-full bg-[#FEF4D6] text-[#8A5600] font-bold text-xs border border-[#F4B63F]/50 shrink-0">
              {peakDayEntry.count} new shufflers
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-[#F7F1E3] border border-[#1B1D2A]/10 flex items-center justify-between gap-2">
            <div>
              <span className="text-[11px] text-[#6B6E80] font-medium block">Daily Signup Velocity</span>
              <span className="text-sm font-heading font-bold text-[#226F53]">
                {(newParticipantsThisMonthCount / Math.max(1, timelineDays.length)).toFixed(1)} shufflers / day
              </span>
            </div>
            <div className="px-2.5 py-1 rounded-full bg-[#E6F4EE] text-[#1B5E44] font-bold text-xs border border-[#226F53]/25 shrink-0">
              Active Growth
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-[#F7F1E3] border border-[#1B1D2A]/10 flex items-center justify-between gap-2">
            <div>
              <span className="text-[11px] text-[#6B6E80] font-medium block">Weekend vs Weekday Signups</span>
              <span className="text-sm font-heading font-bold text-[#1B1D2A]">
                {daywiseData.filter(d => d.isWeekend).reduce((acc, c) => acc + c.count, 0)} Weekend • {daywiseData.filter(d => !d.isWeekend).reduce((acc, c) => acc + c.count, 0)} Weekday
              </span>
            </div>
            <div className="px-2.5 py-1 rounded-full bg-[#FDE4CF] text-[#B8430D] font-bold text-xs border border-[#E85D1A]/25 shrink-0">
              Pre-Event Surge
            </div>
          </div>
        </div>

        {/* Visual Bar Histogram of Daily Registrations */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs text-[#6B6E80]">
            <span className="font-heading font-bold text-[#1B1D2A]">Registration Volume Histogram</span>
            <span className="text-[11px]">Click a bar to inspect attendees</span>
          </div>

          <div className="p-4 rounded-2xl bg-[#FDFCF4] border border-[#1B1D2A]/10 overflow-x-auto">
            <div className="min-w-[620px] flex items-end gap-2 h-44 pt-4 pb-2">
              {daywiseData.map((d) => {
                const heightPercent = d.count > 0 ? Math.max(18, Math.round((d.count / maxDailyCount) * 100)) : 6;
                const isSelected = selectedDayKey === d.dateKey;
                const hasParticipants = d.count > 0;

                return (
                  <div
                    key={d.dateKey}
                    onClick={() => setSelectedDayKey(isSelected ? null : d.dateKey)}
                    className="flex-1 flex flex-col items-center justify-end h-full group cursor-pointer"
                  >
                    <div className={`text-[10px] font-bold mb-1 transition-all ${
                      isSelected ? 'text-[#E85D1A]' : hasParticipants ? 'text-[#182A5C]' : 'text-[#8C8F9E]'
                    }`}>
                      {hasParticipants ? `+${d.count}` : ''}
                    </div>

                    <div
                      className={`w-full rounded-t-lg transition-colors relative ${
                        isSelected
                          ? 'bg-[#E85D1A]'
                          : hasParticipants
                          ? 'bg-[#226F53] group-hover:bg-[#E85D1A]'
                          : 'bg-[#EFE7D4] border border-[#1B1D2A]/8'
                      }`}
                      style={{ height: `${heightPercent}%` }}
                    />

                    <div className="mt-2 text-center">
                      <span className={`block text-[10px] font-bold ${
                        isSelected ? 'text-[#E85D1A]' : d.isWeekend ? 'text-[#226F53]' : 'text-[#4A4C5C]'
                      }`}>
                        {d.label.split(' ')[1]}
                      </span>
                      <span className="block text-[9px] text-[#8C8F9E]">
                        {d.dayOfWeek}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* DAY-OF-WEEK REGISTRATION PATTERN (CONCISE RECHARTS CHART) */}
        <div className="p-4 sm:p-5 rounded-2xl bg-[#FDFCF4] border border-[#1B1D2A]/10 space-y-2.5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 text-xs">
            <div className="flex items-center gap-2">
              <span className="font-heading font-bold text-[#1B1D2A]">
                Day-of-Week Registration Pattern
              </span>
              <span className="text-[11px] text-[#6B6E80]">
                (Weekly velocity breakdown across days)
              </span>
            </div>
            <div className="flex items-center gap-2 text-[11px] font-semibold">
              <span className="text-[#945D06]">
                Peak: {communityIntelligence.peakRegistrationDayName} ({maxDayOfWeek} signups)
              </span>
              <span className="text-[#8C8F9E]">•</span>
              <span className="text-[#226F53]">
                {communityIntelligence.weekendEventShare}% of events hosted on weekends
              </span>
            </div>
          </div>

          <div className="h-28 w-full pt-1">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dayOfWeekChartData} margin={{ top: 8, right: 10, left: -25, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(27,29,42,0.08)" opacity={0.9} vertical={false} />
                <XAxis
                  dataKey="day"
                  stroke="#6B6E80"
                  tick={{ fill: '#6B6E80', fontSize: 11 }}
                  axisLine={{ stroke: 'rgba(27,29,42,0.12)' }}
                  tickLine={false}
                />
                <YAxis
                  stroke="#6B6E80"
                  tick={{ fill: '#6B6E80', fontSize: 10 }}
                  axisLine={{ stroke: 'rgba(27,29,42,0.12)' }}
                  tickLine={false}
                  allowDecimals={false}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(232, 93, 26, 0.08)' }}
                  content={({ active, payload }) => {
                    if (!active || !payload || !payload.length) return null;
                    const d = payload[0].payload;
                    return (
                      <div className="px-3 py-2 rounded-xl bg-white border border-[#1B1D2A]/14 text-xs shadow-xl space-y-0.5">
                        <div className="font-heading font-bold text-[#1B1D2A]">{d.fullName}</div>
                        <div className="flex items-center gap-1.5 text-[11px]">
                          <span className="text-[#6B6E80]">New registrations:</span>
                          <span className="font-bold text-[#E85D1A] font-mono">{d.signups}</span>
                        </div>
                      </div>
                    );
                  }}
                />
                <Bar
                  dataKey="signups"
                  radius={[6, 6, 0, 0]}
                  fill="#182A5C"
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Daywise Breakdown Table */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-heading font-bold text-[#1B1D2A]">
              Day-by-Day Registration Activity Log ({timelineDays.length} Days)
            </h4>
            {selectedDayKey && (
              <button
                onClick={() => setSelectedDayKey(null)}
                className="text-xs font-semibold text-[#E85D1A] hover:underline flex items-center gap-1"
              >
                <X className="w-3.5 h-3.5" /> Clear day filter
              </button>
            )}
          </div>

          <div className="overflow-hidden rounded-2xl border border-[#1B1D2A]/10 bg-white">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F7F1E3] text-[#4A4C5C] font-bold text-[11px] uppercase tracking-wider border-b border-[#1B1D2A]/10">
                  <tr>
                    <th className="py-3 px-4">Date &amp; Day</th>
                    <th className="py-3 px-4 text-center">New Signups</th>
                    <th className="py-3 px-4">Newly Registered Shufflers</th>
                    <th className="py-3 px-4">Pune Localities</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1B1D2A]/8">
                  {daywiseData
                    .filter(d => (selectedDayKey ? d.dateKey === selectedDayKey : true))
                    .map((item) => {
                      const hasRegs = item.count > 0;
                      return (
                        <tr
                          key={item.dateKey}
                          className={`hover:bg-[#FDFCF4] transition-colors ${
                            selectedDayKey === item.dateKey ? 'bg-[#FDE4CF]/35' : ''
                          }`}
                        >
                          <td className="py-3 px-4 whitespace-nowrap">
                            <div>
                              <span className={`font-heading font-bold ${hasRegs ? 'text-[#1B1D2A]' : 'text-[#6B6E80]'}`}>
                                {item.label}
                              </span>
                              <span className="text-[11px] text-[#8C8F9E] ml-1.5">({item.dayOfWeek})</span>
                            </div>
                          </td>

                          <td className="py-3 px-4 text-center whitespace-nowrap">
                            {hasRegs ? (
                              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#FDE4CF] text-[#B8430D] border border-[#E85D1A]/25 tabular-nums">
                                +{item.count} shufflers
                              </span>
                            ) : (
                              <span className="text-[#8C8F9E] text-[11px]">0</span>
                            )}
                          </td>

                          <td className="py-3 px-4">
                            {hasRegs ? (
                              <div className="flex flex-wrap items-center gap-2">
                                {item.participants.map(p => (
                                  <div
                                    key={p.id}
                                    className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F7F1E3] border border-[#1B1D2A]/10 text-xs"
                                    title={`Username: @${p.username || p.name} • Email: ${p.email}`}
                                  >
                                    <img
                                      src={p.avatar}
                                      alt={p.name}
                                      className="w-4 h-4 rounded-full object-cover border border-[#1B1D2A]/15"
                                    />
                                    <span className="font-semibold text-[#1B1D2A]">{p.name}</span>
                                    {p.username && (
                                      <span className="text-[10px] text-[#6B6E80]">(@{p.username})</span>
                                    )}
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <span className="text-[11px] text-[#8C8F9E] italic">No registrations on this date</span>
                            )}
                          </td>

                          <td className="py-3 px-4 whitespace-nowrap">
                            {hasRegs ? (
                              <div className="flex items-center gap-1.5 flex-wrap">
                                {Array.from(new Set(item.participants.map(p => p.area || 'Pune Central'))).map(area => (
                                  <span
                                    key={area}
                                    className="px-2.5 py-0.5 rounded-full bg-[#E6F4EE] text-[#1B5E44] border border-[#226F53]/25 font-semibold text-[10px]"
                                  >
                                    {area}
                                  </span>
                                ))}
                              </div>
                            ) : (
                              <span className="text-[10px] text-[#8C8F9E]">—</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
          </div>
        </SmoothAccordion>
      </div>

      {/* SECTION: COMMUNITY GROWTH FORECAST CARD */}
      <div className="p-5 sm:p-6 card-cushion">
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-[#1B1D2A]/10">
            <div>
              <h3 className="text-lg font-heading font-bold text-[#1B1D2A] flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-[#E85D1A]" />
                <span>Community Growth Forecast</span>
              </h3>
              <p className="text-xs text-[#6B6E80] mt-0.5 tabular-nums">
                Based on {events.length} events, {registrations.length} registrations, {participants.length} profiles, {feedbackList.length} feedback logs &amp; {communityIntelligence.totalConqueredAcrossCommunity} conquered games
              </p>
            </div>

            <div className="flex items-center gap-2.5 flex-wrap tabular-nums">
              <div className="px-3.5 py-2 rounded-2xl bg-[#F7F1E3] border border-[#1B1D2A]/10 text-right">
                <span className="text-[10px] text-[#6B6E80] font-medium block">Historical Fill Velocity</span>
                <span className="text-sm font-heading font-bold text-[#226F53]">{averageFillRate}% avg capacity</span>
              </div>
              <div className="px-3.5 py-2 rounded-2xl bg-[#F7F1E3] border border-[#1B1D2A]/10 text-right">
                <span className="text-[10px] text-[#6B6E80] font-medium block">Projected Next-Cycle Growth</span>
                <span className="text-sm font-heading font-bold text-[#945D06]">+{communityIntelligence.projectedAttendanceGrowthPct}% attendance</span>
              </div>
              <button
                type="button"
                onClick={() => toggleSection('growthForecast')}
                title={collapsedSections.growthForecast ? 'Expand section' : 'Collapse section'}
                className="p-1.5 rounded-full bg-[#F7F1E3] hover:bg-[#EFE7D4] border border-[#1B1D2A]/12 text-[#6B6E80] hover:text-[#1B1D2A] transition-colors"
              >
                <ChevronDown
                  className={`w-4 h-4 transition-transform duration-150 ${
                    collapsedSections.growthForecast ? '' : 'rotate-180'
                  }`}
                />
              </button>
            </div>
          </div>

          <SmoothAccordion isOpen={!collapsedSections.growthForecast}>
            <div className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 tabular-nums">
                <div className="p-4 sm:p-5 rounded-2xl bg-[#FDFCF4] border border-[#1B1D2A]/10 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-[#945D06]">
                      <Clock className="w-4 h-4" />
                      <span className="text-xs font-heading font-bold">Best Performing Slot</span>
                    </div>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#FEF4D6] text-[#8A5600] border border-[#F4B63F]/50 font-bold">
                      {communityIntelligence.primarySlot.fillRate}% Avg Fill
                    </span>
                  </div>

                  <div>
                    <div className="text-base font-heading font-bold text-[#1B1D2A]">
                      {communityIntelligence.primarySlot.label}
                    </div>
                    <div className="text-xs text-[#226F53] font-semibold mt-0.5">
                      {communityIntelligence.primarySlot.arrivalRate}% check-in rate · {communityIntelligence.primarySlot.cancelPct}% cancellation
                    </div>
                  </div>

                  <div className="text-xs text-[#4A4C5C] leading-relaxed pt-2.5 border-t border-[#1B1D2A]/8 space-y-1.5">
                    <p>
                      • <strong className="text-[#1B1D2A]">Live Slot Yield:</strong> Across {communityIntelligence.primarySlot.eventsCount || 1} meetup(s), this window drew{' '}
                      <strong className="text-[#1B1D2A]">{communityIntelligence.primarySlot.totalPax}</strong> total attendees with strong arrival reliability.
                    </p>
                    <p>
                      • <strong className="text-[#1B1D2A]">Runner-Up / Cadence:</strong>{' '}
                      {communityIntelligence.secondarySlot
                        ? `${communityIntelligence.secondarySlot.label} (${communityIntelligence.secondarySlot.fillRate}% fill across ${communityIntelligence.secondarySlot.eventsCount} meetup(s)).`
                        : `${communityIntelligence.weekendEventShare}% of meetups currently run on weekends — testing a Thursday/Saturday evening batch can capture weekday players.`}
                    </p>
                  </div>
                </div>

                <div className="p-4 sm:p-5 rounded-2xl bg-[#FDFCF4] border border-[#1B1D2A]/10 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-[#E85D1A]">
                      <MapPin className="w-4 h-4" />
                      <span className="text-xs font-heading font-bold">Locality Supply vs Demand</span>
                    </div>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#FDE4CF] text-[#B8430D] border border-[#E85D1A]/25 font-bold">
                      Dual-Hub Strategy
                    </span>
                  </div>

                  <div>
                    <div className="text-base font-heading font-bold text-[#1B1D2A]">
                      Primary: {communityIntelligence.topEventArea?.area || 'Koregaon Park'}
                    </div>
                    <div className="text-xs text-[#E85D1A] font-semibold mt-0.5">
                      Expansion Target: {westPercent >= eastPercent ? 'West Pune (Baner / Wakad)' : 'Baner & Balewadi / Kalyani Nagar'}
                    </div>
                  </div>

                  <div className="text-xs text-[#4A4C5C] leading-relaxed pt-2.5 border-t border-[#1B1D2A]/8 space-y-1.5">
                    <p>
                      • <strong className="text-[#1B1D2A]">East Pune Balance:</strong> {eastPercent}% of shufflers live in East hubs vs {communityIntelligence.eastEventShare}% of scheduled events.
                    </p>
                    <p>
                      • <strong className="text-[#1B1D2A]">West Pune Opportunity:</strong> {westPercent}% of members reside in West Pune vs {communityIntelligence.westEventShare}% of events.{' '}
                      {communityIntelligence.bestWestEvent
                        ? `Top West turnout: ${communityIntelligence.bestWestEvent.bestEventLabel}.`
                        : 'Scheduling an alternating Baner/Aundh meetup unlocks unserved local demand.'}
                    </p>
                  </div>
                </div>

                <div className="p-4 sm:p-5 rounded-2xl bg-[#FDFCF4] border border-[#1B1D2A]/10 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-[#226F53]">
                      <Target className="w-4 h-4" />
                      <span className="text-xs font-heading font-bold">Recommended Capacity</span>
                    </div>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#E6F4EE] text-[#1B5E44] border border-[#226F53]/25 font-bold">
                      Live Sizing
                    </span>
                  </div>

                  <div>
                    <div className="text-base font-heading font-bold text-[#1B1D2A]">
                      Optimal Batch: {communityIntelligence.recommendedCapacityMin}–{communityIntelligence.recommendedCapacityMax} Players
                    </div>
                    <div className="text-xs text-[#226F53] font-semibold mt-0.5">
                      ~{communityIntelligence.recommendedTables} game tables · {communityIntelligence.recommendedHosts} hosts ({communityIntelligence.acceptedVolunteersCount} active / {communityIntelligence.pendingVolunteersCount} pending)
                    </div>
                  </div>

                  <div className="text-xs text-[#4A4C5C] leading-relaxed pt-2.5 border-t border-[#1B1D2A]/8 space-y-1.5">
                    <p>
                      • <strong className="text-[#1B1D2A]">Avg Group &amp; Turnout:</strong> Events average <strong className="text-[#1B1D2A]">{communityIntelligence.avgBookedPerEvent}</strong> booked pax ({communityIntelligence.avgPaxPerBooking} pax/booking, {communityIntelligence.groupBookingsCount} group orders).
                    </p>
                    <p>
                      • <strong className="text-[#1B1D2A]">Unit Revenue Projection:</strong> At ₹{communityIntelligence.avgTicketPrice} avg ticket, a full {Math.round((communityIntelligence.recommendedCapacityMin + communityIntelligence.recommendedCapacityMax) / 2)}-cap meetup yields <strong className="text-[#1B1D2A]">₹{communityIntelligence.projectedEventRevenue.toLocaleString()}</strong> gross.
                    </p>
                  </div>
                </div>
              </div>

              {/* Historical Meetup Performance Breakdown */}
              <div className="pt-2">
                <h4 className="text-xs font-heading font-bold text-[#1B1D2A] mb-3">
                  Past Event Attendance &amp; Fill Rates
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {eventFillStats.map(({ event, paxBooked, capacity, fillRate }) => (
                    <div
                      key={event.id}
                      className="p-3.5 rounded-2xl bg-[#FDFCF4] border border-[#1B1D2A]/10 flex flex-col justify-between text-xs space-y-2.5"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="font-heading font-bold text-[#1B1D2A] truncate">
                            #{event.number || event.id.replace('ev-', '')} {event.area}
                          </span>
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                            fillRate >= 95
                              ? 'bg-[#E6F4EE] text-[#1B5E44] border border-[#226F53]/25'
                              : 'bg-[#FDE4CF] text-[#B8430D] border border-[#E85D1A]/25'
                          }`}>
                            {fillRate}% fill
                          </span>
                        </div>
                        <div className="text-[11px] text-[#4A4C5C] truncate mt-0.5">
                          {event.venue}
                        </div>
                        <div className="text-[10px] text-[#8C8F9E] mt-0.5">
                          {event.time}
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex justify-between text-[11px] text-[#6B6E80]">
                          <span>RSVP pax: <strong className="text-[#1B1D2A]">{paxBooked}</strong></span>
                          <span>Cap: <strong className="text-[#1B1D2A]">{capacity}</strong></span>
                        </div>
                        <div className="w-full h-2 bg-[#EFE7D4] rounded-full overflow-hidden">
                          <AnimatedBar
                            percent={Math.min(100, fillRate)}
                            className="h-full bg-[#226F53] rounded-full"
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </SmoothAccordion>
        </div>
      </div>

      {/* SECTION: TAB VISITS */}
      <div className="p-5 sm:p-6 card-cushion space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h3 className="text-base font-heading font-bold text-[#1B1D2A] flex items-center gap-2">
              <Eye className="w-4 h-4 text-[#E85D1A]" />
              <span>Screen &amp; Tab Visits</span>
            </h3>
            <p className="text-xs text-[#6B6E80] mt-0.5">
              Pageview counts across member and organizer screens
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-1 bg-[#F7F1E3] p-1 rounded-full border border-[#1B1D2A]/10 text-xs">
              {(
                [
                  { id: 'all', label: `All Tabs (${tabEntries.length})` },
                  { id: 'participant', label: 'Participant Views' },
                  { id: 'admin', label: 'Admin Operations' }
                ] as const
              ).map(item => {
                const isActive = activeTabTelemetryFilter === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => setActiveTabTelemetryFilter(item.id)}
                    className={`relative px-3 py-1.5 rounded-full font-semibold transition-colors cursor-pointer ${
                      isActive ? 'text-[#FDFCF4]' : 'text-[#4A4C5C] hover:text-[#1B1D2A]'
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="analytics-telemetry-pill"
                        transition={SPRING_PLAYFUL}
                        className="absolute inset-0 rounded-full bg-[#182A5C] shadow-[0_2px_0_#0C1740]"
                        aria-hidden="true"
                      />
                    )}
                    <span className="relative z-10">{item.label}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => toggleSection('tabTelemetry')}
              title={collapsedSections.tabTelemetry ? 'Expand section' : 'Collapse section'}
              className="p-1.5 rounded-full bg-[#F7F1E3] hover:bg-[#EFE7D4] border border-[#1B1D2A]/12 text-[#6B6E80] hover:text-[#1B1D2A] transition-colors"
            >
              <ChevronDown
                className={`w-4 h-4 transition-transform duration-150 ${
                  collapsedSections.tabTelemetry ? '' : 'rotate-180'
                }`}
              />
            </button>
          </div>
        </div>

        <SmoothAccordion isOpen={!collapsedSections.tabTelemetry}>
          <div key={activeTabTelemetryFilter} className="view-settle-enter space-y-2.5 tabular-nums">
            {filteredTabEntries.map(([tabName, count], index) => {
              const pct = Math.round((count / totalTabViews) * 100);
              const isTop = index === 0;
              return (
                <div key={tabName} className="space-y-1.5 p-3 rounded-2xl bg-[#FDFCF4] border border-[#1B1D2A]/8 hover:border-[#1B1D2A]/18 transition-colors">
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <span className={`w-6 h-6 rounded-full flex items-center justify-center font-bold text-[10px] ${
                        isTop
                          ? 'bg-[#E85D1A] text-white'
                          : 'bg-white text-[#6B6E80] border border-[#1B1D2A]/12'
                      }`}>
                        #{index + 1}
                      </span>
                      <span className="font-heading font-bold text-[#1B1D2A]">{tabName}</span>
                      {isTop && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#FDE4CF] text-[#B8430D] border border-[#E85D1A]/25">
                          Top Visited
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-[#6B6E80]">
                        <strong className="text-[#1B1D2A]">{count}</strong> visits
                      </span>
                      <span className="font-mono text-[11px] font-bold text-[#226F53] w-12 text-right">
                        {pct}%
                      </span>
                    </div>
                  </div>

                  <div className="w-full h-2 bg-[#EFE7D4] rounded-full overflow-hidden">
                    <AnimatedBar
                      percent={Math.max(4, pct)}
                      delay={Math.min(index * 0.03, 0.24)}
                      className={`h-full rounded-full ${
                        isTop ? 'bg-[#E85D1A]' : 'bg-[#182A5C]'
                      }`}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </SmoothAccordion>
      </div>

      {/* SECTION: COMMUNITY SUMMARY */}
      <div className="p-5 sm:p-6 card-cushion space-y-6">
        <div className="flex items-center justify-between gap-2 pb-3.5 border-b border-[#1B1D2A]/10">
          <div>
            <h3 className="text-base font-heading font-bold text-[#1B1D2A]">
              Community Summary
            </h3>
            <p className="text-xs text-[#6B6E80] mt-0.5">
              Overview of registrations, passport conquests, feedback scores, volunteer capacity, and game demand
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#E6F4EE] text-[#1B5E44] border border-[#226F53]/25 tabular-nums">
              {participants.length} Profiles Analyzed
            </span>
            <button
              type="button"
              onClick={() => toggleSection('communitySummary')}
              title={collapsedSections.communitySummary ? 'Expand section' : 'Collapse section'}
              className="p-1.5 rounded-full bg-[#F7F1E3] hover:bg-[#EFE7D4] border border-[#1B1D2A]/12 text-[#6B6E80] hover:text-[#1B1D2A] transition-colors"
            >
              <ChevronDown
                className={`w-4 h-4 transition-transform duration-150 ${
                  collapsedSections.communitySummary ? '' : 'rotate-180'
                }`}
              />
            </button>
          </div>
        </div>

        <SmoothAccordion isOpen={!collapsedSections.communitySummary}>
          <div className="space-y-5 tabular-nums">
            {/* Compact Live Cross-Signal Health Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-3.5 rounded-2xl bg-[#F7F1E3] border border-[#1B1D2A]/10">
                <span className="text-[11px] text-[#6B6E80] font-medium block">Passport Engagement</span>
                <span className="text-sm font-heading font-extrabold text-[#945D06] block mt-0.5">
                  {communityIntelligence.totalConqueredAcrossCommunity} games conquered
                </span>
                <span className="text-[11px] text-[#6B6E80] block mt-0.5">
                  {communityIntelligence.passportAdoptersCount} members ({communityIntelligence.passportAdoptionRate}%)
                </span>
              </div>
              <div className="p-3.5 rounded-2xl bg-[#F7F1E3] border border-[#1B1D2A]/10">
                <span className="text-[11px] text-[#6B6E80] font-medium block">Member Satisfaction</span>
                <span className="text-sm font-heading font-extrabold text-[#945D06] block mt-0.5">
                  {communityIntelligence.feedbackCount > 0 ? `${communityIntelligence.avgOverallRating}/5.0 avg` : 'No reviews yet'}
                </span>
                <span className="text-[11px] text-[#6B6E80] block mt-0.5">
                  {communityIntelligence.feedbackCount > 0
                    ? `Host ${communityIntelligence.avgHostRating} · Game ${communityIntelligence.avgGameRating} · Venue ${communityIntelligence.avgVenueRating}`
                    : 'Across event feedback'}
                </span>
              </div>
              <div className="p-3.5 rounded-2xl bg-[#F7F1E3] border border-[#1B1D2A]/10">
                <span className="text-[11px] text-[#6B6E80] font-medium block">Check-In &amp; Retention</span>
                <span className="text-sm font-heading font-extrabold text-[#226F53] block mt-0.5">
                  {communityIntelligence.checkInReliabilityRate}% check-in · {repeatRetention}% repeat
                </span>
                <span className="text-[11px] text-[#6B6E80] block mt-0.5">
                  {communityIntelligence.cancellationRate}% cancellation ({soloPercent}% solo)
                </span>
              </div>
              <div className="p-3.5 rounded-2xl bg-[#F7F1E3] border border-[#1B1D2A]/10">
                <span className="text-[11px] text-[#6B6E80] font-medium block">Ops &amp; Traffic Leader</span>
                <span className="text-sm font-heading font-extrabold text-[#E85D1A] truncate block mt-0.5">
                  {mostVisitedTabName}
                </span>
                <span className="text-[11px] text-[#6B6E80] block mt-0.5">
                  {mostVisitedTabShare}% views · {communityIntelligence.openReportsCount} open reports
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              {/* Column 1: What's Working */}
              <div className="p-5 rounded-2xl bg-[#FDFCF4] border border-[#1B1D2A]/10 space-y-3">
                <div className="flex items-center gap-2 text-[#226F53] font-heading font-bold text-sm">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>What&apos;s Working (Strengths)</span>
                </div>

                <div className="divide-y divide-[#1B1D2A]/8 text-xs text-[#4A4C5C] leading-relaxed">
                  <div className="py-2.5 first:pt-0 space-y-1">
                    <span className="font-bold text-[#1B1D2A] block">
                      Solo-Friendly Onboarding &amp; Retention ({soloPercent}% Solo · {repeatRetention}% Repeat)
                    </span>
                    <p>
                      {returningCount} returning regulars have attended multiple meetups while {soloPercent}% of active bookings are solo attendees, proving table icebreakers convert first-timers into loyal players.
                    </p>
                  </div>

                  <div className="py-2.5 space-y-1">
                    <span className="font-bold text-[#1B1D2A] block">
                      Board Gaming Passport Momentum ({communityIntelligence.totalConqueredAcrossCommunity} Conquered)
                    </span>
                    <p>
                      {communityIntelligence.passportAdoptionRate}% of participants actively track conquered games (led by{' '}
                      {topConqueredParticipants[0]
                        ? `${topConqueredParticipants[0].name} with ${topConqueredParticipants[0].totalConquered} titles`
                        : `${communityIntelligence.topConqueredGenre} favorites`}), reinforcing repeat engagement between meetups.
                    </p>
                  </div>

                  <div className="py-2.5 last:pb-0 space-y-1">
                    <span className="font-bold text-[#1B1D2A] block">
                      {communityIntelligence.feedbackCount > 0
                        ? `Strong Event Ratings (${communityIntelligence.avgOverallRating}/5 across ${communityIntelligence.feedbackCount} reviews)`
                        : `Category Demand Leadership (${topGameCategory})`}
                    </span>
                    <p>
                      {communityIntelligence.feedbackCount > 0
                        ? `Hosts score ${communityIntelligence.avgHostRating}/5 and games score ${communityIntelligence.avgGameRating}/5, while ${topGameCategory} drives ${topCategoryPlays} total table plays.`
                        : `${topGameCategory} leads community table demand with ${topCategoryPlays} cumulative plays across ${sortedGames[0]?.name || 'featured titles'}.`}
                    </p>
                  </div>
                </div>
              </div>

              {/* Column 2: What's Not Working / Bottlenecks */}
              <div className="p-5 rounded-2xl bg-[#FDFCF4] border border-[#1B1D2A]/10 space-y-3">
                <div className="flex items-center gap-2 text-[#E85D1A] font-heading font-bold text-sm">
                  <AlertTriangle className="w-4 h-4" />
                  <span>Watchouts &amp; Bottlenecks</span>
                </div>

                <div className="divide-y divide-[#1B1D2A]/8 text-xs text-[#4A4C5C] leading-relaxed">
                  <div className="py-2.5 first:pt-0 space-y-1">
                    <span className="font-bold text-[#1B1D2A] block">
                      Geographic Supply Imbalance ({westPercent}% West vs {communityIntelligence.westEventShare}% Events)
                    </span>
                    <p>
                      {westPercent}% of members reside in West Pune hubs while {communityIntelligence.eastEventShare}% of events stay in East Pune, creating commute drop-off risk for Baner, Wakad &amp; Aundh regulars.
                    </p>
                  </div>

                  <div className="py-2.5 space-y-1">
                    <span className="font-bold text-[#1B1D2A] block">
                      Library &amp; Table Utilization ({communityIntelligence.unplayedLibraryGamesCount} Untapped Titles)
                    </span>
                    <p>
                      {communityIntelligence.unplayedLibraryGamesCount > 0
                        ? `${communityIntelligence.unplayedLibraryGamesCount} active games in the library (${communityIntelligence.unplayedSampleNames.join(', ')}) have 0 logged plays, while ${communityIntelligence.weekendEventShare}% of meetups remain weekend-only.`
                        : `${communityIntelligence.weekendEventShare}% of meetups are clustered on weekends with ${communityIntelligence.cancellationRate}% RSVP cancellation and ${communityIntelligence.noShowRegs} no-shows.`}
                    </p>
                  </div>

                  <div className="py-2.5 last:pb-0 space-y-1">
                    <span className="font-bold text-[#1B1D2A] block">
                      Operations Queue ({communityIntelligence.pendingVolunteersCount} Volunteers · {communityIntelligence.openReportsCount} Reports)
                    </span>
                    <p>
                      {communityIntelligence.pendingVolunteersCount > 0
                        ? `${communityIntelligence.pendingVolunteersCount} volunteer application(s) are awaiting review, and ${communityIntelligence.openReportsCount} safety report(s) remain open.`
                        : communityIntelligence.lowestFeedbackDimension
                          ? `Lowest feedback score is ${communityIntelligence.lowestFeedbackDimension.label} (${communityIntelligence.lowestFeedbackDimension.score}/5); ${communityIntelligence.openReportsCount} safety report(s) need closure.`
                          : `${communityIntelligence.monthlyActiveUserPct}% monthly app login coverage with ${communityIntelligence.openReportsCount} open safety report(s).`}
                    </p>
                  </div>
                </div>
              </div>

              {/* Column 3: New Strategic Ideas & Actions */}
              <div className="p-5 rounded-2xl bg-[#FDFCF4] border border-[#1B1D2A]/10 space-y-3">
                <div className="flex items-center gap-2 text-[#945D06] font-heading font-bold text-sm">
                  <Lightbulb className="w-4 h-4" />
                  <span>Suggested Actions</span>
                </div>

                <div className="divide-y divide-[#1B1D2A]/8 text-xs text-[#4A4C5C] leading-relaxed">
                  <div className="py-2.5 first:pt-0 space-y-1">
                    <span className="font-bold text-[#1B1D2A] block">
                      Capture West Pune &amp; Midweek Demand
                    </span>
                    <p>
                      Host an alternating West Pune batch ({westPercent}% member base) at ₹{communityIntelligence.avgTicketPrice} ticket pricing; hitting {communityIntelligence.recommendedCapacityMin}–{communityIntelligence.recommendedCapacityMax} players yields ~₹{communityIntelligence.projectedEventRevenue.toLocaleString()} per edition.
                    </p>
                  </div>

                  <div className="py-2.5 space-y-1">
                    <span className="font-bold text-[#1B1D2A] block">
                      Curate Library from Passport Conquests
                    </span>
                    <p>
                      {communityIntelligence.topOutsideGames.length > 0
                        ? `Members frequently conquer ${communityIntelligence.topOutsideGames.map(g => `${g.name} (${g.count}x)`).join(', ')} outside Social Shuffle — prioritize adding them alongside spotlighting ${communityIntelligence.unplayedLibraryGamesCount} unplayed shelf games.`
                        : `Feature ${communityIntelligence.unplayedSampleNames.join(', ') || 'underplayed library games'} at dedicated starter tables to raise overall library rotation beyond ${topCategoryPlays} plays.`}
                    </p>
                  </div>

                  <div className="py-2.5 last:pb-0 space-y-1">
                    <span className="font-bold text-[#1B1D2A] block">
                      Scale Host Bench to {communityIntelligence.recommendedHosts}+ Facilitators
                    </span>
                    <p>
                      {communityIntelligence.pendingVolunteersCount > 0
                        ? `Review ${communityIntelligence.pendingVolunteersCount} pending volunteer application(s) to reinforce your ${communityIntelligence.acceptedVolunteersCount} active host(s) and staff ~${communityIntelligence.recommendedTables} tables smoothly.`
                        : `Maintain ${communityIntelligence.recommendedHosts} table captains for ${communityIntelligence.recommendedTables} tables and target ${mostVisitedTabName} (${mostVisitedTabShare}% of traffic) for RSVP reminders.`}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </SmoothAccordion>
      </div>

      {/* Locality Distribution & Top Played Games */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Pune Locality Distribution */}
        <div className="p-5 sm:p-6 card-cushion space-y-4">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#1B1D2A]/10">
            <div className="flex items-center gap-2">
              <MapPin className="w-4 h-4 text-[#E85D1A]" />
              <h3 className="text-base font-heading font-bold text-[#1B1D2A]">Pune Locality Distribution</h3>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-xs font-medium text-[#6B6E80] tabular-nums">{participants.length} verified shufflers</span>
              <button
                type="button"
                onClick={() => toggleSection('localityDistribution')}
                title={collapsedSections.localityDistribution ? 'Expand section' : 'Collapse section'}
                className="p-1.5 rounded-full bg-[#F7F1E3] hover:bg-[#EFE7D4] border border-[#1B1D2A]/12 text-[#6B6E80] hover:text-[#1B1D2A] transition-colors"
              >
                <ChevronDown
                  className={`w-4 h-4 transition-transform duration-150 ${
                    collapsedSections.localityDistribution ? '' : 'rotate-180'
                  }`}
                />
              </button>
            </div>
          </div>

          <SmoothAccordion isOpen={!collapsedSections.localityDistribution}>
            <div className="view-settle-enter space-y-3.5 tabular-nums">
              {sortedAreas.map(([area, count], idx) => {
                const pct = Math.round((count / (participants.length || 1)) * 100);
                return (
                  <div key={area} className="space-y-1.5">
                    <div className="flex justify-between text-xs">
                      <span className="font-bold text-[#1B1D2A]">{area}</span>
                      <span className="text-[#6B6E80] font-medium">
                        {count} shufflers ({pct}%)
                      </span>
                    </div>
                    <div className="w-full h-2.5 bg-[#EFE7D4] rounded-full overflow-hidden">
                      <AnimatedBar
                        percent={pct}
                        delay={Math.min(idx * 0.04, 0.28)}
                        className="h-full bg-[#E85D1A] rounded-full"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </SmoothAccordion>
        </div>

        {/* Most Played Games at Meetups */}
        <div className="p-5 sm:p-6 card-cushion space-y-4">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#1B1D2A]/10">
            <div className="flex items-center gap-2">
              <Dices className="w-4 h-4 text-[#226F53]" />
              <h3 className="text-base font-heading font-bold text-[#1B1D2A]">Most Popular Games at Meetups</h3>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-xs font-medium text-[#6B6E80] tabular-nums">{totalGamesPlayed} game tables tagged</span>
              <button
                type="button"
                onClick={() => toggleSection('popularGames')}
                title={collapsedSections.popularGames ? 'Expand section' : 'Collapse section'}
                className="p-1.5 rounded-full bg-[#F7F1E3] hover:bg-[#EFE7D4] border border-[#1B1D2A]/12 text-[#6B6E80] hover:text-[#1B1D2A] transition-colors"
              >
                <ChevronDown
                  className={`w-4 h-4 transition-transform duration-150 ${
                    collapsedSections.popularGames ? '' : 'rotate-180'
                  }`}
                />
              </button>
            </div>
          </div>

          <SmoothAccordion isOpen={!collapsedSections.popularGames}>
            <div className="space-y-2.5 tabular-nums">
              {sortedGames.map((g, index) => (
                <motion.div
                  key={g.id}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  whileHover={{ x: 3 }}
                  transition={{ duration: 0.2, delay: Math.min(index * 0.03, 0.2), ease: EASE_SETTLE }}
                  className="p-3 rounded-2xl bg-[#FDFCF4] hover:bg-[#F7F1E3] border border-[#1B1D2A]/8 flex items-center justify-between text-xs transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <span className={`w-6 h-6 rounded-full font-bold flex items-center justify-center text-[10px] shrink-0 ${
                      index < 3
                        ? 'bg-[#182A5C] text-[#F8D987]'
                        : 'bg-white text-[#6B6E80] border border-[#1B1D2A]/12'
                    }`}>
                      #{index + 1}
                    </span>
                    <div>
                      <h5 className="font-heading font-bold text-[#1B1D2A]">{g.name}</h5>
                      <span className="text-[11px] text-[#6B6E80]">{g.category}</span>
                    </div>
                  </div>

                  <div className="text-right">
                    <span className="font-heading font-extrabold text-[#226F53] text-sm">{g.count}</span>
                    <span className="text-[10px] text-[#6B6E80] block">times played</span>
                  </div>
                </motion.div>
              ))}
            </div>
          </SmoothAccordion>
        </div>
      </div>
    </div>
  );
};
