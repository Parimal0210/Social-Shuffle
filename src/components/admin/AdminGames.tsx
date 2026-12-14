import React, { useState } from 'react';
import {
  Dices,
  Plus,
  Search,
  Users,
  Clock,
  Edit2,
  X,
  ChevronDown,
  Trash2
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { BoardGame, GameCategory, GameDifficulty } from '../../types';
import { useEscapeKey } from '../../hooks/useEscapeKey';
import { motion } from 'motion/react';
import {
  SPRING_PLAYFUL,
  SPRING_POP,
  EASE_SETTLE,
  AdminModal,
  SmoothAccordion
} from '../common/MotionPrimitives';

interface AdminGamesProps {
  showAddModalInitially?: boolean;
  onCloseAddModalInitially?: () => void;
}

export const AdminGames: React.FC<AdminGamesProps> = ({
  showAddModalInitially = false,
  onCloseAddModalInitially
}) => {
  const { games, addGame, updateGame, deleteGame } = useApp();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [isAddModalOpen, setIsAddModalOpen] = useState(showAddModalInitially);
  const [isEditing, setIsEditing] = useState(false);
  const [editingGameId, setEditingGameId] = useState<string | null>(null);
  const [isModalCollapsed, setIsModalCollapsed] = useState(false);
  const [confirmDeleteGameId, setConfirmDeleteGameId] = useState<string | null>(null);

  React.useEffect(() => {
    if (isAddModalOpen) setIsModalCollapsed(false);
  }, [isAddModalOpen]);

  const closeGameModal = () => {
    setIsAddModalOpen(false);
    setIsModalCollapsed(false);
    if (onCloseAddModalInitially) onCloseAddModalInitially();
  };

  useEscapeKey(isAddModalOpen, closeGameModal);

  // Form State
  const [name, setName] = useState('');
  const [category, setCategory] = useState<GameCategory>('Strategy');
  const [difficulty, setDifficulty] = useState<GameDifficulty>('Medium');
  const [players, setPlayers] = useState('3-4 players');
  const [duration, setDuration] = useState('60-90 min');
  const [description, setDescription] = useState('');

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

  const filteredGames = games.filter(g => {
    const matchesSearch =
      g.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      g.description.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCat = selectedCategory === 'All' || g.category === selectedCategory;
    return matchesSearch && matchesCat;
  });

  const openAddModal = () => {
    setIsEditing(false);
    setEditingGameId(null);
    setName('');
    setCategory('Strategy');
    setDifficulty('Medium');
    setPlayers('3-4 players');
    setDuration('45-60 min');
    setDescription('');
    setIsAddModalOpen(true);
  };

  const openEditModal = (game: BoardGame) => {
    setIsEditing(true);
    setEditingGameId(game.id);
    setName(game.name);
    setCategory(game.category);
    setDifficulty(game.difficulty);
    setPlayers(game.players);
    setDuration(game.duration);
    setDescription(game.description);
    setIsAddModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isEditing && editingGameId) {
      updateGame(editingGameId, {
        name,
        category,
        difficulty,
        players,
        duration,
        description
      });
    } else {
      addGame({
        name,
        category,
        difficulty,
        players,
        duration,
        description,
        active: true
      });
    }
    setIsAddModalOpen(false);
    if (onCloseAddModalInitially) onCloseAddModalInitially();
  };

  const toggleGameStatus = (game: BoardGame) => {
    updateGame(game.id, { active: !game.active });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#1B1D2A]/10">
        <div>
          <h2 className="text-2xl font-heading font-extrabold text-[#1B1D2A] tracking-tight tabular-nums">
            Games Library ({games.length})
          </h2>
          <p className="text-xs text-[#6B6E80] mt-1">
            Board games available for Social Shuffle meetups across Pune
          </p>
        </div>

        <motion.button
          id="btn-add-new-game"
          whileHover={{ scale: 1.03, y: -1 }}
          whileTap={{ scale: 0.96 }}
          transition={SPRING_PLAYFUL}
          onClick={openAddModal}
          className="btn-tactile-orange px-5 py-2.5 text-xs flex items-center gap-2 self-start sm:self-center cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add Board Game</span>
        </motion.button>
      </div>

      {/* Search & Category Tabs */}
      <div className="space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3.5 top-3 text-[#8C8F9E]" />
          <input
            type="text"
            placeholder="Search games by title or keywords..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="w-full bg-white border border-[#1B1D2A]/15 rounded-xl pl-10 pr-3.5 py-2.5 text-xs text-[#1B1D2A] placeholder:text-[#8C8F9E] focus:outline-none focus:border-[#182A5C]"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
          {categories.map(cat => {
            const isActive = selectedCategory === cat;
            return (
              <motion.button
                key={cat}
                whileTap={{ scale: 0.95 }}
                onClick={() => setSelectedCategory(cat)}
                className={`relative px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                  isActive
                    ? 'text-[#FDFCF4]'
                    : 'bg-[#F7F1E3] border border-[#1B1D2A]/12 text-[#4A4C5C] hover:text-[#1B1D2A] hover:bg-[#EFE7D4]'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="admin-games-category-pill"
                    transition={SPRING_PLAYFUL}
                    className="absolute inset-0 rounded-full bg-[#182A5C] shadow-[0_2px_0_#0C1740]"
                    aria-hidden="true"
                  />
                )}
                <span className="relative z-10">{cat}</span>
              </motion.button>
            );
          })}
        </div>
      </div>

      {/* Games Grid */}
      <div key={selectedCategory} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredGames.map((game, idx) => (
          <motion.div
            key={game.id}
            initial={{ opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            whileHover={game.active ? { y: -4, scale: 1.012 } : { y: -1 }}
            transition={{
              opacity: { duration: 0.22, delay: Math.min(idx * 0.025, 0.22), ease: EASE_SETTLE },
              y: SPRING_POP,
              scale: SPRING_POP
            }}
            className={`group p-5 card-cushion flex flex-col justify-between gap-3.5 ${
              game.active
                ? 'hover:border-[#182A5C]/25'
                : 'opacity-65 bg-[#F7F1E3]/70 transition-opacity duration-200'
            }`}
          >
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#F7F1E3] text-[#945D06] border border-[#1B1D2A]/8">
                  {game.category}
                </span>

                <div className="flex items-center gap-2">
                  <span
                    className={`text-[11px] font-bold ${
                      game.difficulty === 'Beginner'
                        ? 'text-[#226F53]'
                        : game.difficulty === 'Medium'
                        ? 'text-[#945D06]'
                        : 'text-[#D61E26]'
                    }`}
                  >
                    {game.difficulty}
                  </span>

                  <motion.button
                    whileTap={{ scale: 0.9 }}
                    onClick={() => toggleGameStatus(game)}
                    title={game.active ? 'Active in meetups' : 'Inactive / In Storage'}
                    className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full cursor-pointer transition-colors ${
                      game.active
                        ? 'bg-[#E6F4EE] text-[#1B5E44] border border-[#226F53]/25'
                        : 'bg-[#F7F1E3] text-[#6B6E80] border border-[#1B1D2A]/12'
                    }`}
                  >
                    {game.active ? 'Active' : 'Inactive'}
                  </motion.button>
                </div>
              </div>

              <h4 className="text-base font-heading font-extrabold text-[#1B1D2A] tracking-tight">{game.name}</h4>
              <p className="text-xs text-[#4A4C5C] line-clamp-2 leading-relaxed">
                {game.description}
              </p>

              <div className="flex items-center gap-4 text-xs text-[#6B6E80] pt-0.5 tabular-nums font-medium">
                <div className="flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-[#226F53]" />
                  <span>{game.players}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[#E85D1A]" />
                  <span>{game.duration}</span>
                </div>
              </div>
            </div>

            <div className="pt-2.5 border-t border-[#1B1D2A]/8 flex items-center justify-end gap-2">
              <div className="flex items-center gap-2.5 shrink-0">
                <button
                  onClick={() => openEditModal(game)}
                  className="text-xs font-bold text-[#4A4C5C] hover:text-[#182A5C] flex items-center gap-1 transition-colors"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                  <span>Edit</span>
                </button>
                {confirmDeleteGameId === game.id ? (
                  <button
                    type="button"
                    onClick={() => {
                      deleteGame(game.id);
                      setConfirmDeleteGameId(null);
                    }}
                    className="px-2.5 py-1 rounded-full bg-[#D61E26] hover:bg-[#B91C1C] text-white text-[10px] font-bold transition-colors"
                  >
                    Confirm
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteGameId(game.id)}
                    title="Delete Game"
                    className="text-xs text-[#8C8F9E] hover:text-[#D61E26] p-1.5 rounded-full hover:bg-[#FDE8E8] transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Add / Edit Game Modal */}
      <AdminModal
        isOpen={isAddModalOpen}
        onClose={closeGameModal}
        panelClassName="bg-[#FDFCF4] border border-[#1B1D2A]/14 rounded-[26px] max-w-md w-full p-6 shadow-2xl space-y-4 cursor-default"
      >
        <div className="flex items-center justify-between pb-3 border-b border-[#1B1D2A]/10">
          <h3 className="text-base font-heading font-extrabold text-[#1B1D2A]">
            {isEditing ? 'Edit Board Game' : 'Add Board Game to Library'}
          </h3>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setIsModalCollapsed(prev => !prev)}
              title={isModalCollapsed ? 'Expand modal' : 'Collapse modal'}
              className="text-[#6B6E80] hover:text-[#1B1D2A] p-1.5 rounded-full hover:bg-[#F7F1E3] transition-colors cursor-pointer"
            >
              <ChevronDown className={`w-4 h-4 transition-transform duration-150 ${isModalCollapsed ? '' : 'rotate-180'}`} />
            </button>
            <button
              type="button"
              onClick={closeGameModal}
              className="text-[#6B6E80] hover:text-[#1B1D2A] p-1.5 rounded-full hover:bg-[#F7F1E3] transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <SmoothAccordion isOpen={!isModalCollapsed}>
          <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
                <div>
                  <label className="block text-[#4A4C5C] font-bold mb-1.5">Game Title</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={e => setName(e.target.value)}
                    placeholder="e.g. Wingspan, Secret Hitler"
                    className="w-full bg-white border border-[#1B1D2A]/16 rounded-xl px-3.5 py-2.5 text-[#1B1D2A] placeholder:text-[#8C8F9E] focus:outline-none focus:border-[#182A5C]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[#4A4C5C] font-bold mb-1.5">Category</label>
                    <select
                      value={category}
                      onChange={e => setCategory(e.target.value as GameCategory)}
                      className="w-full bg-white border border-[#1B1D2A]/16 rounded-xl px-3.5 py-2.5 text-[#1B1D2A] focus:outline-none focus:border-[#182A5C]"
                    >
                      <option value="Party">Party</option>
                      <option value="Strategy">Strategy</option>
                      <option value="Bluffing">Bluffing</option>
                      <option value="Social Deduction">Social Deduction</option>
                      <option value="Card Games">Card Games</option>
                      <option value="Family">Family</option>
                      <option value="Tournament">Tournament</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[#4A4C5C] font-bold mb-1.5">Difficulty</label>
                    <select
                      value={difficulty}
                      onChange={e => setDifficulty(e.target.value as GameDifficulty)}
                      className="w-full bg-white border border-[#1B1D2A]/16 rounded-xl px-3.5 py-2.5 text-[#1B1D2A] focus:outline-none focus:border-[#182A5C]"
                    >
                      <option value="Beginner">Beginner</option>
                      <option value="Medium">Medium</option>
                      <option value="Advanced">Advanced</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[#4A4C5C] font-bold mb-1.5">Player Count</label>
                    <input
                      type="text"
                      required
                      value={players}
                      onChange={e => setPlayers(e.target.value)}
                      placeholder="3-6 players"
                      className="w-full bg-white border border-[#1B1D2A]/16 rounded-xl px-3.5 py-2.5 text-[#1B1D2A] placeholder:text-[#8C8F9E] focus:outline-none focus:border-[#182A5C]"
                    />
                  </div>
                  <div>
                    <label className="block text-[#4A4C5C] font-bold mb-1.5">Duration</label>
                    <input
                      type="text"
                      required
                      value={duration}
                      onChange={e => setDuration(e.target.value)}
                      placeholder="30-45 min"
                      className="w-full bg-white border border-[#1B1D2A]/16 rounded-xl px-3.5 py-2.5 text-[#1B1D2A] placeholder:text-[#8C8F9E] focus:outline-none focus:border-[#182A5C]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[#4A4C5C] font-bold mb-1.5">Description / Tagline</label>
                  <textarea
                    rows={2}
                    required
                    value={description}
                    onChange={e => setDescription(e.target.value)}
                    placeholder="Quick rules summary or flavor text..."
                    className="w-full bg-white border border-[#1B1D2A]/16 rounded-xl p-3 text-[#1B1D2A] placeholder:text-[#8C8F9E] focus:outline-none focus:border-[#182A5C]"
                  />
                </div>

                <div className="flex gap-2.5 pt-3 border-t border-[#1B1D2A]/10">
                  <button
                    type="button"
                    onClick={() => setIsAddModalOpen(false)}
                    className="flex-1 btn-tactile-cream py-2.5 text-xs"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="flex-1 btn-tactile-orange py-2.5 text-xs"
                  >
                    {isEditing ? 'Save Changes' : 'Add to Library'}
                  </button>
                </div>
          </form>
        </SmoothAccordion>
      </AdminModal>
    </div>
  );
};
