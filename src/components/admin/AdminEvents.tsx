import React, { useEffect, useState } from 'react';
import {
  Calendar,
  MapPin,
  Dices,
  Plus,
  Edit,
  Copy,
  Archive,
  Search,
  CheckSquare,
  ArrowRight,
  X,
  Bell,
  FileSpreadsheet,
  ExternalLink,
  RefreshCw,
  ChevronDown,
  CheckCircle2,
  Star,
  IndianRupee,
  Trash2,
  HeartHandshake,
  Minus
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { ShuffleEvent, EventCategory, EventStatus } from '../../types';
import { AdminEventNotificationModal } from './AdminEventNotificationModal';
// import { AdminWhatsAppBroadcastModal } from './AdminWhatsAppBroadcastModal'; // Temporarily commented out
import { AdminImportRegistrationsModal } from './AdminImportRegistrationsModal';
import { useEscapeKey } from '../../hooks/useEscapeKey';
import { buildAutoGoogleMapsUrl, getEventGoogleMapsUrl, isValidMapUrl } from '../../utils/googleMapsUtils';
import {
  OTHER_PUNE_LOCALITY,
  PUNE_LOCALITIES,
  resolvePuneLocality,
  splitPuneLocality
} from '../../constants/puneLocalities';
import { AnimatePresence, motion } from 'motion/react';
import {
  SPRING_PLAYFUL,
  SPRING_POP,
  EASE_SETTLE,
  AnimatedBar,
  AnimatedNumber,
  AdminModal,
  SmoothAccordion
} from '../common/MotionPrimitives';

interface AdminEventsProps {
  onOpenAttendanceForEvent: (eventId: string) => void;
  onOpenImportForEvent?: (eventId: string) => void;
  showCreateModalInitially?: boolean;
  onCloseCreateModalInitially?: () => void;
}

export const AdminEvents: React.FC<AdminEventsProps> = ({
  onOpenAttendanceForEvent,
  onOpenImportForEvent,
  showCreateModalInitially = false,
  onCloseCreateModalInitially
}) => {
  const {
    events,
    createEvent,
    updateEvent,
    duplicateEvent,
    archiveEvent,
    deleteEvent,
    registrations,
    games,
    feedbackList,
    sendEventBroadcast,
    trackedVolunteers,
    assignVolunteersToEvent
  } = useApp();

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [selectedEvent, setSelectedEvent] = useState<ShuffleEvent | null>(null);
  const [broadcastEvent, setBroadcastEvent] = useState<ShuffleEvent | null>(null);
  const [whatsAppEvent, setWhatsAppEvent] = useState<ShuffleEvent | null>(null);
  const [importEvent, setImportEvent] = useState<ShuffleEvent | null>(null);
  const [assignVolunteerEvent, setAssignVolunteerEvent] = useState<ShuffleEvent | null>(null);
  const [selectedVolunteerToAdd, setSelectedVolunteerToAdd] = useState('');
  const [draftVolunteerIds, setDraftVolunteerIds] = useState<string[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(showCreateModalInitially);
  const [isEditing, setIsEditing] = useState(false);
  const [isEventModalCollapsed, setIsEventModalCollapsed] = useState(false);
  const [isCompletedDropdownOpen, setIsCompletedDropdownOpen] = useState(false);
  const [selectedCompletedEventId, setSelectedCompletedEventId] = useState<string | null>(null);
  const [confirmDeleteEventId, setConfirmDeleteEventId] = useState<string | null>(null);

  const closeEventModal = () => {
    setIsModalOpen(false);
    setIsEventModalCollapsed(false);
    if (onCloseCreateModalInitially) onCloseCreateModalInitially();
  };

  useEscapeKey(isModalOpen, closeEventModal);
  useEscapeKey(isCompletedDropdownOpen, () => setIsCompletedDropdownOpen(false));
  useEscapeKey(Boolean(assignVolunteerEvent), () => setAssignVolunteerEvent(null));

  const openAssignVolunteerModal = (ev: ShuffleEvent) => {
    setAssignVolunteerEvent(ev);
    setSelectedVolunteerToAdd('');
    setDraftVolunteerIds(Array.isArray(ev.assignedVolunteerIds) ? [...ev.assignedVolunteerIds] : []);
  };

  const addDraftVolunteerFromDropdown = (volunteerId: string) => {
    if (!volunteerId) return;
    setDraftVolunteerIds(prev => (prev.includes(volunteerId) ? prev : [...prev, volunteerId]));
    setSelectedVolunteerToAdd('');
  };

  const removeDraftVolunteer = (volunteerId: string) => {
    setDraftVolunteerIds(prev => prev.filter(id => id !== volunteerId));
  };

  const handleSaveAssignedVolunteers = () => {
    if (!assignVolunteerEvent) return;
    assignVolunteersToEvent(assignVolunteerEvent.id, draftVolunteerIds);
    setAssignVolunteerEvent(null);
  };

  const getNextEventNumber = (eventList: ShuffleEvent[]): number => {
    const maxNum = eventList.reduce((max, ev) => {
      const numeric = Number(ev.number);
      const validNum = Number.isFinite(numeric) && numeric > 0 ? numeric : 0;
      const titleMatch = ev.title?.match(/#\s*(\d+)/);
      const titleNum = titleMatch ? parseInt(titleMatch[1], 10) : 0;
      return Math.max(max, validNum, Number.isFinite(titleNum) ? titleNum : 0);
    }, 0);
    return maxNum + 1;
  };

  const getDefaultUpcomingSundayDate = (): string => {
    const now = new Date();
    const daysUntilSunday = (7 - now.getDay()) % 7;
    const target = new Date(now.getFullYear(), now.getMonth(), now.getDate() + daysUntilSunday);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${target.getFullYear()}-${pad(target.getMonth() + 1)}-${pad(target.getDate())}`;
  };

  const format24hTo12h = (hhmm: string): string => {
    if (!hhmm || !hhmm.includes(':')) return '';
    const [hStr, mStr] = hhmm.split(':');
    const h = parseInt(hStr, 10);
    const m = parseInt(mStr, 10);
    if (Number.isNaN(h) || Number.isNaN(m)) return '';
    const meridiem = h >= 12 ? 'PM' : 'AM';
    const hour12 = h % 12 === 0 ? 12 : h % 12;
    return `${hour12}:${String(m).padStart(2, '0')} ${meridiem}`;
  };

  const parseTimeRangeTo24h = (timeStr?: string): { startTime: string; endTime: string } => {
    const fallback = { startTime: '16:00', endTime: '19:00' };
    if (!timeStr) return fallback;
    const clean = timeStr.replace(/–|—/g, '-');
    const parts = clean.split('-');
    const parsePart = (raw: string): string | null => {
      const m12 = raw.match(/(\d{1,2})(?::(\d{2}))?\s*(AM|PM)/i);
      if (m12) {
        let h = parseInt(m12[1], 10);
        const min = m12[2] ? parseInt(m12[2], 10) : 0;
        const mer = m12[3].toUpperCase();
        if (mer === 'PM' && h < 12) h += 12;
        if (mer === 'AM' && h === 12) h = 0;
        return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
      }
      const m24 = raw.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
      if (m24) {
        return `${String(parseInt(m24[1], 10)).padStart(2, '0')}:${m24[2]}`;
      }
      return null;
    };
    const parsedStart = parsePart(parts[0] || '');
    const parsedEnd = parts.length >= 2 ? parsePart(parts[1] || '') : null;
    return {
      startTime: parsedStart || fallback.startTime,
      endTime: parsedEnd || fallback.endTime
    };
  };

  const buildFormattedEventTime = (isoDate: string, startHHMM: string, endHHMM: string): string => {
    let weekday = '';
    if (isoDate && /^\d{4}-\d{2}-\d{2}$/.test(isoDate)) {
      const [y, m, d] = isoDate.split('-').map(n => parseInt(n, 10));
      const localDate = new Date(y, m - 1, d);
      if (!Number.isNaN(localDate.getTime())) {
        weekday = localDate.toLocaleDateString('en-IN', { weekday: 'long' });
      }
    }
    const start12 = format24hTo12h(startHHMM);
    const end12 = format24hTo12h(endHHMM);
    const range = start12 && end12 ? `${start12} - ${end12}` : start12 || end12 || '4:00 PM - 7:00 PM';
    return weekday ? `${weekday}, ${range}` : range;
  };

  const formatReadableDateLabel = (isoDate: string): string => {
    if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return '';
    const [y, m, d] = isoDate.split('-').map(n => parseInt(n, 10));
    const localDate = new Date(y, m - 1, d);
    if (Number.isNaN(localDate.getTime())) return isoDate;
    return localDate.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  };

  const nextAutoEventNumber = getNextEventNumber(events);

  // Form State
  const [title, setTitle] = useState(() =>
    showCreateModalInitially ? `Social Shuffle #${getNextEventNumber(events)}` : ''
  );
  const [number, setNumber] = useState(() => getNextEventNumber(events));
  const [isNumberManuallyEdited, setIsNumberManuallyEdited] = useState(false);
  const [isTitleManuallyEdited, setIsTitleManuallyEdited] = useState(false);
  const [date, setDate] = useState(() => getDefaultUpcomingSundayDate());
  const [startTime, setStartTime] = useState('16:00');
  const [endTime, setEndTime] = useState('19:00');
  const [venue, setVenue] = useState('');
  const [address, setAddress] = useState('');
  const [area, setArea] = useState('Koregaon Park');
  const [customArea, setCustomArea] = useState('');
  const [mapLocation, setMapLocation] = useState('');
  const [isMapLocationManuallyEdited, setIsMapLocationManuallyEdited] = useState(false);
  const [category, setCategory] = useState<EventCategory>('Regular Meetup');
  const [capacity, setCapacity] = useState(60);
  const [ticketPrice, setTicketPrice] = useState(250);
  const [description, setDescription] = useState('');
  const [selectedGames, setSelectedGames] = useState<string[]>([]);
  const [notes, setNotes] = useState('');

  const effectiveArea = resolvePuneLocality(area, customArea, 'Pune');
  const formattedEventTime = buildFormattedEventTime(date, startTime, endTime);

  // Keep auto-generated Event # (and default title) synced with latest previous event number while creating
  useEffect(() => {
    if (!isModalOpen || isEditing) return;
    if (!isNumberManuallyEdited) {
      setNumber(nextAutoEventNumber);
    }
    if (!isTitleManuallyEdited) {
      setTitle(`Social Shuffle #${nextAutoEventNumber}`);
    }
  }, [nextAutoEventNumber, isModalOpen, isEditing, isNumberManuallyEdited, isTitleManuallyEdited]);

  // Auto-populate Google Maps link by analyzing Area + Venue combined unless manually overridden
  useEffect(() => {
    if (!isModalOpen || isMapLocationManuallyEdited) return;
    if (venue.trim()) {
      setMapLocation(buildAutoGoogleMapsUrl(venue, effectiveArea));
    } else {
      setMapLocation('');
    }
  }, [venue, effectiveArea, isModalOpen, isMapLocationManuallyEdited]);

  const completedEvents = events
    .filter(e => e.status === 'completed')
    .sort((a, b) => (b.number || 0) - (a.number || 0));

  const selectedCompletedEvent = completedEvents.find(e => e.id === selectedCompletedEventId) || null;

  const filteredEvents = events.filter(e => {
    if (e.status === 'completed') return false;
    const matchesSearch =
      e.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      e.venue.toLowerCase().includes(searchQuery.toLowerCase()) ||
      e.area.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = statusFilter === 'all' || e.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const openCreateModal = () => {
    const nextNum = getNextEventNumber(events);
    setIsEditing(false);
    setSelectedEvent(null);
    setTitle(`Social Shuffle #${nextNum}`);
    setNumber(nextNum);
    setIsNumberManuallyEdited(false);
    setIsTitleManuallyEdited(false);
    setDate(getDefaultUpcomingSundayDate());
    setStartTime('16:00');
    setEndTime('19:00');
    setVenue('');
    setAddress('');
    setArea('Koregaon Park');
    setCustomArea('');
    setMapLocation('');
    setIsMapLocationManuallyEdited(false);
    setCategory('Regular Meetup');
    setCapacity(60);
    setTicketPrice(250);
    setDescription('Pune’s biggest and coolest Sunday board game meetup. Meet people, learn games, roll dice!');
    setSelectedGames(['game-1', 'game-2', 'game-3']);
    setNotes('Arrive 15 mins early for table seating.');
    setIsEventModalCollapsed(false);
    setIsModalOpen(true);
  };

  const openEditModal = (event: ShuffleEvent) => {
    const autoGenerated = buildAutoGoogleMapsUrl(event.venue, event.area);
    const hasCustomManualUrl = Boolean(event.mapLocation && event.mapLocation.trim() && event.mapLocation.trim() !== autoGenerated);
    const parsedTimes = parseTimeRangeTo24h(event.time);
    setIsEditing(true);
    setSelectedEvent(event);
    setTitle(event.title);
    setNumber(event.number);
    setIsNumberManuallyEdited(true);
    setIsTitleManuallyEdited(true);
    setDate(event.date || getDefaultUpcomingSundayDate());
    setStartTime(parsedTimes.startTime);
    setEndTime(parsedTimes.endTime);
    setVenue(event.venue);
    setAddress(event.address);
    const split = splitPuneLocality(event.area, 'Koregaon Park');
    setArea(split.selectedArea);
    setCustomArea(split.customArea);
    setMapLocation(event.mapLocation?.trim() || autoGenerated);
    setIsMapLocationManuallyEdited(hasCustomManualUrl);
    setCategory(event.category);
    setCapacity(event.capacity);
    setTicketPrice(event.ticketPrice);
    setDescription(event.description);
    setSelectedGames(event.plannedGames);
    setNotes(event.notes || '');
    setIsEventModalCollapsed(false);
    setIsModalOpen(true);
  };

  const handleAutoPopulateMapLocation = () => {
    setIsMapLocationManuallyEdited(false);
    setMapLocation(buildAutoGoogleMapsUrl(venue, effectiveArea));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedArea = effectiveArea || 'Pune';
    if (area === OTHER_PUNE_LOCALITY && !customArea.trim()) return;
    if (!date || !startTime) return;
    const resolvedMapLocation = mapLocation.trim() || buildAutoGoogleMapsUrl(venue, resolvedArea);
    const resolvedTime = buildFormattedEventTime(date, startTime, endTime);
    if (isEditing && selectedEvent) {
      updateEvent(selectedEvent.id, {
        title,
        number,
        date,
        time: resolvedTime,
        venue,
        address,
        area: resolvedArea,
        mapLocation: resolvedMapLocation,
        category,
        capacity,
        ticketPrice,
        description,
        plannedGames: selectedGames,
        notes
      });
    } else {
      const resolvedNumber = Number.isFinite(number) && number > 0 ? number : nextAutoEventNumber;
      createEvent({
        title,
        number: resolvedNumber,
        date,
        time: resolvedTime,
        venue,
        address,
        area: resolvedArea,
        mapLocation: resolvedMapLocation,
        category,
        capacity,
        ticketPrice,
        description,
        plannedGames: selectedGames,
        status: 'upcoming',
        notes
      });
    }
    setIsModalOpen(false);
    if (onCloseCreateModalInitially) onCloseCreateModalInitially();
  };

  const toggleGameSelection = (gameId: string) => {
    if (selectedGames.includes(gameId)) {
      setSelectedGames(selectedGames.filter(id => id !== gameId));
    } else {
      setSelectedGames([...selectedGames, gameId]);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-heading font-bold text-[#1B1D2A] tracking-tight">Events &amp; Meetups</h2>
          <p className="text-xs text-[#6B6E80] mt-0.5">
            Manage upcoming and past Social Shuffle meetups across Pune
          </p>
        </div>

        <motion.button
          id="btn-create-event-top"
          whileHover={{ scale: 1.03, y: -1 }}
          whileTap={{ scale: 0.96 }}
          transition={SPRING_PLAYFUL}
          onClick={openCreateModal}
          className="btn-tactile-orange flex items-center gap-2 px-4 py-2.5 text-xs self-start sm:self-center cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Create New Event</span>
        </motion.button>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3.5 top-2.5 text-[#6B6E80]" />
          <input
            type="text"
            placeholder="Search by event title, venue, or Pune area..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="w-full bg-white border border-[#1B1D2A]/16 rounded-xl pl-10 pr-3.5 py-2 text-xs text-[#1B1D2A] placeholder:text-[#8C8F9E] focus:outline-none focus:border-[#182A5C]"
          />
        </div>

        <div className="flex gap-1.5 flex-wrap p-1 rounded-full bg-[#F7F1E3] border border-[#1B1D2A]/12 self-start">
          {['all', 'upcoming', 'completed', 'archived'].map(st => {
            const isActive = statusFilter === st;
            return (
              <motion.button
                key={st}
                whileTap={{ scale: 0.95 }}
                onClick={() => setStatusFilter(st)}
                className={`relative px-3.5 py-1.5 rounded-full text-xs font-heading font-bold capitalize transition-colors cursor-pointer ${
                  isActive
                    ? 'text-[#FDFCF4]'
                    : 'text-[#4A4C5C] hover:text-[#1B1D2A]'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="admin-events-status-pill"
                    transition={SPRING_PLAYFUL}
                    className="absolute inset-0 rounded-full bg-[#182A5C] shadow-[0_2px_0_#0C1740]"
                    aria-hidden="true"
                  />
                )}
                <span className="relative z-10">{st}</span>
              </motion.button>
            );
          })}
        </div>
      </div>

      {/* Completed Events Scrollable Dropdown & Summary Viewer */}
      <div className="card-cushion p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-heading font-bold text-[#1B1D2A] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#945D06]" />
              <span>Completed Events Archive</span>
            </h3>
            <p className="text-[11px] text-[#6B6E80] mt-0.5">
              Select a past meetup to view attendance, games played, and ratings
            </p>
          </div>

          <div className="relative w-full md:w-96">
            <button
              id="btn-completed-events-dropdown"
              type="button"
              onClick={() => setIsCompletedDropdownOpen(prev => !prev)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FDFCF4] border border-[#1B1D2A]/16 hover:border-[#182A5C] text-left text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer"
            >
              <span className={selectedCompletedEvent ? 'font-bold text-[#1B1D2A] truncate' : 'text-[#6B6E80] truncate'}>
                {selectedCompletedEvent
                  ? `#${selectedCompletedEvent.number} — ${selectedCompletedEvent.title}`
                  : `Completed Events (${completedEvents.length}) — Choose an event...`}
              </span>
              <ChevronDown
                className={`w-4 h-4 text-[#182A5C] shrink-0 transition-transform duration-150 ${
                  isCompletedDropdownOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            <AnimatePresence>
              {isCompletedDropdownOpen && (
                <>
                  <div
                    className="fixed inset-0 z-20"
                    onClick={() => setIsCompletedDropdownOpen(false)}
                  />
                  <motion.div
                    id="completed-events-scrollable-list"
                    initial={{ opacity: 0, y: -8, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -6, scale: 0.97 }}
                    transition={SPRING_POP}
                    className="absolute right-0 left-0 mt-1.5 z-30 rounded-2xl bg-[#FDFCF4] border border-[#1B1D2A]/14 shadow-xl max-h-60 overflow-y-auto divide-y divide-[#1B1D2A]/8"
                  >
                    {completedEvents.length === 0 ? (
                      <div className="p-4 text-center text-xs text-[#6B6E80]">
                        No completed events found yet.
                      </div>
                    ) : (
                      completedEvents.map(ev => {
                        const evRegs = registrations.filter(r => r.eventId === ev.id && r.attendanceStatus !== 'Cancelled');
                        const evPax = evRegs.reduce((sum, r) => sum + (r.paxCount || 1), 0);
                        const isActive = ev.id === selectedCompletedEventId;

                        return (
                          <button
                            key={ev.id}
                            id={`completed-event-option-${ev.id}`}
                            type="button"
                            onClick={() => {
                              setSelectedCompletedEventId(ev.id);
                              setIsCompletedDropdownOpen(false);
                            }}
                            className={`w-full p-3 text-left transition-colors flex items-start justify-between gap-2 cursor-pointer ${
                              isActive
                                ? 'bg-[#F7F1E3] text-[#1B1D2A]'
                                : 'hover:bg-[#F7F1E3]/70'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className={`text-xs font-heading font-bold truncate ${isActive ? 'text-[#182A5C]' : 'text-[#1B1D2A]'}`}>
                                #{ev.number} — {ev.title}
                              </div>
                              <div className="text-[11px] text-[#6B6E80] truncate mt-0.5 tabular-nums">
                                {ev.date} · {ev.venue} ({ev.area})
                              </div>
                            </div>
                            <span className="shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#E6F4EE] text-[#1B5E44] border border-[#226F53]/25 tabular-nums">
                              {evPax} Pax
                            </span>
                          </button>
                        );
                      })
                    )}
                  </motion.div>
                </>
              )}
            </AnimatePresence>
          </div>
        </div>

        <AnimatePresence mode="wait">
        {selectedCompletedEvent && (() => {
          const ev = selectedCompletedEvent;
          const evRegs = registrations.filter(r => r.eventId === ev.id);
          const activeRegs = evRegs.filter(r => r.attendanceStatus !== 'Cancelled');
          const checkedInRegs = evRegs.filter(r => r.attendanceStatus === 'Checked In');
          const walkInCount = evRegs.filter(r => r.id.startsWith('reg-walkin-') || r.notes?.toLowerCase().includes('walk-in')).length;
          const totalPax = activeRegs.reduce((sum, r) => sum + (r.paxCount || 1), 0);
          const checkedInPax = checkedInRegs.reduce((sum, r) => sum + (r.paxCount || 1), 0);
          const fillRate = Math.min(100, Math.round((totalPax / (ev.capacity || 1)) * 100));
          const showUpRate = totalPax > 0 ? Math.round((checkedInPax / totalPax) * 100) : 0;
          const revenueCollected = activeRegs
            .filter(r => r.paymentStatus === 'Confirmed')
            .reduce((sum, r) => sum + (r.amountPaid || (r.paxCount || 1) * (ev.ticketPrice || 250)), 0);

          const evFeedbacks = feedbackList.filter(f => f.eventId === ev.id);
          const avgRating = evFeedbacks.length > 0
            ? (evFeedbacks.reduce((sum, f) => sum + f.overallRating, 0) / evFeedbacks.length).toFixed(1)
            : null;

          const playedGameCounts: Record<string, number> = {};
          evRegs.forEach(r => {
            (r.gamesPlayed || []).forEach(gid => {
              playedGameCounts[gid] = (playedGameCounts[gid] || 0) + 1;
            });
          });
          const allEventGameIds = Array.from(new Set([...(ev.plannedGames || []), ...Object.keys(playedGameCounts)]));

          return (
            <motion.div
              key={ev.id}
              id="completed-event-summary-panel"
              initial={{ opacity: 0, y: 12, scale: 0.985 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.985 }}
              transition={SPRING_POP}
              className="p-5 rounded-2xl bg-[#FDFCF4] border border-[#1B1D2A]/12 space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-3 border-b border-[#1B1D2A]/10">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap text-xs">
                    <span className="font-bold text-[#E85D1A] tabular-nums">
                      Event #{ev.number}
                    </span>
                    <span className="text-[#8C8F9E]" aria-hidden="true">·</span>
                    <span className="font-semibold text-[#945D06]">
                      Completed
                    </span>
                    <span className="text-[#8C8F9E]" aria-hidden="true">·</span>
                    <span className="text-[#4A4C5C]">{ev.category}</span>
                    <span className="text-[#8C8F9E]" aria-hidden="true">·</span>
                    <span className="font-bold text-[#182A5C] tabular-nums">
                      ₹{ev.ticketPrice} / ticket
                    </span>
                  </div>
                  <h4 className="text-base sm:text-lg font-heading font-bold text-[#1B1D2A]">
                    {ev.title}
                  </h4>
                  <p className="text-xs text-[#4A4C5C] leading-relaxed">
                    {ev.description}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedCompletedEventId(null)}
                  className="btn-tactile-cream self-end sm:self-start px-3 py-1.5 text-xs flex items-center gap-1 whitespace-nowrap cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Close</span>
                </button>
              </div>

              {/* Venue, Schedule & Host Notes */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pb-3 border-b border-[#1B1D2A]/10 text-xs">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 text-[#1B1D2A] font-semibold">
                    <Calendar className="w-3.5 h-3.5 text-[#E85D1A]" />
                    <span>{ev.date} · {ev.time}</span>
                  </div>
                  <div className="flex items-center gap-2 text-[#4A4C5C]">
                    <MapPin className="w-3.5 h-3.5 text-[#226F53]" />
                    <span>{ev.venue} ({ev.area})</span>
                  </div>
                  {ev.address && (
                    <p className="text-[11px] text-[#6B6E80] pl-5">{ev.address}</p>
                  )}
                  <div className="pl-5 pt-0.5">
                    <a
                      href={getEventGoogleMapsUrl(ev)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="link-wavy inline-flex items-center gap-1 text-[11px] font-semibold text-[#182A5C]"
                    >
                      <ExternalLink className="w-3 h-3" />
                      <span>Open Google Maps</span>
                    </a>
                  </div>
                </div>

                <div className="space-y-1.5 md:border-l md:border-[#1B1D2A]/10 md:pl-4">
                  <span className="text-xs font-semibold text-[#1B1D2A] block">
                    Post-Event Notes &amp; Highlights
                  </span>
                  <p className="text-xs text-[#4A4C5C] leading-relaxed">
                    {ev.notes || 'Standard meetup wrap-up recorded cleanly.'}
                  </p>
                  <div className="pt-1 flex flex-wrap gap-2 text-[11px] text-[#6B6E80] tabular-nums">
                    <span>Bookings: <strong className="text-[#1B1D2A]">{activeRegs.length}</strong></span>
                    <span>·</span>
                    <span>Walk-Ins: <strong className="text-[#E85D1A]">{walkInCount}</strong></span>
                    <span>·</span>
                    <span>Capacity: <strong className="text-[#226F53]">{ev.capacity} seats</strong></span>
                  </div>
                </div>
              </div>

              {/* Post-Event Summary Hairline Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 py-2 border-b border-[#1B1D2A]/10 text-center">
                <div>
                  <span className="text-[10px] text-[#6B6E80] block">Total Pax</span>
                  <span className="text-base font-heading font-bold text-[#1B1D2A] tabular-nums">
                    <AnimatedNumber value={totalPax} />
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-[#226F53] block">Checked-In Pax</span>
                  <span className="text-base font-heading font-bold text-[#226F53] tabular-nums">
                    <AnimatedNumber value={checkedInPax} /> <span className="text-[10px] font-normal">({showUpRate}%)</span>
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-[#6B6E80] block">Capacity Fill</span>
                  <span className="text-base font-heading font-bold text-[#945D06] tabular-nums">
                    <AnimatedNumber value={fillRate} suffix="%" />
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-[#226F53] block">Revenue</span>
                  <span className="text-base font-heading font-bold text-[#226F53] flex items-center justify-center gap-0.5 tabular-nums">
                    <IndianRupee className="w-3.5 h-3.5" />
                    <AnimatedNumber value={revenueCollected} formatLocale />
                  </span>
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <span className="text-[10px] text-[#6B6E80] block">Member Rating</span>
                  <span className="text-base font-heading font-bold text-[#945D06] flex items-center justify-center gap-1 tabular-nums">
                    <Star className="w-3.5 h-3.5 fill-[#F4B63F] text-[#945D06]" />
                    {avgRating ? `${avgRating}/5 (${evFeedbacks.length})` : 'N/A'}
                  </span>
                </div>
              </div>

              {/* Assigned Volunteers Strip for Completed Event */}
              <div className="flex items-center gap-1.5 flex-wrap text-[11px]">
                <span className="font-bold text-[#6B6E80] flex items-center gap-1 mr-1">
                  <HeartHandshake className="w-3.5 h-3.5 text-[#226F53]" />
                  Volunteers:
                </span>
                {(ev.assignedVolunteerIds || []).length === 0 ? (
                  <span className="text-[#8C8F9E] italic">No volunteers assigned yet</span>
                ) : (
                  <span className="text-[#1B5E44] font-semibold">
                    {(ev.assignedVolunteerIds || [])
                      .map(vid => {
                        const volObj = trackedVolunteers.find(v => v.id === vid);
                        return volObj ? `${volObj.name} (${volObj.category})` : vid;
                      })
                      .join(', ')}
                  </span>
                )}
              </div>

              {/* Games Featured & Actions */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-[#1B1D2A]/10">
                <div className="text-[11px] text-[#4A4C5C] flex items-start gap-1.5">
                  <Dices className="w-3.5 h-3.5 text-[#E85D1A] shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold text-[#6B6E80] mr-1">Games:</span>
                    {allEventGameIds.length === 0 ? (
                      <span className="text-[#8C8F9E] italic">No games tagged</span>
                    ) : (
                      <span>
                        {allEventGameIds
                          .map(gid => {
                            const gObj = games.find(item => item.id === gid);
                            const playCount = playedGameCounts[gid];
                            return `${gObj ? gObj.name : gid}${playCount ? ` (${playCount})` : ''}`;
                          })
                          .join(', ')}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    id={`btn-assign-volunteers-completed-${ev.id}`}
                    type="button"
                    onClick={() => openAssignVolunteerModal(ev)}
                    className="px-3 py-1.5 rounded-xl bg-white hover:bg-[#F7F1E3] border border-[#1B1D2A]/14 text-[#1B1D2A] font-semibold text-xs flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <HeartHandshake className="w-3.5 h-3.5 text-[#226F53]" />
                    <span>Assign Volunteers ({(ev.assignedVolunteerIds || []).length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setImportEvent(ev)}
                    className="px-3 py-1.5 rounded-xl bg-[#E6F4EE] hover:bg-[#D5ECE1] border border-[#226F53]/25 text-[#1B5E44] font-semibold text-xs flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    <span>Import</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setBroadcastEvent(ev)}
                    className="px-3 py-1.5 rounded-xl bg-[#FDE4CF] hover:bg-[#FBD6B6] border border-[#E85D1A]/25 text-[#B8430D] font-semibold text-xs flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <Bell className="w-3.5 h-3.5" />
                    <span>Notify</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenAttendanceForEvent(ev.id)}
                    className="btn-tactile-green px-3.5 py-1.5 text-xs flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <CheckSquare className="w-3.5 h-3.5" />
                    <span>Attendee List</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditModal(ev)}
                    title="Edit Event"
                    className="p-2 rounded-xl bg-white hover:bg-[#F7F1E3] border border-[#1B1D2A]/14 text-[#4A4C5C] hover:text-[#1B1D2A] cursor-pointer"
                  >
                    <Edit className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => duplicateEvent(ev.id)}
                    title="Duplicate Event"
                    className="p-2 rounded-xl bg-white hover:bg-[#F7F1E3] border border-[#1B1D2A]/14 text-[#4A4C5C] hover:text-[#1B1D2A] cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => archiveEvent(ev.id)}
                    title="Archive Event"
                    className="p-2 rounded-xl bg-white hover:bg-[#FDE8E8] border border-[#1B1D2A]/14 text-[#6B6E80] hover:text-[#D61E26] cursor-pointer"
                  >
                    <Archive className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </motion.div>
          );
        })()}
        </AnimatePresence>
      </div>

      {/* Events List Cards (Upcoming / Active / Archived only; completed events display inside dropdown selector above) */}
      {statusFilter !== 'completed' && (
        <div key={statusFilter} className="grid grid-cols-1 gap-4">
        {filteredEvents.map((event, idx) => {
          const eventRegs = registrations.filter(r => r.eventId === event.id);
          const confirmedCount = eventRegs.filter(r => r.attendanceStatus !== 'Cancelled').length;
          const checkedInCount = eventRegs.filter(r => r.attendanceStatus === 'Checked In').length;
          const pendingCount = eventRegs.filter(r => r.attendanceStatus === 'Pending').length;
          const cancelledCount = eventRegs.filter(r => r.attendanceStatus === 'Cancelled').length;
          const totalPax = eventRegs
            .filter(r => r.attendanceStatus !== 'Cancelled')
            .reduce((acc, curr) => acc + curr.paxCount, 0);
          const capacityPercent = Math.min(100, Math.round((totalPax / (event.capacity || 1)) * 100));

          return (
            <motion.div
              key={event.id}
              initial={{ opacity: 0, y: 14, scale: 0.985 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              whileHover={{ y: -3 }}
              transition={{
                opacity: { duration: 0.25, delay: Math.min(idx * 0.04, 0.2), ease: EASE_SETTLE },
                y: SPRING_POP,
                scale: { duration: 0.25, delay: Math.min(idx * 0.04, 0.2), ease: EASE_SETTLE }
              }}
              className="card-cushion p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-5 hover:border-[#182A5C]/25"
            >
              <div className="space-y-3 flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap text-xs">
                  <span className="font-bold text-[#E85D1A] tabular-nums">
                    Event #{event.number}
                  </span>
                  <span className="text-[#8C8F9E]" aria-hidden="true">·</span>
                  <span
                    className={`font-semibold capitalize text-xs ${
                      event.status === 'upcoming'
                        ? 'text-[#226F53]'
                        : event.status === 'completed'
                        ? 'text-[#945D06]'
                        : 'text-[#6B6E80]'
                    }`}
                  >
                    {event.status}
                  </span>
                  <span className="text-[#8C8F9E]" aria-hidden="true">·</span>
                  <span className="text-[#4A4C5C]">{event.category}</span>
                  <span className="text-[#8C8F9E]" aria-hidden="true">·</span>
                  <span className="font-bold text-[#182A5C] tabular-nums">
                    ₹{event.ticketPrice} / ticket
                  </span>
                </div>

                <div>
                  <h3 className="text-lg font-heading font-bold text-[#1B1D2A] tracking-tight">
                    {event.title}
                  </h3>
                  <p className="text-xs text-[#6B6E80] mt-0.5 line-clamp-1">{event.description}</p>
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#4A4C5C]">
                  <span className="flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-[#E85D1A]" />
                    {event.time}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#226F53]" />
                    {event.venue} ({event.area})
                  </span>
                  <a
                    href={getEventGoogleMapsUrl(event)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="link-wavy inline-flex items-center gap-1 font-semibold text-[#182A5C]"
                    title="Open meetup location in Google Maps"
                  >
                    <ExternalLink className="w-3 h-3" />
                    <span>Map</span>
                  </a>
                </div>

                {/* Hairline Metrics Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-[#1B1D2A]/10 border-y border-[#1B1D2A]/10 py-2.5 text-center">
                  <div className="py-1 sm:py-0">
                    <span className="text-[10px] text-[#6B6E80] block">Total Pax</span>
                    <span className="text-sm font-heading font-bold text-[#1B1D2A] tabular-nums">{totalPax}</span>
                  </div>
                  <div className="py-1 sm:py-0">
                    <span className="text-[10px] text-[#226F53] block">Checked In</span>
                    <span className="text-sm font-heading font-bold text-[#226F53] tabular-nums">{checkedInCount}</span>
                  </div>
                  <div className="py-1 sm:py-0">
                    <span className="text-[10px] text-[#945D06] block">Pending</span>
                    <span className="text-sm font-heading font-bold text-[#945D06] tabular-nums">{pendingCount}</span>
                  </div>
                  <div className="py-1 sm:py-0">
                    <span className="text-[10px] text-[#D61E26] block">Cancelled</span>
                    <span className="text-sm font-heading font-bold text-[#D61E26] tabular-nums">{cancelledCount}</span>
                  </div>
                  <div className="col-span-2 sm:col-span-1 py-1 sm:py-0">
                    <span className="text-[10px] text-[#6B6E80] block">Capacity</span>
                    <span className="text-sm font-heading font-bold text-[#1B1D2A] tabular-nums">
                      {capacityPercent}% ({totalPax}/{event.capacity})
                    </span>
                  </div>
                </div>
                <div className="h-1.5 w-full rounded-full bg-[#F7F1E3] overflow-hidden">
                  <AnimatedBar
                    percent={capacityPercent}
                    className={`h-full rounded-full ${
                      capacityPercent >= 85 ? 'bg-[#E85D1A]' : 'bg-[#226F53]'
                    }`}
                  />
                </div>

                {/* Assigned Volunteers */}
                <div className="flex items-center gap-1.5 flex-wrap text-xs">
                  <span className="font-semibold text-[#6B6E80] flex items-center gap-1">
                    <HeartHandshake className="w-3.5 h-3.5 text-[#226F53]" />
                    Volunteers:
                  </span>
                  {(event.assignedVolunteerIds || []).length === 0 ? (
                    <span className="text-[#8C8F9E] italic">None assigned yet</span>
                  ) : (
                    <span className="text-[#1B5E44] font-semibold">
                      {(event.assignedVolunteerIds || [])
                        .map(vid => trackedVolunteers.find(v => v.id === vid)?.name || vid)
                        .join(', ')}
                    </span>
                  )}
                </div>
              </div>

              {/* Event Actions & Attendance Jump */}
              <div className="flex flex-col items-stretch lg:items-end gap-2.5 shrink-0 pt-3 lg:pt-0 border-t lg:border-t-0 border-[#1B1D2A]/10">
                <button
                  id={`btn-open-att-${event.id}`}
                  onClick={() => onOpenAttendanceForEvent(event.id)}
                  className="btn-tactile-green px-4 py-2.5 text-xs flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
                >
                  <span>Live Attendance Check-In</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>

                <div className="flex flex-wrap items-center gap-1.5 lg:justify-end">
                  <button
                    id={`btn-assign-volunteers-${event.id}`}
                    type="button"
                    onClick={() => openAssignVolunteerModal(event)}
                    className="px-3 py-1.5 rounded-xl bg-[#FDFCF4] hover:bg-[#F7F1E3] border border-[#1B1D2A]/14 text-[#1B1D2A] font-semibold text-xs flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
                    title="Assign or remove volunteers for this event"
                  >
                    <HeartHandshake className="w-3.5 h-3.5 text-[#226F53]" />
                    <span>Volunteers ({(event.assignedVolunteerIds || []).length})</span>
                  </button>

                  <button
                    id={`btn-import-regs-${event.id}`}
                    onClick={() => setImportEvent(event)}
                    className="px-3 py-1.5 rounded-xl bg-[#E6F4EE] hover:bg-[#D5ECE1] border border-[#226F53]/25 text-[#1B5E44] font-semibold text-xs flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
                    title="Import registrations from Excel/CSV and automatically email QR entry passes"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5 text-[#226F53]" />
                    <span>Import</span>
                  </button>

                  <button
                    id={`btn-push-notif-${event.id}`}
                    onClick={() => setBroadcastEvent(event)}
                    className="px-3 py-1.5 rounded-xl bg-[#FDE4CF] hover:bg-[#FBD6B6] border border-[#E85D1A]/25 text-[#B8430D] font-semibold text-xs flex items-center gap-1.5 transition-colors whitespace-nowrap tabular-nums cursor-pointer"
                    title="Push notification to all attendees via official email with digital QR passes"
                  >
                    <Bell className="w-3.5 h-3.5 text-[#E85D1A]" />
                    <span>Notify ({confirmedCount})</span>
                  </button>
                </div>

                <div className="flex items-center gap-1.5 justify-end">
                  <button
                    onClick={() => openEditModal(event)}
                    title="Edit Event"
                    className="p-2 rounded-xl bg-[#FDFCF4] hover:bg-[#F7F1E3] text-[#4A4C5C] hover:text-[#1B1D2A] border border-[#1B1D2A]/14 transition-colors cursor-pointer"
                  >
                    <Edit className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => duplicateEvent(event.id)}
                    title="Duplicate Event"
                    className="p-2 rounded-xl bg-[#FDFCF4] hover:bg-[#F7F1E3] text-[#4A4C5C] hover:text-[#1B1D2A] border border-[#1B1D2A]/14 transition-colors cursor-pointer"
                  >
                    <Copy className="w-4 h-4" />
                  </button>
                  {event.status !== 'archived' && (
                    <button
                      onClick={() => archiveEvent(event.id)}
                      title="Archive Event"
                      className="p-2 rounded-xl bg-[#FDFCF4] hover:bg-[#FEF4D6] text-[#6B6E80] hover:text-[#945D06] border border-[#1B1D2A]/14 transition-colors cursor-pointer"
                    >
                      <Archive className="w-4 h-4" />
                    </button>
                  )}
                  {confirmDeleteEventId === event.id ? (
                    <button
                      type="button"
                      onClick={() => {
                        deleteEvent(event.id);
                        setConfirmDeleteEventId(null);
                      }}
                      className="px-2.5 py-1.5 rounded-xl bg-[#D61E26] hover:bg-[#B81920] text-white text-[11px] font-bold transition-colors cursor-pointer"
                    >
                      Confirm Delete
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteEventId(event.id)}
                      title="Delete Event Permanently"
                      className="p-2 rounded-xl bg-[#FDFCF4] hover:bg-[#FDE8E8] text-[#6B6E80] hover:text-[#D61E26] border border-[#1B1D2A]/14 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            </motion.div>
          );
        })}
        </div>
      )}

      {/* Create / Edit Modal */}
      <AdminModal
        isOpen={isModalOpen}
        onClose={closeEventModal}
        panelClassName="bg-[#FDFCF4] border border-[#1B1D2A]/14 rounded-[26px] max-w-2xl w-full p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto cursor-default"
      >
        <div className="flex items-center justify-between pb-3 border-b border-[#1B1D2A]/10">
          <h3 className="text-lg font-heading font-bold text-[#1B1D2A]">
            {isEditing ? 'Edit Event' : 'Create Event'}
          </h3>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setIsEventModalCollapsed(prev => !prev)}
              title={isEventModalCollapsed ? 'Expand modal' : 'Collapse modal'}
              className="text-[#4A4C5C] hover:text-[#1B1D2A] p-1.5 rounded-full hover:bg-[#F7F1E3] transition-colors cursor-pointer"
            >
              <ChevronDown
                className={`w-4 h-4 transition-transform duration-150 ${
                  isEventModalCollapsed ? '' : 'rotate-180'
                }`}
              />
            </button>
            <button
              type="button"
              onClick={closeEventModal}
              className="text-[#4A4C5C] hover:text-[#1B1D2A] p-1.5 rounded-full hover:bg-[#F7F1E3] transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <SmoothAccordion isOpen={!isEventModalCollapsed}>
          <form onSubmit={handleSubmit} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-[#4A4C5C] font-semibold mb-1">Event Title</label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={e => {
                      setIsTitleManuallyEdited(true);
                      setTitle(e.target.value);
                    }}
                    placeholder={`Social Shuffle #${nextAutoEventNumber}`}
                    className="w-full bg-white border border-[#1B1D2A]/16 rounded-xl px-3.5 py-2.5 text-[#1B1D2A] placeholder:text-[#8C8F9E] focus:outline-none focus:border-[#182A5C]"
                  />
                </div>
                <div>
                  <label className="block text-[#4A4C5C] font-semibold mb-1">Event #</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={number}
                    onChange={e => {
                      const nextVal = Number(e.target.value);
                      setIsNumberManuallyEdited(true);
                      setNumber(nextVal);
                      if (!isEditing && !isTitleManuallyEdited && Number.isFinite(nextVal) && nextVal > 0) {
                        setTitle(`Social Shuffle #${nextVal}`);
                      }
                    }}
                    className="w-full bg-white border border-[#1B1D2A]/16 rounded-xl px-3.5 py-2.5 text-[#1B1D2A] focus:outline-none focus:border-[#182A5C]"
                  />
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-[#F7F1E3]/70 border border-[#1B1D2A]/10 space-y-2.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <label className="text-[#4A4C5C] font-semibold">Date &amp; Time</label>
                  {date && (
                    <span className="text-[11px] font-semibold text-[#182A5C]">
                      {formatReadableDateLabel(date)} · {formattedEventTime}
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-[11px] text-[#6B6E80] font-medium mb-1">Event Date</label>
                    <input
                      type="date"
                      required
                      value={date}
                      onChange={e => setDate(e.target.value)}
                      className="w-full bg-white border border-[#1B1D2A]/16 rounded-xl px-3 py-2 text-[#1B1D2A] focus:outline-none focus:border-[#182A5C]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#6B6E80] font-medium mb-1">Start Time</label>
                    <input
                      type="time"
                      required
                      value={startTime}
                      onChange={e => setStartTime(e.target.value)}
                      className="w-full bg-white border border-[#1B1D2A]/16 rounded-xl px-3 py-2 text-[#1B1D2A] focus:outline-none focus:border-[#182A5C]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#6B6E80] font-medium mb-1">End Time</label>
                    <input
                      type="time"
                      required
                      value={endTime}
                      onChange={e => setEndTime(e.target.value)}
                      className="w-full bg-white border border-[#1B1D2A]/16 rounded-xl px-3 py-2 text-[#1B1D2A] focus:outline-none focus:border-[#182A5C]"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-[#4A4C5C] font-semibold mb-1">Category</label>
                <select
                  value={category}
                  onChange={e => setCategory(e.target.value as EventCategory)}
                  className="w-full bg-white border border-[#1B1D2A]/16 rounded-xl px-3.5 py-2.5 text-[#1B1D2A] focus:outline-none focus:border-[#182A5C]"
                >
                  <option value="Regular Meetup">Regular Meetup</option>
                  <option value="Tournament">Tournament</option>
                  <option value="Theme Night">Theme Night</option>
                  <option value="Secret Event">Secret Event</option>
                  <option value="Collaborative Event">Collaborative Event</option>
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[#4A4C5C] font-semibold mb-1">Venue Name</label>
                  <input
                    type="text"
                    required
                    value={venue}
                    onChange={e => setVenue(e.target.value)}
                    placeholder="FC Road Social, Teaology, etc."
                    className="w-full bg-white border border-[#1B1D2A]/16 rounded-xl px-3.5 py-2.5 text-[#1B1D2A] placeholder:text-[#8C8F9E] focus:outline-none focus:border-[#182A5C]"
                  />
                </div>
                <div>
                  <label className="block text-[#4A4C5C] font-semibold mb-1">Pune Locality</label>
                  <select
                    value={area}
                    onChange={e => {
                      const next = e.target.value;
                      setArea(next);
                      if (next !== OTHER_PUNE_LOCALITY) {
                        setCustomArea('');
                      }
                    }}
                    className="w-full bg-white border border-[#1B1D2A]/16 rounded-xl px-3.5 py-2.5 text-[#1B1D2A] focus:outline-none focus:border-[#182A5C]"
                  >
                    {PUNE_LOCALITIES.map(loc => (
                      <option key={loc} value={loc}>
                        {loc}
                      </option>
                    ))}
                    <option value={OTHER_PUNE_LOCALITY}>
                      Other area in Pune (Specify...)
                    </option>
                  </select>
                </div>

                {area === OTHER_PUNE_LOCALITY && (
                  <div className="sm:col-span-2 animate-in fade-in slide-in-from-top-1 duration-150">
                    <label className="block text-[#4A4C5C] font-semibold mb-1">
                      Enter Pune locality <span className="text-[#E85D1A]">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={80}
                      value={customArea}
                      onChange={e => setCustomArea(e.target.value)}
                      placeholder="e.g. Lohegaon, Wagholi, Sus, Warje, Ravet..."
                      className="w-full bg-white border border-[#E85D1A]/45 rounded-xl px-3.5 py-2.5 text-[#1B1D2A] placeholder:text-[#8C8F9E] focus:outline-none focus:border-[#182A5C]"
                    />
                  </div>
                )}
              </div>

              <div>
                <label className="block text-[#4A4C5C] font-semibold mb-1">Detailed Address</label>
                <input
                  type="text"
                  value={address}
                  onChange={e => setAddress(e.target.value)}
                  placeholder="Lane 5, Koregaon Park, Pune"
                  className="w-full bg-white border border-[#1B1D2A]/16 rounded-xl px-3.5 py-2.5 text-[#1B1D2A] placeholder:text-[#8C8F9E] focus:outline-none focus:border-[#182A5C]"
                />
              </div>

              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                  <label className="text-[#4A4C5C] font-semibold flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#226F53]" />
                    <span>Map Location (Google Maps Link)</span>
                  </label>
                  <span
                    className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${
                      isMapLocationManuallyEdited
                        ? 'bg-[#FDE4CF] text-[#B8430D] border-[#E85D1A]/25'
                        : 'bg-[#E6F4EE] text-[#1B5E44] border-[#226F53]/25'
                    }`}
                  >
                    {isMapLocationManuallyEdited ? 'Manual Google Maps Link' : 'Auto-populated (Area + Venue)'}
                  </span>
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    id="input-event-map-location"
                    type="url"
                    value={mapLocation}
                    onChange={e => {
                      setIsMapLocationManuallyEdited(true);
                      setMapLocation(e.target.value);
                    }}
                    placeholder="Auto-generated from Pune Area + Venue, or paste a Google Maps link..."
                    className="flex-1 bg-white border border-[#1B1D2A]/16 rounded-xl px-3.5 py-2.5 text-[#1B1D2A] placeholder:text-[#8C8F9E] focus:outline-none focus:border-[#182A5C]"
                  />
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={handleAutoPopulateMapLocation}
                      disabled={!venue.trim() && !effectiveArea.trim()}
                      title="Re-analyze Pune Area + Venue combined to generate Google Maps link"
                      className="px-3 py-2.5 rounded-xl bg-[#F7F1E3] hover:bg-[#EFE6D2] disabled:opacity-40 disabled:cursor-not-allowed border border-[#1B1D2A]/14 text-[#1B1D2A] font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5 text-[#226F53]" />
                      <span>Auto-Fill</span>
                    </button>
                    {isValidMapUrl(mapLocation) && (
                      <a
                        href={mapLocation.trim()}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Open Google Maps link in a new tab"
                        className="px-3 py-2.5 rounded-xl bg-[#E6F4EE] hover:bg-[#D5ECE1] border border-[#226F53]/25 text-[#1B5E44] font-semibold flex items-center gap-1.5 transition-colors"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Preview</span>
                      </a>
                    )}
                  </div>
                </div>
                <p className="text-[11px] text-[#6B6E80] mt-1">
                  Automatically combines Pune Area + Venue into a Google Maps link, or paste any custom Google Maps URL.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[#4A4C5C] font-semibold mb-1">Capacity (Seats)</label>
                  <input
                    type="number"
                    required
                    value={capacity}
                    onChange={e => setCapacity(Number(e.target.value))}
                    className="w-full bg-white border border-[#1B1D2A]/16 rounded-xl px-3.5 py-2.5 text-[#1B1D2A] focus:outline-none focus:border-[#182A5C]"
                  />
                </div>
                <div>
                  <label className="block text-[#4A4C5C] font-semibold mb-1">Ticket Price (₹)</label>
                  <input
                    type="number"
                    required
                    value={ticketPrice}
                    onChange={e => setTicketPrice(Number(e.target.value))}
                    className="w-full bg-white border border-[#1B1D2A]/16 rounded-xl px-3.5 py-2.5 text-[#1B1D2A] focus:outline-none focus:border-[#182A5C]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[#4A4C5C] font-semibold mb-1">Description</label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                  className="w-full bg-white border border-[#1B1D2A]/16 rounded-xl p-3 text-[#1B1D2A] focus:outline-none focus:border-[#182A5C]"
                />
              </div>

              {/* Planned Games */}
              <div>
                <label className="block text-[#4A4C5C] font-semibold mb-1.5">
                  Select Featured Games from Library ({selectedGames.length} selected)
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 max-h-36 overflow-y-auto p-2.5 rounded-xl bg-[#F7F1E3] border border-[#1B1D2A]/12">
                  {games.map(g => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => toggleGameSelection(g.id)}
                      className={`p-2 rounded-lg text-left text-[11px] truncate transition-colors cursor-pointer ${
                        selectedGames.includes(g.id)
                          ? 'bg-[#182A5C] text-[#FDFCF4] font-bold'
                          : 'bg-white text-[#4A4C5C] hover:text-[#1B1D2A] border border-[#1B1D2A]/10'
                      }`}
                    >
                      {g.name}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex gap-3 pt-3 border-t border-[#1B1D2A]/10">
                <button
                  type="button"
                  onClick={closeEventModal}
                  className="btn-tactile-cream flex-1 py-2.5 text-xs cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-tactile-orange flex-1 py-2.5 text-xs cursor-pointer"
                >
                  {isEditing ? 'Update Event' : 'Publish Meetup'}
                </button>
              </div>
            </form>
        </SmoothAccordion>
      </AdminModal>
      {/* Push Email Notification Modal */}
      {broadcastEvent && (
        <AdminEventNotificationModal
          event={broadcastEvent}
          registrations={registrations}
          isOpen={!!broadcastEvent}
          onClose={() => setBroadcastEvent(null)}
          onBroadcast={sendEventBroadcast}
        />
      )}

      {/* WhatsApp Community Broadcast Modal temporarily commented out */}
      {/*
      {whatsAppEvent && (
        <AdminWhatsAppBroadcastModal
          event={whatsAppEvent}
          registrations={registrations}
          isOpen={!!whatsAppEvent}
          onClose={() => setWhatsAppEvent(null)}
        />
      )}
      */}

      {/* Import Registrations Modal */}
      {importEvent && (
        <AdminImportRegistrationsModal
          event={importEvent}
          isOpen={!!importEvent}
          onClose={() => setImportEvent(null)}
        />
      )}

      {/* Assign Volunteers Modal (Upcoming & Completed Events) */}
      <AdminModal
        isOpen={Boolean(assignVolunteerEvent)}
        onClose={() => setAssignVolunteerEvent(null)}
        panelClassName="bg-[#FDFCF4] border border-[#1B1D2A]/14 rounded-[26px] max-w-lg w-full p-6 shadow-2xl space-y-4 max-h-[90vh] flex flex-col cursor-default"
      >
        {assignVolunteerEvent && (
          <>
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#1B1D2A]/10">
              <div>
                <div className="flex items-center gap-2">
                  <HeartHandshake className="w-5 h-5 text-[#226F53]" />
                  <h3 className="text-base font-heading font-bold text-[#1B1D2A]">
                    Assign Volunteers — #{assignVolunteerEvent.number}
                  </h3>
                </div>
                <p className="text-xs text-[#6B6E80] mt-1">
                  {assignVolunteerEvent.title} · {assignVolunteerEvent.date}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAssignVolunteerEvent(null)}
                className="text-[#4A4C5C] hover:text-[#1B1D2A] p-1.5 rounded-full hover:bg-[#F7F1E3] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2">
              <label
                htmlFor="select-assign-volunteer"
                className="block text-[11px] font-semibold text-[#4A4C5C]"
              >
                Add Volunteer from List
              </label>
              <div className="flex items-center gap-2">
                <select
                  id="select-assign-volunteer"
                  value={selectedVolunteerToAdd}
                  onChange={e => addDraftVolunteerFromDropdown(e.target.value)}
                  disabled={trackedVolunteers.length === 0}
                  className="flex-1 bg-white border border-[#1B1D2A]/16 rounded-xl px-3.5 py-2.5 text-xs text-[#1B1D2A] focus:outline-none focus:border-[#182A5C] disabled:opacity-50"
                >
                  <option value="">
                    {trackedVolunteers.length === 0
                      ? 'No volunteers in roster yet'
                      : trackedVolunteers.filter(v => !draftVolunteerIds.includes(v.id)).length === 0
                      ? 'All volunteers already added'
                      : '-- Select volunteer name to add --'}
                  </option>
                  {trackedVolunteers
                    .filter(vol => !draftVolunteerIds.includes(vol.id))
                    .map(vol => (
                      <option key={vol.id} value={vol.id}>
                        {vol.name} — {vol.category || 'Volunteer'} ({vol.area || 'Pune'})
                      </option>
                    ))}
                </select>
              </div>
            </div>

            <div className="text-[11px] text-[#6B6E80] flex items-center justify-between pt-1">
              <span>Assigned Volunteers List</span>
              <span className="font-bold text-[#226F53] tabular-nums">
                {draftVolunteerIds.length} Assigned
              </span>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-[#1B1D2A]/8 rounded-2xl bg-white border border-[#1B1D2A]/12 max-h-72">
              {draftVolunteerIds.length === 0 ? (
                <div className="p-6 text-center text-xs text-[#6B6E80]">
                  No volunteers assigned to this event yet. Choose a name from the dropdown above to add.
                </div>
              ) : (
                <AnimatePresence initial={false}>
                  {draftVolunteerIds.map(vid => {
                    const vol = trackedVolunteers.find(v => v.id === vid);
                    return (
                      <motion.div
                        key={vid}
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: 14 }}
                        transition={SPRING_POP}
                        className="px-3.5 py-2.5 flex items-center justify-between gap-3 hover:bg-[#F7F1E3]/60 transition-colors"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-heading font-bold text-[#1B1D2A] truncate">
                            {vol ? vol.name : vid}
                          </div>
                          {vol && (
                            <div className="text-[11px] text-[#6B6E80] truncate">
                              {vol.category || 'Volunteer'} · {vol.area || 'Pune'}
                            </div>
                          )}
                        </div>

                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.92 }}
                          onClick={() => removeDraftVolunteer(vid)}
                          className="px-2.5 py-1 rounded-full bg-[#FDE8E8] hover:bg-[#FAD2D2] border border-[#D61E26]/25 text-[#9B1C1C] text-xs font-bold flex items-center gap-1 shrink-0 transition-colors whitespace-nowrap cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                          <span>Remove</span>
                        </motion.button>
                      </motion.div>
                    );
                  })}
                </AnimatePresence>
              )}
            </div>

            <div className="flex gap-3 pt-3 border-t border-[#1B1D2A]/10">
              <button
                type="button"
                onClick={() => setAssignVolunteerEvent(null)}
                className="btn-tactile-cream flex-1 py-2.5 text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                id="btn-save-assigned-volunteers"
                type="button"
                onClick={handleSaveAssignedVolunteers}
                className="btn-tactile-orange flex-1 py-2.5 text-xs cursor-pointer"
              >
                Save Volunteers ({draftVolunteerIds.length})
              </button>
            </div>
          </>
        )}
      </AdminModal>
    </div>
  );
};
