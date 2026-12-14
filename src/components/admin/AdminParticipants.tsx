import React, { useState } from 'react';
import {
  Users,
  Search,
  Filter,
  Phone,
  Mail,
  Calendar,
  Dices,
  AlertTriangle,
  Merge,
  CheckCircle2,
  ChevronRight,
  X,
  Plus,
  Save,
  Tag,
  ChevronDown,
  Trash2,
  HeartHandshake,
  Award
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Participant } from '../../types';
import { useEscapeKey } from '../../hooks/useEscapeKey';
import { matchLibraryGame, normalizeGameTitle } from '../../data/bggCatalog';
import { PUNE_LOCALITIES } from '../../constants/puneLocalities';
import { motion } from 'motion/react';
import {
  EASE_SETTLE,
  SPRING_PLAYFUL,
  SPRING_POP,
  AdminModal,
  AnimatedBar,
  SmoothAccordion,
  PopBanner,
  AnimatedNumber
} from '../common/MotionPrimitives';

export const AdminParticipants: React.FC = () => {
  const {
    participants,
    updateParticipant,
    mergeParticipants,
    deleteParticipant,
    registrations,
    games,
    trackedVolunteers,
    volunteersList
  } = useApp();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedArea, setSelectedArea] = useState('All');
  const [selectedParticipant, setSelectedParticipant] = useState<Participant | null>(null);

  // Duplicate detection & merge state
  const [showDuplicatesOnly, setShowDuplicatesOnly] = useState(false);
  const [mergeModalOpen, setMergeModalOpen] = useState(false);
  const [primaryMergeId, setPrimaryMergeId] = useState<string>('');
  const [duplicateMergeId, setDuplicateMergeId] = useState<string>('');
  const [mergeSuccessMsg, setMergeSuccessMsg] = useState('');
  const [isDetailModalCollapsed, setIsDetailModalCollapsed] = useState(false);
  const [isMergeModalCollapsed, setIsMergeModalCollapsed] = useState(false);
  const [confirmDeleteParticipantId, setConfirmDeleteParticipantId] = useState<string | null>(null);
  const [isPassportPopupOpen, setIsPassportPopupOpen] = useState(false);

  React.useEffect(() => {
    if (selectedParticipant) setIsDetailModalCollapsed(false);
    setIsPassportPopupOpen(false);
  }, [selectedParticipant?.id]);

  React.useEffect(() => {
    if (mergeModalOpen) setIsMergeModalCollapsed(false);
  }, [mergeModalOpen]);

  useEscapeKey(isPassportPopupOpen, () => setIsPassportPopupOpen(false));
  useEscapeKey(Boolean(selectedParticipant && !mergeModalOpen && !isPassportPopupOpen), () => setSelectedParticipant(null));
  useEscapeKey(mergeModalOpen, () => setMergeModalOpen(false));

  // Find duplicates by matching phone or email
  const duplicateMap = new Map<string, Participant[]>();
  participants.forEach(p => {
    // Normalizing phone and email keys
    const phoneKey = p.phone.replace(/\D/g, '').slice(-10);
    const emailKey = p.email.toLowerCase().trim();

    if (phoneKey) {
      const existing = duplicateMap.get(`p_${phoneKey}`) || [];
      existing.push(p);
      duplicateMap.set(`p_${phoneKey}`, existing);
    }
    if (emailKey) {
      const existing = duplicateMap.get(`e_${emailKey}`) || [];
      existing.push(p);
      duplicateMap.set(`e_${emailKey}`, existing);
    }
  });

  const duplicateIds = new Set<string>();
  duplicateMap.forEach(group => {
    if (group.length > 1) {
      group.forEach(p => duplicateIds.add(p.id));
    }
  });

  // Filter participants
  const filteredParticipants = participants.filter(p => {
    const matchesSearch =
      p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.phone.includes(searchQuery);

    const normalizedArea = (p.area || '').trim().toLowerCase();
    const targetArea = selectedArea.trim().toLowerCase();
    const matchesArea =
      selectedArea === 'All' ||
      normalizedArea === targetArea ||
      (targetArea === 'magarpatta' && normalizedArea.includes('magarpatta')) ||
      (targetArea === 'hadapsar' && normalizedArea.includes('hadapsar'));
    const matchesDup = !showDuplicatesOnly || duplicateIds.has(p.id);

    return matchesSearch && matchesArea && matchesDup;
  });

  const areas = [
    'All',
    ...Array.from(
      new Set([
        ...PUNE_LOCALITIES,
        ...participants
          .map(p => (p.area || '').trim())
          .filter(Boolean)
      ])
    )
  ];

  const openMergeModal = (p1: Participant, p2?: Participant) => {
    setPrimaryMergeId(p1.id);
    if (p2) {
      setDuplicateMergeId(p2.id);
    } else {
      // Pick another duplicate if available
      const other = participants.find(p => p.id !== p1.id && duplicateIds.has(p.id));
      setDuplicateMergeId(other?.id || '');
    }
    setMergeModalOpen(true);
  };

  const handleExecuteMerge = () => {
    if (!primaryMergeId || !duplicateMergeId || primaryMergeId === duplicateMergeId) return;

    mergeParticipants(primaryMergeId, duplicateMergeId);
    setMergeSuccessMsg('Participants merged successfully! Registrations and games synced.');
    setTimeout(() => {
      setMergeSuccessMsg('');
      setMergeModalOpen(false);
      setSelectedParticipant(null);
    }, 2000);
  };

  const isParticipantVolunteer = (p: Participant): boolean => {
    const cleanEmail = (p.email || '').trim().toLowerCase();
    const phoneDigits = (p.phone || '').replace(/\D/g, '').slice(-10);

    const matchedTracked = trackedVolunteers.some(vol => {
      if (vol.status === 'inactive') return false;
      if (vol.participantId && vol.participantId === p.id) return true;
      const vEmail = (vol.email || '').trim().toLowerCase();
      if (cleanEmail && vEmail && cleanEmail === vEmail) return true;
      const vPhone = (vol.phone || '').replace(/\D/g, '').slice(-10);
      return phoneDigits.length >= 10 && vPhone.length >= 10 && phoneDigits === vPhone;
    });
    if (matchedTracked) return true;

    return volunteersList.some(app => {
      if (app.status !== 'Accepted') return false;
      const aEmail = (app.email || '').trim().toLowerCase();
      if (cleanEmail && aEmail && cleanEmail === aEmail) return true;
      const aPhone = (app.phone || '').replace(/\D/g, '').slice(-10);
      return phoneDigits.length >= 10 && aPhone.length >= 10 && phoneDigits === aPhone;
    });
  };

  const getPassportSummary = (p: Participant) => {
    const libIds = new Set<string>();
    (p.gamesPlayedIds || []).forEach(gid => libIds.add(gid));

    registrations
      .filter(r => r.participantId === p.id && r.attendanceStatus !== 'Cancelled')
      .forEach(r => (r.gamesPlayed || []).forEach(gid => libIds.add(gid)));

    const conquered = Array.isArray(p.conqueredGames) ? p.conqueredGames : [];
    const outsideMap = new Map<string, { name: string; genre: string; datePlayed: string }>();

    conquered.forEach(entry => {
      const matchedLib =
        (entry.libraryGameId ? games.find(g => g.id === entry.libraryGameId) : undefined) ||
        matchLibraryGame(entry.name || '', games);
      if (matchedLib) {
        libIds.add(matchedLib.id);
      } else if (entry.name && entry.name.trim()) {
        const key = normalizeGameTitle(entry.name) || entry.name.trim().toLowerCase();
        if (!outsideMap.has(key)) {
          outsideMap.set(key, {
            name: entry.name.trim(),
            genre: entry.genre || 'Board Game',
            datePlayed: entry.datePlayed || ''
          });
        }
      }
    });

    const genreCounts = new Map<string, number>();
    libIds.forEach(gid => {
      const g = games.find(item => item.id === gid);
      if (g?.category) {
        genreCounts.set(g.category, (genreCounts.get(g.category) || 0) + 1);
      }
    });
    outsideMap.forEach(item => {
      if (item.genre) {
        genreCounts.set(item.genre, (genreCounts.get(item.genre) || 0) + 1);
      }
    });

    const topGenres = Array.from(genreCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([genre]) => genre);

    const recentFromConquered = [...conquered]
      .sort((a, b) => (b.datePlayed || '').localeCompare(a.datePlayed || ''))
      .map(c => c.name)
      .filter(Boolean);

    const fallbackLibNames = Array.from(libIds)
      .map(gid => games.find(g => g.id === gid)?.name || '')
      .filter(Boolean);

    const recentTitles = Array.from(
      new Set(recentFromConquered.length > 0 ? recentFromConquered : fallbackLibNames)
    ).slice(0, 6);

    const libraryCount = libIds.size;
    const outsideCount = outsideMap.size;
    return {
      totalConquered: libraryCount + outsideCount,
      libraryCount,
      outsideCount,
      topGenres,
      recentTitles
    };
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#1B1D2A]/10">
        <div>
          <h2 className="text-2xl font-heading font-extrabold text-[#1B1D2A] tracking-tight">Participants</h2>
          <p className="text-xs text-[#6B6E80] mt-1">
            Member records, attendance history, games played, and duplicate cleanup
          </p>
        </div>

        {duplicateIds.size > 0 && (
          <motion.button
            whileHover={{ scale: 1.03, y: -1 }}
            whileTap={{ scale: 0.95 }}
            transition={SPRING_PLAYFUL}
            onClick={() => setShowDuplicatesOnly(!showDuplicatesOnly)}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold transition-colors tabular-nums cursor-pointer ${
              showDuplicatesOnly
                ? 'bg-[#182A5C] text-[#FDFCF4] shadow-[0_2px_0_#0C1740]'
                : 'bg-[#FEF4D6] border border-[#F4B63F]/50 text-[#8A5600] hover:bg-[#FDEBC0]'
            }`}
          >
            <AlertTriangle className="w-4 h-4" />
            <span>{showDuplicatesOnly ? 'Showing Duplicates' : `Detect Duplicates (${duplicateIds.size})`}</span>
          </motion.button>
        )}
      </div>

      {/* Search & Area Filter */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3.5 top-3 text-[#8C8F9E]" />
          <input
            type="text"
            placeholder="Search by participant name, phone, or email..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="w-full bg-white border border-[#1B1D2A]/15 rounded-xl pl-10 pr-3.5 py-2.5 text-xs text-[#1B1D2A] placeholder:text-[#8C8F9E] focus:outline-none focus:border-[#182A5C]"
          />
        </div>

        <select
          value={selectedArea}
          onChange={e => setSelectedArea(e.target.value)}
          className="bg-white border border-[#1B1D2A]/15 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-[#1B1D2A] focus:outline-none focus:border-[#182A5C]"
        >
          {areas.map(a => (
            <option key={a} value={a}>
              {a === 'All' ? 'All Pune Localities' : a}
            </option>
          ))}
        </select>
      </div>

      {/* Participants Grid / Cards */}
      <div key={`${selectedArea}-${showDuplicatesOnly}`} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredParticipants.map((participant, idx) => {
          const isDuplicate = duplicateIds.has(participant.id);
          const isVolunteer = isParticipantVolunteer(participant);

          return (
            <motion.div
              key={participant.id}
              initial={{ opacity: 0, y: 12, scale: 0.985 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              whileHover={{ y: -4, scale: 1.01 }}
              whileTap={{ scale: 0.98 }}
              transition={{
                opacity: { duration: 0.22, delay: Math.min(idx * 0.025, 0.22), ease: EASE_SETTLE },
                y: SPRING_POP,
                scale: SPRING_POP
              }}
              onClick={() => setSelectedParticipant(participant)}
              className={`group relative p-5 card-cushion cursor-pointer flex flex-col justify-between gap-3.5 hover:border-[#182A5C]/25 ${
                isDuplicate
                  ? '!border-[#F4B63F] hover:!border-[#D97706]'
                  : ''
              }`}
            >
              {(isVolunteer || isDuplicate) && (
                <div className="absolute top-3.5 right-3.5 flex items-center gap-1.5 z-10">
                  {isVolunteer && (
                    <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#E6F4EE] text-[#1B5E44] border border-[#226F53]/25 flex items-center gap-1 whitespace-nowrap">
                      <HeartHandshake className="w-3 h-3" />
                      Volunteer
                    </span>
                  )}
                  {isDuplicate && (
                    <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#FEF4D6] text-[#8A5600] border border-[#F4B63F]/50 flex items-center gap-1 whitespace-nowrap">
                      <AlertTriangle className="w-3 h-3" /> Dup
                    </span>
                  )}
                </div>
              )}

              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0 pr-24">
                    <div className="w-10 h-10 rounded-xl bg-[#182A5C] flex items-center justify-center font-heading font-bold text-sm text-[#FDFCF4] shrink-0 transition-transform duration-200 group-hover:scale-105 group-hover:-rotate-3">
                      {participant.name[0]}
                    </div>
                    <div className="min-w-0">
                      <h4 className="text-sm font-heading font-bold text-[#1B1D2A] tracking-tight truncate">
                        {participant.name}
                      </h4>
                      <span className="text-[11px] text-[#6B6E80] block truncate">{participant.area}</span>
                    </div>
                  </div>
                </div>

                <div className="space-y-1 text-xs text-[#4A4C5C] pt-0.5">
                  <div className="flex items-center gap-1.5 truncate">
                    <Phone className="w-3.5 h-3.5 text-[#226F53] shrink-0" />
                    <span className="tabular-nums">{participant.phone}</span>
                  </div>
                  <div className="flex items-center gap-1.5 truncate">
                    <Mail className="w-3.5 h-3.5 text-[#E85D1A] shrink-0" />
                    <span className="truncate">{participant.email}</span>
                  </div>
                </div>

                {/* Clean Hairline Stats */}
                <div className="pt-2.5 border-t border-[#1B1D2A]/8 grid grid-cols-3 divide-x divide-[#1B1D2A]/8 text-center text-[11px] tabular-nums">
                  <div>
                    <span className="text-[#6B6E80] block text-[10px] font-medium">Attended</span>
                    <span className="font-heading font-extrabold text-[#E85D1A] text-sm">{participant.totalEventsAttended}</span>
                  </div>
                  <div>
                    <span className="text-[#6B6E80] block text-[10px] font-medium">Games</span>
                    <span className="font-heading font-extrabold text-[#226F53] text-sm">{participant.gamesPlayedIds.length}</span>
                  </div>
                  <div>
                    <span className="text-[#6B6E80] block text-[10px] font-medium">Guests</span>
                    <span className="font-heading font-extrabold text-[#182A5C] text-sm">{participant.totalPaxBrought}</span>
                  </div>
                </div>
              </div>

              <div className="pt-2.5 border-t border-[#1B1D2A]/8 flex items-center justify-between text-xs">
                <span className="text-[11px] text-[#8C8F9E]">Joined {participant.joinedDate}</span>
                {isDuplicate ? (
                  <button
                    onClick={e => {
                      e.stopPropagation();
                      openMergeModal(participant);
                    }}
                    className="text-[#945D06] font-bold hover:underline flex items-center gap-1"
                  >
                    <Merge className="w-3.5 h-3.5" />
                    <span>Merge</span>
                  </button>
                ) : (
                  <span className="text-[#E85D1A] font-bold">
                    View details →
                  </span>
                )}
              </div>
            </motion.div>
          );
        })}
      </div>

      {filteredParticipants.length === 0 && (
        <div className="p-10 card-cushion text-center space-y-2">
          <Users className="w-6 h-6 text-[#8C8F9E] mx-auto" />
          <h3 className="font-heading font-bold text-[#1B1D2A] text-sm">No participants yet</h3>
          <p className="text-xs text-[#6B6E80] max-w-md mx-auto">
            Member profiles will appear here once people sign in or register for a meetup.
          </p>
        </div>
      )}

      {/* PARTICIPANT DETAIL MODAL / DRAWER */}
      <AdminModal
        isOpen={Boolean(selectedParticipant)}
        onClose={() => setSelectedParticipant(null)}
        panelClassName="bg-[#FDFCF4] border border-[#1B1D2A]/14 rounded-[26px] max-w-lg w-full p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto cursor-default"
      >
        {selectedParticipant && (
          <>
            <div className="flex items-center justify-between pb-3 border-b border-[#1B1D2A]/10">
              <span className="text-base font-heading font-extrabold text-[#1B1D2A]">
                Participant Profile
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setIsDetailModalCollapsed(prev => !prev)}
                  title={isDetailModalCollapsed ? 'Expand modal' : 'Collapse modal'}
                  className="text-[#6B6E80] hover:text-[#1B1D2A] p-1.5 rounded-full hover:bg-[#F7F1E3] transition-colors cursor-pointer"
                >
                  <ChevronDown className={`w-4 h-4 transition-transform duration-150 ${isDetailModalCollapsed ? '' : 'rotate-180'}`} />
                </button>
                <button
                  onClick={() => setSelectedParticipant(null)}
                  className="text-[#6B6E80] hover:text-[#1B1D2A] p-1.5 rounded-full hover:bg-[#F7F1E3] transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <SmoothAccordion isOpen={!isDetailModalCollapsed}>
              <div className="space-y-4">
                <div className="flex items-center gap-3.5">
                  <div className="w-12 h-12 rounded-2xl bg-[#182A5C] flex items-center justify-center text-[#FDFCF4] font-heading font-extrabold text-lg shrink-0">
                    {selectedParticipant.name[0]}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-base font-heading font-extrabold text-[#1B1D2A]">{selectedParticipant.name}</h3>
                      {isParticipantVolunteer(selectedParticipant) && (
                        <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#E6F4EE] text-[#1B5E44] border border-[#226F53]/25 inline-flex items-center gap-1">
                          <HeartHandshake className="w-3 h-3" />
                          Volunteer
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#4A4C5C] mt-0.5">
                      {selectedParticipant.phone} • {selectedParticipant.email}
                    </p>
                    <span className="text-xs text-[#945D06] font-bold">{selectedParticipant.area}, Pune</span>
                  </div>
                </div>

                {/* Lifetime stats */}
                <div className="grid grid-cols-3 divide-x divide-[#1B1D2A]/10 py-3 border-y border-[#1B1D2A]/10 text-center text-xs tabular-nums">
                  <div>
                    <span className="text-[#6B6E80] text-[10px] font-medium block">Attended</span>
                    <span className="text-lg font-heading font-extrabold text-[#E85D1A]">
                      <AnimatedNumber value={selectedParticipant.totalEventsAttended} />
                    </span>
                  </div>
                  <div>
                    <span className="text-[#6B6E80] text-[10px] font-medium block">Total Bookings</span>
                    <span className="text-lg font-heading font-extrabold text-[#226F53]">
                      <AnimatedNumber value={selectedParticipant.totalRegistrations} />
                    </span>
                  </div>
                  <div>
                    <span className="text-[#6B6E80] text-[10px] font-medium block">Pax Brought</span>
                    <span className="text-lg font-heading font-extrabold text-[#182A5C]">
                      <AnimatedNumber value={selectedParticipant.totalPaxBrought} />
                    </span>
                  </div>
                </div>

                {/* Clickable Compact Board Gaming Passport Card */}
                {(() => {
                  const passport = getPassportSummary(selectedParticipant);
                  return (
                    <motion.button
                      type="button"
                      whileHover={{ y: -2, scale: 1.01 }}
                      whileTap={{ scale: 0.985 }}
                      transition={SPRING_PLAYFUL}
                      onClick={() => setIsPassportPopupOpen(true)}
                      className="group w-full text-left p-4 rounded-2xl bg-[#182A5C] hover:bg-[#1E336E] text-[#FDFCF4] space-y-2 text-xs transition-colors cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-heading font-bold text-[#FDFCF4] flex items-center gap-1.5">
                          <Award className="w-4 h-4 text-[#F8D987]" />
                          <span>Board Gaming Passport</span>
                        </span>
                        <span className="inline-flex items-center gap-1 font-bold text-[#6EE7B7] tabular-nums">
                          <span>{passport.totalConquered} Conquered</span>
                          <ChevronRight className="w-3.5 h-3.5 text-[#F8D987] transition-transform duration-200 group-hover:translate-x-0.5" />
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] tabular-nums text-[#CBD5E1]">
                        <span>
                          Social Shuffle Library: <strong className="text-[#F8D987]">{passport.libraryCount}</strong>
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          Outside Library: <strong className="text-[#6EE7B7]">{passport.outsideCount}</strong>
                        </span>
                      </div>
                    </motion.button>
                  );
                })()}

                <div className="flex flex-wrap gap-2 pt-3 border-t border-[#1B1D2A]/10">
                  <button
                    onClick={() => openMergeModal(selectedParticipant)}
                    className="flex-1 py-2.5 px-3 rounded-full bg-[#FEF4D6] border border-[#F4B63F]/50 text-[#8A5600] font-bold text-xs hover:bg-[#FDEBC0] flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Merge className="w-3.5 h-3.5" />
                    <span>Merge Duplicate</span>
                  </button>
                  {confirmDeleteParticipantId === selectedParticipant.id ? (
                    <button
                      type="button"
                      onClick={() => {
                        deleteParticipant(selectedParticipant.id);
                        setConfirmDeleteParticipantId(null);
                        setSelectedParticipant(null);
                      }}
                      className="px-4 py-2.5 rounded-full bg-[#D61E26] hover:bg-[#B91C1C] text-white font-bold text-xs flex items-center justify-center gap-1 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Confirm Delete</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteParticipantId(selectedParticipant.id)}
                      className="px-3.5 py-2.5 rounded-full bg-[#FDE8E8] border border-[#D61E26]/25 text-[#9B1C1C] hover:bg-[#FCD5D5] font-bold text-xs flex items-center justify-center gap-1 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  )}
                  <button
                    onClick={() => {
                      setConfirmDeleteParticipantId(null);
                      setSelectedParticipant(null);
                    }}
                    className="flex-1 btn-tactile-orange py-2.5 text-xs"
                  >
                    Close Profile
                  </button>
                </div>
              </div>
            </SmoothAccordion>
          </>
        )}
      </AdminModal>

      {/* BRIEF BOARD GAMING PASSPORT POPUP */}
      <AdminModal
        isOpen={Boolean(selectedParticipant && isPassportPopupOpen)}
        onClose={() => setIsPassportPopupOpen(false)}
        backdropClassName="z-[60]"
        panelClassName="max-w-md p-6 space-y-5 max-h-[88vh] overflow-y-auto"
      >
        {selectedParticipant && (() => {
          const passport = getPassportSummary(selectedParticipant);
          const libraryPct =
            games.length > 0 ? Math.round((passport.libraryCount / games.length) * 100) : 0;

          return (
            <>
              <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#1B1D2A]/10">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-[#182A5C] flex items-center justify-center shrink-0">
                    <Award className="w-4 h-4 text-[#F8D987]" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-base font-heading font-extrabold text-[#1B1D2A] truncate">
                      {selectedParticipant.name}&apos;s Passport
                    </h3>
                    <p className="text-[11px] text-[#6B6E80] tabular-nums">
                      {selectedParticipant.area || 'Pune'} · Joined {selectedParticipant.joinedDate || 'N/A'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsPassportPopupOpen(false)}
                  className="text-[#6B6E80] hover:text-[#1B1D2A] p-1.5 rounded-full hover:bg-[#F7F1E3] transition-colors cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Compact 3-Stat Breakdown */}
              <div className="grid grid-cols-3 divide-x divide-[#1B1D2A]/10 py-3 border-y border-[#1B1D2A]/10 text-center text-xs tabular-nums">
                <div>
                  <span className="text-[10px] font-medium text-[#6B6E80] block">Total Conquered</span>
                  <span className="text-lg font-heading font-extrabold text-[#182A5C]">
                    <AnimatedNumber value={passport.totalConquered} />
                  </span>
                </div>
                <div>
                  <span className="text-[10px] font-medium text-[#6B6E80] block">Library</span>
                  <span className="text-lg font-heading font-extrabold text-[#E85D1A]">
                    <AnimatedNumber value={passport.libraryCount} />
                    <span className="text-xs font-semibold text-[#8C8F9E]">/{games.length}</span>
                  </span>
                </div>
                <div>
                  <span className="text-[10px] font-medium text-[#6B6E80] block">Outside</span>
                  <span className="text-lg font-heading font-extrabold text-[#226F53]">
                    <AnimatedNumber value={passport.outsideCount} />
                  </span>
                </div>
              </div>

              {/* Library Progress Bar */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs tabular-nums">
                  <span className="font-semibold text-[#4A4C5C]">Social Shuffle Library Progress</span>
                  <span className="font-mono font-bold text-[#182A5C]">{libraryPct}%</span>
                </div>
                <div className="h-2 rounded-full bg-[#F7F1E3] overflow-hidden">
                  <AnimatedBar
                    percent={libraryPct}
                    className="h-full rounded-full bg-gradient-to-r from-[#E85D1A] to-[#F4B63F]"
                  />
                </div>
              </div>

              {/* Brief Highlights */}
              {passport.totalConquered === 0 ? (
                <p className="text-xs text-[#6B6E80] text-center py-3">
                  No board games logged in this passport yet.
                </p>
              ) : (
                <div className="space-y-3 text-xs">
                  {passport.topGenres.length > 0 && (
                    <div className="space-y-0.5">
                      <span className="text-[11px] font-bold text-[#6B6E80] block">Top Genres</span>
                      <p className="text-[#1B1D2A] font-semibold">
                        {passport.topGenres.join(' · ')}
                      </p>
                    </div>
                  )}

                  {passport.recentTitles.length > 0 && (
                    <div className="space-y-0.5">
                      <span className="text-[11px] font-bold text-[#6B6E80] block">Recent Titles</span>
                      <p className="text-[#4A4C5C] leading-relaxed">
                        {passport.recentTitles.join(', ')}
                      </p>
                    </div>
                  )}
                </div>
              )}

              <div className="pt-3 border-t border-[#1B1D2A]/10">
                <button
                  type="button"
                  onClick={() => setIsPassportPopupOpen(false)}
                  className="btn-tactile-cream w-full py-2.5 text-xs cursor-pointer"
                >
                  Close Passport
                </button>
              </div>
            </>
          );
        })()}
      </AdminModal>

      {/* INTERACTIVE MERGE DUPLICATE TOOL MODAL */}
      <AdminModal
        isOpen={mergeModalOpen}
        onClose={() => setMergeModalOpen(false)}
        panelClassName="bg-[#FDFCF4] border border-[#1B1D2A]/14 rounded-[26px] max-w-lg w-full p-6 shadow-2xl space-y-4 cursor-default"
      >
        <div className="flex items-center justify-between pb-3 border-b border-[#1B1D2A]/10">
          <div className="flex items-center gap-2">
            <Merge className="w-5 h-5 text-[#945D06]" />
            <h3 className="text-base font-heading font-extrabold text-[#1B1D2A]">Merge Duplicate Participants</h3>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setIsMergeModalCollapsed(prev => !prev)}
              title={isMergeModalCollapsed ? 'Expand modal' : 'Collapse modal'}
              className="text-[#6B6E80] hover:text-[#1B1D2A] p-1.5 rounded-full hover:bg-[#F7F1E3] transition-colors cursor-pointer"
            >
              <ChevronDown className={`w-4 h-4 transition-transform duration-150 ${isMergeModalCollapsed ? '' : 'rotate-180'}`} />
            </button>
            <button
              onClick={() => setMergeModalOpen(false)}
              className="text-[#6B6E80] hover:text-[#1B1D2A] p-1.5 rounded-full hover:bg-[#F7F1E3] transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <SmoothAccordion isOpen={!isMergeModalCollapsed}>
          <div className="space-y-4">
            <p className="text-xs text-[#4A4C5C] leading-relaxed">
              Select the primary record to keep. Event attendance, games played, and booking history will be moved into it before removing the duplicate.
            </p>

            <PopBanner
              show={Boolean(mergeSuccessMsg)}
              bannerKey={mergeSuccessMsg}
              className="p-3 rounded-xl bg-[#E6F4EE] border border-[#226F53]/25 text-[#1B5E44] text-xs font-semibold flex items-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{mergeSuccessMsg}</span>
            </PopBanner>

                <div className="space-y-3 text-xs">
                  <div>
                    <label className="block text-[#4A4C5C] font-bold mb-1.5">
                      1. Keep this as Primary Profile
                    </label>
                    <select
                      value={primaryMergeId}
                      onChange={e => setPrimaryMergeId(e.target.value)}
                      className="w-full bg-white border border-[#1B1D2A]/16 rounded-xl px-3.5 py-2.5 text-[#1B1D2A] focus:outline-none focus:border-[#182A5C]"
                    >
                      {participants.map(p => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.phone} • {p.email})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[#4A4C5C] font-bold mb-1.5">
                      2. Merge &amp; Remove Duplicate
                    </label>
                    <select
                      value={duplicateMergeId}
                      onChange={e => setDuplicateMergeId(e.target.value)}
                      className="w-full bg-white border border-[#1B1D2A]/16 rounded-xl px-3.5 py-2.5 text-[#1B1D2A] focus:outline-none focus:border-[#182A5C]"
                    >
                      <option value="">-- Choose duplicate to merge --</option>
                      {participants
                        .filter(p => p.id !== primaryMergeId)
                        .map(p => (
                          <option key={p.id} value={p.id}>
                            {p.name} ({p.phone} • {p.email})
                          </option>
                        ))}
                    </select>
                  </div>
                </div>

                <div className="flex gap-2.5 pt-3 border-t border-[#1B1D2A]/10">
                  <button
                    type="button"
                    onClick={() => setMergeModalOpen(false)}
                    className="flex-1 btn-tactile-cream py-2.5 text-xs"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleExecuteMerge}
                    disabled={!duplicateMergeId || duplicateMergeId === primaryMergeId}
                    className="flex-1 btn-tactile-orange py-2.5 text-xs disabled:opacity-50"
                  >
                    Confirm &amp; Merge
                  </button>
                </div>
          </div>
        </SmoothAccordion>
      </AdminModal>
    </div>
  );
};
