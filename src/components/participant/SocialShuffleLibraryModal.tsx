import React, { useState, useMemo } from 'react';
import {
  X,
  Search,
  Dices,
  Users,
  Clock,
  CheckCircle2,
  Plus,
  ChevronDown
} from 'lucide-react';
import { Game } from '../../types';
import { useEscapeKey } from '../../hooks/useEscapeKey';

interface SocialShuffleLibraryModalProps {
  isOpen: boolean;
  onClose: () => void;
  games: Game[];
  playedLibraryIds: Set<string>;
  onLogLibraryGame: (game: Game) => void;
}

export const SocialShuffleLibraryModal: React.FC<SocialShuffleLibraryModalProps> = ({
  isOpen,
  onClose,
  games,
  playedLibraryIds,
  onLogLibraryGame
}) => {
  useEscapeKey(isOpen, onClose);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGenre, setSelectedGenre] = useState('All');
  const [statusFilter, setStatusFilter] = useState<'all' | 'played' | 'unplayed'>('all');
  const [isCollapsed, setIsCollapsed] = useState(false);

  const genres = useMemo(() => {
    const set = new Set<string>(['All']);
    games.forEach(g => {
      if (g.category) set.add(g.category);
    });
    return Array.from(set);
  }, [games]);

  const filteredGames = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return games
      .filter(g => {
        const isPlayed = playedLibraryIds.has(g.id);
        if (statusFilter === 'played' && !isPlayed) return false;
        if (statusFilter === 'unplayed' && isPlayed) return false;
        if (selectedGenre !== 'All' && g.category !== selectedGenre) return false;
        if (q) {
          const matchesName = g.name.toLowerCase().includes(q);
          const matchesGenre = (g.category || '').toLowerCase().includes(q);
          if (!matchesName && !matchesGenre) return false;
        }
        return true;
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [games, playedLibraryIds, statusFilter, selectedGenre, searchQuery]);

  if (!isOpen) return null;

  const playedCount = games.filter(g => playedLibraryIds.has(g.id)).length;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-[#0C1740]/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 modal-backdrop-enter cursor-pointer"
    >
      <div
        onClick={e => e.stopPropagation()}
        className="bg-[#FDFCF4] border border-[#1B1D2A]/14 rounded-[26px] max-w-3xl w-full flex flex-col max-h-[90vh] shadow-2xl overflow-hidden modal-panel-enter cursor-default"
      >
        {/* Header */}
        <div className="p-5 sm:px-6 bg-[#F7F1E3] border-b border-[#1B1D2A]/10 relative">
          <div className="absolute top-4 right-4 flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setIsCollapsed(prev => !prev)}
              title={isCollapsed ? 'Expand modal' : 'Collapse modal'}
              className="p-2 rounded-full bg-white hover:bg-[#EFE6D2] border border-[#1B1D2A]/12 text-[#4A4C5C] hover:text-[#1B1D2A] transition-colors cursor-pointer"
            >
              <ChevronDown
                className={`w-4 h-4 transition-transform duration-150 ${
                  isCollapsed ? '' : 'rotate-180'
                }`}
              />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-full bg-white hover:bg-[#EFE6D2] border border-[#1B1D2A]/12 text-[#4A4C5C] hover:text-[#1B1D2A] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex flex-wrap items-baseline justify-between gap-2 pr-24">
            <h3 className="text-lg sm:text-xl font-heading font-extrabold text-[#1B1D2A] tracking-tight">
              Social Shuffle Games Library
            </h3>
            <span className="text-xs font-bold text-[#226F53] tabular-nums">
              {playedCount} / {games.length} Conquered
            </span>
          </div>
        </div>

        {!isCollapsed && (
          <>
            {/* Search & Filters */}
            <div className="p-4 sm:px-6 bg-[#FDFCF4] border-b border-[#1B1D2A]/10 space-y-3">
              <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center justify-between">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-[#6B6E80] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Search Social Shuffle library games..."
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 bg-white border border-[#1B1D2A]/16 rounded-xl text-xs text-[#1B1D2A] placeholder-[#8C8F9E] focus:outline-none focus:border-[#182A5C] transition-colors"
                  />
                </div>

                <div className="flex p-1 bg-[#F7F1E3] border border-[#1B1D2A]/10 rounded-full shrink-0">
                  {(['all', 'played', 'unplayed'] as const).map(status => (
                    <button
                      key={status}
                      type="button"
                      onClick={() => setStatusFilter(status)}
                      className={`px-3.5 py-1.5 rounded-full text-[11px] font-bold capitalize transition-colors cursor-pointer ${
                        statusFilter === status
                          ? 'bg-[#182A5C] text-[#FDFCF4]'
                          : 'text-[#4A4C5C] hover:text-[#1B1D2A]'
                      }`}
                    >
                      {status === 'all' ? `All (${games.length})` : status === 'played' ? `Played (${playedCount})` : `Unplayed (${Math.max(0, games.length - playedCount)})`}
                    </button>
                  ))}
                </div>
              </div>

              {/* Genre-wise Filter Tabs */}
              <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none">
                {genres.map(genre => (
                  <button
                    key={genre}
                    type="button"
                    onClick={() => setSelectedGenre(genre)}
                    className={`px-3.5 py-1 rounded-full text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                      selectedGenre === genre
                        ? 'bg-[#E85D1A] text-white'
                        : 'bg-white text-[#4A4C5C] hover:text-[#1B1D2A] hover:bg-[#F7F1E3] border border-[#1B1D2A]/12'
                    }`}
                  >
                    {genre}
                  </button>
                ))}
              </div>
            </div>

            {/* Games List */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-2.5">
              {filteredGames.length === 0 ? (
                <div className="p-8 text-center bg-[#F7F1E3] rounded-[18px] border border-[#1B1D2A]/10 space-y-2">
                  <Dices className="w-7 h-7 text-[#6B6E80] mx-auto" />
                  <p className="text-xs font-medium text-[#4A4C5C]">
                    No library games match your filter.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setSelectedGenre('All');
                      setStatusFilter('all');
                    }}
                    className="text-xs font-bold text-[#E85D1A] link-wavy cursor-pointer"
                  >
                    Reset filters
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {filteredGames.map(game => {
                    const isPlayed = playedLibraryIds.has(game.id);
                    return (
                      <div
                        key={game.id}
                        className="p-4 rounded-[18px] bg-white border border-[#1B1D2A]/10 hover:border-[#182A5C]/30 transition-colors flex flex-col justify-between gap-2.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-[11px] font-semibold text-[#6B6E80]">
                              {game.category}
                            </div>
                            <h4 className="text-sm font-bold text-[#1B1D2A] font-heading mt-0.5 truncate">
                              {game.name}
                            </h4>
                          </div>
                          {isPlayed ? (
                            <span className="shrink-0 inline-flex items-center gap-1 text-[11px] font-bold text-[#226F53]">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Conquered</span>
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onLogLibraryGame(game)}
                              className="shrink-0 px-3 py-1 rounded-full bg-[#FDE4CF] hover:bg-[#E85D1A] text-[#B8430D] hover:text-white text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                              <span>Log</span>
                            </button>
                          )}
                        </div>

                        <div className="flex items-center gap-3 text-[11px] text-[#4A4C5C] tabular-nums">
                          <span className="inline-flex items-center gap-1">
                            <Users className="w-3.5 h-3.5 text-[#226F53]" />
                            {game.players}
                          </span>
                          <span className="text-[#1B1D2A]/20">·</span>
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5 text-[#B87409]" />
                            {game.duration}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="p-4 sm:px-6 bg-[#F7F1E3] border-t border-[#1B1D2A]/10 flex items-center justify-between gap-3">
              <span className="text-xs text-[#4A4C5C] font-medium tabular-nums">
                Showing {filteredGames.length} of {games.length} Social Shuffle games
              </span>
              <button
                type="button"
                onClick={onClose}
                className="btn-tactile-cream px-5 py-2 text-xs font-bold cursor-pointer"
              >
                Close Library
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
