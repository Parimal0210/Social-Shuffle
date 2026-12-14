import React, { useState, useEffect } from 'react';
import {
  ShuffleEvent,
  Registration,
  WhatsAppMessageType,
  WhatsAppCommunityBroadcastRecord
} from '../../types';
import {
  X,
  MessageSquare,
  Copy,
  Check,
  Send,
  ExternalLink,
  ShieldAlert,
  Edit3,
  Tag,
  ChevronDown
} from 'lucide-react';
import {
  WHATSAPP_COMMUNITY_PRESETS,
  OFFICIAL_WHATSAPP_GROUPS,
  formatWhatsAppMessage,
  getWhatsAppShareUrl,
  WhatsAppPreset
} from '../../utils/whatsappTemplates';
import { useApp } from '../../context/AppContext';
import { useEscapeKey } from '../../hooks/useEscapeKey';
import { motion } from 'motion/react';
import { SPRING_NAV_PILL } from '../common/MotionPrimitives';

interface AdminWhatsAppBroadcastModalProps {
  event: ShuffleEvent;
  registrations: Registration[];
  isOpen: boolean;
  onClose: () => void;
  onBroadcastLogged?: (record: WhatsAppCommunityBroadcastRecord) => void;
}

export const AdminWhatsAppBroadcastModal: React.FC<AdminWhatsAppBroadcastModalProps> = ({
  event,
  registrations,
  isOpen,
  onClose,
  onBroadcastLogged
}) => {
  const { currentParticipant } = useApp();

  const activeEventRegs = registrations.filter(
    r => r.eventId === event.id && r.attendanceStatus !== 'Cancelled'
  );
  const totalRegisteredPax = activeEventRegs.reduce((acc, curr) => acc + curr.paxCount, 0);
  const seatsLeft = Math.max(0, event.capacity - totalRegisteredPax);

  // Default to sold_out if 0 seats, seats_remaining if <= 15 seats, else announcement
  const initialPresetId: WhatsAppMessageType =
    seatsLeft === 0 ? 'sold_out' : seatsLeft <= 15 ? 'seats_remaining' : 'announcement';

  const [selectedPresetId, setSelectedPresetId] = useState<WhatsAppMessageType>(initialPresetId);
  const [selectedGroup, setSelectedGroup] = useState<string>(OFFICIAL_WHATSAPP_GROUPS[0].name);
  const [customGroupUrl, setCustomGroupUrl] = useState<string>('https://chat.whatsapp.com/socialshuffle-pune');
  const [editableMessage, setEditableMessage] = useState<string>('');
  const [copiedToast, setCopiedToast] = useState<boolean>(false);
  const [dispatchedToast, setDispatchedToast] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<'editor' | 'preview'>('editor');
  const [isModalCollapsed, setIsModalCollapsed] = useState<boolean>(false);

  useEffect(() => {
    if (isOpen) setIsModalCollapsed(false);
  }, [isOpen]);

  // Initialize or re-populate message when preset changes
  useEffect(() => {
    const preset = WHATSAPP_COMMUNITY_PRESETS.find(p => p.id === selectedPresetId);
    if (preset) {
      const generated = formatWhatsAppMessage(
        preset.template,
        event,
        totalRegisteredPax,
        window.location.origin
      );
      setEditableMessage(generated);
    }
  }, [selectedPresetId, event, totalRegisteredPax]);

  useEscapeKey(isOpen, onClose);

  if (!isOpen) return null;

  const handleSelectPreset = (preset: WhatsAppPreset) => {
    setSelectedPresetId(preset.id);
  };

  const handleInsertToken = (token: string) => {
    setEditableMessage(prev => prev + ` ${token} `);
  };

  const logDispatch = (method: 'whatsapp_web' | 'copied_clipboard' | 'group_link') => {
    const record: WhatsAppCommunityBroadcastRecord = {
      id: `wa-${Date.now()}`,
      eventId: event.id,
      eventTitle: event.title,
      templateType: selectedPresetId,
      messageContent: editableMessage,
      targetGroup: selectedGroup,
      triggeredBy: currentParticipant?.name || 'Admin',
      triggeredAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      method
    };

    if (onBroadcastLogged) {
      onBroadcastLogged(record);
    }

    // Persist in localStorage broadcast history
    try {
      const existingStr = localStorage.getItem('socialshuffle_wa_broadcasts');
      const existing: WhatsAppCommunityBroadcastRecord[] = existingStr ? JSON.parse(existingStr) : [];
      localStorage.setItem('socialshuffle_wa_broadcasts', JSON.stringify([record, ...existing.slice(0, 49)]));
    } catch {
      // ignore storage errors
    }
  };

  const handleCopyToClipboard = async () => {
    try {
      await navigator.clipboard.writeText(editableMessage);
      setCopiedToast(true);
      logDispatch('copied_clipboard');
      setTimeout(() => setCopiedToast(false), 3000);
    } catch {
      // Fallback
    }
  };

  const handleOpenWhatsApp = () => {
    const url = getWhatsAppShareUrl(editableMessage);
    logDispatch('whatsapp_web');
    setDispatchedToast(true);
    setTimeout(() => setDispatchedToast(false), 3500);
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleOpenGroupLink = () => {
    logDispatch('group_link');
    window.open(customGroupUrl, '_blank', 'noopener,noreferrer');
  };

  // Convert basic WhatsApp formatting to safe React nodes for live bubble preview
  const renderInlineTokens = (line: string): React.ReactNode[] => {
    const tokenRegex = /(\*[^*]+\*|_[^_]+_|~[^~]+~)/g;
    return line.split(tokenRegex).map((part, i) => {
      if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
        return <strong key={i} className="font-bold text-white">{part.slice(1, -1)}</strong>;
      }
      if (part.startsWith('_') && part.endsWith('_') && part.length > 2) {
        return <em key={i} className="italic text-slate-300">{part.slice(1, -1)}</em>;
      }
      if (part.startsWith('~') && part.endsWith('~') && part.length > 2) {
        return <del key={i} className="line-through text-slate-400">{part.slice(1, -1)}</del>;
      }
      return <React.Fragment key={i}>{part}</React.Fragment>;
    });
  };

  const renderFormattedPreview = (text: string) => {
    return text.split('\n').map((line, idx) => (
      <div key={idx} className="min-h-[1.25rem] leading-relaxed text-[13px] text-slate-100">
        {line.length > 0 ? renderInlineTokens(line) : '\u00A0'}
      </div>
    ));
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-[#0C1740]/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 modal-backdrop-enter cursor-pointer"
    >
      <div
        onClick={e => e.stopPropagation()}
        className="bg-[#FDFCF4] border border-[#1B1D2A]/14 rounded-[26px] max-w-4xl w-full p-5 sm:p-6 shadow-2xl space-y-4 max-h-[92vh] overflow-y-auto modal-panel-enter cursor-default"
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3.5 border-b border-[#1B1D2A]/10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#E6F4EE] border border-[#226F53]/25 flex items-center justify-center text-[#226F53]">
              <MessageSquare className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base sm:text-lg font-heading font-extrabold text-[#1B1D2A]">
                  Post to WhatsApp Community
                </h3>
                <span className="text-[10px] uppercase font-bold tracking-[0.12em] px-2 py-0.5 rounded-full bg-[#E6F4EE] text-[#1B5E44]">
                  Manual Trigger Only
                </span>
              </div>
              <p className="text-xs text-[#6B6E80] mt-0.5">
                Craft, modify, and manually post announcements or spot drops for <strong className="text-[#1B1D2A]">Event #{event.number} ({event.venue})</strong>
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setIsModalCollapsed(prev => !prev)}
              title={isModalCollapsed ? 'Expand modal' : 'Collapse modal'}
              className="text-[#6B6E80] hover:text-[#1B1D2A] p-2 rounded-full hover:bg-[#F7F1E3] transition-colors"
            >
              <ChevronDown className={`w-4 h-4 transition-transform duration-150 ${isModalCollapsed ? '' : 'rotate-180'}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="text-[#6B6E80] hover:text-[#1B1D2A] p-2 rounded-full hover:bg-[#F7F1E3] transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {!isModalCollapsed && (
          <>
            {/* Safety Disclaimer Banner */}
            <div className="p-3.5 rounded-2xl bg-[#FEF4D6] border border-[#F4B63F]/50 flex items-start gap-2.5 text-xs text-[#4A4C5C]">
              <ShieldAlert className="w-4 h-4 text-[#945D06] shrink-0 mt-0.5" />
              <div className="leading-relaxed">
                <strong className="text-[#8A5600]">Manual Trigger Protection:</strong> No messages are sent automatically. Review and modify the draft below, then click <strong className="text-[#1B1D2A]">&ldquo;Post on WhatsApp Group&rdquo;</strong> or <strong className="text-[#1B1D2A]">&ldquo;Copy Message&rdquo;</strong> to broadcast manually.
              </div>
            </div>

            {/* Real-time Event Metrics & Seat Urgency Status */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
              <div className="p-3.5 rounded-2xl bg-white border border-[#1B1D2A]/10">
                <span className="text-[10px] text-[#6B6E80] block font-semibold">Total Capacity</span>
                <span className="text-sm font-heading font-extrabold text-[#1B1D2A] tabular-nums">{event.capacity} Shufflers</span>
              </div>
              <div className="p-3.5 rounded-2xl bg-white border border-[#1B1D2A]/10">
                <span className="text-[10px] text-[#6B6E80] block font-semibold">Registered Pax</span>
                <span className="text-sm font-heading font-extrabold text-[#226F53] tabular-nums">{totalRegisteredPax} Booked</span>
              </div>
              <div className={`p-3.5 rounded-2xl border ${seatsLeft <= 5 ? 'bg-[#FDE8E8] border-[#D61E26]/30 text-[#9B1C1C]' : 'bg-white border-[#1B1D2A]/10 text-[#945D06]'}`}>
                <span className="text-[10px] text-[#6B6E80] block font-semibold">Remaining Seats</span>
                <span className="text-sm font-heading font-extrabold tabular-nums">
                  {seatsLeft <= 0 ? 'HOUSEFULL' : `${seatsLeft} Seats Left`}
                </span>
              </div>
              <div className="p-3.5 rounded-2xl bg-white border border-[#1B1D2A]/10">
                <span className="text-[10px] text-[#6B6E80] block font-semibold">Pass Fee</span>
                <span className="text-sm font-heading font-extrabold text-[#182A5C] tabular-nums">₹{event.ticketPrice}</span>
              </div>
            </div>

            {/* Template Presets Picker */}
            <div>
              <label className="text-xs font-bold text-[#4A4C5C] block mb-2 flex items-center justify-between">
                <span>Choose Message Template Preset</span>
                <span className="text-[11px] text-[#8C8F9E] font-normal">All templates can be fully edited</span>
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {WHATSAPP_COMMUNITY_PRESETS.map(preset => {
                  const isSelected = selectedPresetId === preset.id;
                  return (
                    <button
                      type="button"
                      key={preset.id}
                      onClick={() => handleSelectPreset(preset)}
                      className={`p-3 rounded-2xl text-left border transition-all duration-200 hover:-translate-y-0.5 cursor-pointer ${
                        isSelected
                          ? 'bg-[#E6F4EE] border-[#226F53] text-[#1B1D2A] shadow-[0_2px_0_rgba(34,111,83,0.18)]'
                          : 'bg-white border-[#1B1D2A]/12 text-[#4A4C5C] hover:border-[#182A5C]/40'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 mb-1">
                        <span className="text-sm">{preset.emoji}</span>
                        <span className={`text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                          isSelected ? 'bg-[#226F53] text-white' : 'bg-[#F7F1E3] text-[#6B6E80]'
                        }`}>
                          {preset.badge}
                        </span>
                      </div>
                      <div className="text-xs font-bold truncate text-[#1B1D2A]">{preset.title}</div>
                      <div className="text-[10px] text-[#6B6E80] line-clamp-1 mt-0.5">{preset.description}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Target WhatsApp Group Selector */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-2xl bg-[#F7F1E3] border border-[#1B1D2A]/10">
              <div>
                <label className="text-[11px] font-bold text-[#4A4C5C] block mb-1">
                  Target WhatsApp Community Channel
                </label>
                <select
                  value={selectedGroup}
                  onChange={e => {
                    setSelectedGroup(e.target.value);
                    const g = OFFICIAL_WHATSAPP_GROUPS.find(grp => grp.name === e.target.value);
                    if (g) setCustomGroupUrl(g.link);
                  }}
                  className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#1B1D2A]/16 text-[#1B1D2A] text-xs font-medium focus:outline-none focus:border-[#182A5C]"
                >
                  {OFFICIAL_WHATSAPP_GROUPS.map(grp => (
                    <option key={grp.id} value={grp.name}>
                      {grp.name} ({grp.memberCount})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[11px] font-bold text-[#4A4C5C] block mb-1">
                  Community Invite Link (Optional)
                </label>
                <input
                  type="text"
                  value={customGroupUrl}
                  onChange={e => setCustomGroupUrl(e.target.value)}
                  placeholder="https://chat.whatsapp.com/..."
                  className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#1B1D2A]/16 text-[#1B1D2A] text-xs font-medium focus:outline-none focus:border-[#182A5C]"
                />
              </div>
            </div>

            {/* Editor vs Preview Tab bar */}
            <div className="flex items-center justify-between border-b border-[#1B1D2A]/10">
              <div className="flex gap-6">
                <button
                  type="button"
                  onClick={() => setActiveTab('editor')}
                  className={`relative pb-2.5 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                    activeTab === 'editor'
                      ? 'text-[#182A5C]'
                      : 'text-[#6B6E80] hover:text-[#1B1D2A]'
                  }`}
                >
                  <Edit3 className="w-3.5 h-3.5 text-[#226F53]" />
                  <span>Message Editor (Modifiable)</span>
                  {activeTab === 'editor' && (
                    <motion.span
                      layoutId="admin-wa-modal-tab-underline"
                      transition={SPRING_NAV_PILL}
                      className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#182A5C] rounded-full"
                    />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('preview')}
                  className={`relative pb-2.5 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                    activeTab === 'preview'
                      ? 'text-[#182A5C]'
                      : 'text-[#6B6E80] hover:text-[#1B1D2A]'
                  }`}
                >
                  <MessageSquare className="w-3.5 h-3.5 text-[#226F53]" />
                  <span>WhatsApp Chat Bubble Preview</span>
                  {activeTab === 'preview' && (
                    <motion.span
                      layoutId="admin-wa-modal-tab-underline"
                      transition={SPRING_NAV_PILL}
                      className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#182A5C] rounded-full"
                    />
                  )}
                </button>
              </div>

              <div className="pb-2.5 text-[11px] text-[#8C8F9E] tabular-nums">
                {editableMessage.length} characters
              </div>
            </div>

            {/* Dynamic Tokens quick-inserter */}
            {activeTab === 'editor' && (
              <div className="space-y-1.5">
                <div className="text-[11px] text-[#6B6E80] flex items-center gap-1.5">
                  <Tag className="w-3 h-3 text-[#945D06]" />
                  <span>Click to append dynamic event tag</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { label: 'Event Title', val: event.title },
                    { label: `Event #${event.number}`, val: `Social Shuffle #${event.number}` },
                    { label: 'Seats Remaining', val: `${seatsLeft} seats remaining` },
                    { label: 'Venue', val: event.venue },
                    { label: 'Timing', val: event.time },
                    { label: 'Ticket Fee', val: `₹${event.ticketPrice}` },
                    { label: 'RSVP Link', val: window.location.origin }
                  ].map(tag => (
                    <button
                      key={tag.label}
                      type="button"
                      onClick={() => handleInsertToken(tag.val)}
                      className="px-2.5 py-1 rounded-full bg-[#F7F1E3] hover:bg-[#EFE7D4] text-[#4A4C5C] text-[10px] font-bold transition-colors border border-[#1B1D2A]/12"
                    >
                      + {tag.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Tab 1: Live Modifiable Textarea */}
            {activeTab === 'editor' && (
              <div className="space-y-2">
                <textarea
                  rows={10}
                  value={editableMessage}
                  onChange={e => setEditableMessage(e.target.value)}
                  className="w-full p-4 rounded-2xl bg-white border border-[#1B1D2A]/16 text-[#1B1D2A] text-xs sm:text-sm font-mono leading-relaxed focus:outline-none focus:border-[#182A5C] transition-colors"
                  placeholder="Type your WhatsApp announcement message here..."
                />
                <div className="flex items-center justify-between text-[11px] text-[#6B6E80] px-1">
                  <span>Supports WhatsApp markdown: <strong>*bold*</strong>, <em>_italics_</em>, and ~strikethrough~.</span>
                  <button
                    type="button"
                    onClick={() => {
                      const preset = WHATSAPP_COMMUNITY_PRESETS.find(p => p.id === selectedPresetId);
                      if (preset) {
                        setEditableMessage(
                          formatWhatsAppMessage(preset.template, event, totalRegisteredPax, window.location.origin)
                        );
                      }
                    }}
                    className="text-[#182A5C] hover:underline font-bold"
                  >
                    Reset to Preset Default
                  </button>
                </div>
              </div>
            )}

            {/* Tab 2: WhatsApp Chat Bubble Preview */}
            {activeTab === 'preview' && (
              <div className="p-4 sm:p-6 rounded-2xl bg-[#0B141A] border border-[#1B1D2A]/15 flex justify-center">
                <div className="max-w-md w-full space-y-3">
                  {/* WhatsApp Group Header */}
                  <div className="flex items-center gap-2.5 p-2.5 rounded-xl bg-[#202C33] text-white">
                    <div className="w-8 h-8 rounded-full bg-[#128C7E] flex items-center justify-center font-bold text-xs">
                      SS
                    </div>
                    <div className="flex-1 truncate">
                      <div className="text-xs font-bold truncate">{selectedGroup}</div>
                      <div className="text-[10px] text-[#94A3B8]">Parimal, Diksha, Tanvi, community members</div>
                    </div>
                  </div>

                  {/* Chat Speech Bubble */}
                  <div className="p-3.5 rounded-2xl rounded-tr-none bg-[#005C4B] text-white shadow-md relative ml-auto max-w-[92%] space-y-1">
                    <div className="text-[10px] font-bold text-[#25D366] pb-1">
                      Social Shuffle Admin (Official)
                    </div>
                    {renderFormattedPreview(editableMessage)}
                    <div className="flex items-center justify-end gap-1 text-[10px] text-emerald-200/80 pt-1">
                      <span>{new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                      <span className="text-[#53bdeb]">✓✓</span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Notification Toasts */}
            {copiedToast && (
              <div className="p-3 rounded-2xl bg-[#E6F4EE] border border-[#226F53]/30 text-[#1B5E44] text-xs font-bold flex items-center justify-center gap-2">
                <Check className="w-4 h-4" />
                <span>Message copied to clipboard. Ready to paste into WhatsApp.</span>
              </div>
            )}

            {dispatchedToast && (
              <div className="p-3 rounded-2xl bg-[#FDE4CF] border border-[#E85D1A]/30 text-[#B8430D] text-xs font-bold flex items-center justify-center gap-2">
                <Send className="w-4 h-4" />
                <span>WhatsApp opened. Confirm in WhatsApp to send to the community group.</span>
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-[#1B1D2A]/10">
              <button
                type="button"
                onClick={handleOpenGroupLink}
                className="w-full sm:w-auto btn-tactile-cream px-4 py-2.5 text-xs flex items-center justify-center gap-1.5"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Open Community Group</span>
              </button>

              <div className="flex items-center gap-2.5 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={handleCopyToClipboard}
                  className="flex-1 sm:flex-none btn-tactile-cream px-4 py-2.5 text-xs flex items-center justify-center gap-1.5"
                >
                  <Copy className="w-3.5 h-3.5 text-[#4A4C5C]" />
                  <span>Copy Message</span>
                </button>

                <button
                  type="button"
                  id="btn-trigger-whatsapp-send"
                  onClick={handleOpenWhatsApp}
                  className="flex-1 sm:flex-none btn-tactile-green px-5 py-2.5 text-xs flex items-center justify-center gap-2"
                >
                  <MessageSquare className="w-4 h-4" />
                  <span>Post on WhatsApp Group</span>
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
