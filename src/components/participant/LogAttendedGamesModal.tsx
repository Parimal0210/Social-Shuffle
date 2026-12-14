import React, { useState, useMemo } from 'react';
import {
  X,
  Search,
  Dices,
  CheckCircle2,
  Calendar,
  MapPin,
  Star,
  Users,
  Clock,
  Check,
  ChevronDown
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { useApp } from '../../context/AppContext';
import { Registration, ShuffleEvent, GameCategory } from '../../types';
import { useEscapeKey } from '../../hooks/useEscapeKey';

interface LogAttendedGamesModalProps {
  isOpen: boolean;
  onClose: () => void;
  registration: Registration;
  event: ShuffleEvent;
  onSaved?: () => void;
}

export const LogAttendedGamesModal: React.FC<LogAttendedGamesModalProps> = ({
  isOpen,
  onClose,
  registration,
  event,
  onSaved
}) => {
  const { games, updateGamesPlayedForRegistration, currentParticipant } = useApp();

  useEscapeKey(isOpen, onClose);

  const [selectedGameIds, setSelectedGameIds] = useState<string[]>(() => {
    return registration.gamesPlayed || [];
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [isModalCollapsed, setIsModalCollapsed] = useState(false);

  React.useEffect(() => {
    if (isOpen) setIsModalCollapsed(false);
  }, [isOpen]);

  // Sync state if registration changes
  React.useEffect(() => {
    setSelectedGameIds(registration.gamesPlayed || []);
    setSavedSuccess(false);
  }, [registration.id, registration.gamesPlayed]);

  const categories: (string | GameCategory)[] = [
    'All',
    'Party',
    'Strategy',
    'Bluffing',
    'Social Deduction',
    'Card Games',
    'Family',
    'Tournament'
  ];

  // Featured games at this event
  const featuredGameIds = useMemo(() => new Set(event.plannedGames || []), [event.plannedGames]);

  // Filtered games
  const filteredGames = useMemo(() => {
    return games.filter(g => {
      if (!g.active) return false;
      const matchesCat = selectedCategory === 'All' || g.category === selectedCategory;
      const matchesSearch =
        g.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        g.description.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesCat && matchesSearch;
    });
  }, [games, selectedCategory, searchQuery]);

  const handleToggleGame = (gameId: string) => {
    setSelectedGameIds(prev =>
      prev.includes(gameId) ? prev.filter(id => id !== gameId) : [...prev, gameId]
    );
  };

  const handleSave = () => {
    updateGamesPlayedForRegistration(registration.id, selectedGameIds);
    setSavedSuccess(true);

    try {
      confetti({
        particleCount: 55,
        spread: 60,
        origin: { y: 0.6 }
      });
    } catch (e) {
      // Confetti fallback
    }

    if (onSaved) {
      onSaved();
    }

    setTimeout(() => {
      onClose();
    }, 1200);
  };

  if (!isOpen) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-[#0C1740]/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 modal-backdrop-enter cursor-pointer"
    >
      <div
        onClick={e => e.stopPropagation()}
        className="bg-[#FDFCF4] border border-[#1B1D2A]/14 rounded-[26px] max-w-2xl w-full flex flex-col max-h-[90vh] shadow-2xl overflow-hidden modal-panel-enter cursor-default"
      >
        {/* Modal Header */}
        <div className="p-5 sm:px-6 bg-[#F7F1E3] border-b border-[#1B1D2A]/10 relative">
          <div className="absolute top-4 right-4 flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setIsModalCollapsed(prev => !prev)}
              title={isModalCollapsed ? 'Expand modal' : 'Collapse modal'}
              className="p-2 rounded-full bg-white hover:bg-[#EFE6D2] border border-[#1B1D2A]/12 text-[#4A4C5C] hover:text-[#1B1D2A] transition-colors cursor-pointer"
            >
              <ChevronDown className={`w-4 h-4 transition-transform duration-150 ${isModalCollapsed ? '' : 'rotate-180'}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-full bg-white hover:bg-[#EFE6D2] border border-[#1B1D2A]/12 text-[#4A4C5C] hover:text-[#1B1D2A] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <h3 className="text-lg sm:text-xl font-heading font-extrabold text-[#1B1D2A] tracking-tight pr-24">
            Log Games Played at {event.title}
          </h3>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#4A4C5C] mt-1.5">
            <span className="flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-[#E85D1A]" />
              {event.time}
            </span>
            <span className="flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-[#226F53]" />
              {event.venue}, {event.area}
            </span>
          </div>
        </div>

        {!isModalCollapsed && (
          <>
            {/* Success Banner */}
            {savedSuccess && (
              <div className="mx-5 mt-4 p-3.5 rounded-2xl bg-[#E6F4EE] border border-[#226F53]/25 text-[#1B5E44] flex items-center gap-2.5 text-xs">
                <CheckCircle2 className="w-5 h-5 text-[#226F53] shrink-0" />
                <div>
                  <p className="font-bold">Games saved</p>
                  <p className="text-[11px] text-[#226F53]">
                    Added to your Gaming Passport.
                  </p>
                </div>
              </div>
            )}

            {/* Search & Filter Bar */}
            <div className="p-4 sm:px-6 border-b border-[#1B1D2A]/10 space-y-3 bg-[#FDFCF4]">
              <div className="flex items-center justify-between gap-3">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-[#6B6E80] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Search games (e.g. Catan, Coup, Just One)..."
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 bg-white border border-[#1B1D2A]/16 rounded-xl text-xs text-[#1B1D2A] placeholder-[#8C8F9E] focus:outline-none focus:border-[#182A5C] transition-colors"
                  />
                </div>
                <div className="px-3.5 py-2 rounded-full bg-[#FDE4CF] text-[#B8430D] font-bold text-xs shrink-0 flex items-center gap-1.5 tabular-nums">
                  <Dices className="w-3.5 h-3.5 text-[#E85D1A]" />
                  <span>{selectedGameIds.length} Selected</span>
                </div>
              </div>

              {/* Category Filter Tabs */}
              <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none">
                {categories.map(cat => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`px-3.5 py-1 rounded-full text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                      selectedCategory === cat
                        ? 'bg-[#182A5C] text-[#FDFCF4]'
                        : 'bg-white text-[#4A4C5C] hover:text-[#1B1D2A] hover:bg-[#F7F1E3] border border-[#1B1D2A]/12'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <p className="text-[11px] text-[#6B6E80] font-medium">
                Select the board games you played at this meetup:
              </p>
            </div>

            {/* Games Selection List */}
            <div className="flex-1 overflow-y-auto p-4 sm:px-6 space-y-2.5">
              {filteredGames.length === 0 ? (
                <div className="p-8 text-center bg-[#F7F1E3] rounded-[18px] border border-[#1B1D2A]/10 space-y-2">
                  <Dices className="w-7 h-7 text-[#6B6E80] mx-auto" />
                  <p className="text-xs text-[#4A4C5C] font-medium">No games match &ldquo;{searchQuery}&rdquo;</p>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setSelectedCategory('All');
                    }}
                    className="text-xs text-[#E85D1A] font-bold link-wavy cursor-pointer"
                  >
                    Clear search filters
                  </button>
                </div>
              ) : (
                filteredGames.map(game => {
                  const isSelected = selectedGameIds.includes(game.id);
                  const isFeaturedAtEvent = featuredGameIds.has(game.id);

                  return (
                    <div
                      key={game.id}
                      onClick={() => handleToggleGame(game.id)}
                      className={`p-3.5 rounded-[18px] border transition-colors cursor-pointer flex items-center justify-between gap-3 group select-none ${
                        isSelected
                          ? 'bg-[#FDE4CF]/45 border-[#E85D1A]/60'
                          : 'bg-white border-[#1B1D2A]/10 hover:border-[#182A5C]/30 hover:bg-[#F7F1E3]/60'
                      }`}
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <div
                          className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 mt-0.5 transition-colors border ${
                            isSelected
                              ? 'bg-[#E85D1A] border-[#E85D1A] text-white'
                              : 'border-[#1B1D2A]/25 bg-[#FDFCF4] text-transparent group-hover:border-[#182A5C]'
                          }`}
                        >
                          <Check className="w-3.5 h-3.5 stroke-[3]" />
                        </div>

                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-heading font-bold text-[#1B1D2A] text-xs sm:text-sm group-hover:text-[#E85D1A] transition-colors">
                              {game.name}
                            </span>
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#F7F1E3] text-[#4A4C5C] border border-[#1B1D2A]/10">
                              {game.category}
                            </span>
                            {isFeaturedAtEvent && (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#FEF4D6] text-[#8A5600] border border-[#F4B63F]/45 flex items-center gap-1">
                                <Star className="w-3 h-3 text-[#B87409]" />
                                Featured
                              </span>
                            )}
                          </div>

                          <p className="text-[11px] text-[#4A4C5C] line-clamp-1">
                            {game.description}
                          </p>

                          <div className="flex items-center gap-3 text-[10px] text-[#6B6E80] pt-0.5">
                            <span className="flex items-center gap-1">
                              <Users className="w-3 h-3 text-[#226F53]" />
                              {game.players}
                            </span>
                            <span className="flex items-center gap-1">
                              <Clock className="w-3 h-3 text-[#B87409]" />
                              {game.duration}
                            </span>
                            <span className="font-semibold text-[#4A4C5C]">
                              {game.difficulty}
                            </span>
                          </div>
                        </div>
                      </div>

                      <span
                        className={`text-[11px] font-bold px-3 py-1 rounded-full shrink-0 transition-colors ${
                          isSelected
                            ? 'bg-[#E6F4EE] text-[#1B5E44] border border-[#226F53]/25'
                            : 'text-[#4A4C5C] bg-[#F7F1E3] border border-[#1B1D2A]/10'
                        }`}
                      >
                        {isSelected ? 'Played' : '+ Add'}
                      </span>
                    </div>
                  );
                })
              )}
            </div>

            {/* Modal Sticky Footer */}
            <div className="p-4 sm:px-6 bg-[#F7F1E3] border-t border-[#1B1D2A]/10 flex items-center justify-between gap-3">
              <div className="text-xs text-[#4A4C5C] font-medium hidden sm:block tabular-nums">
                <span className="font-bold text-[#1B1D2A]">{selectedGameIds.length}</span> games selected
              </div>

              <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end">
                <button
                  type="button"
                  onClick={onClose}
                  className="btn-tactile-cream flex-1 sm:flex-none px-4 py-2 text-xs font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  id="btn-save-played-games"
                  onClick={handleSave}
                  className="btn-tactile-orange flex-1 sm:flex-none px-5 py-2 font-heading font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  <span>Save Progress</span>
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
