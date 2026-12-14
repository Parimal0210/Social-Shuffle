import React, { useState } from 'react';
import { Lock, CheckCircle2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { motion } from 'motion/react';
import {
  EASE_SETTLE,
  SPRING_PLAYFUL,
  SPRING_POP,
  AnimatedNumber,
  PopBanner
} from '../common/MotionPrimitives';

type ReportFilter = 'all' | 'New' | 'Investigating' | 'Resolved';

export const AdminSafetyReports: React.FC = () => {
  const { reportsList, updateReportStatus } = useApp();
  const [statusFilter, setStatusFilter] = useState<ReportFilter>('all');
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const filteredReports = reportsList.filter(r =>
    statusFilter === 'all' ? true : r.status === statusFilter
  );

  const handleStatusChange = (reportId: string, nextStatus: 'Investigating' | 'Resolved') => {
    updateReportStatus(reportId, nextStatus);
    setStatusNotice(`Report marked as ${nextStatus}.`);
    window.setTimeout(() => {
      setStatusNotice(prev => (prev === `Report marked as ${nextStatus}.` ? null : prev));
    }, 3000);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-[#1B1D2A]/10">
        <div>
          <h2 className="text-2xl font-heading font-extrabold text-[#1B1D2A] tracking-tight tabular-nums">
            Safety Reports (<AnimatedNumber value={reportsList.length} />)
          </h2>
          <p className="text-xs text-[#6B6E80] mt-1">
            Confidential reports submitted by attendees about conduct or safety
          </p>
        </div>

        {/* Status Filter Pills */}
        <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-full bg-[#F7F1E3] border border-[#1B1D2A]/12 self-start sm:self-auto">
          {(['all', 'New', 'Investigating', 'Resolved'] as ReportFilter[]).map(st => {
            const isActive = statusFilter === st;
            return (
              <motion.button
                key={st}
                type="button"
                whileTap={{ scale: 0.94 }}
                onClick={() => setStatusFilter(st)}
                className={`relative px-3 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'text-[#FDFCF4]'
                    : 'text-[#4A4C5C] hover:text-[#1B1D2A]'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="admin-safety-filter-pill"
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

      <PopBanner show={Boolean(statusNotice)}>
        <div className="p-3 rounded-2xl bg-[#E6F4EE] border border-[#226F53]/25 text-xs font-semibold text-[#1B5E44] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#226F53] shrink-0" />
          <span>{statusNotice}</span>
        </div>
      </PopBanner>

      {/* Reports List */}
      <div key={statusFilter} className="space-y-3">
        {filteredReports.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.24, ease: EASE_SETTLE }}
            className="p-10 card-cushion text-center text-xs text-[#6B6E80]"
          >
            {reportsList.length === 0
              ? 'No safety reports submitted.'
              : `No reports with status "${statusFilter}".`}
          </motion.div>
        ) : (
          filteredReports.map((report, idx) => (
            <motion.div
              key={report.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              whileHover={{ y: -2, scale: 1.005 }}
              transition={{
                duration: 0.24,
                delay: Math.min(idx * 0.04, 0.2),
                ease: EASE_SETTLE,
                y: SPRING_PLAYFUL,
                scale: SPRING_PLAYFUL
              }}
              className={`p-5 card-cushion card-interactive space-y-3 ${
                report.status === 'New' ? '!border-[#D61E26]/40' : ''
              }`}
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 flex-wrap text-xs">
                  <span className="font-bold text-[#D61E26]">
                    {report.type}
                  </span>
                  <span className="text-[#1B1D2A]/20" aria-hidden="true">·</span>
                  <span className="text-[#1B1D2A] font-bold inline-flex items-center gap-1.5">
                    {report.isAnonymous ? (
                      <>
                        <Lock className="w-3.5 h-3.5 text-[#6B6E80]" />
                        <span>Anonymous Report</span>
                      </>
                    ) : (
                      `Reported by ${report.reporterName}`
                    )}
                  </span>
                  {report.eventTitle && (
                    <span className="text-[#6B6E80]">· {report.eventTitle}</span>
                  )}
                </div>

                <div className="flex items-center gap-2.5">
                  <motion.span
                    key={report.status}
                    initial={{ scale: 0.85, opacity: 0.7 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={SPRING_POP}
                    className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                      report.status === 'New'
                        ? 'bg-[#FDE8E8] text-[#9B1C1C] border border-[#D61E26]/25'
                        : report.status === 'Investigating'
                        ? 'bg-[#FEF4D6] text-[#8A5600] border border-[#F4B63F]/50'
                        : 'bg-[#E6F4EE] text-[#1B5E44] border border-[#226F53]/25'
                    }`}
                  >
                    {report.status}
                  </motion.span>
                  <span className="text-[11px] font-mono text-[#8C8F9E] tabular-nums">{report.submittedAt}</span>
                </div>
              </div>

              <p className="text-xs text-[#4A4C5C] leading-relaxed">
                &ldquo;{report.description}&rdquo;
              </p>

              {report.personInvolved && (
                <div className="text-xs text-[#4A4C5C]">
                  <span className="font-bold text-[#1B1D2A]">Person Involved: </span>
                  {report.personInvolved}
                </div>
              )}

              {/* Status Update Actions */}
              <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#1B1D2A]/8">
                <motion.button
                  type="button"
                  whileHover={{ y: -1, scale: 1.03 }}
                  whileTap={{ scale: 0.94 }}
                  transition={SPRING_PLAYFUL}
                  onClick={() => handleStatusChange(report.id, 'Investigating')}
                  className="px-3.5 py-1.5 rounded-full bg-[#FEF4D6] text-[#8A5600] hover:bg-[#FDEBC0] text-xs font-bold border border-[#F4B63F]/50 transition-colors whitespace-nowrap cursor-pointer"
                >
                  Mark Investigating
                </motion.button>
                <motion.button
                  type="button"
                  whileHover={{ y: -1, scale: 1.03 }}
                  whileTap={{ scale: 0.94 }}
                  transition={SPRING_PLAYFUL}
                  onClick={() => handleStatusChange(report.id, 'Resolved')}
                  className="px-3.5 py-1.5 rounded-full bg-[#E6F4EE] text-[#1B5E44] hover:bg-[#D5ECE1] text-xs font-bold border border-[#226F53]/25 transition-colors whitespace-nowrap cursor-pointer"
                >
                  Mark Resolved
                </motion.button>
              </div>
            </motion.div>
          ))
        )}
      </div>
    </div>
  );
};

