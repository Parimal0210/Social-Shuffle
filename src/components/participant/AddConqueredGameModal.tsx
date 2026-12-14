import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  X,
  Calendar,
  Users,
  Clock,
  CheckCircle2,
  ChevronDown,
  FileText,
  Tag,
  Search,
  Upload,
  FileSpreadsheet,
  ListPlus,
  Trash2,
  Loader2
} from 'lucide-react';
import { ConqueredGameEntry, Game } from '../../types';
import { useApp } from '../../context/AppContext';
import { useEscapeKey } from '../../hooks/useEscapeKey';
import {
  BoardGameCatalogEntry,
  fetchBoardGameDetails,
  lookupLocalCatalogGame,
  matchLibraryGame,
  searchBoardGameCatalog
} from '../../data/bggCatalog';
import {
  ParsedSpreadsheetResult,
  extractGamesFromSpreadsheetColumn,
  parseGameNamesFromText,
  parseSpreadsheetForGames,
  resolveImportedGamesWithBackend
} from '../../utils/conqueredGameImport';
import { motion } from 'motion/react';
import { SPRING_PLAYFUL, DirectionalTabPanel } from '../common/MotionPrimitives';

interface InitialGamePrefill {
  name: string;
  genre?: string;
  players?: string;
  duration?: string;
  libraryGameId?: string;
}

interface AddConqueredGameModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialGame?: InitialGamePrefill | null;
  editingEntry?: ConqueredGameEntry | null;
}

type ModalMode = 'single' | 'import';
type ImportSource = 'text' | 'excel';

export const AddConqueredGameModal: React.FC<AddConqueredGameModalProps> = ({
  isOpen,
  onClose,
  initialGame,
  editingEntry
}) => {
  const { games, currentParticipant, addConqueredGame, addConqueredGamesBulk, updateConqueredGame } = useApp();

  useEscapeKey(isOpen, onClose);

  const todayStr = new Date().toISOString().slice(0, 10);

  const [mode, setMode] = useState<ModalMode>('single');
  const [importSource, setImportSource] = useState<ImportSource>('text');

  // Single game state
  const [name, setName] = useState('');
  const [genre, setGenre] = useState('Strategy');
  const [players, setPlayers] = useState('2-4 Players');
  const [duration, setDuration] = useState('45-60 mins');
  const [hasLoadedSpecs, setHasLoadedSpecs] = useState(false);
  const [isLoadingDetails, setIsLoadingDetails] = useState(false);
  const [datePlayed, setDatePlayed] = useState(todayStr);
  const [notes, setNotes] = useState('');
  const [selectedLibraryId, setSelectedLibraryId] = useState<string | undefined>(undefined);
  const [isModalCollapsed, setIsModalCollapsed] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const [remoteCatalog, setRemoteCatalog] = useState<BoardGameCatalogEntry[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  // Bulk import state
  const [bulkText, setBulkText] = useState('');
  const [parsedSheet, setParsedSheet] = useState<ParsedSpreadsheetResult | null>(null);
  const [selectedColumnIndex, setSelectedColumnIndex] = useState<number>(0);
  const [isParsingFile, setIsParsingFile] = useState(false);
  const [isImporting, setIsImporting] = useState(false);

  const nameContainerRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const queryCacheRef = useRef<Map<string, BoardGameCatalogEntry[]>>(new Map());
  const pendingDetailsPromiseRef = useRef<Promise<{ genre: string; players: string; duration: string } | null> | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setIsModalCollapsed(false);
    setError(null);
    setSavedNotice(null);
    setShowSuggestions(false);
    setHighlightedIndex(0);
    setIsLoadingDetails(false);
    setIsParsingFile(false);
    setIsImporting(false);
    setMode('single');
    setImportSource('text');
    setBulkText('');
    setParsedSheet(null);
    setSelectedColumnIndex(0);
    pendingDetailsPromiseRef.current = null;

    if (editingEntry) {
      setName(editingEntry.name || '');
      setGenre(editingEntry.genre || 'Strategy');
      setPlayers(editingEntry.players || '2-4 Players');
      setDuration(editingEntry.duration || '45-60 mins');
      setDatePlayed(editingEntry.datePlayed || todayStr);
      setNotes(editingEntry.notes || '');
      setSelectedLibraryId(editingEntry.libraryGameId);
      setHasLoadedSpecs(true);
    } else if (initialGame) {
      setName(initialGame.name || '');
      setGenre(initialGame.genre || 'Strategy');
      setPlayers(initialGame.players || '2-4 Players');
      setDuration(initialGame.duration || '45-60 mins');
      setDatePlayed(todayStr);
      setNotes('');
      setSelectedLibraryId(initialGame.libraryGameId);
      setHasLoadedSpecs(true);
    } else {
      setName('');
      setGenre('Strategy');
      setPlayers('2-4 Players');
      setDuration('45-60 mins');
      setDatePlayed(todayStr);
      setNotes('');
      setSelectedLibraryId(undefined);
      setHasLoadedSpecs(false);
    }
  }, [isOpen, editingEntry, initialGame, todayStr]);

  // Warm cached daily catalog index when modal opens
  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    fetch('/api/catalog/boardgames')
      .then(res => (res.ok ? res.json() : null))
      .then(data => {
        if (active && Array.isArray(data?.games)) {
          setRemoteCatalog(data.games);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isOpen]);

  // Query daily 25,000+ server index as user types
  useEffect(() => {
    if (!isOpen || mode !== 'single') return;
    const clean = name.trim();
    if (clean.length < 2) return;

    const cached = queryCacheRef.current.get(clean.toLowerCase());
    if (cached) {
      setRemoteCatalog(prev => (prev.length >= cached.length ? prev : cached));
      return;
    }

    const timer = setTimeout(() => {
      fetch(`/api/catalog/boardgames?q=${encodeURIComponent(clean)}`)
        .then(res => (res.ok ? res.json() : null))
        .then(data => {
          if (Array.isArray(data?.games) && data.games.length > 0) {
            queryCacheRef.current.set(clean.toLowerCase(), data.games);
            setRemoteCatalog(prev => {
              const seen = new Set(prev.map(i => i.name.toLowerCase()));
              const merged = [...prev];
              for (const g of data.games) {
                if (!seen.has(g.name.toLowerCase())) {
                  seen.add(g.name.toLowerCase());
                  merged.push(g);
                }
              }
              return merged;
            });
          }
        })
        .catch(() => {});
    }, 100);

    return () => clearTimeout(timer);
  }, [isOpen, mode, name]);

  useEffect(() => {
    if (!showSuggestions) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (nameContainerRef.current && !nameContainerRef.current.contains(e.target as Node)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showSuggestions]);

  const suggestions = useMemo(() => {
    if (!name.trim()) return [];
    return searchBoardGameCatalog(name, games, remoteCatalog, 10);
  }, [name, games, remoteCatalog]);

  const liveMatchedLibraryGame: Game | undefined = useMemo(() => {
    if (selectedLibraryId) {
      const byId = games.find(g => g.id === selectedLibraryId);
      if (byId && byId.name.toLowerCase() === name.trim().toLowerCase()) {
        return byId;
      }
    }
    return matchLibraryGame(name, games);
  }, [name, selectedLibraryId, games]);

  const selectedSheetRowCount = useMemo(() => {
    if (!parsedSheet) return 0;
    return extractGamesFromSpreadsheetColumn(parsedSheet, selectedColumnIndex).length;
  }, [parsedSheet, selectedColumnIndex]);

  const handleSelectSuggestion = (item: BoardGameCatalogEntry) => {
    setName(item.name);
    setGenre(item.genre || 'Strategy');
    setPlayers(item.players || '2-4 Players');
    setDuration(item.duration || '45-60 mins');
    setSelectedLibraryId(item.libraryGameId);
    setHasLoadedSpecs(true);
    setShowSuggestions(false);
    setError(null);

    if (!item.inLibrary && !item.hasVerifiedSpecs && item.externalId) {
      setIsLoadingDetails(true);
      const promise = fetchBoardGameDetails(item.externalId).then(details => {
        if (details) {
          setGenre(details.genre);
          setPlayers(details.players);
          setDuration(details.duration);
        }
        setIsLoadingDetails(false);
        return details;
      });
      pendingDetailsPromiseRef.current = promise;
    } else {
      pendingDetailsPromiseRef.current = null;
    }
  };

  const handleNameKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!showSuggestions || suggestions.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex(prev => (prev + 1) % suggestions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex(prev => (prev - 1 + suggestions.length) % suggestions.length);
    } else if (e.key === 'Enter') {
      const chosen = suggestions[highlightedIndex];
      if (chosen) {
        e.preventDefault();
        handleSelectSuggestion(chosen);
      }
    } else if (e.key === 'Escape') {
      setShowSuggestions(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setSavedNotice(null);
    setIsParsingFile(true);
    try {
      const parsed = await parseSpreadsheetForGames(file, games);
      setParsedSheet(parsed);
      setSelectedColumnIndex(parsed.detectedColumnIndex);
    } catch (err: any) {
      setParsedSheet(null);
      setError(err?.message || 'Could not read the uploaded file. Please try an Excel (.xlsx, .xls) or CSV file.');
    } finally {
      setIsParsingFile(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleSingleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Please enter or select a board game name.');
      return;
    }

    let finalGenre = genre;
    let finalPlayers = players;
    let finalDuration = duration;

    // Auto-resolve metadata if a library/catalog match exists or a live detail fetch is in progress
    if (liveMatchedLibraryGame) {
      finalGenre = liveMatchedLibraryGame.category || 'Strategy';
      finalPlayers = liveMatchedLibraryGame.players || '2-4 Players';
      finalDuration = liveMatchedLibraryGame.duration || '45-60 mins';
    } else if (pendingDetailsPromiseRef.current) {
      const resolved = await Promise.race([
        pendingDetailsPromiseRef.current,
        new Promise<null>(resolve => setTimeout(() => resolve(null), 1500))
      ]);
      if (resolved) {
        finalGenre = resolved.genre;
        finalPlayers = resolved.players;
        finalDuration = resolved.duration;
      }
    } else if (!hasLoadedSpecs) {
      const localMatch = lookupLocalCatalogGame(trimmedName);
      if (localMatch) {
        finalGenre = localMatch.genre;
        finalPlayers = localMatch.players;
        finalDuration = localMatch.duration;
      }
    }

    const payload = {
      name: trimmedName,
      genre: finalGenre || 'Strategy',
      players: finalPlayers || '2-4 Players',
      duration: finalDuration || '45-60 mins',
      datePlayed: datePlayed || todayStr,
      notes: notes.trim(),
      libraryGameId: liveMatchedLibraryGame?.id || selectedLibraryId
    };

    if (editingEntry) {
      updateConqueredGame(editingEntry.id, payload);
      setSavedNotice('Game entry updated in your passport.');
    } else {
      addConqueredGame(payload);
      setSavedNotice('Game added to your passport!');
    }

    setTimeout(() => {
      onClose();
    }, 650);
  };

  const handleImportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSavedNotice(null);

    const rawNames =
      importSource === 'text'
        ? parseGameNamesFromText(bulkText, games)
        : parsedSheet
          ? extractGamesFromSpreadsheetColumn(parsedSheet, selectedColumnIndex)
          : [];

    if (rawNames.length === 0) {
      setError(
        importSource === 'text'
          ? 'Please enter at least one board game name.'
          : 'Please upload a file with game names to import.'
      );
      return;
    }

    setIsImporting(true);
    try {
      const existingNames: string[] = [];
      (currentParticipant.conqueredGames || []).forEach(entry => {
        if (entry.name) existingNames.push(entry.name);
      });
      (currentParticipant.gamesPlayedIds || []).forEach(gid => {
        const libGame = games.find(g => g.id === gid);
        if (libGame?.name) existingNames.push(libGame.name);
      });

      const resolvedGames = await resolveImportedGamesWithBackend(
        rawNames,
        games,
        existingNames,
        remoteCatalog
      );

      const { addedCount } = addConqueredGamesBulk(
        resolvedGames.map(item => ({
          name: item.name,
          genre: item.genre,
          players: item.players,
          duration: item.duration,
          datePlayed: datePlayed || todayStr,
          libraryGameId: item.libraryGameId
        }))
      );

      if (addedCount > 0) {
        setSavedNotice(
          `Imported ${addedCount} ${addedCount === 1 ? 'game' : 'games'} to your passport.`
        );
      } else {
        setSavedNotice('No new games to add from this list.');
      }

      setTimeout(() => {
        onClose();
      }, 850);
    } catch {
      setError('Something went wrong while importing. Please try again.');
    } finally {
      setIsImporting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-[#0C1740]/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 modal-backdrop-enter cursor-pointer"
    >
      <div
        onClick={e => e.stopPropagation()}
        className="bg-[#FDFCF4] border border-[#1B1D2A]/14 rounded-[26px] max-w-lg w-full flex flex-col max-h-[92vh] shadow-2xl overflow-hidden modal-panel-enter cursor-default"
      >
        {/* Header */}
        <div className="p-5 bg-[#F7F1E3] border-b border-[#1B1D2A]/10 relative">
          <div className="absolute top-4 right-4 flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setIsModalCollapsed(prev => !prev)}
              title={isModalCollapsed ? 'Expand modal' : 'Collapse modal'}
              className="p-2 rounded-full bg-white/70 hover:bg-white text-[#4A4C5C] hover:text-[#1B1D2A] transition-colors cursor-pointer"
            >
              <ChevronDown
                className={`w-4 h-4 transition-transform duration-150 ${
                  isModalCollapsed ? '' : 'rotate-180'
                }`}
              />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-full bg-white/70 hover:bg-white text-[#4A4C5C] hover:text-[#1B1D2A] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <h3 className="text-lg sm:text-xl font-heading font-extrabold text-[#1B1D2A] tracking-tight pr-20">
            {editingEntry ? 'Edit Conquered Game' : 'Add Conquered Board Game'}
          </h3>
          <p className="text-xs text-[#4A4C5C] mt-0.5 pr-20">
            Board Gaming Passport
          </p>

          {!editingEntry && !isModalCollapsed && (
            <div className="mt-4 inline-flex items-center p-1 rounded-full bg-[#FDFCF4] border border-[#1B1D2A]/12 gap-1">
              <motion.button
                type="button"
                id="tab-conquered-single"
                whileTap={{ scale: 0.96 }}
                onClick={() => {
                  setMode('single');
                  setError(null);
                  setSavedNotice(null);
                }}
                className={`relative px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                  mode === 'single'
                    ? 'text-[#FDFCF4]'
                    : 'text-[#4A4C5C] hover:text-[#1B1D2A]'
                }`}
              >
                {mode === 'single' && (
                  <motion.span
                    layoutId="conquered-modal-mode-pill"
                    transition={SPRING_PLAYFUL}
                    className="absolute inset-0 rounded-full bg-[#182A5C] shadow-[0_2px_0_#0C1740]"
                    aria-hidden="true"
                  />
                )}
                <span className="relative z-10">Single Game</span>
              </motion.button>
              <motion.button
                type="button"
                id="tab-conquered-import"
                whileTap={{ scale: 0.96 }}
                onClick={() => {
                  setMode('import');
                  setError(null);
                  setSavedNotice(null);
                }}
                className={`relative px-3.5 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                  mode === 'import'
                    ? 'text-[#FDFCF4]'
                    : 'text-[#4A4C5C] hover:text-[#1B1D2A]'
                }`}
              >
                {mode === 'import' && (
                  <motion.span
                    layoutId="conquered-modal-mode-pill"
                    transition={SPRING_PLAYFUL}
                    className="absolute inset-0 rounded-full bg-[#182A5C] shadow-[0_2px_0_#0C1740]"
                    aria-hidden="true"
                  />
                )}
                <ListPlus className="w-3.5 h-3.5 relative z-10" />
                <span className="relative z-10">Import Games</span>
              </motion.button>
            </div>
          )}
        </div>

        {!isModalCollapsed && (
          <div className="overflow-y-auto overflow-x-clip flex-1 min-h-0">
            <DirectionalTabPanel
              tabKey={mode}
              direction={mode === 'import' ? 1 : -1}
              axis="x"
            >
              {mode === 'single' && (
                <form onSubmit={handleSingleSubmit} className="p-5 space-y-4">
            {savedNotice && (
              <div className="p-3 rounded-2xl bg-[#E6F4EE] border border-[#226F53]/25 text-[#1B5E44] flex items-center gap-2 text-xs font-bold">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-[#226F53]" />
                <span>{savedNotice}</span>
              </div>
            )}

            {error && (
              <div className="p-3 rounded-2xl bg-[#FDE8E8] border border-[#D61E26]/25 text-[#9B1C1C] text-xs font-semibold">
                {error}
              </div>
            )}

            {/* Board Game Name with Daily Updated Auto-Suggest */}
            <div ref={nameContainerRef} className="relative space-y-1.5">
              <label className="text-xs font-bold text-[#1B1D2A] font-heading block">
                Board Game Name *
              </label>
              <div className="relative">
                <Search className="w-4 h-4 text-[#4A4C5C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="input-conquered-game-name"
                  type="text"
                  value={name}
                  onChange={e => {
                    const val = e.target.value;
                    setName(val);
                    setSelectedLibraryId(undefined);
                    setHasLoadedSpecs(false);
                    pendingDetailsPromiseRef.current = null;
                    const libMatch = matchLibraryGame(val, games);
                    if (libMatch) {
                      setGenre(libMatch.category);
                      setPlayers(libMatch.players);
                      setDuration(libMatch.duration);
                      setHasLoadedSpecs(true);
                    } else {
                      const local = lookupLocalCatalogGame(val);
                      if (local) {
                        setGenre(local.genre);
                        setPlayers(local.players);
                        setDuration(local.duration);
                        setHasLoadedSpecs(true);
                      }
                    }
                    setShowSuggestions(true);
                    setHighlightedIndex(0);
                    setError(null);
                  }}
                  onFocus={() => {
                    if (name.trim()) setShowSuggestions(true);
                  }}
                  onKeyDown={handleNameKeyDown}
                  placeholder="Type a board game name to select..."
                  autoComplete="off"
                  className="w-full pl-10 pr-4 py-2.5 bg-white border border-[#1B1D2A]/16 rounded-xl text-xs sm:text-sm text-[#1B1D2A] placeholder-[#8C8F9E] focus:outline-none focus:border-[#182A5C] transition-colors"
                />
              </div>

              {showSuggestions && suggestions.length > 0 && (
                <div className="absolute left-0 right-0 top-full mt-1.5 z-30 bg-white border border-[#1B1D2A]/14 rounded-2xl shadow-xl max-h-60 overflow-y-auto divide-y divide-[#1B1D2A]/8">
                  {suggestions.map((item, idx) => (
                    <button
                      key={`${item.name}-${idx}`}
                      type="button"
                      onMouseDown={e => {
                        e.preventDefault();
                        handleSelectSuggestion(item);
                      }}
                      className={`w-full px-3.5 py-2.5 text-left transition-colors flex items-center justify-between gap-3 cursor-pointer ${
                        idx === highlightedIndex
                          ? 'bg-[#F7F1E3] text-[#1B1D2A]'
                          : 'hover:bg-[#F7F1E3]/60 text-[#1B1D2A]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs sm:text-sm font-bold text-[#1B1D2A] truncate font-heading">
                          {item.name}
                        </div>
                        {(item.inLibrary || item.hasVerifiedSpecs) && (
                          <div className="flex items-center gap-2 text-[11px] text-[#4A4C5C] mt-0.5 tabular-nums">
                            <span className="text-[#1B1D2A] font-semibold">{item.genre}</span>
                            <span className="text-[#1B1D2A]/25">·</span>
                            <span>{item.players}</span>
                            <span className="text-[#1B1D2A]/25">·</span>
                            <span>{item.duration}</span>
                          </div>
                        )}
                      </div>
                      {item.inLibrary && (
                        <span className="shrink-0 text-[10px] font-bold text-[#226F53] bg-[#E6F4EE] border border-[#226F53]/25 px-2.5 py-0.5 rounded-full">
                          Social Shuffle
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              )}

              {/* Auto-Loaded Read-Only Specs Strip */}
              {(hasLoadedSpecs || liveMatchedLibraryGame) && name.trim() && (
                <div className="p-2.5 rounded-xl bg-[#F7F1E3] border border-[#1B1D2A]/10 flex flex-wrap items-center justify-between gap-2 text-[11px] tabular-nums">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[#4A4C5C]">
                    <span className="inline-flex items-center gap-1">
                      <Tag className="w-3.5 h-3.5 text-[#4A4C5C]" />
                      <span className="font-bold text-[#1B1D2A]">
                        {isLoadingDetails ? 'Loading...' : genre}
                      </span>
                    </span>
                    <span className="text-[#1B1D2A]/25" aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1">
                      <Users className="w-3.5 h-3.5 text-[#226F53]" />
                      <span>{isLoadingDetails ? '...' : players}</span>
                    </span>
                    <span className="text-[#1B1D2A]/25" aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-[#B87409]" />
                      <span>{isLoadingDetails ? '...' : duration}</span>
                    </span>
                  </div>
                  {liveMatchedLibraryGame && (
                    <span className="text-[#226F53] font-bold inline-flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Social Shuffle Library Match
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* Date Conquered */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#1B1D2A] font-heading flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[#E85D1A]" />
                <span>Date Conquered</span>
              </label>
              <input
                id="input-conquered-game-date"
                type="date"
                value={datePlayed}
                max={todayStr}
                onChange={e => setDatePlayed(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-white border border-[#1B1D2A]/16 rounded-xl text-xs sm:text-sm text-[#1B1D2A] tabular-nums focus:outline-none focus:border-[#182A5C] transition-colors"
              />
            </div>

            {/* Notes */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#1B1D2A] font-heading flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-[#4A4C5C]" />
                <span>Notes (Optional)</span>
              </label>
              <textarea
                id="input-conquered-game-notes"
                rows={3}
                value={notes}
                onChange={e => setNotes(e.target.value)}
                placeholder="Add anything memorable — score, expansion used, or who played..."
                className="w-full px-3.5 py-2.5 bg-white border border-[#1B1D2A]/16 rounded-xl text-xs sm:text-sm text-[#1B1D2A] placeholder-[#8C8F9E] focus:outline-none focus:border-[#182A5C] transition-colors resize-none"
              />
            </div>

            {/* Footer */}
            <div className="pt-3 border-t border-[#1B1D2A]/10 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-full hover:bg-[#F7F1E3] text-[#4A4C5C] hover:text-[#1B1D2A] text-xs font-bold transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                id="btn-submit-conquered-game"
                className="btn-tactile-orange px-5 py-2 font-heading font-bold text-xs flex items-center gap-2 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{editingEntry ? 'Save Changes' : 'Save to Passport'}</span>
              </button>
            </div>
                </form>
              )}

              {mode === 'import' && (
                <form onSubmit={handleImportSubmit} className="p-5 space-y-4">
            {savedNotice && (
              <div className="p-3 rounded-2xl bg-[#E6F4EE] border border-[#226F53]/25 text-[#1B5E44] flex items-center gap-2 text-xs font-bold">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-[#226F53]" />
                <span>{savedNotice}</span>
              </div>
            )}

            {error && (
              <div className="p-3 rounded-2xl bg-[#FDE8E8] border border-[#D61E26]/25 text-[#9B1C1C] text-xs font-semibold">
                {error}
              </div>
            )}

            {/* Import Method Switcher */}
            <div className="grid grid-cols-2 gap-2.5">
              <motion.button
                type="button"
                id="btn-import-source-text"
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.97 }}
                transition={{ duration: 0.16 }}
                onClick={() => {
                  setImportSource('text');
                  setError(null);
                }}
                className={`p-3.5 rounded-2xl border text-left transition-colors cursor-pointer ${
                  importSource === 'text'
                    ? 'bg-white border-[#E85D1A] text-[#1B1D2A] shadow-[0_3px_0_rgba(232,93,26,0.18)]'
                    : 'bg-[#F7F1E3] border-[#1B1D2A]/10 text-[#4A4C5C] hover:text-[#1B1D2A]'
                }`}
              >
                <div className="flex items-center gap-2 text-xs font-heading font-bold">
                  <FileText className={`w-4 h-4 ${importSource === 'text' ? 'text-[#E85D1A]' : 'text-[#4A4C5C]'}`} />
                  <span>Paste Game Names</span>
                </div>
                <p className="text-[11px] text-[#4A4C5C] mt-0.5">
                  One per line or comma-separated
                </p>
              </motion.button>

              <motion.button
                type="button"
                id="btn-import-source-excel"
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.97 }}
                transition={{ duration: 0.16 }}
                onClick={() => {
                  setImportSource('excel');
                  setError(null);
                }}
                className={`p-3.5 rounded-2xl border text-left transition-colors cursor-pointer ${
                  importSource === 'excel'
                    ? 'bg-white border-[#226F53] text-[#1B1D2A] shadow-[0_3px_0_rgba(34,111,83,0.18)]'
                    : 'bg-[#F7F1E3] border-[#1B1D2A]/10 text-[#4A4C5C] hover:text-[#1B1D2A]'
                }`}
              >
                <div className="flex items-center gap-2 text-xs font-heading font-bold">
                  <FileSpreadsheet className={`w-4 h-4 ${importSource === 'excel' ? 'text-[#226F53]' : 'text-[#4A4C5C]'}`} />
                  <span>Upload Excel File</span>
                </div>
                <p className="text-[11px] text-[#4A4C5C] mt-0.5">
                  .xlsx, .xls, or .csv sheet
                </p>
              </motion.button>
            </div>

            <DirectionalTabPanel
              tabKey={importSource}
              direction={importSource === 'excel' ? 1 : -1}
              axis="x"
            >
              {importSource === 'text' ? (
                <div className="space-y-1.5">
                  <label
                    htmlFor="textarea-import-conquered-games"
                    className="text-xs font-bold text-[#1B1D2A] font-heading block"
                  >
                    Game Names *
                  </label>
                  <textarea
                    id="textarea-import-conquered-games"
                    rows={6}
                    value={bulkText}
                    onChange={e => {
                      setBulkText(e.target.value);
                      setError(null);
                    }}
                    placeholder={'Catan\nTicket to Ride\nSplendor\nAzul\nWingspan'}
                    className="w-full px-3.5 py-2.5 bg-white border border-[#1B1D2A]/16 rounded-xl text-xs sm:text-sm text-[#1B1D2A] placeholder-[#8C8F9E] focus:outline-none focus:border-[#182A5C] transition-colors resize-y"
                  />
                </div>
              ) : (
                <div className="space-y-3">
                <input
                  ref={fileInputRef}
                  id="input-import-conquered-excel"
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={handleFileChange}
                  className="hidden"
                />

                {!parsedSheet ? (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isParsingFile}
                    className="w-full p-6 rounded-2xl bg-white border-2 border-dashed border-[#1B1D2A]/20 hover:border-[#226F53] hover:bg-[#F7F1E3]/50 transition-colors flex flex-col items-center justify-center gap-2 text-center cursor-pointer"
                  >
                    {isParsingFile ? (
                      <Loader2 className="w-6 h-6 text-[#226F53] animate-spin" />
                    ) : (
                      <Upload className="w-6 h-6 text-[#226F53]" />
                    )}
                    <div className="text-xs sm:text-sm font-heading font-bold text-[#1B1D2A]">
                      {isParsingFile ? 'Reading spreadsheet...' : 'Choose an Excel or CSV file'}
                    </div>
                    <div className="text-[11px] text-[#4A4C5C]">
                      Supports .xlsx, .xls, and .csv files
                    </div>
                  </button>
                ) : (
                  <div className="p-4 rounded-2xl bg-white border border-[#1B1D2A]/14 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <FileSpreadsheet className="w-4 h-4 text-[#226F53] shrink-0" />
                        <div className="min-w-0">
                          <div className="text-xs font-heading font-bold text-[#1B1D2A] truncate">
                            {parsedSheet.fileName}
                          </div>
                          <div className="text-[11px] text-[#4A4C5C] tabular-nums">
                            {selectedSheetRowCount} {selectedSheetRowCount === 1 ? 'entry' : 'entries'} found
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="px-3 py-1 rounded-full bg-[#F7F1E3] hover:bg-[#EFE6D2] text-[11px] font-bold text-[#182A5C] transition-colors cursor-pointer"
                        >
                          Replace
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setParsedSheet(null);
                            setSelectedColumnIndex(0);
                          }}
                          title="Remove file"
                          className="p-1.5 rounded-full hover:bg-[#FDE8E8] text-[#4A4C5C] hover:text-[#D61E26] transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {parsedSheet.columns.length > 1 && (
                      <div className="space-y-1.5 pt-2 border-t border-[#1B1D2A]/10">
                        <label
                          htmlFor="select-import-game-column"
                          className="text-xs font-bold text-[#1B1D2A] font-heading block"
                        >
                          Game Name Column
                        </label>
                        <select
                          id="select-import-game-column"
                          value={selectedColumnIndex}
                          onChange={e => setSelectedColumnIndex(Number(e.target.value))}
                          className="w-full px-3 py-2 bg-[#FDFCF4] border border-[#1B1D2A]/16 rounded-xl text-xs text-[#1B1D2A] focus:outline-none focus:border-[#226F53] transition-colors"
                        >
                          {parsedSheet.columns.map(col => (
                            <option key={col.index} value={col.index}>
                              {col.label}
                              {col.sampleValues.length > 0
                                ? ` (${col.sampleValues.slice(0, 2).join(', ')})`
                                : ''}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>
                )}
                </div>
              )}
            </DirectionalTabPanel>

            {/* Date Conquered */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#1B1D2A] font-heading flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[#E85D1A]" />
                <span>Date Conquered</span>
              </label>
              <input
                id="input-import-conquered-date"
                type="date"
                value={datePlayed}
                max={todayStr}
                onChange={e => setDatePlayed(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-white border border-[#1B1D2A]/16 rounded-xl text-xs sm:text-sm text-[#1B1D2A] tabular-nums focus:outline-none focus:border-[#182A5C] transition-colors"
              />
            </div>

            {/* Footer */}
            <div className="pt-3 border-t border-[#1B1D2A]/10 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onClose}
                disabled={isImporting}
                className="px-4 py-2 rounded-full hover:bg-[#F7F1E3] text-[#4A4C5C] hover:text-[#1B1D2A] text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                id="btn-submit-import-conquered-games"
                disabled={
                  isImporting ||
                  (importSource === 'text' ? !bulkText.trim() : !parsedSheet || selectedSheetRowCount === 0)
                }
                className="btn-tactile-orange px-5 py-2 disabled:opacity-50 disabled:cursor-not-allowed font-heading font-bold text-xs flex items-center gap-2 cursor-pointer"
              >
                {isImporting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Importing...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Import Games</span>
                  </>
                )}
              </button>
            </div>
                </form>
              )}
            </DirectionalTabPanel>
          </div>
        )}
      </div>
    </div>
  );
};
