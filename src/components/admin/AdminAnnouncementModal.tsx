import React, { useState } from 'react';
import { Megaphone, Send, X, CheckCircle2, AlertCircle, Mail, Bell } from 'lucide-react';
import { motion } from 'motion/react';
import { useApp } from '../../context/AppContext';
import { AdminModal, SPRING_PLAYFUL } from '../common/MotionPrimitives';
import { useEscapeKey } from '../../hooks/useEscapeKey';

interface AdminAnnouncementModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AdminAnnouncementModal: React.FC<AdminAnnouncementModalProps> = ({
  isOpen,
  onClose
}) => {
  const { participants, notifications, sendCommunityAnnouncement } = useApp();

  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [sendEmail, setSendEmail] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEscapeKey(isOpen, onClose);

  const recentAnnouncements = notifications
    .filter(n => n.type === 'announcement' || n.id.startsWith('notif-announce-'))
    .slice(0, 3);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !message.trim()) {
      setFeedback({ type: 'error', text: 'Please enter both a title and announcement message.' });
      return;
    }

    setSubmitting(true);
    setFeedback(null);
    try {
      const result = await sendCommunityAnnouncement(title.trim(), message.trim(), { sendEmail });
      if (result.success) {
        setFeedback({
          type: 'success',
          text: result.message || 'Special announcement published to all participants.'
        });
        setTitle('');
        setMessage('');
      } else {
        setFeedback({
          type: 'error',
          text: result.message || 'Could not publish announcement. Please try again.'
        });
      }
    } catch {
      setFeedback({ type: 'error', text: 'Failed to publish announcement. Please try again.' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AdminModal
      isOpen={isOpen}
      onClose={onClose}
      panelClassName="max-w-lg p-6 space-y-5 max-h-[90vh] overflow-y-auto"
    >
      <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#1B1D2A]/10">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-[#FDE4CF] border border-[#E85D1A]/25 flex items-center justify-center shrink-0">
            <Megaphone className="w-5 h-5 text-[#E85D1A]" />
          </div>
          <div>
            <h3 className="text-lg font-heading font-bold text-[#1B1D2A] leading-tight">
              Special Announcement
            </h3>
            <p className="text-xs text-[#6B6E80] mt-0.5">
              Notify all {participants.length} community participants immediately
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-full text-[#6B6E80] hover:text-[#1B1D2A] hover:bg-[#F7F1E3] transition-colors cursor-pointer"
          aria-label="Close announcement modal"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {feedback && (
        <div
          className={`rounded-2xl p-3.5 text-xs border flex items-start gap-2.5 ${
            feedback.type === 'success'
              ? 'bg-[#E6F4EE] border-[#226F53]/30 text-[#1B5E44]'
              : 'bg-[#FDE8E8] border-[#D61E26]/30 text-[#9B1C1C]'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-[#226F53] shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-4 h-4 text-[#D61E26] shrink-0 mt-0.5" />
          )}
          <span className="font-medium leading-relaxed">{feedback.text}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-bold text-[#1B1D2A] mb-1.5">
            Announcement Title
          </label>
          <input
            type="text"
            required
            maxLength={160}
            value={title}
            onChange={e => setTitle(e.target.value)}
            placeholder="e.g., Special Catan Tournament Night This Saturday!"
            className="w-full bg-white border border-[#1B1D2A]/16 rounded-xl px-3.5 py-2.5 text-xs text-[#1B1D2A] placeholder:text-[#8E91A4] focus:outline-none focus:border-[#182A5C]"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-[#1B1D2A] mb-1.5">
            Message to Participants
          </label>
          <textarea
            rows={4}
            required
            maxLength={2000}
            value={message}
            onChange={e => setMessage(e.target.value)}
            placeholder="Share important updates, venue announcements, theme nights, or community news..."
            className="w-full bg-white border border-[#1B1D2A]/16 rounded-xl px-3.5 py-2.5 text-xs text-[#1B1D2A] placeholder:text-[#8E91A4] focus:outline-none focus:border-[#182A5C] resize-y"
          />
        </div>

        <div className="bg-[#F7F1E3] border border-[#1B1D2A]/10 rounded-2xl p-3.5 space-y-2.5">
          <div className="flex items-center gap-2 text-xs text-[#1B1D2A] font-semibold">
            <Bell className="w-3.5 h-3.5 text-[#E85D1A] shrink-0" />
            <span>In-app notification bell alert is always delivered to all participants</span>
          </div>
          <label className="flex items-center gap-2.5 text-xs text-[#4A4C5C] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={sendEmail}
              onChange={e => setSendEmail(e.target.checked)}
              className="w-4 h-4 rounded border-[#1B1D2A]/25 accent-[#182A5C] cursor-pointer"
            />
            <span className="flex items-center gap-1.5 font-medium">
              <Mail className="w-3.5 h-3.5 text-[#182A5C]" />
              Also dispatch announcement email to participants
            </span>
          </label>
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="btn-tactile-cream px-4 py-2 text-xs cursor-pointer"
          >
            Close
          </button>
          <motion.button
            type="submit"
            disabled={submitting || !title.trim() || !message.trim()}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.96 }}
            transition={SPRING_PLAYFUL}
            className="btn-tactile-orange px-5 py-2 text-xs flex items-center gap-2 disabled:opacity-50 cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{submitting ? 'Publishing...' : 'Publish Announcement'}</span>
          </motion.button>
        </div>
      </form>

      {recentAnnouncements.length > 0 && (
        <div className="pt-3 border-t border-[#1B1D2A]/10 space-y-2">
          <h4 className="text-[11px] font-heading font-bold uppercase tracking-[0.12em] text-[#6B6E80]">
            Recent Announcements
          </h4>
          <div className="space-y-2">
            {recentAnnouncements.map(item => (
              <div
                key={item.id}
                className="bg-white border border-[#1B1D2A]/10 rounded-xl px-3.5 py-2.5 text-left"
              >
                <div className="text-xs font-heading font-bold text-[#1B1D2A]">{item.title}</div>
                <p className="text-[11px] text-[#4A4C5C] mt-0.5 line-clamp-2">{item.message}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </AdminModal>
  );
};
