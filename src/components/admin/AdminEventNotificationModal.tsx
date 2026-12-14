import React, { useState } from 'react';
import {
  ShuffleEvent,
  Registration,
  EmailNotificationType,
  EventEmailBroadcastRequest,
  DualPushNotificationResult
} from '../../types';
import {
  Bell,
  Mail,
  Send,
  X,
  CheckCircle2,
  MapPin,
  Users,
  Edit3,
  QrCode,
  Info,
  AlertTriangle,
  ExternalLink,
  Check,
  ChevronDown,
  Clock,
  FileText
} from 'lucide-react';
import {
  generateCustomBroadcastEmailHtml,
  generateEventReminderEmailHtml
  // generateEventWhatsAppNotification,
  // isWhatsAppEligiblePhone,
  // getDirectWhatsAppUrl
} from '../../services/notificationEmailService';
import { useEscapeKey } from '../../hooks/useEscapeKey';
import { motion } from 'motion/react';
import {
  SPRING_NAV_PILL,
  SPRING_PLAYFUL,
  AdminModal,
  DirectionalTabPanel,
  PopBanner,
  SmoothAccordion
} from '../common/MotionPrimitives';

interface AdminEventNotificationModalProps {
  event: ShuffleEvent;
  registrations: Registration[];
  isOpen: boolean;
  onClose: () => void;
  onBroadcast: (request: EventEmailBroadcastRequest) => Promise<DualPushNotificationResult & { sentCount?: number; message?: string }>;
}

export const AdminEventNotificationModal: React.FC<AdminEventNotificationModalProps> = ({
  event,
  registrations,
  isOpen,
  onClose,
  onBroadcast
}) => {
  const eventRegs = registrations.filter(r => r.eventId === event.id && r.attendanceStatus !== 'Cancelled');
  const confirmedRegs = eventRegs.filter(r => r.paymentStatus === 'Confirmed');
  const pendingRegs = eventRegs.filter(r => r.attendanceStatus === 'Pending');

  // Form states
  const [notificationType, setNotificationType] = useState<EmailNotificationType>('event_reminder');
  const [recipientFilter, setRecipientFilter] = useState<'all' | 'confirmed_only' | 'pending_only'>('all');
  const [subject, setSubject] = useState<string>(
    `Reminder: ${event.title} is coming up this weekend`
  );
  const [message, setMessage] = useState<string>(
    `Hey {name}! The board games are packed, cafe tables are reserved, and hosts are prepping rule guides! We cannot wait to see you for {event_title} at {event_venue}. Please arrive 10 minutes early so our hosts can seat you and start game walk-throughs promptly!`
  );
  const [includeQrPass, setIncludeQrPass] = useState(true);
  const [includeVenueMap, setIncludeVenueMap] = useState(true);

  // Outbound options
  const [enableEmail, setEnableEmail] = useState(true);
  // const [enableWhatsApp, setEnableWhatsApp] = useState(false); // Temporarily commented out

  // UI tabs & states
  const [activeTab, setActiveTab] = useState<'compose' | 'email_preview' | 'recipients'>('compose');
  const [isSending, setIsSending] = useState(false);
  const [sendResult, setSendResult] = useState<DualPushNotificationResult | null>(null);
  const [isModalCollapsed, setIsModalCollapsed] = useState(false);

  React.useEffect(() => {
    if (isOpen) setIsModalCollapsed(false);
  }, [isOpen]);

  useEscapeKey(isOpen, () => {
    if (!isSending) onClose();
  });

  const tabOrder: Record<'compose' | 'email_preview' | 'recipients', number> = {
    compose: 0,
    email_preview: 1,
    recipients: 2
  };
  const [tabDirection, setTabDirection] = useState<1 | -1>(1);
  const handleSelectTab = (next: 'compose' | 'email_preview' | 'recipients') => {
    setTabDirection(tabOrder[next] >= tabOrder[activeTab] ? 1 : -1);
    setActiveTab(next);
  };

  // Compute targeted recipients
  let targetRecipients = eventRegs;
  if (recipientFilter === 'confirmed_only') {
    targetRecipients = confirmedRegs;
  } else if (recipientFilter === 'pending_only') {
    targetRecipients = pendingRegs;
  }
  const totalPaxTargeted = targetRecipients.reduce((acc, curr) => acc + curr.paxCount, 0);

  // Template selector helper
  const handleSelectPreset = (type: 'reminder' | 'qr_pass' | 'starting_soon' | 'venue_directions' | 'custom') => {
    if (type === 'reminder') {
      setNotificationType('event_reminder');
      setSubject(`Reminder: ${event.title} is coming up`);
      setMessage(
        `Hey {name}! Just a quick friendly reminder that {event_title} is happening at {event_venue} ({event_time}). We have reserved {pax_count} seat(s) for your party. Check-in is completely seamless with your digital QR pass attached below.`
      );
      setIncludeQrPass(true);
    } else if (type === 'qr_pass') {
      setNotificationType('custom_broadcast');
      setSubject(`Your Digital Entry Pass for ${event.title}`);
      setMessage(
        `Hey {name}! To speed up check-in at {event_venue}, our host team has generated your digital entry pass. Simply show the scannable QR code below at the reception desk for instant check-in.`
      );
      setIncludeQrPass(true);
    } else if (type === 'starting_soon') {
      setNotificationType('custom_broadcast');
      setSubject(`Starting in 2 Hours: ${event.title}`);
      setMessage(
        `Hey {name}! We are kicking off in 2 hours at {event_venue}. Hosts are setting up board game tables now. Look out for the Social Shuffle welcome board near the entrance.`
      );
      setIncludeQrPass(true);
    } else if (type === 'venue_directions') {
      setNotificationType('custom_broadcast');
      setSubject(`Venue Directions & Parking for ${event.title}`);
      setMessage(
        `Hey {name}! Here are directions for {event_title} at {event_venue} (${event.address}). Dedicated two-wheeler & four-wheeler parking is available nearby. If you need help finding the venue, hosts Parimal & Diksha are available on WhatsApp.`
      );
      setIncludeQrPass(false);
    } else {
      setNotificationType('custom_broadcast');
      setSubject(`Host Update: ${event.title}`);
      setMessage(
        `Hey {name}!\n\nWrite your custom update to all participants here.`
      );
    }
  };

  const insertPlaceholder = (tag: string) => {
    setMessage(prev => prev + ' ' + tag);
  };

  const handleSendBroadcast = async () => {
    if (targetRecipients.length === 0) return;
    setIsSending(true);
    setSendResult(null);

    try {
      const result = await onBroadcast({
        eventId: event.id,
        subject,
        message,
        notificationType,
        recipientFilter,
        includeQrPass,
        includeVenueMap,
        channels: ['email']
      });
      setSendResult(result);
    } catch {
      setSendResult({
        success: false,
        eventId: event.id,
        eventTitle: event.title,
        totalRecipients: targetRecipients.length,
        emailSentCount: 0,
        whatsappSentCount: 0,
        whatsappUnavailableCount: 0,
        fallbackEmailOnlyCount: targetRecipients.length,
        message: 'Failed to dispatch email notifications.',
        recipients: []
      });
    } finally {
      setIsSending(false);
    }
  };

  // Sample attendee for live preview
  const sampleAttendee: Registration = targetRecipients[0] || {
    id: 'sample-reg-1',
    eventId: event.id,
    participantId: 'p-1',
    participantName: 'Aditi Sharma',
    participantEmail: 'aditi.sharma@example.com',
    participantPhone: '+91 98901 23456',
    participantArea: event.area,
    paxCount: 2,
    guests: [{ id: 'g-1', name: 'Rohan Sharma' }],
    paymentStatus: 'Confirmed',
    attendanceStatus: 'Pending',
    gamesPlayed: [],
    registeredAt: new Date().toISOString(),
    qrCodeToken: 'SS-REG-SAMPLE-1',
    qrCodeUrl: 'https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=SS-REG-SAMPLE-1'
  };

  const previewHtml = notificationType === 'event_reminder'
    ? generateEventReminderEmailHtml(sampleAttendee, event, message)
    : generateCustomBroadcastEmailHtml(sampleAttendee, event, subject, message, includeQrPass);

  return (
    <AdminModal
      isOpen={isOpen}
      onClose={() => {
        if (!isSending) onClose();
      }}
      panelClassName="max-w-4xl overflow-hidden flex flex-col max-h-[92vh]"
    >
        {/* Modal Top Header */}
        <div className="p-6 bg-[#F7F1E3] border-b border-[#1B1D2A]/10 flex items-start justify-between gap-4 shrink-0">
          <div>
            <h2 className="text-xl font-heading font-extrabold text-[#1B1D2A] flex items-center gap-2">
              <Mail className="w-5 h-5 text-[#E85D1A]" />
              <span>Broadcast to Event Attendees</span>
            </h2>
            <p className="text-xs text-[#6B6E80] mt-1 tabular-nums">
              {targetRecipients.length} attendees ({totalPaxTargeted} pax) · Reminders, check-in QR passes, and venue directions sent via email
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <motion.button
              type="button"
              whileTap={{ scale: 0.9 }}
              onClick={() => setIsModalCollapsed(prev => !prev)}
              title={isModalCollapsed ? 'Expand modal' : 'Collapse modal'}
              className="w-8 h-8 rounded-full bg-white hover:bg-[#EFE7D4] border border-[#1B1D2A]/12 flex items-center justify-center text-[#6B6E80] hover:text-[#1B1D2A] transition-colors cursor-pointer"
            >
              <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${isModalCollapsed ? '' : 'rotate-180'}`} />
            </motion.button>
            <motion.button
              type="button"
              whileHover={{ rotate: 90 }}
              whileTap={{ scale: 0.9 }}
              transition={SPRING_PLAYFUL}
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-white hover:bg-[#EFE7D4] border border-[#1B1D2A]/12 flex items-center justify-center text-[#6B6E80] hover:text-[#1B1D2A] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </motion.button>
          </div>
        </div>

        <SmoothAccordion isOpen={!isModalCollapsed} className="flex flex-col flex-1 min-h-0">
          <div className="flex flex-col flex-1 min-h-0">
            {/* Tab Switcher */}
            <div className="px-6 bg-white border-b border-[#1B1D2A]/10 flex items-center justify-between gap-2 overflow-x-auto shrink-0">
              <div className="flex items-center gap-6">
                <button
                  type="button"
                  onClick={() => handleSelectTab('compose')}
                  className={`relative py-3 text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === 'compose'
                      ? 'text-[#182A5C]'
                      : 'text-[#6B6E80] hover:text-[#1B1D2A]'
                  }`}
                >
                  <Edit3 className="w-3.5 h-3.5 text-[#E85D1A]" />
                  <span>Compose Message</span>
                  {activeTab === 'compose' && (
                    <motion.span
                      layoutId="admin-notif-modal-tab-underline"
                      transition={SPRING_NAV_PILL}
                      className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#182A5C] rounded-full"
                    />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectTab('email_preview')}
                  className={`relative py-3 text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === 'email_preview'
                      ? 'text-[#182A5C]'
                      : 'text-[#6B6E80] hover:text-[#1B1D2A]'
                  }`}
                >
                  <Mail className="w-3.5 h-3.5 text-[#226F53]" />
                  <span>Email Preview</span>
                  {activeTab === 'email_preview' && (
                    <motion.span
                      layoutId="admin-notif-modal-tab-underline"
                      transition={SPRING_NAV_PILL}
                      className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#182A5C] rounded-full"
                    />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectTab('recipients')}
                  className={`relative py-3 text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 tabular-nums cursor-pointer ${
                    activeTab === 'recipients'
                      ? 'text-[#182A5C]'
                      : 'text-[#6B6E80] hover:text-[#1B1D2A]'
                  }`}
                >
                  <Users className="w-3.5 h-3.5 text-[#945D06]" />
                  <span>Recipients ({targetRecipients.length})</span>
                  {activeTab === 'recipients' && (
                    <motion.span
                      layoutId="admin-notif-modal-tab-underline"
                      transition={SPRING_NAV_PILL}
                      className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#182A5C] rounded-full"
                    />
                  )}
                </button>
              </div>

              <div className="text-[11px] text-[#226F53] hidden md:flex items-center gap-1.5 font-bold tabular-nums">
                <Mail className="w-3.5 h-3.5" />
                <span>{targetRecipients.length} Inboxes Ready</span>
              </div>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {/* Success Banner if Sent */}
              <PopBanner show={Boolean(sendResult)}>
                {sendResult && (
                  <div
                    className={`p-5 rounded-2xl border flex flex-col gap-3 ${
                      sendResult.success
                        ? 'bg-[#E6F4EE] border-[#226F53]/30 text-[#1B5E44]'
                        : 'bg-[#FDE8E8] border-[#D61E26]/30 text-[#9B1C1C]'
                    }`}
                  >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5">
                      {sendResult.success ? (
                        <CheckCircle2 className="w-5 h-5 text-[#226F53] shrink-0 mt-0.5" />
                      ) : (
                        <AlertTriangle className="w-5 h-5 text-[#D61E26] shrink-0 mt-0.5" />
                      )}
                      <div>
                        <h4 className="text-sm font-heading font-bold text-[#1B1D2A]">
                          {sendResult.success
                            ? 'Push Notifications Dispatched Successfully!'
                            : 'Email Dispatch Failed'}
                        </h4>
                        <p className="text-xs text-[#4A4C5C] mt-0.5">
                          {sendResult.message}
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => setSendResult(null)}
                      className="text-xs font-semibold text-[#6B6E80] hover:text-[#1B1D2A] p-1"
                    >
                      Dismiss
                    </button>
                  </div>

                  {/* Delivery Stats Chips */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-[#226F53]/20 text-xs">
                    <div className="p-2.5 rounded-xl bg-white border border-[#1B1D2A]/10 flex items-center justify-between">
                      <span className="text-[#6B6E80] flex items-center gap-1.5">
                        <Mail className="w-3.5 h-3.5 text-[#226F53]" />
                        Email Dispatched
                      </span>
                      <span className="font-bold text-[#1B1D2A]">
                        {sendResult.emailSentCount} / {sendResult.totalRecipients} Delivered
                      </span>
                    </div>

                    <div className="p-2.5 rounded-xl bg-white border border-[#1B1D2A]/10 flex items-center justify-between">
                      <span className="text-[#6B6E80] flex items-center gap-1.5">
                        <QrCode className="w-3.5 h-3.5 text-[#E85D1A]" />
                        Digital QR Passes
                      </span>
                      <span className="font-bold text-[#226F53]">
                        Embedded in Email
                      </span>
                    </div>
                  </div>

                  {/* Attendee Delivery List */}
                  {sendResult.recipients && sendResult.recipients.length > 0 && (
                    <div className="pt-2 border-t border-[#226F53]/20 space-y-2">
                      <div className="flex items-center justify-between text-[11px] text-[#4A4C5C] font-bold">
                        <span>Attendee Outbound Records:</span>
                        <span className="text-[#226F53]">
                          {sendResult.emailSentCount} Delivered
                        </span>
                      </div>
                      <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1">
                        {sendResult.recipients.map((rec) => (
                          <div
                            key={rec.registrationId || rec.email}
                            className="p-2.5 rounded-xl bg-white border border-[#1B1D2A]/10 flex items-center justify-between text-xs gap-2"
                          >
                            <div className="min-w-0">
                              <span className="font-bold text-[#1B1D2A] block truncate">{rec.name}</span>
                              <span className="text-[10px] text-[#6B6E80] font-mono block truncate">
                                {rec.email}
                              </span>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              {rec.emailSent ? (
                                <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#E6F4EE] text-[#1B5E44] border border-[#226F53]/20 font-bold flex items-center gap-1">
                                  <Check className="w-3 h-3 text-[#226F53]" /> Email Dispatched
                                </span>
                              ) : (
                                <span
                                  title={rec.statusSummary}
                                  className="text-[10px] px-2 py-0.5 rounded-full bg-[#FDE8E8] text-[#9B1C1C] border border-[#D61E26]/20 font-bold flex items-center gap-1"
                                >
                                  <AlertTriangle className="w-3 h-3 text-[#D61E26]" /> {rec.email ? 'Failed' : 'No Email'}
                                </span>
                              )}
                              {rec.emailPreviewUrl && (
                                <a
                                  href={rec.emailPreviewUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#F7F1E3] text-[#182A5C] text-[10px] font-bold"
                                >
                                  <span>Preview</span>
                                  <ExternalLink className="w-2.5 h-2.5" />
                                </a>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  </div>
                )}
              </PopBanner>

              <DirectionalTabPanel tabKey={activeTab} direction={tabDirection} axis="x">
              {/* TAB 1: COMPOSE */}
              {activeTab === 'compose' && (
                <div className="space-y-5">
                  {/* Presets Row */}
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-[#4A4C5C] flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5 text-[#945D06]" />
                      <span>Quick Message Presets</span>
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                      <motion.button
                        type="button"
                        whileHover={{ y: -2, scale: 1.02 }}
                        whileTap={{ scale: 0.96 }}
                        transition={SPRING_PLAYFUL}
                        onClick={() => handleSelectPreset('reminder')}
                        className="p-3 rounded-2xl bg-white hover:bg-[#F7F1E3] border border-[#1B1D2A]/12 hover:border-[#E85D1A]/50 text-left transition-colors text-xs group cursor-pointer"
                      >
                        <div className="font-bold text-[#1B1D2A] group-hover:text-[#E85D1A] flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-[#E85D1A] shrink-0" />
                          <span>Event Reminder</span>
                        </div>
                        <p className="text-[10px] text-[#6B6E80] mt-0.5 line-clamp-1">Upcoming meetup countdown</p>
                      </motion.button>

                      <motion.button
                        type="button"
                        whileHover={{ y: -2, scale: 1.02 }}
                        whileTap={{ scale: 0.96 }}
                        transition={SPRING_PLAYFUL}
                        onClick={() => handleSelectPreset('qr_pass')}
                        className="p-3 rounded-2xl bg-white hover:bg-[#F7F1E3] border border-[#1B1D2A]/12 hover:border-[#226F53]/50 text-left transition-colors text-xs group cursor-pointer"
                      >
                        <div className="font-bold text-[#1B1D2A] group-hover:text-[#226F53] flex items-center gap-1.5">
                          <QrCode className="w-3.5 h-3.5 text-[#226F53] shrink-0" />
                          <span>Resend Passes</span>
                        </div>
                        <p className="text-[10px] text-[#6B6E80] mt-0.5 line-clamp-1">Digital QR check-in pass</p>
                      </motion.button>

                      <motion.button
                        type="button"
                        whileHover={{ y: -2, scale: 1.02 }}
                        whileTap={{ scale: 0.96 }}
                        transition={SPRING_PLAYFUL}
                        onClick={() => handleSelectPreset('starting_soon')}
                        className="p-3 rounded-2xl bg-white hover:bg-[#F7F1E3] border border-[#1B1D2A]/12 hover:border-[#945D06]/50 text-left transition-colors text-xs group cursor-pointer"
                      >
                        <div className="font-bold text-[#1B1D2A] group-hover:text-[#945D06] flex items-center gap-1.5">
                          <Bell className="w-3.5 h-3.5 text-[#945D06] shrink-0" />
                          <span>Starting in 2h</span>
                        </div>
                        <p className="text-[10px] text-[#6B6E80] mt-0.5 line-clamp-1">Day-of-event alert</p>
                      </motion.button>

                      <motion.button
                        type="button"
                        whileHover={{ y: -2, scale: 1.02 }}
                        whileTap={{ scale: 0.96 }}
                        transition={SPRING_PLAYFUL}
                        onClick={() => handleSelectPreset('venue_directions')}
                        className="p-3 rounded-2xl bg-white hover:bg-[#F7F1E3] border border-[#1B1D2A]/12 hover:border-[#226F53]/50 text-left transition-colors text-xs group cursor-pointer"
                      >
                        <div className="font-bold text-[#1B1D2A] group-hover:text-[#226F53] flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-[#226F53] shrink-0" />
                          <span>Directions</span>
                        </div>
                        <p className="text-[10px] text-[#6B6E80] mt-0.5 line-clamp-1">Parking &amp; cafe directions</p>
                      </motion.button>

                      <motion.button
                        type="button"
                        whileHover={{ y: -2, scale: 1.02 }}
                        whileTap={{ scale: 0.96 }}
                        transition={SPRING_PLAYFUL}
                        onClick={() => handleSelectPreset('custom')}
                        className="p-3 rounded-2xl bg-white hover:bg-[#F7F1E3] border border-[#1B1D2A]/12 hover:border-[#182A5C]/50 text-left transition-colors text-xs group cursor-pointer"
                      >
                        <div className="font-bold text-[#1B1D2A] group-hover:text-[#182A5C] flex items-center gap-1.5">
                          <Edit3 className="w-3.5 h-3.5 text-[#182A5C] shrink-0" />
                          <span>Custom Update</span>
                        </div>
                        <p className="text-[10px] text-[#6B6E80] mt-0.5 line-clamp-1">Manual announcement</p>
                      </motion.button>
                    </div>
                  </div>

                  {/* Recipient Audience Filter & Dual Channel Selectors */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-[#4A4C5C]">
                        Target Recipient Filter
                      </label>
                      <select
                        value={recipientFilter}
                        onChange={e => setRecipientFilter(e.target.value as any)}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#1B1D2A]/16 text-[#1B1D2A] text-xs font-medium focus:outline-none focus:border-[#182A5C]"
                      >
                        <option value="all">All Registered Participants ({eventRegs.length} attendees)</option>
                        <option value="confirmed_only">Confirmed Payment Only ({confirmedRegs.length} attendees)</option>
                        <option value="pending_only">Pending Check-in Only ({pendingRegs.length} attendees)</option>
                      </select>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-[#4A4C5C]">
                        Notification Category
                      </label>
                      <select
                        value={notificationType}
                        onChange={e => setNotificationType(e.target.value as any)}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#1B1D2A]/16 text-[#1B1D2A] text-xs font-medium focus:outline-none focus:border-[#182A5C]"
                      >
                        <option value="event_reminder">Event Countdown Reminder</option>
                        <option value="custom_broadcast">Organizer Event Broadcast</option>
                      </select>
                    </div>
                  </div>

                  {/* Subject Line Input */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-[#4A4C5C] flex items-center justify-between">
                      <span>Subject Line</span>
                      <span className="text-[11px] text-[#8C8F9E] font-normal">{subject.length} characters</span>
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-[#8C8F9E] absolute left-3.5 top-3" />
                      <input
                        type="text"
                        value={subject}
                        onChange={e => setSubject(e.target.value)}
                        placeholder="Enter notification subject line..."
                        className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-[#1B1D2A]/16 text-[#1B1D2A] text-xs sm:text-sm font-medium focus:outline-none focus:border-[#182A5C]"
                      />
                    </div>
                  </div>

                  {/* Message Body & Placeholders */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-bold text-[#4A4C5C]">
                        Message Body (Sent via Email)
                      </label>
                      <span className="text-[11px] text-[#8C8F9E]">Insert dynamic tag:</span>
                    </div>

                    {/* Placeholders Toolbar */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      {[
                        { tag: '{name}', label: 'Attendee Name' },
                        { tag: '{event_title}', label: 'Event Title' },
                        { tag: '{event_venue}', label: 'Venue' },
                        { tag: '{event_time}', label: 'Date/Time' },
                        { tag: '{pax_count}', label: 'Pax Count' },
                        { tag: '{qr_code}', label: 'QR Token' }
                      ].map(item => (
                        <motion.button
                          key={item.tag}
                          type="button"
                          whileHover={{ y: -1, scale: 1.04 }}
                          whileTap={{ scale: 0.93 }}
                          transition={SPRING_PLAYFUL}
                          onClick={() => insertPlaceholder(item.tag)}
                          className="px-2.5 py-1 rounded-full bg-[#F7F1E3] hover:bg-[#EFE7D4] border border-[#1B1D2A]/12 text-[11px] text-[#226F53] font-mono font-semibold transition-colors cursor-pointer"
                          title={`Insert ${item.label}`}
                        >
                          +{item.tag}
                        </motion.button>
                      ))}
                    </div>

                    <textarea
                      rows={5}
                      value={message}
                      onChange={e => setMessage(e.target.value)}
                      placeholder="Compose notification message..."
                      className="w-full p-4 rounded-xl bg-white border border-[#1B1D2A]/16 text-[#1B1D2A] text-xs sm:text-sm leading-relaxed focus:outline-none focus:border-[#182A5C] font-sans"
                    />
                  </div>

                  {/* Dispatch Channel Options */}
                  <div className="p-4 rounded-2xl bg-[#F7F1E3] border border-[#1B1D2A]/10 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#1B1D2A]">
                        Delivery Channel
                      </span>
                      <span className="text-[11px] text-[#226F53] font-bold flex items-center gap-1">
                        <Check className="w-3.5 h-3.5" /> Active
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {/* Email Channel */}
                      <label className="p-3.5 rounded-xl bg-white border border-[#1B1D2A]/10 flex items-start gap-3 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={enableEmail}
                          disabled={true}
                          className="w-4 h-4 rounded text-[#226F53] border-[#1B1D2A]/20 mt-0.5"
                        />
                        <div>
                          <div className="flex items-center gap-1.5">
                            <Mail className="w-3.5 h-3.5 text-[#226F53]" />
                            <span className="text-xs font-bold text-[#1B1D2A]">Email Notification</span>
                            <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-[#E6F4EE] text-[#1B5E44] font-bold">Primary</span>
                          </div>
                          <p className="text-[11px] text-[#6B6E80] mt-0.5">
                            Dispatches scannable digital passes, QR codes, and calendar reminders to all registered email addresses.
                          </p>
                        </div>
                      </label>
                    </div>
                  </div>

                  {/* Toggles */}
                  <div className="p-4 rounded-2xl bg-[#F7F1E3] border border-[#1B1D2A]/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <label className="flex items-center gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={includeQrPass}
                        onChange={e => setIncludeQrPass(e.target.checked)}
                        className="w-4 h-4 rounded accent-[#182A5C]"
                      />
                      <div>
                        <span className="text-xs font-bold text-[#1B1D2A] block">Include Digital QR Pass</span>
                        <span className="text-[11px] text-[#6B6E80]">Embeds attendee scannable entry QR image in the email</span>
                      </div>
                    </label>

                    <label className="flex items-center gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={includeVenueMap}
                        onChange={e => setIncludeVenueMap(e.target.checked)}
                        className="w-4 h-4 rounded accent-[#182A5C]"
                      />
                      <div>
                        <span className="text-xs font-bold text-[#1B1D2A] block">Include Venue Map Link</span>
                        <span className="text-[11px] text-[#6B6E80]">Direct Google Maps navigation button</span>
                      </div>
                    </label>
                  </div>
                </div>
              )}

              {/* TAB 2: LIVE EMAIL PREVIEW */}
              {activeTab === 'email_preview' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs text-[#6B6E80]">
                    <span className="flex items-center gap-1.5">
                      <Info className="w-3.5 h-3.5 text-[#226F53]" />
                      Email preview for: <strong className="text-[#1B1D2A]">{sampleAttendee.participantName} ({sampleAttendee.participantEmail})</strong>
                    </span>
                    <span className="text-[11px] text-[#8C8F9E]">Subject: {subject}</span>
                  </div>

                  <div className="rounded-2xl border border-[#1B1D2A]/12 overflow-hidden bg-[#F7F1E3] p-2 sm:p-4">
                    <iframe
                      title="Live Email Preview"
                      srcDoc={previewHtml}
                      className="w-full h-[450px] rounded-xl border border-[#1B1D2A]/10 bg-white"
                    />
                  </div>
                </div>
              )}

              {/* TAB 4: RECIPIENTS & CHANNEL BREAKDOWN */}
              {activeTab === 'recipients' && (
                <div className="space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                    <span className="text-[#4A4C5C]">
                      Targeting <strong className="text-[#1B1D2A]">{targetRecipients.length}</strong> participants via email
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] px-3 py-1 rounded-full bg-[#E6F4EE] text-[#1B5E44] border border-[#226F53]/25 font-bold">
                        {targetRecipients.length} Email Inboxes Ready
                      </span>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-[#1B1D2A]/12 overflow-hidden bg-white">
                    <div className="max-h-[380px] overflow-y-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-[#F7F1E3] text-[#4A4C5C] border-b border-[#1B1D2A]/10 font-bold text-[11px] sticky top-0">
                          <tr>
                            <th className="p-3">Attendee Name</th>
                            <th className="p-3">Email Address</th>
                            <th className="p-3">Phone</th>
                            <th className="p-3">Delivery Status</th>
                            <th className="p-3 text-center">Pax</th>
                            <th className="p-3 text-right">Pass Format</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#1B1D2A]/8">
                          {targetRecipients.length === 0 ? (
                            <tr>
                              <td colSpan={6} className="p-6 text-center text-[#6B6E80]">
                                No participants match the selected filter.
                              </td>
                            </tr>
                          ) : (
                            targetRecipients.map(r => (
                              <tr key={r.id} className="hover:bg-[#FDFCF4]">
                                <td className="p-3 font-bold text-[#1B1D2A]">
                                  {r.participantName}
                                </td>
                                <td className="p-3 text-[#4A4C5C] font-mono text-[11px]">
                                  {r.participantEmail}
                                </td>
                                <td className="p-3 text-[#4A4C5C] text-[11px]">
                                  {r.participantPhone || <span className="text-[#8C8F9E] italic">Not provided</span>}
                                </td>
                                <td className="p-3">
                                  <span className="text-[11px] text-[#226F53] font-bold">
                                    Email Inbox Ready
                                  </span>
                                </td>
                                <td className="p-3 text-center font-bold text-[#E85D1A] tabular-nums">
                                  {r.paxCount}
                                </td>
                                <td className="p-3 text-right">
                                  <span className="text-[10px] text-[#4A4C5C] font-mono">
                                    {includeQrPass ? 'Scannable QR' : 'Standard'}
                                  </span>
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}
              </DirectionalTabPanel>
            </div>

            {/* Modal Bottom Footer Actions */}
            <div className="p-5 bg-[#F7F1E3] border-t border-[#1B1D2A]/10 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
              <div className="text-xs text-[#4A4C5C] flex items-center gap-2">
                <QrCode className="w-4 h-4 text-[#226F53]" />
                <span className="tabular-nums">
                  Targeting <strong className="text-[#1B1D2A]">{targetRecipients.length}</strong> participants via email with digital QR passes
                </span>
              </div>

              <div className="flex items-center gap-2.5 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 sm:flex-none btn-tactile-cream px-5 py-2.5 text-xs cursor-pointer"
                >
                  Cancel
                </button>

                <motion.button
                  type="button"
                  id="btn-confirm-send-broadcast"
                  whileHover={{ y: -2, scale: 1.02 }}
                  whileTap={{ scale: 0.96 }}
                  transition={SPRING_PLAYFUL}
                  disabled={isSending || targetRecipients.length === 0}
                  onClick={handleSendBroadcast}
                  className="flex-1 sm:flex-none btn-tactile-orange px-6 py-2.5 text-xs flex items-center justify-center gap-2 disabled:opacity-45 cursor-pointer"
                >
                  {isSending ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                      <span>Sending Emails...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      <span className="tabular-nums">Send Email to {targetRecipients.length} Attendees</span>
                    </>
                  )}
                </motion.button>
              </div>
            </div>
          </div>
        </SmoothAccordion>
    </AdminModal>
  );
};
