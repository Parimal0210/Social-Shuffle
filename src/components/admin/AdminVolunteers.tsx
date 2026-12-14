import React, { useMemo, useState } from 'react';
import {
  Phone,
  Mail,
  Trash2,
  Edit3,
  Send,
  Calendar,
  AlertCircle,
  Search,
  CheckCircle2,
  X,
  UserPlus,
  Users,
  Loader2,
  Award
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { VolunteerCategory, VolunteerEmailResult, VolunteerRecord } from '../../types';
import { useEscapeKey } from '../../hooks/useEscapeKey';
import { motion } from 'motion/react';
import {
  EASE_SETTLE,
  SPRING_PLAYFUL,
  SPRING_POP,
  AnimatedNumber,
  AdminModal,
  DirectionalTabPanel,
  PopBanner,
  SmoothAccordion,
  StaggerContainer,
  StaggerItem
} from '../common/MotionPrimitives';

import {
  OTHER_PUNE_LOCALITY,
  PUNE_LOCALITIES,
  resolvePuneLocality,
  splitPuneLocality
} from '../../constants/puneLocalities';

const DEFAULT_CATEGORIES: VolunteerCategory[] = [
  'Game Master',
  'Content Shooting',
  'Management',
  'Welcome Desk',
  'Logistics & Setup'
];

interface EnrichedVolunteer {
  record: VolunteerRecord;
  linkedCount: number;
  manualCount: number;
  totalEvents: number;
  earnedFree: number;
  usedFree: number;
  remainingFree: number;
  lastEventTitle?: string;
  lastEventDate?: string;
  isInactiveOver2Months: boolean;
}

export const AdminVolunteers: React.FC = () => {
  const {
    volunteersList,
    updateVolunteerStatus,
    trackedVolunteers,
    addTrackedVolunteer,
    updateTrackedVolunteer,
    adjustVolunteerFreeEventsUsed,
    removeTrackedVolunteer,
    emailAllVolunteers,
    events,
    participants
  } = useApp();

  // Sub-tab: Volunteer Tracking (default) vs Volunteer Applications
  const [activeSubTab, setActiveSubTab] = useState<'tracking' | 'applications'>('tracking');

  // Tracking filters
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);

  // Applications filter & feedback
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [acceptFeedback, setAcceptFeedback] = useState<string | null>(null);

  // Add / Edit Volunteer modal
  const [isVolunteerModalOpen, setIsVolunteerModalOpen] = useState(false);
  const [editingVolunteer, setEditingVolunteer] = useState<VolunteerRecord | null>(null);
  const [selectedParticipantFillId, setSelectedParticipantFillId] = useState('');
  const [formName, setFormName] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formArea, setFormArea] = useState('Koregaon Park');
  const [formCustomArea, setFormCustomArea] = useState('');
  const [formJoinedDate, setFormJoinedDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [formCategorySelect, setFormCategorySelect] = useState<string>('Game Master');
  const [formCustomCategory, setFormCustomCategory] = useState('');
  const [formInitialEvents, setFormInitialEvents] = useState(0);
  const [formNotes, setFormNotes] = useState('');
  const [formError, setFormError] = useState('');

  // Email All Volunteers modal
  const [isEmailModalOpen, setIsEmailModalOpen] = useState(false);
  const [emailMode, setEmailMode] = useState<'meetup_invite' | 'event_call'>('meetup_invite');
  const [meetupPlace, setMeetupPlace] = useState('');
  const [meetupDateTime, setMeetupDateTime] = useState('');
  const [selectedCallEventId, setSelectedCallEventId] = useState('');
  const [emailCustomMessage, setEmailCustomMessage] = useState('');
  const [isSendingEmail, setIsSendingEmail] = useState(false);
  const [emailResult, setEmailResult] = useState<VolunteerEmailResult | null>(null);
  const [emailError, setEmailError] = useState('');

  useEscapeKey(isVolunteerModalOpen, () => setIsVolunteerModalOpen(false));
  useEscapeKey(isEmailModalOpen, () => setIsEmailModalOpen(false));

  // Cutoff date = today minus 2 months (YYYY-MM-DD)
  const twoMonthsCutoff = useMemo(() => {
    const d = new Date();
    d.setMonth(d.getMonth() - 2);
    return d.toISOString().slice(0, 10);
  }, []);

  const eventsById = useMemo(() => {
    const map = new Map(events.map(e => [e.id, e]));
    return map;
  }, [events]);

  const upcomingEvents = useMemo(
    () =>
      events
        .filter(e => e.status === 'upcoming' || e.status === 'active')
        .sort((a, b) => (a.date || '').localeCompare(b.date || '')),
    [events]
  );

  const enrichedVolunteers: EnrichedVolunteer[] = useMemo(() => {
    return trackedVolunteers.map(vol => {
      const linkedIds = Array.isArray(vol.volunteeredEventIds) ? vol.volunteeredEventIds : [];
      const linkedCount = linkedIds.length;
      const manualCount = vol.manualEventsCount || 0;
      const totalEvents = Math.max(0, linkedCount + manualCount);
      const earnedFree = totalEvents; // 1:1 free event quota
      const usedFree = Math.max(0, vol.freeEventsUsed || 0);
      const remainingFree = Math.max(0, earnedFree - usedFree);

      // Determine latest volunteered event (prefer synced linked event if newer)
      let lastTitle = vol.lastVolunteeredEventTitle;
      let lastDate = vol.lastVolunteeredDate;
      linkedIds.forEach(eid => {
        const ev = eventsById.get(eid);
        if (ev && (!lastDate || (ev.date || '') >= lastDate)) {
          lastDate = ev.date;
          lastTitle = ev.title;
        }
      });

      const isInactiveOver2Months = Boolean(
        (lastDate && lastDate < twoMonthsCutoff) ||
          (!lastDate && vol.joinedDate && vol.joinedDate < twoMonthsCutoff)
      );

      return {
        record: vol,
        linkedCount,
        manualCount,
        totalEvents,
        earnedFree,
        usedFree,
        remainingFree,
        lastEventTitle: lastTitle,
        lastEventDate: lastDate,
        isInactiveOver2Months
      };
    });
  }, [trackedVolunteers, eventsById, twoMonthsCutoff]);

  const allCategories = useMemo(() => {
    const set = new Set<string>(DEFAULT_CATEGORIES);
    trackedVolunteers.forEach(v => {
      if (v.category && v.category.trim()) set.add(v.category.trim());
    });
    return ['All', ...Array.from(set)];
  }, [trackedVolunteers]);

  const filteredTracked = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return enrichedVolunteers.filter(item => {
      const v = item.record;
      const matchesSearch =
        !q ||
        v.name.toLowerCase().includes(q) ||
        v.email.toLowerCase().includes(q) ||
        v.phone.toLowerCase().includes(q) ||
        v.area.toLowerCase().includes(q) ||
        v.category.toLowerCase().includes(q) ||
        (v.notes || '').toLowerCase().includes(q);
      const matchesCat = categoryFilter === 'All' || v.category === categoryFilter;
      return matchesSearch && matchesCat;
    });
  }, [enrichedVolunteers, searchQuery, categoryFilter]);

  const activeSectionVolunteers = useMemo(
    () => filteredTracked.filter(item => !item.isInactiveOver2Months),
    [filteredTracked]
  );

  const inactiveSectionVolunteers = useMemo(
    () => filteredTracked.filter(item => item.isInactiveOver2Months),
    [filteredTracked]
  );

  const pendingApplicationsCount = useMemo(
    () => volunteersList.filter(v => v.status === 'New' || v.status === 'Under Review').length,
    [volunteersList]
  );

  const filteredApplications = volunteersList.filter(v =>
    filterStatus === 'all' ? true : v.status === filterStatus
  );

  const emailableVolunteersCount = useMemo(
    () =>
      trackedVolunteers.filter(
        v => v.status !== 'inactive' && v.email && v.email.includes('@')
      ).length,
    [trackedVolunteers]
  );

  // Handlers for Add/Edit modal
  const openAddVolunteerModal = () => {
    setEditingVolunteer(null);
    setSelectedParticipantFillId('');
    setFormName('');
    setFormEmail('');
    setFormPhone('');
    setFormArea('Koregaon Park');
    setFormCustomArea('');
    setFormJoinedDate(new Date().toISOString().slice(0, 10));
    setFormCategorySelect('Game Master');
    setFormCustomCategory('');
    setFormInitialEvents(0);
    setFormNotes('');
    setFormError('');
    setIsVolunteerModalOpen(true);
  };

  const openEditVolunteerModal = (vol: VolunteerRecord) => {
    setEditingVolunteer(vol);
    setSelectedParticipantFillId('');
    setFormName(vol.name);
    setFormEmail(vol.email);
    setFormPhone(vol.phone);
    const split = splitPuneLocality(vol.area, 'Koregaon Park');
    setFormArea(split.selectedArea);
    setFormCustomArea(split.customArea);
    setFormJoinedDate(vol.joinedDate || new Date().toISOString().slice(0, 10));
    if (DEFAULT_CATEGORIES.includes(vol.category)) {
      setFormCategorySelect(vol.category);
      setFormCustomCategory('');
    } else {
      setFormCategorySelect('__custom__');
      setFormCustomCategory(vol.category || '');
    }
    setFormInitialEvents(0);
    setFormNotes(vol.notes || '');
    setFormError('');
    setIsVolunteerModalOpen(true);
  };

  const handleQuickFillParticipant = (participantId: string) => {
    setSelectedParticipantFillId(participantId);
    const p = participants.find(item => item.id === participantId);
    if (p) {
      setFormName(p.name);
      setFormEmail(p.email || '');
      setFormPhone(p.phone || '');
      const split = splitPuneLocality(p.area, 'Koregaon Park');
      setFormArea(split.selectedArea);
      setFormCustomArea(split.customArea);
    }
  };

  const handleSaveVolunteer = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = formName.trim();
    if (!trimmedName) {
      setFormError('Volunteer name is required.');
      return;
    }
    const resolvedArea = resolvePuneLocality(formArea, formCustomArea, 'Pune');
    if (formArea === OTHER_PUNE_LOCALITY && !resolvedArea) {
      setFormError('Please enter the volunteer’s Pune locality.');
      return;
    }
    const resolvedCategory =
      formCategorySelect === '__custom__'
        ? formCustomCategory.trim() || 'Other'
        : formCategorySelect;

    if (editingVolunteer) {
      updateTrackedVolunteer(editingVolunteer.id, {
        name: trimmedName,
        email: formEmail.trim().toLowerCase(),
        phone: formPhone.trim(),
        area: resolvedArea || 'Pune',
        joinedDate: formJoinedDate,
        category: resolvedCategory,
        notes: formNotes.trim()
      });
    } else {
      addTrackedVolunteer({
        name: trimmedName,
        email: formEmail.trim().toLowerCase(),
        phone: formPhone.trim(),
        area: resolvedArea || 'Pune',
        joinedDate: formJoinedDate,
        category: resolvedCategory,
        notes: formNotes.trim(),
        initialEventsCount: Math.max(0, Number(formInitialEvents) || 0)
      });
    }
    setIsVolunteerModalOpen(false);
  };

  // Email modal handlers
  const openEmailModal = (initialMode: 'meetup_invite' | 'event_call' = 'meetup_invite') => {
    setEmailMode(initialMode);
    setEmailResult(null);
    setEmailError('');
    if (!selectedCallEventId && upcomingEvents.length > 0) {
      setSelectedCallEventId(upcomingEvents[0].id);
    }
    setIsEmailModalOpen(true);
  };

  const handleSendAllVolunteerEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setEmailError('');
    setEmailResult(null);

    if (emailMode === 'meetup_invite') {
      if (!meetupPlace.trim() || !meetupDateTime.trim()) {
        setEmailError('Please enter both Place and Date & Time for the volunteers meetup.');
        return;
      }
    } else {
      if (!selectedCallEventId) {
        setEmailError('Please select an upcoming event to invite volunteers for.');
        return;
      }
    }

    setIsSendingEmail(true);
    try {
      const result = await emailAllVolunteers({
        mode: emailMode,
        place: emailMode === 'meetup_invite' ? meetupPlace.trim() : undefined,
        dateTime: emailMode === 'meetup_invite' ? meetupDateTime.trim() : undefined,
        eventId: emailMode === 'event_call' ? selectedCallEventId : undefined,
        customMessage: emailCustomMessage.trim() || undefined
      });
      setEmailResult(result);
      if (!result.success) {
        setEmailError(result.message || 'Unable to send email to volunteers.');
      }
    } catch (err: any) {
      setEmailError(err?.message || 'Failed to dispatch volunteer emails.');
    } finally {
      setIsSendingEmail(false);
    }
  };

  const renderVolunteersTable = (items: EnrichedVolunteer[], isInactiveSection: boolean) => {
    return (
      <div
        className={`rounded-[22px] bg-white border overflow-hidden shadow-xs ${
          isInactiveSection ? 'border-[#F4B63F]/60' : 'border-[#1B1D2A]/11'
        }`}
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[860px]">
            <thead>
              <tr className="bg-[#F7F1E3] border-b border-[#1B1D2A]/10 text-[11px] font-heading font-bold text-[#4A4C5C]">
                <th className="py-3.5 px-4">Volunteer &amp; Role</th>
                <th className="py-3.5 px-4">Last Volunteered Event</th>
                <th className="py-3.5 px-4 text-right">Events Volunteered</th>
                <th className="py-3.5 px-4 text-right">Free Quota</th>
                <th className="py-3.5 px-4">Notes</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1B1D2A]/8 text-xs">
              {items.map((item, idx) => {
                const vol = item.record;
                const isConfirmingRemove = confirmRemoveId === vol.id;

                return (
                  <motion.tr
                    key={vol.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: 0.22,
                      delay: Math.min(idx * 0.025, 0.18),
                      ease: EASE_SETTLE
                    }}
                    className="row-tactile align-middle"
                  >
                    {/* Volunteer, Category, Area, Joined Date, Status */}
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2">
                        <span className="font-heading font-bold text-[#1B1D2A] text-sm whitespace-nowrap">
                          {vol.name}
                        </span>
                        <span
                          className={`text-[10px] font-bold whitespace-nowrap ${
                            isInactiveSection ? 'text-[#945D06]' : 'text-[#226F53]'
                          }`}
                        >
                          {isInactiveSection ? '· >2m Inactive' : '· Active'}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#6B6E80] mt-0.5 tabular-nums whitespace-nowrap">
                        <span className="text-[#1B1D2A] font-semibold">
                          {vol.category || 'Volunteer'}
                        </span>
                        <span aria-hidden="true"> · </span>
                        <span>{vol.area || 'Pune'}</span>
                        <span aria-hidden="true"> · </span>
                        <span>Joined {vol.joinedDate || 'N/A'}</span>
                      </div>
                    </td>

                    {/* Last Volunteered Event */}
                    <td className="py-3.5 px-4 max-w-[240px]">
                      <div
                        className={`font-semibold truncate ${
                          item.lastEventTitle ? 'text-[#1B1D2A]' : 'text-[#8C8F9E] italic font-normal'
                        }`}
                        title={item.lastEventTitle || 'No event logged yet'}
                      >
                        {item.lastEventTitle || 'No event logged yet'}
                      </div>
                      <div
                        className={`text-[11px] font-mono tabular-nums mt-0.5 ${
                          isInactiveSection ? 'text-[#945D06]' : 'text-[#4A4C5C]'
                        }`}
                      >
                        {item.lastEventDate || '—'}
                      </div>
                    </td>

                    {/* Events Volunteered (read-only; updated from Events section) */}
                    <td className="py-3.5 px-4 text-right">
                      <span className="font-heading font-bold text-sm text-[#E85D1A] tabular-nums block leading-tight">
                        {item.totalEvents}
                      </span>
                    </td>

                    {/* Free Event Quota with - Used / + Use controls */}
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center justify-end gap-2">
                        <div className="text-right tabular-nums">
                          <div className="font-heading font-bold text-sm text-[#226F53] leading-tight whitespace-nowrap">
                            {item.remainingFree}
                            <span className="text-[11px] font-normal text-[#6B6E80]"> / {item.earnedFree}</span>
                          </div>
                          <span className="text-[10px] text-[#6B6E80] whitespace-nowrap">
                            Used: <strong className="text-[#945D06]">{item.usedFree}</strong>
                          </span>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.92 }}
                            onClick={() => adjustVolunteerFreeEventsUsed(vol.id, -1)}
                            disabled={item.usedFree <= 0}
                            title="Undo 1 redeemed free event"
                            className="px-2 h-7 rounded-lg bg-[#FDFCF4] hover:bg-[#F7F1E3] disabled:opacity-40 border border-[#1B1D2A]/14 text-[10px] font-bold text-[#4A4C5C] whitespace-nowrap transition-colors cursor-pointer"
                          >
                            - Used
                          </motion.button>
                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.92 }}
                            onClick={() => adjustVolunteerFreeEventsUsed(vol.id, 1)}
                            disabled={item.remainingFree <= 0}
                            title="Redeem 1 free event from quota"
                            className="px-2 h-7 rounded-lg bg-[#E6F4EE] hover:bg-[#D5ECE1] disabled:opacity-40 border border-[#226F53]/30 text-[10px] font-bold text-[#1B5E44] whitespace-nowrap transition-colors cursor-pointer"
                          >
                            + Use
                          </motion.button>
                        </div>
                      </div>
                    </td>

                    {/* Notes */}
                    <td className="py-3.5 px-4 max-w-[210px]">
                      {vol.notes ? (
                        <p
                          className="text-[11px] text-[#4A4C5C] line-clamp-2 leading-snug"
                          title={vol.notes}
                        >
                          {vol.notes}
                        </p>
                      ) : (
                        <span className="text-[11px] text-[#8C8F9E]">—</span>
                      )}
                    </td>

                    {/* Actions */}
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <motion.button
                          type="button"
                          whileHover={{ y: -1, scale: 1.03 }}
                          whileTap={{ scale: 0.94 }}
                          transition={SPRING_PLAYFUL}
                          onClick={() => openEditVolunteerModal(vol)}
                          title="Edit volunteer details"
                          className="px-2.5 h-7 rounded-lg bg-[#FDFCF4] hover:bg-[#F7F1E3] border border-[#1B1D2A]/14 text-[11px] font-semibold text-[#1B1D2A] inline-flex items-center gap-1 transition-colors whitespace-nowrap cursor-pointer"
                        >
                          <Edit3 className="w-3 h-3 text-[#226F53]" />
                          <span>Edit</span>
                        </motion.button>

                        {isConfirmingRemove ? (
                          <>
                            <motion.button
                              type="button"
                              whileTap={{ scale: 0.94 }}
                              onClick={() => setConfirmRemoveId(null)}
                              className="px-2 h-7 rounded-lg bg-[#F7F1E3] border border-[#1B1D2A]/14 text-[11px] text-[#4A4C5C] hover:text-[#1B1D2A] whitespace-nowrap cursor-pointer"
                            >
                              Cancel
                            </motion.button>
                            <motion.button
                              type="button"
                              initial={{ scale: 0.9, opacity: 0.8 }}
                              animate={{ scale: 1, opacity: 1 }}
                              whileTap={{ scale: 0.94 }}
                              transition={SPRING_POP}
                              onClick={() => {
                                removeTrackedVolunteer(vol.id);
                                setConfirmRemoveId(null);
                              }}
                              className="px-2.5 h-7 rounded-lg bg-[#D61E26] hover:bg-[#B81920] text-white text-[11px] font-bold whitespace-nowrap cursor-pointer"
                            >
                              Confirm
                            </motion.button>
                          </>
                        ) : (
                          <motion.button
                            type="button"
                            whileHover={{ y: -1, scale: 1.03 }}
                            whileTap={{ scale: 0.94 }}
                            transition={SPRING_PLAYFUL}
                            onClick={() => setConfirmRemoveId(vol.id)}
                            title="Remove volunteer from list"
                            className="px-2.5 h-7 rounded-lg bg-[#FDFCF4] hover:bg-[#FDE8E8] border border-[#1B1D2A]/14 hover:border-[#D61E26]/30 text-[11px] font-semibold text-[#6B6E80] hover:text-[#D61E26] inline-flex items-center gap-1 transition-colors whitespace-nowrap cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>Remove</span>
                          </motion.button>
                        )}
                      </div>
                    </td>
                  </motion.tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-4 border-b border-[#1B1D2A]/10">
        <div>
          <h2 className="text-xl font-heading font-bold text-[#1B1D2A] tracking-tight">
            Volunteers
          </h2>
          <p className="text-xs text-[#6B6E80] mt-1">
            Track volunteer activity, free event quotas, meetup invites, and applications
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <motion.button
            id="btn-email-all-volunteers"
            type="button"
            whileHover={{ y: -2, scale: 1.02 }}
            whileTap={{ scale: 0.96 }}
            transition={SPRING_PLAYFUL}
            onClick={() => openEmailModal('meetup_invite')}
            className="btn-tactile-cream px-3.5 py-2 text-xs flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Send className="w-3.5 h-3.5 text-[#226F53]" />
            <span>Email All Volunteers</span>
          </motion.button>
          <motion.button
            id="btn-add-volunteer"
            type="button"
            whileHover={{ y: -2, scale: 1.02 }}
            whileTap={{ scale: 0.96 }}
            transition={SPRING_PLAYFUL}
            onClick={openAddVolunteerModal}
            className="btn-tactile-orange px-4 py-2 text-xs flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            <span>Add Volunteer</span>
          </motion.button>
        </div>
      </div>

      {/* Sub-Tabs */}
      <div className="inline-flex flex-wrap items-center gap-1.5 p-1 rounded-full bg-[#F7F1E3] border border-[#1B1D2A]/12">
        <motion.button
          id="subtab-volunteer-tracking"
          type="button"
          whileTap={{ scale: 0.95 }}
          onClick={() => setActiveSubTab('tracking')}
          className={`relative px-4 py-1.5 rounded-full text-xs font-heading font-bold flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer ${
            activeSubTab === 'tracking'
              ? 'text-[#FDFCF4]'
              : 'text-[#4A4C5C] hover:text-[#1B1D2A]'
          }`}
        >
          {activeSubTab === 'tracking' && (
            <motion.span
              layoutId="admin-volunteers-subtab-pill"
              transition={SPRING_PLAYFUL}
              className="absolute inset-0 rounded-full bg-[#182A5C] shadow-[0_2px_0_#0C1740]"
              aria-hidden="true"
            />
          )}
          <Award className="w-3.5 h-3.5 relative z-10" />
          <span className="relative z-10">Volunteer Tracking</span>
        </motion.button>

        <motion.button
          id="subtab-volunteer-applications"
          type="button"
          whileTap={{ scale: 0.95 }}
          onClick={() => setActiveSubTab('applications')}
          className={`relative px-4 py-1.5 rounded-full text-xs font-heading font-bold flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer ${
            activeSubTab === 'applications'
              ? 'text-[#FDFCF4]'
              : 'text-[#4A4C5C] hover:text-[#1B1D2A]'
          }`}
        >
          {activeSubTab === 'applications' && (
            <motion.span
              layoutId="admin-volunteers-subtab-pill"
              transition={SPRING_PLAYFUL}
              className="absolute inset-0 rounded-full bg-[#182A5C] shadow-[0_2px_0_#0C1740]"
              aria-hidden="true"
            />
          )}
          <Users className="w-3.5 h-3.5 relative z-10" />
          <span className="relative z-10">Volunteer Applications</span>
          {pendingApplicationsCount > 0 && (
            <span className="relative z-10 px-1.5 py-0.5 rounded-full text-[10px] tabular-nums bg-[#D61E26] text-white tab-badge-pop">
              {pendingApplicationsCount}
            </span>
          )}
        </motion.button>
      </div>

      <DirectionalTabPanel
        tabKey={activeSubTab}
        direction={activeSubTab === 'tracking' ? -1 : 1}
        axis="x"
      >
      {/* SUBTAB 1: VOLUNTEER TRACKING DASHBOARD */}
      {activeSubTab === 'tracking' && (
        <div className="space-y-6">
          {/* Search & Category Filter */}
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 absolute left-3.5 top-2.5 text-[#6B6E80]" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Search volunteers by name, email, phone, category, area, or notes..."
                className="w-full bg-white border border-[#1B1D2A]/16 rounded-xl pl-10 pr-3.5 py-2 text-xs text-[#1B1D2A] placeholder:text-[#8C8F9E] focus:outline-none focus:border-[#182A5C]"
              />
            </div>

            <select
              value={categoryFilter}
              onChange={e => setCategoryFilter(e.target.value)}
              className="bg-white border border-[#1B1D2A]/16 rounded-xl px-3.5 py-2 text-xs text-[#1B1D2A] font-medium focus:outline-none focus:border-[#182A5C]"
            >
              {allCategories.map(cat => (
                <option key={cat} value={cat}>
                  {cat === 'All' ? 'All Categories' : cat}
                </option>
              ))}
            </select>
          </div>

          {/* Volunteers List */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-heading font-bold text-[#1B1D2A] flex items-center gap-2 tabular-nums">
                <CheckCircle2 className="w-4 h-4 text-[#226F53]" />
                <span>Volunteers (<AnimatedNumber value={activeSectionVolunteers.length} />)</span>
              </h3>
            </div>

            {activeSectionVolunteers.length === 0 ? (
              <div className="card-cushion p-6 text-center space-y-3">
                <p className="text-xs text-[#6B6E80]">
                  No active volunteers match your filter.
                </p>
                <motion.button
                  type="button"
                  whileHover={{ y: -2, scale: 1.02 }}
                  whileTap={{ scale: 0.96 }}
                  transition={SPRING_PLAYFUL}
                  onClick={openAddVolunteerModal}
                  className="btn-tactile-orange px-4 py-2 text-xs inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Add Volunteer</span>
                </motion.button>
              </div>
            ) : (
              renderVolunteersTable(activeSectionVolunteers, false)
            )}
          </div>

          {/* Inactive (> 2 Months) Section */}
          {inactiveSectionVolunteers.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.24, ease: EASE_SETTLE }}
              className="space-y-3 pt-2"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-4 rounded-2xl bg-[#FEF4D6] border border-[#F4B63F]/55">
                <div className="flex items-center gap-2.5">
                  <AlertCircle className="w-4 h-4 text-[#945D06] shrink-0" />
                  <div>
                    <h3 className="text-sm font-heading font-bold text-[#6E4400] tabular-nums">
                      Needs Re-engagement — Last Volunteered &gt; 2 Months Ago (<AnimatedNumber value={inactiveSectionVolunteers.length} />)
                    </h3>
                    <p className="text-[11px] text-[#8A5600]">
                      Volunteers whose last event (or join date with no logged events) is before {twoMonthsCutoff}
                    </p>
                  </div>
                </div>
                <motion.button
                  type="button"
                  whileHover={{ y: -1, scale: 1.03 }}
                  whileTap={{ scale: 0.95 }}
                  transition={SPRING_PLAYFUL}
                  onClick={() => openEmailModal('event_call')}
                  className="self-start sm:self-center px-3.5 py-2 rounded-full bg-white hover:bg-[#FDFCF4] border border-[#945D06]/30 text-[#6E4400] text-xs font-bold whitespace-nowrap transition-colors cursor-pointer"
                >
                  Invite to Upcoming Event
                </motion.button>
              </div>

              {renderVolunteersTable(inactiveSectionVolunteers, true)}
            </motion.div>
          )}
        </div>
      )}

      {/* SUBTAB 2: VOLUNTEER APPLICATIONS */}
      {activeSubTab === 'applications' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <p className="text-xs text-[#6B6E80]">
              Accepting an application automatically adds the member to Volunteer Tracking.
            </p>

            <div className="flex gap-1 flex-wrap p-1 rounded-full bg-[#F7F1E3] border border-[#1B1D2A]/12">
              {['all', 'New', 'Under Review', 'Accepted', 'On Hold', 'Rejected'].map(st => {
                const isActive = filterStatus === st;
                return (
                  <motion.button
                    key={st}
                    whileTap={{ scale: 0.94 }}
                    onClick={() => setFilterStatus(st)}
                    className={`relative px-3 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                      isActive
                        ? 'text-[#FDFCF4]'
                        : 'text-[#4A4C5C] hover:text-[#1B1D2A]'
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="admin-volunteers-app-filter-pill"
                        transition={SPRING_PLAYFUL}
                        className="absolute inset-0 rounded-full bg-[#182A5C] shadow-[0_2px_0_#0C1740]"
                        aria-hidden="true"
                      />
                    )}
                    <span className="relative z-10">{st === 'all' ? 'All' : st}</span>
                  </motion.button>
                );
              })}
            </div>
          </div>

          <PopBanner show={Boolean(acceptFeedback)}>
            <div className="p-3.5 rounded-2xl bg-[#E6F4EE] border border-[#226F53]/30 text-xs text-[#1B5E44] flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-semibold">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-[#226F53]" />
                <span>{acceptFeedback} added to Volunteer Tracking list.</span>
              </div>
              <motion.button
                type="button"
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.95 }}
                transition={SPRING_PLAYFUL}
                onClick={() => {
                  setAcceptFeedback(null);
                  setActiveSubTab('tracking');
                }}
                className="btn-tactile-green px-3.5 py-1.5 text-xs whitespace-nowrap cursor-pointer"
              >
                View Volunteer List
              </motion.button>
            </div>
          </PopBanner>

          <StaggerContainer key={filterStatus} className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {filteredApplications.length === 0 ? (
              <div className="card-cushion lg:col-span-2 p-8 text-center text-xs text-[#6B6E80]">
                No volunteer applications match this filter.
              </div>
            ) : (
              filteredApplications.map(vol => (
                <StaggerItem key={vol.id}>
                  <motion.div
                    whileHover={{ y: -3, scale: 1.008 }}
                    transition={SPRING_PLAYFUL}
                    className="card-cushion card-interactive p-5 space-y-4 flex flex-col justify-between h-full"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h4 className="text-base font-heading font-bold text-[#1B1D2A]">{vol.name}</h4>
                          <span className="text-xs text-[#E85D1A] font-semibold">{vol.area}, Pune</span>
                        </div>

                        <motion.span
                          key={vol.status}
                          initial={{ scale: 0.85, opacity: 0.7 }}
                          animate={{ scale: 1, opacity: 1 }}
                          transition={SPRING_POP}
                          className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                            vol.status === 'Accepted'
                              ? 'bg-[#E6F4EE] text-[#1B5E44] border border-[#226F53]/25'
                              : vol.status === 'Under Review'
                              ? 'bg-[#FEF4D6] text-[#8A5600] border border-[#F4B63F]/45'
                              : vol.status === 'New'
                              ? 'bg-[#FDE4CF] text-[#B8430D] border border-[#E85D1A]/25'
                              : 'bg-[#F7F1E3] border border-[#1B1D2A]/12 text-[#4A4C5C]'
                          }`}
                        >
                          {vol.status}
                        </motion.span>
                      </div>

                      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#4A4C5C] tabular-nums">
                        <span className="flex items-center gap-1.5">
                          <Phone className="w-3.5 h-3.5 text-[#226F53]" />
                          {vol.phone}
                        </span>
                        <span className="flex items-center gap-1.5">
                          <Mail className="w-3.5 h-3.5 text-[#E85D1A]" />
                          {vol.email}
                        </span>
                      </div>

                      <div className="text-xs space-y-1">
                        <span className="text-[#6B6E80] font-semibold block">Motivation:</span>
                        <p className="text-[#1B1D2A] leading-relaxed">
                          &ldquo;{vol.reason}&rdquo;
                        </p>
                      </div>

                      <div className="text-xs space-y-1">
                        <span className="text-[#6B6E80] font-semibold block">Strengths &amp; Experience:</span>
                        <p className="text-[#4A4C5C]">
                          {vol.skills} · {vol.experience}
                        </p>
                      </div>

                      {vol.preferredResponsibilities.length > 0 && (
                        <div className="text-xs">
                          <span className="font-semibold text-[#6B6E80]">Preferred: </span>
                          <span className="text-[#182A5C] font-semibold">
                            {vol.preferredResponsibilities.join(', ')}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="pt-3 border-t border-[#1B1D2A]/10 flex items-center justify-between gap-2">
                      <span className="text-[11px] font-mono text-[#6B6E80] tabular-nums">
                        Applied {vol.submittedAt}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <motion.button
                          whileTap={{ scale: 0.93 }}
                          onClick={() => updateVolunteerStatus(vol.id, 'Under Review')}
                          className="px-2.5 py-1 rounded-xl bg-[#FDFCF4] hover:bg-[#F7F1E3] text-[#4A4C5C] hover:text-[#1B1D2A] text-xs font-semibold border border-[#1B1D2A]/14 transition-colors cursor-pointer"
                        >
                          Review
                        </motion.button>
                        <motion.button
                          whileHover={{ scale: 1.03 }}
                          whileTap={{ scale: 0.93 }}
                          transition={SPRING_PLAYFUL}
                          onClick={() => {
                            updateVolunteerStatus(vol.id, 'Accepted');
                            setAcceptFeedback(vol.name);
                          }}
                          className="px-2.5 py-1 rounded-xl bg-[#E6F4EE] text-[#1B5E44] hover:bg-[#D5ECE1] text-xs font-bold border border-[#226F53]/30 transition-colors whitespace-nowrap cursor-pointer"
                        >
                          {vol.status === 'Accepted' ? 'Accepted ✓' : 'Accept'}
                        </motion.button>
                        <motion.button
                          whileTap={{ scale: 0.93 }}
                          onClick={() => updateVolunteerStatus(vol.id, 'On Hold')}
                          className="px-2.5 py-1 rounded-xl bg-[#FDFCF4] hover:bg-[#F7F1E3] text-[#6B6E80] text-xs font-semibold border border-[#1B1D2A]/14 transition-colors cursor-pointer"
                        >
                          Hold
                        </motion.button>
                      </div>
                    </div>
                  </motion.div>
                </StaggerItem>
              ))
            )}
          </StaggerContainer>
        </div>
      )}
      </DirectionalTabPanel>

      {/* ADD / EDIT VOLUNTEER MODAL */}
      <AdminModal
        isOpen={isVolunteerModalOpen}
        onClose={() => setIsVolunteerModalOpen(false)}
        panelClassName="max-w-lg p-6 space-y-4 max-h-[90vh] overflow-y-auto"
      >
            <div className="flex items-center justify-between pb-3 border-b border-[#1B1D2A]/10">
              <div className="flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-[#E85D1A]" />
                <h3 className="text-base font-heading font-bold text-[#1B1D2A]">
                  {editingVolunteer ? `Edit Volunteer — ${editingVolunteer.name}` : 'Add Volunteer'}
                </h3>
              </div>
              <motion.button
                type="button"
                whileHover={{ rotate: 90 }}
                whileTap={{ scale: 0.9 }}
                transition={SPRING_PLAYFUL}
                onClick={() => setIsVolunteerModalOpen(false)}
                className="text-[#4A4C5C] hover:text-[#1B1D2A] p-1.5 rounded-full hover:bg-[#F7F1E3] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </motion.button>
            </div>

            <form onSubmit={handleSaveVolunteer} className="space-y-3.5 text-xs">
              {!editingVolunteer && participants.length > 0 && (
                <div className="p-3.5 rounded-2xl bg-[#F7F1E3] border border-[#1B1D2A]/10 space-y-1.5">
                  <label className="block text-[11px] font-bold text-[#226F53]">
                    Fill from Existing Participant (Optional)
                  </label>
                  <select
                    value={selectedParticipantFillId}
                    onChange={e => handleQuickFillParticipant(e.target.value)}
                    className="w-full bg-white border border-[#1B1D2A]/16 rounded-xl px-3 py-2 text-xs text-[#1B1D2A] focus:outline-none focus:border-[#182A5C]"
                  >
                    <option value="">-- Select a participant to auto-fill --</option>
                    {participants.map(p => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.email || p.phone})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <PopBanner show={Boolean(formError)}>
                <div className="p-3 rounded-xl bg-[#FDE8E8] border border-[#D61E26]/25 text-[#9B1C1C] text-xs font-semibold">
                  {formError}
                </div>
              </PopBanner>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[#4A4C5C] font-semibold mb-1">Full Name *</label>
                  <input
                    type="text"
                    required
                    value={formName}
                    onChange={e => setFormName(e.target.value)}
                    placeholder="e.g. Rohan Kulkarni"
                    className="w-full bg-white border border-[#1B1D2A]/16 rounded-xl px-3.5 py-2.5 text-[#1B1D2A] placeholder:text-[#8C8F9E] focus:outline-none focus:border-[#182A5C]"
                  />
                </div>
                <div>
                  <label className="block text-[#4A4C5C] font-semibold mb-1">Email</label>
                  <input
                    type="email"
                    value={formEmail}
                    onChange={e => setFormEmail(e.target.value)}
                    placeholder="volunteer@example.com"
                    className="w-full bg-white border border-[#1B1D2A]/16 rounded-xl px-3.5 py-2.5 text-[#1B1D2A] placeholder:text-[#8C8F9E] focus:outline-none focus:border-[#182A5C]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[#4A4C5C] font-semibold mb-1">Phone</label>
                  <input
                    type="text"
                    value={formPhone}
                    onChange={e => setFormPhone(e.target.value)}
                    placeholder="+91 98XXXXXXXX"
                    className="w-full bg-white border border-[#1B1D2A]/16 rounded-xl px-3.5 py-2.5 text-[#1B1D2A] placeholder:text-[#8C8F9E] focus:outline-none focus:border-[#182A5C]"
                  />
                </div>
                <div>
                  <label className="block text-[#4A4C5C] font-semibold mb-1">Pune Locality</label>
                  <select
                    value={formArea}
                    onChange={e => {
                      const next = e.target.value;
                      setFormArea(next);
                      if (next !== OTHER_PUNE_LOCALITY) {
                        setFormCustomArea('');
                      }
                    }}
                    className="w-full bg-white border border-[#1B1D2A]/16 rounded-xl px-3.5 py-2.5 text-[#1B1D2A] focus:outline-none focus:border-[#182A5C]"
                  >
                    {PUNE_LOCALITIES.map(a => (
                      <option key={a} value={a}>
                        {a}
                      </option>
                    ))}
                    <option value={OTHER_PUNE_LOCALITY}>
                      Other area in Pune (Specify...)
                    </option>
                  </select>
                </div>

                {formArea === OTHER_PUNE_LOCALITY && (
                  <div className="sm:col-span-2 animate-in fade-in slide-in-from-top-1 duration-150">
                    <label className="block text-[#4A4C5C] font-semibold mb-1">
                      Enter Pune locality <span className="text-[#E85D1A]">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={80}
                      value={formCustomArea}
                      onChange={e => setFormCustomArea(e.target.value)}
                      placeholder="e.g. Kharadi, Pimple Saudagar, Pashan, NIBM, Balewadi..."
                      className="w-full bg-white border border-[#E85D1A]/45 rounded-xl px-3.5 py-2.5 text-[#1B1D2A] placeholder:text-[#8C8F9E] focus:outline-none focus:border-[#182A5C]"
                    />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[#4A4C5C] font-semibold mb-1">Joined From Date</label>
                  <input
                    type="date"
                    value={formJoinedDate}
                    onChange={e => setFormJoinedDate(e.target.value)}
                    className="w-full bg-white border border-[#1B1D2A]/16 rounded-xl px-3.5 py-2.5 text-[#1B1D2A] focus:outline-none focus:border-[#182A5C]"
                  />
                </div>
                <div>
                  <label className="block text-[#4A4C5C] font-semibold mb-1">Volunteer Category</label>
                  <select
                    value={formCategorySelect}
                    onChange={e => setFormCategorySelect(e.target.value)}
                    className="w-full bg-white border border-[#1B1D2A]/16 rounded-xl px-3.5 py-2.5 text-[#1B1D2A] focus:outline-none focus:border-[#182A5C]"
                  >
                    {DEFAULT_CATEGORIES.map(cat => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                    <option value="__custom__">Custom Category...</option>
                  </select>
                </div>
              </div>

              <SmoothAccordion isOpen={formCategorySelect === '__custom__'}>
                <div className="pt-0.5">
                  <label className="block text-[#4A4C5C] font-semibold mb-1">Custom Category Name</label>
                  <input
                    type="text"
                    required={formCategorySelect === '__custom__'}
                    value={formCustomCategory}
                    onChange={e => setFormCustomCategory(e.target.value)}
                    placeholder="e.g. Tournament Referee, Social Media"
                    className="w-full bg-white border border-[#1B1D2A]/16 rounded-xl px-3.5 py-2.5 text-[#1B1D2A] placeholder:text-[#8C8F9E] focus:outline-none focus:border-[#182A5C]"
                  />
                </div>
              </SmoothAccordion>

              {!editingVolunteer && (
                <div>
                  <label className="block text-[#4A4C5C] font-semibold mb-1">
                    Initial Events Volunteered
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={formInitialEvents}
                    onChange={e => setFormInitialEvents(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full bg-white border border-[#1B1D2A]/16 rounded-xl px-3.5 py-2.5 text-[#1B1D2A] focus:outline-none focus:border-[#182A5C]"
                  />
                </div>
              )}

              <div>
                <label className="block text-[#4A4C5C] font-semibold mb-1">Notes</label>
                <textarea
                  rows={3}
                  value={formNotes}
                  onChange={e => setFormNotes(e.target.value)}
                  placeholder="Teaching strengths, availability, gear brought, or special notes..."
                  className="w-full bg-white border border-[#1B1D2A]/16 rounded-xl p-3 text-[#1B1D2A] placeholder:text-[#8C8F9E] focus:outline-none focus:border-[#182A5C]"
                />
              </div>

              <div className="flex gap-3 pt-3 border-t border-[#1B1D2A]/10">
                <button
                  type="button"
                  onClick={() => setIsVolunteerModalOpen(false)}
                  className="btn-tactile-cream flex-1 py-2.5 text-xs cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-tactile-orange flex-1 py-2.5 text-xs cursor-pointer"
                >
                  {editingVolunteer ? 'Save Changes' : 'Add Volunteer'}
                </button>
              </div>
            </form>
      </AdminModal>

      {/* EMAIL ALL VOLUNTEERS AUTOMATION MODAL */}
      <AdminModal
        isOpen={isEmailModalOpen}
        onClose={() => setIsEmailModalOpen(false)}
        panelClassName="max-w-xl p-6 space-y-4 max-h-[90vh] overflow-y-auto"
      >
            <div className="flex items-center justify-between pb-3 border-b border-[#1B1D2A]/10">
              <div className="flex items-center gap-2">
                <Send className="w-5 h-5 text-[#226F53]" />
                <div>
                  <h3 className="text-base font-heading font-bold text-[#1B1D2A]">
                    Email All Volunteers
                  </h3>
                  <p className="text-[11px] text-[#6B6E80] tabular-nums">
                    Sending to {emailableVolunteersCount} active volunteer(s) with email addresses
                  </p>
                </div>
              </div>
              <motion.button
                type="button"
                whileHover={{ rotate: 90 }}
                whileTap={{ scale: 0.9 }}
                transition={SPRING_PLAYFUL}
                onClick={() => setIsEmailModalOpen(false)}
                className="text-[#4A4C5C] hover:text-[#1B1D2A] p-1.5 rounded-full hover:bg-[#F7F1E3] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </motion.button>
            </div>

            {/* Section Switcher inside Modal */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <motion.button
                type="button"
                whileHover={{ y: -2, scale: 1.01 }}
                whileTap={{ scale: 0.97 }}
                transition={SPRING_PLAYFUL}
                onClick={() => {
                  setEmailMode('meetup_invite');
                  setEmailError('');
                  setEmailResult(null);
                }}
                className={`p-3.5 rounded-2xl border text-left transition-colors cursor-pointer ${
                  emailMode === 'meetup_invite'
                    ? 'bg-[#FDE4CF]/60 border-[#E85D1A] text-[#1B1D2A]'
                    : 'bg-white border-[#1B1D2A]/12 text-[#4A4C5C] hover:text-[#1B1D2A]'
                }`}
              >
                <div className="flex items-center gap-2 text-xs font-heading font-bold">
                  <Users className="w-4 h-4 text-[#E85D1A]" />
                  <span>Volunteers Meetup (RSVP)</span>
                </div>
                <p className="text-[11px] text-[#6B6E80] mt-1">
                  Send a meetup invite with place and date/time asking for RSVP.
                </p>
              </motion.button>

              <motion.button
                type="button"
                whileHover={{ y: -2, scale: 1.01 }}
                whileTap={{ scale: 0.97 }}
                transition={SPRING_PLAYFUL}
                onClick={() => {
                  setEmailMode('event_call');
                  setEmailError('');
                  setEmailResult(null);
                }}
                className={`p-3.5 rounded-2xl border text-left transition-colors cursor-pointer ${
                  emailMode === 'event_call'
                    ? 'bg-[#E6F4EE] border-[#226F53] text-[#1B1D2A]'
                    : 'bg-white border-[#1B1D2A]/12 text-[#4A4C5C] hover:text-[#1B1D2A]'
                }`}
              >
                <div className="flex items-center gap-2 text-xs font-heading font-bold">
                  <Calendar className="w-4 h-4 text-[#226F53]" />
                  <span>Call for Upcoming Event</span>
                </div>
                <p className="text-[11px] text-[#6B6E80] mt-1">
                  Pick an upcoming event and ask volunteers for availability.
                </p>
              </motion.button>
            </div>

            <DirectionalTabPanel
              tabKey={emailMode}
              direction={emailMode === 'meetup_invite' ? -1 : 1}
              axis="x"
            >
              <form onSubmit={handleSendAllVolunteerEmail} className="space-y-3.5 text-xs">
                {emailMode === 'meetup_invite' ? (
                  <>
                    <div>
                      <label className="block text-[#4A4C5C] font-semibold mb-1">Meetup Place / Venue *</label>
                      <input
                        type="text"
                        required
                        value={meetupPlace}
                        onChange={e => setMeetupPlace(e.target.value)}
                        placeholder="e.g. Third Wave Coffee, Koregaon Park, Pune"
                        className="w-full bg-white border border-[#1B1D2A]/16 rounded-xl px-3.5 py-2.5 text-[#1B1D2A] placeholder:text-[#8C8F9E] focus:outline-none focus:border-[#182A5C]"
                      />
                    </div>
                    <div>
                      <label className="block text-[#4A4C5C] font-semibold mb-1">Date &amp; Time *</label>
                      <input
                        type="text"
                        required
                        value={meetupDateTime}
                        onChange={e => setMeetupDateTime(e.target.value)}
                        placeholder="e.g. Saturday, 14 Dec · 6:00 PM – 8:00 PM"
                        className="w-full bg-white border border-[#1B1D2A]/16 rounded-xl px-3.5 py-2.5 text-[#1B1D2A] placeholder:text-[#8C8F9E] focus:outline-none focus:border-[#182A5C]"
                      />
                    </div>
                  </>
                ) : (
                  <div className="space-y-2.5">
                    <div>
                      <label className="block text-[#4A4C5C] font-semibold mb-1">Select Upcoming Event *</label>
                      {upcomingEvents.length === 0 ? (
                        <div className="p-3 rounded-xl bg-[#FEF4D6] border border-[#F4B63F]/50 text-[#8A5600] text-xs">
                          No upcoming or active events found. Create an event first in Events &amp; Meetups.
                        </div>
                      ) : (
                        <select
                          value={selectedCallEventId}
                          onChange={e => setSelectedCallEventId(e.target.value)}
                          className="w-full bg-white border border-[#1B1D2A]/16 rounded-xl px-3.5 py-2.5 text-[#1B1D2A] focus:outline-none focus:border-[#182A5C]"
                        >
                          {upcomingEvents.map(ev => (
                            <option key={ev.id} value={ev.id}>
                              #{ev.number} — {ev.title} ({ev.date} · {ev.area})
                            </option>
                          ))}
                        </select>
                      )}
                    </div>

                    {selectedCallEventId && (() => {
                      const ev = upcomingEvents.find(item => item.id === selectedCallEventId);
                      if (!ev) return null;
                      return (
                        <div className="p-3.5 rounded-2xl bg-[#F7F1E3] border border-[#1B1D2A]/10 space-y-1 text-[11px] text-[#4A4C5C]">
                          <div className="font-bold text-[#182A5C]">{ev.title}</div>
                          <div>When: {ev.date} · {ev.time}</div>
                          <div>Venue: {ev.venue} ({ev.area})</div>
                        </div>
                      );
                    })()}
                  </div>
                )}

                <div>
                  <label className="block text-[#4A4C5C] font-semibold mb-1">Optional Note / Message</label>
                  <textarea
                    rows={3}
                    value={emailCustomMessage}
                    onChange={e => setEmailCustomMessage(e.target.value)}
                    placeholder={
                      emailMode === 'meetup_invite'
                        ? 'Any agenda points, snacks note, or RSVP deadline...'
                        : 'Mention needed roles (e.g. 2 Game Masters, 1 Content Shooter, setup time)...'
                    }
                    className="w-full bg-white border border-[#1B1D2A]/16 rounded-xl p-3 text-[#1B1D2A] placeholder:text-[#8C8F9E] focus:outline-none focus:border-[#182A5C]"
                  />
                </div>

                <PopBanner show={Boolean(emailError)}>
                  <div className="p-3 rounded-xl bg-[#FDE8E8] border border-[#D61E26]/25 text-[#9B1C1C] text-xs font-semibold">
                    {emailError}
                  </div>
                </PopBanner>

                <PopBanner show={Boolean(emailResult)}>
                  {emailResult && (
                    <div className="p-3.5 rounded-2xl bg-[#E6F4EE] border border-[#226F53]/30 text-[#1B5E44] text-xs space-y-1">
                      <div className="font-bold flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4 text-[#226F53]" />
                        <span>{emailResult.message}</span>
                      </div>
                      <div className="text-[11px] text-[#4A4C5C] tabular-nums">
                        Sent: {emailResult.emailSentCount} / {emailResult.totalRecipients}
                        {emailResult.failedCount > 0 ? ` · Failed: ${emailResult.failedCount}` : ''}
                      </div>
                    </div>
                  )}
                </PopBanner>

                <div className="flex gap-3 pt-3 border-t border-[#1B1D2A]/10">
                  <button
                    type="button"
                    onClick={() => setIsEmailModalOpen(false)}
                    className="btn-tactile-cream flex-1 py-2.5 text-xs cursor-pointer"
                  >
                    Close
                  </button>
                  <button
                    type="submit"
                    disabled={
                      isSendingEmail ||
                      emailableVolunteersCount === 0 ||
                      (emailMode === 'event_call' && upcomingEvents.length === 0)
                    }
                    className="btn-tactile-orange flex-1 py-2.5 text-xs disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {isSendingEmail ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Sending...</span>
                      </>
                    ) : (
                      <>
                        <Send className="w-3.5 h-3.5" />
                        <span>
                          {emailMode === 'meetup_invite' ? 'Send Meetup RSVP Invite' : 'Send Volunteering Call'}
                        </span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            </DirectionalTabPanel>
      </AdminModal>
    </div>
  );
};
