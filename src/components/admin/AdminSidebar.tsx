import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  LayoutDashboard,
  Calendar,
  CheckSquare,
  Users,
  Dices,
  BarChart3,
  MessageSquare,
  ShieldAlert,
  HeartHandshake,
  FileSpreadsheet,
  ScrollText,
  ChevronRight
} from 'lucide-react';
import { SocialShuffleIcon } from '../SocialShuffleLogo';
import { SPRING_PLAYFUL, SPRING_POP } from '../common/MotionPrimitives';

export type AdminViewSection =
  | 'dashboard'
  | 'events'
  | 'attendance'
  | 'participants'
  | 'games'
  | 'analytics'
  | 'feedback'
  | 'reports'
  | 'volunteers'
  | 'import_export'
  | 'audit';

interface AdminSidebarProps {
  currentSection: AdminViewSection;
  onSelectSection: (section: AdminViewSection) => void;
  pendingReportsCount?: number;
  newVolunteersCount?: number;
}

export const AdminSidebar: React.FC<AdminSidebarProps> = ({
  currentSection,
  onSelectSection,
  pendingReportsCount = 0,
  newVolunteersCount = 0
}) => {
  const menuItems = [
    { id: 'dashboard' as AdminViewSection, label: 'Dashboard', icon: LayoutDashboard },
    { id: 'events' as AdminViewSection, label: 'Events & Meetups', icon: Calendar },
    { id: 'attendance' as AdminViewSection, label: 'Live Attendance', icon: CheckSquare },
    { id: 'participants' as AdminViewSection, label: 'Participants', icon: Users },
    { id: 'games' as AdminViewSection, label: 'Games Library', icon: Dices },
    { id: 'analytics' as AdminViewSection, label: 'Analytics', icon: BarChart3 },
    { id: 'feedback' as AdminViewSection, label: 'Feedback', icon: MessageSquare },
    {
      id: 'reports' as AdminViewSection,
      label: 'Safety Reports',
      icon: ShieldAlert,
      alertCount: pendingReportsCount
    },
    {
      id: 'volunteers' as AdminViewSection,
      label: 'Volunteers',
      icon: HeartHandshake,
      alertCount: newVolunteersCount
    },
    { id: 'import_export' as AdminViewSection, label: 'Import / Export', icon: FileSpreadsheet },
    { id: 'audit' as AdminViewSection, label: 'Audit Log', icon: ScrollText }
  ];

  return (
    <aside className="w-full lg:w-64 bg-[#F7F1E3] border-b lg:border-b-0 lg:border-r border-[#1B1D2A]/10 p-3 lg:p-4 shrink-0">
      <div className="group mb-4 px-2.5 hidden lg:flex items-center gap-2.5">
        <SocialShuffleIcon size={24} className="group-hover-logo-hop" />
        <div>
          <span className="text-xs font-heading font-bold text-[#1B1D2A] block leading-tight">
            Organizer Tools
          </span>
          <span className="text-[11px] text-[#6B6E80]">Social Shuffle Pune</span>
        </div>
      </div>

      <nav className="flex lg:flex-col gap-1 overflow-x-auto lg:overflow-x-visible pb-1.5 lg:pb-0 scrollbar-none">
        {menuItems.map(item => {
          const Icon = item.icon;
          const isActive = currentSection === item.id;

          return (
            <motion.button
              key={item.id}
              id={`admin-nav-${item.id}`}
              onClick={() => onSelectSection(item.id)}
              whileHover={isActive ? undefined : { x: 3 }}
              whileTap={{ scale: 0.96 }}
              transition={SPRING_PLAYFUL}
              className={`group relative flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-heading font-bold whitespace-nowrap transition-colors text-left cursor-pointer ${
                isActive
                  ? 'text-[#FDFCF4]'
                  : 'text-[#4A4C5C] hover:text-[#1B1D2A] hover:bg-[#FDFCF4]'
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId="admin-sidebar-active-pill"
                  transition={SPRING_PLAYFUL}
                  className="absolute inset-0 rounded-xl bg-[#182A5C] shadow-[0_3px_0_#0C1740]"
                  aria-hidden="true"
                />
              )}

              <div className="relative z-10 flex items-center gap-2.5">
                <motion.span
                  animate={isActive ? { scale: [1, 1.2, 1], rotate: [0, -10, 5, 0] } : { scale: 1, rotate: 0 }}
                  transition={{ duration: 0.34 }}
                  className="inline-flex items-center"
                >
                  <Icon
                    className={`w-4 h-4 transition-transform duration-200 group-hover:scale-110 group-hover:-rotate-6 ${
                      isActive ? 'text-[#F8D987]' : 'text-[#6B6E80] group-hover:text-[#182A5C]'
                    }`}
                  />
                </motion.span>
                <span>{item.label}</span>
              </div>

              <div className="relative z-10 flex items-center gap-1.5 ml-2">
                <AnimatePresence>
                  {item.alertCount ? (
                    <motion.span
                      key={item.alertCount}
                      initial={{ scale: 0.5, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 0.5, opacity: 0 }}
                      transition={SPRING_POP}
                      className="min-w-[18px] h-[18px] px-1.5 rounded-full bg-[#D61E26] text-white text-[10px] font-bold tabular-nums flex items-center justify-center"
                    >
                      {item.alertCount}
                    </motion.span>
                  ) : null}
                </AnimatePresence>

                <ChevronRight
                  className={`w-3 h-3 hidden lg:block transition-transform duration-200 ${
                    isActive
                      ? 'opacity-95 translate-x-0.5 text-[#F8D987]'
                      : 'opacity-35 group-hover:translate-x-1 group-hover:opacity-80'
                  }`}
                />
              </div>
            </motion.button>
          );
        })}
      </nav>
    </aside>
  );
};


