import React, { useState } from 'react';
import { Search, Clock } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { motion } from 'motion/react';
import { EASE_SETTLE, SPRING_PLAYFUL, AnimatedNumber } from '../common/MotionPrimitives';

export const AdminAuditLog: React.FC = () => {
  const { auditLogs } = useApp();
  const [searchQuery, setSearchQuery] = useState('');

  const filteredLogs = auditLogs.filter(log =>
    (log.description || log.details || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
    log.action.toLowerCase().includes(searchQuery.toLowerCase()) ||
    log.adminName.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-[#1B1D2A]/10">
        <div>
          <h2 className="text-2xl font-heading font-extrabold text-[#1B1D2A] tracking-tight">
            Audit Log
          </h2>
          <p className="text-xs text-[#6B6E80] mt-1">
            History of check-ins, profile updates, merges, and event changes
          </p>
        </div>
        <span className="text-xs font-mono font-semibold text-[#6B6E80] tabular-nums">
          <AnimatedNumber value={filteredLogs.length} /> {filteredLogs.length === 1 ? 'entry' : 'entries'}
        </span>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="w-4 h-4 absolute left-3.5 top-3 text-[#8C8F9E]" />
        <input
          type="text"
          placeholder="Search audit log by action or keyword..."
          value={searchQuery}
          onChange={e => setSearchQuery(e.target.value)}
          className="w-full bg-white border border-[#1B1D2A]/15 rounded-xl pl-10 pr-3.5 py-2.5 text-xs text-[#1B1D2A] placeholder:text-[#8C8F9E] focus:outline-none focus:border-[#182A5C]"
        />
      </div>

      {/* Log list */}
      <div className="space-y-2.5">
        {filteredLogs.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.24, ease: EASE_SETTLE }}
            className="p-10 card-cushion text-center text-xs text-[#6B6E80]"
          >
            No audit records found.
          </motion.div>
        ) : (
          filteredLogs.map((log, idx) => (
            <motion.div
              key={log.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              whileHover={{ x: 4 }}
              transition={{
                duration: 0.22,
                delay: Math.min(idx * 0.025, 0.18),
                ease: EASE_SETTLE,
                x: SPRING_PLAYFUL
              }}
              className="px-5 py-3.5 card-cushion card-interactive flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-heading font-bold text-[#1B1D2A]">{log.action}</span>
                  <span className="text-[#1B1D2A]/20" aria-hidden="true">·</span>
                  <span className="text-[#6B6E80]">by {log.adminName}</span>
                </div>
                <p className="text-[#4A4C5C] mt-0.5">{log.description || log.details}</p>
              </div>

              <div className="flex items-center gap-1.5 text-[11px] font-mono text-[#8C8F9E] shrink-0 self-end sm:self-center tabular-nums">
                <Clock className="w-3.5 h-3.5" />
                <span>{log.timestamp}</span>
              </div>
            </motion.div>
          ))
        )}
      </div>
    </div>
  );
};

