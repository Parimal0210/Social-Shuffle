import React, { useState, useMemo, useEffect } from 'react';
import {
  Dices,
  LogIn,
  UserPlus,
  Search,
  Plus,
  Library,
  Pencil,
  Trash2,
  Share2,
  X,
  QrCode,
  Shuffle,
  CheckCircle2,
  UserCog,
  ChevronDown
} from 'lucide-react';
import { motion } from 'motion/react';
import { useApp } from '../../context/AppContext';
import { ConqueredGameEntry, Game } from '../../types';
import { AddConqueredGameModal } from './AddConqueredGameModal';
import { SocialShuffleLibraryModal } from './SocialShuffleLibraryModal';
import { PassportSnapshotModal } from './PassportSnapshotModal';
import {
  matchLibraryGame,
  normalizeGameTitle
} from '../../data/bggCatalog';
import { useEscapeKey } from '../../hooks/useEscapeKey';
import {
  SPRING_PLAYFUL,
  EASE_SETTLE,
  AdminModal,
  AnimatedNumber,
  DirectionalTabPanel,
  PopBanner
} from '../common/MotionPrimitives';
import {
  OTHER_PUNE_LOCALITY,
  PUNE_LOCALITIES,
  resolvePuneLocality,
  splitPuneLocality
} from '../../constants/puneLocalities';

type SectionTwoTab = 'all_conquered' | 'social_shuffle' | 'outside' | 'yet_to_play';

const PASSPORT_TABS: SectionTwoTab[] = [
  'all_conquered',
  'social_shuffle',
  'outside',
  'yet_to_play'
];

const INITIAL_VISIBLE_GAMES = 12;

interface PassportGameDisplayItem {
  key: string;
  name: string;
  genre: string;
  players: string;
  duration: string;
  datePlayed?: string;
  notes?: string;
  source: 'social_shuffle' | 'outside' | 'yet_to_play';
  libraryGame?: Game;
  entry?: ConqueredGameEntry;
}

const formatFriendlyDate = (raw?: string): string => {
  if (!raw) return '';
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return raw;
  return parsed.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });
};

export const ParticipantProfile: React.FC = () => {
  const {
    currentParticipant,
    games,
    events,
    registrations,
    isAuthenticated,
    openAuthModal,
    removeConqueredGame,
    updateParticipant
  } = useApp();

  // Game log view & filters
  const [activeViewTab, setActiveViewTabState] = useState<SectionTwoTab>('all_conquered');
  const [viewTabDirection, setViewTabDirection] = useState<number>(1);
  const [selectedGenreFilter, setSelectedGenreFilter] = useState<string>('All');
  const [collectionSearch, setCollectionSearch] = useState<string>('');
  const [showAllGames, setShowAllGames] = useState<boolean>(false);
  const [suggestedGame, setSuggestedGame] = useState<PassportGameDisplayItem | null>(null);

  const setActiveViewTab = (next: SectionTwoTab) => {
    setActiveViewTabState(prev => {
      if (prev !== next) {
        setViewTabDirection(PASSPORT_TABS.indexOf(next) >= PASSPORT_TABS.indexOf(prev) ? 1 : -1);
      }
      return next;
    });
    setShowAllGames(false);
    if (next !== 'yet_to_play') {
      setSuggestedGame(null);
    }
  };

  // Modals (Add/Edit Game, Library Directory, Shareable Snapshot, Edit Profile, Upcoming Pass)
  const [isConqueredModalOpen, setIsConqueredModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<ConqueredGameEntry | null>(null);
  const [prefillGame, setPrefillGame] = useState<{
    name: string;
    genre?: string;
    players?: string;
    duration?: string;
    libraryGameId?: string;
  } | null>(null);
  const [isLibraryModalOpen, setIsLibraryModalOpen] = useState(false);
  const [isSnapshotModalOpen, setIsSnapshotModalOpen] = useState(false);
  const [isPassModalOpen, setIsPassModalOpen] = useState(false);

  // Edit Profile modal state
  const [isEditProfileOpen, setIsEditProfileOpen] = useState(false);
  const [profileName, setProfileName] = useState('');
  const [profilePhone, setProfilePhone] = useState('');
  const [profileArea, setProfileArea] = useState('Koregaon Park');
  const [profileCustomArea, setProfileCustomArea] = useState('');
  const [profileBio, setProfileBio] = useState('');
  const [profileSavedNotice, setProfileSavedNotice] = useState(false);

  useEscapeKey(isEditProfileOpen, () => setIsEditProfileOpen(false));
  useEscapeKey(isPassModalOpen, () => setIsPassModalOpen(false));

  const openEditProfileModal = () => {
    setProfileName(currentParticipant.name || '');
    setProfilePhone(currentParticipant.phone || '');
    const split = splitPuneLocality(currentParticipant.area, 'Koregaon Park');
    setProfileArea(split.selectedArea);
    setProfileCustomArea(split.customArea);
    setProfileBio(currentParticipant.bio || '');
    setIsEditProfileOpen(true);
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = profileName.trim();
    if (!trimmedName) return;
    const resolvedArea = resolvePuneLocality(profileArea, profileCustomArea, 'Pune');
    if (profileArea === OTHER_PUNE_LOCALITY && !resolvedArea) return;

    updateParticipant(currentParticipant.id, {
      name: trimmedName,
      phone: profilePhone.trim(),
      area: resolvedArea || 'Pune',
      bio: profileBio.trim()
    });
    setIsEditProfileOpen(false);
    setProfileSavedNotice(true);
    window.setTimeout(() => setProfileSavedNotice(false), 3000);
  };

  const openAddConqueredModal = () => {
    setEditingEntry(null);
    setPrefillGame(null);
    setIsConqueredModalOpen(true);
  };

  // Build unified Passport datasets
  const {
    socialShuffleConqueredList,
    outsideConqueredList,
    overallConqueredList,
    yetToPlayLibraryList,
    playedLibraryIdSet
  } = useMemo(() => {
    const entries =
      isAuthenticated && Array.isArray(currentParticipant.conqueredGames)
        ? currentParticipant.conqueredGames
        : [];
    const libIdsFromProfile = new Set<string>(
      isAuthenticated ? currentParticipant.gamesPlayedIds || [] : []
    );

    const entryByLibId = new Map<string, ConqueredGameEntry>();
    const outsideByNormName = new Map<string, ConqueredGameEntry>();

    entries.forEach(entry => {
      const matchedLib =
        (entry.libraryGameId ? games.find(g => g.id === entry.libraryGameId) : undefined) ||
        matchLibraryGame(entry.name, games);

      if (matchedLib) {
        libIdsFromProfile.add(matchedLib.id);
        const existing = entryByLibId.get(matchedLib.id);
        if (!existing || (entry.datePlayed || '') >= (existing.datePlayed || '')) {
          entryByLibId.set(matchedLib.id, entry);
        }
      } else {
        const norm = normalizeGameTitle(entry.name);
        if (!norm) return;
        const existing = outsideByNormName.get(norm);
        if (!existing || (entry.datePlayed || '') >= (existing.datePlayed || '')) {
          outsideByNormName.set(norm, entry);
        }
      }
    });

    const socialItems: PassportGameDisplayItem[] = [];
    const yetToPlayItems: PassportGameDisplayItem[] = [];

    games.forEach(libGame => {
      if (libIdsFromProfile.has(libGame.id)) {
        const logged = entryByLibId.get(libGame.id);
        socialItems.push({
          key: `lib-${libGame.id}`,
          name: libGame.name,
          genre: logged?.genre || libGame.category || 'Strategy',
          players: logged?.players || libGame.players || '2-4 Players',
          duration: logged?.duration || libGame.duration || '30-60 mins',
          datePlayed: logged?.datePlayed,
          notes: logged?.notes,
          source: 'social_shuffle',
          libraryGame: libGame,
          entry: logged
        });
      } else {
        yetToPlayItems.push({
          key: `ytp-${libGame.id}`,
          name: libGame.name,
          genre: libGame.category || 'Strategy',
          players: libGame.players || '2-4 Players',
          duration: libGame.duration || '30-60 mins',
          source: 'yet_to_play',
          libraryGame: libGame
        });
      }
    });

    const outsideItems: PassportGameDisplayItem[] = Array.from(outsideByNormName.values()).map(entry => ({
      key: `out-${entry.id}`,
      name: entry.name,
      genre: entry.genre || 'Strategy',
      players: entry.players || '2-4 Players',
      duration: entry.duration || '45-60 mins',
      datePlayed: entry.datePlayed,
      notes: entry.notes,
      source: 'outside',
      entry
    }));

    const sortByDateDesc = (a: PassportGameDisplayItem, b: PassportGameDisplayItem) => {
      const da = a.datePlayed || '';
      const db = b.datePlayed || '';
      if (da !== db) return db.localeCompare(da);
      return a.name.localeCompare(b.name);
    };

    const overallItems = [...outsideItems, ...socialItems].sort(sortByDateDesc);
    socialItems.sort(sortByDateDesc);
    outsideItems.sort(sortByDateDesc);
    yetToPlayItems.sort((a, b) => a.name.localeCompare(b.name));

    return {
      socialShuffleConqueredList: socialItems,
      outsideConqueredList: outsideItems,
      overallConqueredList: overallItems,
      yetToPlayLibraryList: yetToPlayItems,
      playedLibraryIdSet: libIdsFromProfile
    };
  }, [isAuthenticated, currentParticipant.gamesPlayedIds, currentParticipant.conqueredGames, games]);

  // Earliest upcoming/active booked meetup for quick check-in access
  const nextBookedMeetup = useMemo(() => {
    if (!isAuthenticated) return null;
    const emailLower = (currentParticipant.email || '').trim().toLowerCase();
    const eventsById = new Map(events.map(ev => [ev.id, ev]));

    const upcomingRegs = registrations
      .filter(reg => {
        if (reg.attendanceStatus === 'Cancelled') return false;
        const matchesUser =
          reg.participantId === currentParticipant.id ||
          (emailLower && reg.participantEmail.trim().toLowerCase() === emailLower);
        if (!matchesUser) return false;
        const ev = eventsById.get(reg.eventId);
        return Boolean(ev && (ev.status === 'upcoming' || ev.status === 'active'));
      })
      .map(reg => ({ reg, event: eventsById.get(reg.eventId)! }))
      .sort((a, b) => (a.event.date || '').localeCompare(b.event.date || ''));

    return upcomingRegs[0] || null;
  }, [isAuthenticated, currentParticipant.id, currentParticipant.email, registrations, events]);

  const currentTabItems = useMemo(() => {
    switch (activeViewTab) {
      case 'social_shuffle':
        return socialShuffleConqueredList;
      case 'outside':
        return outsideConqueredList;
      case 'yet_to_play':
        return yetToPlayLibraryList;
      case 'all_conquered':
      default:
        return overallConqueredList;
    }
  }, [
    activeViewTab,
    overallConqueredList,
    socialShuffleConqueredList,
    outsideConqueredList,
    yetToPlayLibraryList
  ]);

  const availableGenresForTab = useMemo(() => {
    const set = new Set<string>(['All']);
    currentTabItems.forEach(item => {
      if (item.genre) set.add(item.genre);
    });
    return Array.from(set);
  }, [currentTabItems]);

  useEffect(() => {
    if (selectedGenreFilter !== 'All' && !availableGenresForTab.includes(selectedGenreFilter)) {
      setSelectedGenreFilter('All');
    }
  }, [availableGenresForTab, selectedGenreFilter]);

  const filteredSectionItems = useMemo(() => {
    const q = collectionSearch.trim().toLowerCase();
    return currentTabItems.filter(item => {
      if (selectedGenreFilter !== 'All' && item.genre !== selectedGenreFilter) return false;
      if (q) {
        const hitName = item.name.toLowerCase().includes(q);
        const hitGenre = item.genre.toLowerCase().includes(q);
        const hitNotes = (item.notes || '').toLowerCase().includes(q);
        if (!hitName && !hitGenre && !hitNotes) return false;
      }
      return true;
    });
  }, [currentTabItems, selectedGenreFilter, collectionSearch]);

  const passportSnapshotInput = useMemo(() => {
    const emailLower = (currentParticipant.email || '').trim().toLowerCase();
    const attendedEventIds = new Set<string>();
    registrations.forEach(reg => {
      if (reg.attendanceStatus !== 'Checked In') return;
      const matchesParticipant =
        reg.participantId === currentParticipant.id ||
        (emailLower && reg.participantEmail.trim().toLowerCase() === emailLower);
      if (matchesParticipant && reg.eventId) {
        attendedEventIds.add(reg.eventId);
      }
    });
    const eventsAttended = Math.max(
      currentParticipant.totalEventsAttended || 0,
      attendedEventIds.size
    );

    const genreCounts = new Map<string, number>();
    overallConqueredList.forEach(item => {
      const g = (item.genre || 'Strategy').trim();
      genreCounts.set(g, (genreCounts.get(g) || 0) + 1);
    });
    const topGenres = Array.from(genreCounts.entries())
      .map(([genre, count]) => ({ genre, count }))
      .sort((a, b) => b.count - a.count || a.genre.localeCompare(b.genre));

    const recentGames = overallConqueredList.slice(0, 5).map(item => ({
      name: item.name,
      genre: item.genre,
      sourceLabel: item.source === 'social_shuffle' ? 'Social Shuffle Library' : 'Outside Library',
      datePlayed: item.datePlayed
    }));

    return {
      playerName: currentParticipant.name || 'Social Shuffle Player',
      bio: currentParticipant.bio,
      totalConquered: overallConqueredList.length,
      socialShufflePlayed: socialShuffleConqueredList.length,
      totalLibraryGames: games.length,
      outsideLibraryPlayed: outsideConqueredList.length,
      eventsAttended,
      topGenres,
      recentGames
    };
  }, [
    currentParticipant,
    registrations,
    overallConqueredList,
    socialShuffleConqueredList.length,
    outsideConqueredList.length,
    games.length
  ]);

  const openModalForLibraryOrEdit = (item: PassportGameDisplayItem) => {
    if (item.entry) {
      setPrefillGame(null);
      setEditingEntry(item.entry);
      setIsConqueredModalOpen(true);
    } else {
      setEditingEntry(null);
      setPrefillGame({
        name: item.name,
        genre: item.genre,
        players: item.players,
        duration: item.duration,
        libraryGameId: item.libraryGame?.id
      });
      setIsConqueredModalOpen(true);
    }
  };

  const handlePickRandomUnplayed = () => {
    const pool = filteredSectionItems.length > 0 ? filteredSectionItems : yetToPlayLibraryList;
    if (pool.length === 0) return;
    const candidates =
      pool.length > 1 && suggestedGame
        ? pool.filter(item => item.key !== suggestedGame.key)
        : pool;
    const pick = candidates[Math.floor(Math.random() * candidates.length)];
    setSuggestedGame(pick);
  };

  const libraryProgressPct =
    games.length > 0 ? Math.round((socialShuffleConqueredList.length / games.length) * 100) : 0;
  const topGenreName = passportSnapshotInput.topGenres[0]?.genre;
  const isFiltering = collectionSearch.trim() !== '' || selectedGenreFilter !== 'All';
  const visibleItems =
    showAllGames || isFiltering
      ? filteredSectionItems
      : filteredSectionItems.slice(0, INITIAL_VISIBLE_GAMES);
  const hiddenCount = Math.max(0, filteredSectionItems.length - visibleItems.length);

  // GUEST VIEW — Clean, uncluttered Gaming Passport overview
  if (!isAuthenticated) {
    return (
      <div className="max-w-4xl mx-auto pb-20 md:pb-10">
        <div className="card-cushion p-6 sm:p-10 space-y-8">
          <div className="space-y-2.5 max-w-2xl">
            <h1 className="text-2xl sm:text-4xl font-extrabold text-[#1B1D2A] tracking-tight font-heading text-balance">
              Your Board Gaming Passport
            </h1>
            <p className="text-sm sm:text-base text-[#4A4C5C] leading-relaxed">
              Log every game you play at Social Shuffle meetups or home nights, track our Pune library, and share your stats in one tap.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 py-6 border-y border-[#1B1D2A]/10">
            <div className="space-y-1">
              <h2 className="text-sm font-bold text-[#1B1D2A] font-heading">
                One log for every play
              </h2>
              <p className="text-xs text-[#6B6E80] leading-relaxed">
                Search titles to auto-fill genre, players, and playtime, with optional session notes.
              </p>
            </div>
            <div className="space-y-1 sm:border-l sm:border-[#1B1D2A]/10 sm:pl-6">
              <h2 className="text-sm font-bold text-[#1B1D2A] font-heading">
                Library checklist
              </h2>
              <p className="text-xs text-[#6B6E80] leading-relaxed">
                See which of our {games.length} meetup games you&apos;ve tried and what&apos;s left on the shelf.
              </p>
            </div>
            <div className="space-y-1 sm:border-l sm:border-[#1B1D2A]/10 sm:pl-6">
              <h2 className="text-sm font-bold text-[#1B1D2A] font-heading">
                Meetup passes &amp; snapshot
              </h2>
              <p className="text-xs text-[#6B6E80] leading-relaxed">
                Pull up your check-in QR pass on Sunday and share your player card anytime.
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <p className="text-xs text-[#6B6E80]">
              Free for all Social Shuffle Pune members.
            </p>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              <motion.button
                type="button"
                id="passport-gate-btn-signin"
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.96 }}
                transition={SPRING_PLAYFUL}
                onClick={() => openAuthModal('login')}
                className="btn-tactile-cream px-5 py-2.5 font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <LogIn className="w-3.5 h-3.5 text-[#E85D1A]" />
                <span>Sign In</span>
              </motion.button>

              <motion.button
                type="button"
                id="passport-gate-btn-register"
                whileHover={{ y: -2, scale: 1.02 }}
                whileTap={{ scale: 0.96 }}
                transition={SPRING_PLAYFUL}
                onClick={() => openAuthModal('register')}
                className="btn-tactile-orange px-6 py-2.5 font-heading font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <UserPlus className="w-4 h-4" />
                <span>Create Gaming Passport</span>
              </motion.button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-20 md:pb-10">
      {/* Profile Saved Confirmation */}
      <PopBanner show={profileSavedNotice}>
        <div className="px-4 py-3 rounded-2xl bg-[#E6F4EE] border border-[#226F53]/25 text-xs font-semibold text-[#1B5E44] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#226F53] shrink-0" />
          <span>Profile updated.</span>
        </div>
      </PopBanner>

      {/* PASSPORT IDENTITY & COMPACT 3-STAT SUMMARY */}
      <section
        aria-label="Member profile summary"
        className="p-6 sm:p-7 rounded-[26px] bg-[#182A5C] text-[#FDFCF4] border border-[#0C1740] shadow-[0_14px_30px_-16px_rgba(12,23,64,0.45)] space-y-6"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/15 pb-5">
          <div className="flex items-center gap-4 min-w-0">
            <div className="w-13 h-13 rounded-2xl bg-[#E85D1A] shadow-[0_3px_0_#9B3708] flex items-center justify-center text-2xl font-black text-white shrink-0 font-heading transition-transform duration-200 hover:-rotate-6 hover:scale-105">
              {currentParticipant.name?.[0]?.toUpperCase() || 'P'}
            </div>
            <div className="min-w-0 space-y-0.5">
              <h1 className="text-2xl sm:text-3xl font-extrabold text-[#FDFCF4] tracking-tight font-heading truncate">
                {currentParticipant.name}
              </h1>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#D9E0F7] tabular-nums">
                <span>{currentParticipant.area || 'Pune'}</span>
                <span className="text-white/30" aria-hidden="true">·</span>
                <span>Joined {formatFriendlyDate(currentParticipant.joinedDate) || currentParticipant.joinedDate}</span>
              </div>
              {currentParticipant.bio && (
                <p className="text-xs text-[#C7D2FE] pt-1 max-w-xl leading-relaxed line-clamp-2">
                  {currentParticipant.bio}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <motion.button
              type="button"
              id="btn-edit-participant-profile"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.96 }}
              transition={SPRING_PLAYFUL}
              onClick={openEditProfileModal}
              className="px-4 py-2.5 rounded-full bg-white/10 hover:bg-white/18 border border-white/20 text-[#FDFCF4] text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <UserCog className="w-3.5 h-3.5 text-[#F8D987]" />
              <span>Edit Profile</span>
            </motion.button>

            <motion.button
              type="button"
              id="btn-share-passport"
              whileHover={{ y: -2, scale: 1.02 }}
              whileTap={{ scale: 0.96 }}
              transition={SPRING_PLAYFUL}
              onClick={() => setIsSnapshotModalOpen(true)}
              className="btn-tactile-orange px-4.5 py-2.5 text-xs font-heading font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>Share Snapshot</span>
            </motion.button>
          </div>
        </div>

        {/* Clean 3-Column Unboxed Metrics */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 sm:gap-6 tabular-nums">
          <div className="flex items-baseline justify-between sm:block">
            <div className="text-xs font-semibold text-[#C7D2FE]">Games Played</div>
            <div className="flex items-baseline gap-2 sm:mt-1">
              <span className="text-2xl sm:text-3xl font-extrabold text-[#FDFCF4] font-heading">
                <AnimatedNumber value={overallConqueredList.length} />
              </span>
              {outsideConqueredList.length > 0 && (
                <span className="text-[11px] text-[#C7D2FE]">
                  ({outsideConqueredList.length} outside)
                </span>
              )}
            </div>
          </div>

          <div className="sm:border-l sm:border-white/15 sm:pl-6 space-y-2">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-xs font-semibold text-[#6EE7B7]">Library Progress</span>
              <span className="text-[11px] font-mono text-[#F8D987]">{libraryProgressPct}%</span>
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl sm:text-3xl font-extrabold text-[#F8D987] font-heading">
                <AnimatedNumber value={socialShuffleConqueredList.length} />
              </span>
              <span className="text-sm font-semibold text-white/60">/ {games.length}</span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-white/12 overflow-hidden">
              <motion.div
                initial={{ scaleX: 0 }}
                animate={{
                  scaleX: games.length > 0 ? Math.min(1, socialShuffleConqueredList.length / games.length) : 0
                }}
                transition={{ duration: 0.65, ease: EASE_SETTLE }}
                className="h-full w-full rounded-full bg-[#F8D987] origin-left"
              />
            </div>
          </div>

          <div className="sm:border-l sm:border-white/15 sm:pl-6 flex items-baseline justify-between sm:block">
            <div className="text-xs font-semibold text-[#C7D2FE]">Meetups Attended</div>
            <div className="flex items-baseline gap-2 sm:mt-1 flex-wrap">
              <span className="text-2xl sm:text-3xl font-extrabold text-[#FDFCF4] font-heading">
                <AnimatedNumber value={passportSnapshotInput.eventsAttended} />
              </span>
              {topGenreName && (
                <span className="text-[11px] text-[#C7D2FE]">
                  · Top: {topGenreName}
                </span>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* CONTEXTUAL NEXT MEETUP PASS (only rendered when member has an upcoming booking) */}
      {nextBookedMeetup && (
        <motion.section
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, ease: EASE_SETTLE }}
          aria-label="Next booked meetup"
          className="px-5 py-4 card-cushion flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="min-w-0 space-y-0.5">
            <div className="text-[11px] font-bold text-[#226F53]">
              Next Booked Meetup · {nextBookedMeetup.reg.paymentStatus}
            </div>
            <h2 className="text-sm sm:text-base font-heading font-extrabold text-[#1B1D2A] truncate">
              {nextBookedMeetup.event.title}
            </h2>
            <p className="text-xs text-[#6B6E80] tabular-nums">
              {nextBookedMeetup.event.time} · {nextBookedMeetup.event.venue} · {nextBookedMeetup.reg.paxCount}{' '}
              {nextBookedMeetup.reg.paxCount === 1 ? 'seat' : 'seats'}
            </p>
          </div>

          {(nextBookedMeetup.reg.qrCodeUrl || nextBookedMeetup.reg.qrCodeToken) && (
            <motion.button
              type="button"
              whileHover={{ y: -1, scale: 1.02 }}
              whileTap={{ scale: 0.96 }}
              transition={SPRING_PLAYFUL}
              onClick={() => setIsPassModalOpen(true)}
              className="btn-tactile-cream px-4 py-2 text-xs font-bold inline-flex items-center gap-1.5 self-start sm:self-center shrink-0 cursor-pointer whitespace-nowrap"
            >
              <QrCode className="w-3.5 h-3.5 text-[#182A5C]" />
              <span>View Entry Pass</span>
            </motion.button>
          )}
        </motion.section>
      )}

      {/* GAME LOG & LIBRARY PROGRESS */}
      <section
        aria-label="Your game log and library checklist"
        className="p-5 sm:p-7 card-cushion space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <h2 className="text-lg sm:text-xl font-extrabold text-[#1B1D2A] font-heading">
              Your Game Log
            </h2>
            <p className="text-xs text-[#6B6E80] tabular-nums">
              {overallConqueredList.length} played · {yetToPlayLibraryList.length} left to try in the Social Shuffle library
            </p>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
            <motion.button
              type="button"
              id="btn-view-social-shuffle-library"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.96 }}
              transition={SPRING_PLAYFUL}
              onClick={() => setIsLibraryModalOpen(true)}
              className="btn-tactile-cream px-3.5 py-2.5 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer tabular-nums whitespace-nowrap shrink-0"
            >
              <Library className="w-3.5 h-3.5 text-[#226F53]" />
              <span>Library ({games.length})</span>
            </motion.button>

            <motion.button
              type="button"
              id="btn-open-add-conquered-game"
              whileHover={{ y: -2, scale: 1.02 }}
              whileTap={{ scale: 0.96 }}
              transition={SPRING_PLAYFUL}
              onClick={openAddConqueredModal}
              className="btn-tactile-orange px-4.5 py-2.5 text-xs font-heading font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Log Game</span>
            </motion.button>
          </div>
        </div>

        {/* Clean 4-Tab Segmented Switcher */}
        <div className="flex items-center gap-1.5 p-1.5 bg-[#F7F1E3] border border-[#1B1D2A]/10 rounded-full overflow-x-auto scrollbar-none">
          {(
            [
              {
                id: 'all_conquered' as SectionTwoTab,
                label: 'All Played',
                count: overallConqueredList.length
              },
              {
                id: 'social_shuffle' as SectionTwoTab,
                label: 'Social Shuffle',
                count: socialShuffleConqueredList.length
              },
              {
                id: 'outside' as SectionTwoTab,
                label: 'Outside',
                count: outsideConqueredList.length
              },
              {
                id: 'yet_to_play' as SectionTwoTab,
                label: 'Yet to Play',
                count: yetToPlayLibraryList.length
              }
            ] as const
          ).map(tab => {
            const isActive = activeViewTab === tab.id;
            return (
              <motion.button
                key={tab.id}
                type="button"
                whileTap={{ scale: 0.95 }}
                onClick={() => setActiveViewTab(tab.id)}
                className={`relative flex-1 min-w-fit px-3.5 py-2 rounded-full text-xs font-bold transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer tabular-nums ${
                  isActive
                    ? 'text-[#FDFCF4]'
                    : 'text-[#4A4C5C] hover:text-[#1B1D2A] hover:bg-white/60'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="passport-view-tab-pill"
                    transition={SPRING_PLAYFUL}
                    className="absolute inset-0 rounded-full bg-[#182A5C] shadow-[0_2px_0_#0C1740]"
                  />
                )}
                <span className="relative z-10">{tab.label}</span>
                <span
                  className={`relative z-10 text-[11px] ${
                    isActive ? 'text-[#F8D987]' : 'text-[#6B6E80]'
                  }`}
                >
                  {tab.count}
                </span>
              </motion.button>
            );
          })}
        </div>

        {/* Compact Single-Row Toolbar: Search + Genre Select + Random Pick on Yet to Play */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
          <div className="relative flex-1 sm:max-w-xs">
            <Search className="w-4 h-4 text-[#8C8F9E] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder={
                activeViewTab === 'yet_to_play'
                  ? 'Search unplayed library games...'
                  : 'Search games or notes...'
              }
              value={collectionSearch}
              onChange={e => setCollectionSearch(e.target.value)}
              className="w-full pl-10 pr-8 py-2 bg-[#FDFCF4] border border-[#1B1D2A]/14 rounded-xl text-xs text-[#1B1D2A] placeholder-[#8C8F9E] focus:outline-none focus:border-[#182A5C] transition-colors"
            />
            {collectionSearch && (
              <button
                type="button"
                onClick={() => setCollectionSearch('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8C8F9E] hover:text-[#1B1D2A] p-0.5 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {availableGenresForTab.length > 2 && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 sm:pb-0 scrollbar-none flex-1">
              {availableGenresForTab.map(genre => {
                const isSelected = selectedGenreFilter === genre;
                return (
                  <motion.button
                    key={genre}
                    type="button"
                    whileTap={{ scale: 0.94 }}
                    onClick={() => setSelectedGenreFilter(genre)}
                    className={`relative px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      isSelected
                        ? 'text-white'
                        : 'bg-[#FDFCF4] text-[#4A4C5C] hover:text-[#1B1D2A] hover:bg-[#F7F1E3] border border-[#1B1D2A]/12'
                    }`}
                  >
                    {isSelected && (
                      <motion.span
                        layoutId="passport-genre-pill"
                        transition={SPRING_PLAYFUL}
                        className="absolute inset-0 rounded-full bg-[#E85D1A] shadow-[0_2px_0_#A63C08]"
                        aria-hidden="true"
                      />
                    )}
                    <span className="relative z-10">{genre}</span>
                  </motion.button>
                );
              })}
            </div>
          )}

          {activeViewTab === 'yet_to_play' && yetToPlayLibraryList.length > 1 && (
            <motion.button
              type="button"
              whileHover={{ y: -1, scale: 1.02 }}
              whileTap={{ scale: 0.95 }}
              transition={SPRING_PLAYFUL}
              onClick={handlePickRandomUnplayed}
              className="px-3.5 py-2 rounded-xl bg-[#F7F1E3] hover:bg-[#EFE7D4] border border-[#1B1D2A]/12 text-[#182A5C] text-xs font-bold inline-flex items-center gap-1.5 self-start sm:self-auto shrink-0 whitespace-nowrap cursor-pointer"
            >
              <Shuffle className="w-3.5 h-3.5 text-[#E85D1A]" />
              <span>Suggest Next Game</span>
            </motion.button>
          )}
        </div>

        {/* Random Unplayed Suggestion Banner */}
        <PopBanner show={Boolean(suggestedGame && activeViewTab === 'yet_to_play')}>
          {suggestedGame && (
            <div className="px-4 py-3.5 rounded-2xl bg-[#FEF4D6] border border-[#F4B63F]/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[11px] font-bold text-[#945D06]">
                  Try this at your next meetup
                </div>
                <div className="text-sm font-heading font-extrabold text-[#1B1D2A] truncate">
                  {suggestedGame.name}
                </div>
                <div className="text-xs text-[#6E4400] tabular-nums">
                  {suggestedGame.genre} · {suggestedGame.players} · {suggestedGame.duration}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handlePickRandomUnplayed}
                  className="px-3 py-1.5 rounded-full bg-white hover:bg-[#FDFCF4] border border-[#945D06]/25 text-xs font-bold text-[#6E4400] cursor-pointer whitespace-nowrap"
                >
                  Shuffle Again
                </button>
                <button
                  type="button"
                  onClick={() => openModalForLibraryOrEdit(suggestedGame)}
                  className="px-3.5 py-1.5 rounded-full bg-[#E85D1A] hover:bg-[#C94D12] text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                >
                  Mark Played
                </button>
              </div>
            </div>
          )}
        </PopBanner>

        {/* Results Grid — Lead directly with title, clean unboxed metadata, no inner scroll trap */}
        <DirectionalTabPanel
          tabKey={`${activeViewTab}-${selectedGenreFilter}`}
          direction={viewTabDirection}
          axis="x"
        >
          {filteredSectionItems.length === 0 ? (
            <div className="py-10 px-6 text-center rounded-[18px] bg-[#F7F1E3]/70 border border-[#1B1D2A]/8 space-y-2.5">
              <Dices className="w-6 h-6 text-[#6B6E80] mx-auto" />
              <p className="text-xs font-medium text-[#4A4C5C]">
                {currentTabItems.length === 0
                  ? activeViewTab === 'yet_to_play'
                    ? 'You have played every game in the Social Shuffle library.'
                    : activeViewTab === 'outside'
                    ? 'No outside games logged yet.'
                    : 'No games logged here yet.'
                  : 'No games match your search or genre filter.'}
              </p>
              {isFiltering ? (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedGenreFilter('All');
                    setCollectionSearch('');
                  }}
                  className="text-xs font-bold text-[#E85D1A] hover:underline cursor-pointer"
                >
                  Reset filters
                </button>
              ) : activeViewTab !== 'yet_to_play' ? (
                <button
                  type="button"
                  onClick={openAddConqueredModal}
                  className="text-xs font-bold text-[#E85D1A] hover:underline cursor-pointer"
                >
                  Log your first game
                </button>
              ) : null}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {visibleItems.map((item, idx) => {
                  const isYetToPlay = item.source === 'yet_to_play';
                  const isLibrary = item.source === 'social_shuffle';

                  return (
                    <motion.div
                      key={item.key}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{
                        duration: 0.2,
                        delay: Math.min(idx * 0.02, 0.18),
                        ease: EASE_SETTLE
                      }}
                      className="p-4 rounded-[18px] bg-[#FDFCF4] border border-[#1B1D2A]/10 hover:border-[#182A5C]/25 transition-colors flex flex-col justify-between gap-2"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 space-y-1">
                          <h3 className="text-sm sm:text-base font-bold text-[#1B1D2A] font-heading truncate">
                            {item.name}
                          </h3>
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#6B6E80] tabular-nums">
                            <span className="font-medium text-[#4A4C5C]">{item.genre}</span>
                            <span aria-hidden="true">·</span>
                            <span>{item.players}</span>
                            <span aria-hidden="true">·</span>
                            <span>{item.duration}</span>
                            {activeViewTab === 'all_conquered' && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span
                                  className={
                                    isLibrary
                                      ? 'font-semibold text-[#226F53]'
                                      : 'font-semibold text-[#945D06]'
                                  }
                                >
                                  {isLibrary ? 'Social Shuffle' : 'Outside'}
                                </span>
                              </>
                            )}
                            {item.datePlayed && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>{formatFriendlyDate(item.datePlayed)}</span>
                              </>
                            )}
                          </div>
                        </div>

                        {isYetToPlay ? (
                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.94 }}
                            onClick={() => openModalForLibraryOrEdit(item)}
                            className="shrink-0 px-3 py-1.5 rounded-full bg-[#FDE4CF] hover:bg-[#E85D1A] text-[#B8430D] hover:text-white text-[11px] font-bold inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Mark Played</span>
                          </motion.button>
                        ) : (
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => openModalForLibraryOrEdit(item)}
                              title={item.entry ? 'Edit date or notes' : 'Add date or notes'}
                              className="p-1.5 rounded-full bg-white hover:bg-[#F7F1E3] border border-[#1B1D2A]/12 text-[#6B6E80] hover:text-[#1B1D2A] transition-colors cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            {item.entry && (
                              <button
                                type="button"
                                onClick={() => removeConqueredGame(item.entry!.id)}
                                title="Remove entry"
                                className="p-1.5 rounded-full bg-white hover:bg-[#FDE8E8] border border-[#1B1D2A]/12 hover:border-[#D61E26]/35 text-[#6B6E80] hover:text-[#D61E26] transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        )}
                      </div>

                      {item.notes && (
                        <p className="text-xs text-[#4A4C5C] border-t border-[#1B1D2A]/8 pt-2 leading-relaxed">
                          {item.notes}
                        </p>
                      )}
                    </motion.div>
                  );
                })}
              </div>

              {!isFiltering && filteredSectionItems.length > INITIAL_VISIBLE_GAMES && (
                <div className="flex justify-center pt-1">
                  <button
                    type="button"
                    onClick={() => setShowAllGames(prev => !prev)}
                    className="px-4 py-2 rounded-full bg-[#F7F1E3] hover:bg-[#EFE7D4] border border-[#1B1D2A]/12 text-xs font-bold text-[#182A5C] inline-flex items-center gap-1.5 transition-colors cursor-pointer tabular-nums"
                  >
                    <span>
                      {showAllGames
                        ? 'Show fewer'
                        : `Show ${hiddenCount} more ${hiddenCount === 1 ? 'game' : 'games'}`}
                    </span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform duration-200 ${
                        showAllGames ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                </div>
              )}
            </div>
          )}
        </DirectionalTabPanel>
      </section>

      {/* Edit Profile Modal */}
      <AdminModal
        isOpen={isEditProfileOpen}
        onClose={() => setIsEditProfileOpen(false)}
        panelClassName="max-w-md p-6 space-y-5"
      >
        <div className="flex items-center justify-between pb-3 border-b border-[#1B1D2A]/10">
          <h3 className="text-base font-heading font-extrabold text-[#1B1D2A]">
            Edit Profile
          </h3>
          <button
            type="button"
            onClick={() => setIsEditProfileOpen(false)}
            className="text-[#6B6E80] hover:text-[#1B1D2A] p-1.5 rounded-full hover:bg-[#F7F1E3] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSaveProfile} className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-[#4A4C5C] mb-1">Display Name</label>
            <input
              type="text"
              required
              value={profileName}
              onChange={e => setProfileName(e.target.value)}
              placeholder="Your name"
              className="w-full bg-white border border-[#1B1D2A]/16 rounded-xl px-3.5 py-2.5 text-[#1B1D2A] focus:outline-none focus:border-[#182A5C]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#4A4C5C] mb-1">Phone</label>
              <input
                type="tel"
                value={profilePhone}
                onChange={e => setProfilePhone(e.target.value)}
                placeholder="+91 98XXXXXXXX"
                className="w-full bg-white border border-[#1B1D2A]/16 rounded-xl px-3.5 py-2.5 text-[#1B1D2A] focus:outline-none focus:border-[#182A5C]"
              />
            </div>

            <div>
              <label className="block font-semibold text-[#4A4C5C] mb-1">Pune Locality</label>
              <select
                value={profileArea}
                onChange={e => {
                  const next = e.target.value;
                  setProfileArea(next);
                  if (next !== OTHER_PUNE_LOCALITY) {
                    setProfileCustomArea('');
                  }
                }}
                className="w-full bg-white border border-[#1B1D2A]/16 rounded-xl px-3.5 py-2.5 text-[#1B1D2A] focus:outline-none focus:border-[#182A5C]"
              >
                {PUNE_LOCALITIES.map(area => (
                  <option key={area} value={area}>
                    {area}
                  </option>
                ))}
                <option value={OTHER_PUNE_LOCALITY}>
                  Other area in Pune (Specify...)
                </option>
              </select>
            </div>

            {profileArea === OTHER_PUNE_LOCALITY && (
              <div className="sm:col-span-2 animate-in fade-in slide-in-from-top-1 duration-150">
                <label className="block font-semibold text-[#4A4C5C] mb-1">
                  Enter your Pune locality <span className="text-[#E85D1A]">*</span>
                </label>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={profileCustomArea}
                  onChange={e => setProfileCustomArea(e.target.value)}
                  placeholder="e.g. Kharadi, Pimple Saudagar, Pashan, NIBM, Balewadi..."
                  className="w-full bg-white border border-[#E85D1A]/45 rounded-xl px-3.5 py-2.5 text-[#1B1D2A] placeholder:text-[#8C8F9E] focus:outline-none focus:border-[#182A5C]"
                />
              </div>
            )}
          </div>

          <div>
            <label className="block font-semibold text-[#4A4C5C] mb-1">
              Short Bio <span className="font-normal text-[#8C8F9E]">(optional)</span>
            </label>
            <textarea
              rows={2}
              maxLength={160}
              value={profileBio}
              onChange={e => setProfileBio(e.target.value)}
              placeholder="Favorite game night vibe or go-to genre..."
              className="w-full bg-white border border-[#1B1D2A]/16 rounded-xl p-3 text-[#1B1D2A] placeholder:text-[#8C8F9E] focus:outline-none focus:border-[#182A5C]"
            />
          </div>

          {currentParticipant.email && (
            <p className="text-[11px] text-[#6B6E80]">
              Account email: <span className="font-mono text-[#1B1D2A]">{currentParticipant.email}</span>
            </p>
          )}

          <div className="flex gap-2.5 pt-2 border-t border-[#1B1D2A]/10">
            <button
              type="button"
              onClick={() => setIsEditProfileOpen(false)}
              className="btn-tactile-cream flex-1 py-2.5 text-xs cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn-tactile-orange flex-1 py-2.5 text-xs cursor-pointer"
            >
              Save Changes
            </button>
          </div>
        </form>
      </AdminModal>

      {/* Upcoming Meetup Entry Pass Modal */}
      <AdminModal
        isOpen={Boolean(isPassModalOpen && nextBookedMeetup)}
        onClose={() => setIsPassModalOpen(false)}
        panelClassName="max-w-sm p-6 space-y-4 text-center"
      >
        {nextBookedMeetup && (
          <>
            <div className="flex items-center justify-between pb-3 border-b border-[#1B1D2A]/10 text-left">
              <div>
                <h3 className="text-base font-heading font-extrabold text-[#1B1D2A]">
                  Door Entry Pass
                </h3>
                <p className="text-[11px] text-[#6B6E80]">{nextBookedMeetup.event.title}</p>
              </div>
              <button
                type="button"
                onClick={() => setIsPassModalOpen(false)}
                className="text-[#6B6E80] hover:text-[#1B1D2A] p-1.5 rounded-full hover:bg-[#F7F1E3] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {nextBookedMeetup.reg.qrCodeUrl && (
              <div className="inline-block p-3 rounded-2xl bg-white border border-[#1B1D2A]/12">
                <img
                  src={nextBookedMeetup.reg.qrCodeUrl}
                  alt={`Entry pass QR code for ${nextBookedMeetup.event.title}`}
                  referrerPolicy="no-referrer"
                  className="w-44 h-44 object-contain"
                />
              </div>
            )}

            <div className="space-y-1 text-xs text-[#4A4C5C] tabular-nums">
              <div className="font-heading font-bold text-[#1B1D2A] text-sm">
                {nextBookedMeetup.reg.participantName} · {nextBookedMeetup.reg.paxCount}{' '}
                {nextBookedMeetup.reg.paxCount === 1 ? 'Seat' : 'Seats'}
              </div>
              <div>{nextBookedMeetup.event.time}</div>
              <div>{nextBookedMeetup.event.venue}</div>
              {nextBookedMeetup.reg.qrCodeToken && (
                <div className="pt-1 font-mono text-[11px] text-[#6B6E80]">
                  Pass ID: {nextBookedMeetup.reg.qrCodeToken}
                </div>
              )}
            </div>
          </>
        )}
      </AdminModal>

      {/* Add / Edit / Quick-Log Conquered Game Modal */}
      <AddConqueredGameModal
        isOpen={isConqueredModalOpen}
        onClose={() => {
          setIsConqueredModalOpen(false);
          setEditingEntry(null);
          setPrefillGame(null);
        }}
        initialGame={prefillGame}
        editingEntry={editingEntry}
      />

      {/* Social Shuffle Library Popup Modal */}
      <SocialShuffleLibraryModal
        isOpen={isLibraryModalOpen}
        onClose={() => setIsLibraryModalOpen(false)}
        games={games}
        playedLibraryIds={playedLibraryIdSet}
        onLogLibraryGame={game => {
          setIsLibraryModalOpen(false);
          setEditingEntry(null);
          setPrefillGame({
            name: game.name,
            genre: game.category,
            players: game.players,
            duration: game.duration,
            libraryGameId: game.id
          });
          setIsConqueredModalOpen(true);
        }}
      />

      {/* Shareable Gaming Passport Snapshot Modal */}
      <PassportSnapshotModal
        isOpen={isSnapshotModalOpen}
        onClose={() => setIsSnapshotModalOpen(false)}
        snapshotInput={passportSnapshotInput}
      />
    </div>
  );
};
