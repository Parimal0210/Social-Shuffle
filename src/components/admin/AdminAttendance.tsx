import React, { useState } from 'react';
import {
  Search,
  Users,
  CheckCircle2,
  Clock,
  XCircle,
  Dices,
  Plus,
  UserCheck,
  ChevronRight,
  X,
  CreditCard,
  Edit2,
  MapPin,
  Calendar,
  QrCode,
  Camera,
  Bell,
  Check,
  ChevronDown,
  Printer
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { AttendanceStatus, GuestInfo, PaymentStatus, Registration } from '../../types';
import { AdminEventNotificationModal } from './AdminEventNotificationModal';
import { useEscapeKey } from '../../hooks/useEscapeKey';
import { exportAttendanceCheckInPdf } from '../../utils/attendancePdfGenerator';
import {
  OTHER_PUNE_LOCALITY,
  PUNE_LOCALITIES,
  resolvePuneLocality
} from '../../constants/puneLocalities';
import { motion } from 'motion/react';
import {
  EASE_SETTLE,
  SPRING_PLAYFUL,
  SPRING_POP,
  AnimatedBar,
  AnimatedNumber,
  AdminModal,
  AdminDrawer,
  PopBanner,
  SmoothAccordion
} from '../common/MotionPrimitives';

interface AdminAttendanceProps {
  initialEventId?: string;
}

export const AdminAttendance: React.FC<AdminAttendanceProps> = ({ initialEventId }) => {
  const {
    events,
    registrations,
    participants,
    games,
    markAttendance,
    updatePaymentStatus,
    toggleGamePlayedForAttendee,
    addWalkInRegistration,
    verifyAttendeeQrCode,
    isOfflineMode,
    toggleOfflineMode,
    offlineSyncQueue,
    syncOfflineData,
    sendEventBroadcast
  } = useApp();

  // Active event selection
  const [selectedEventId, setSelectedEventId] = useState<string>(() => {
    if (initialEventId && events.some(e => e.id === initialEventId)) {
      return initialEventId;
    }
    const upcoming = events.find(e => e.status === 'upcoming');
    return upcoming ? upcoming.id : events[0]?.id || '';
  });

  const [isNotificationModalOpen, setIsNotificationModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [attendanceFilter, setAttendanceFilter] = useState<string>('all');
  const [paymentFilter, setPaymentFilter] = useState<string>('all');

  // Drawer & Modals state
  const [selectedAttendeeDrawer, setSelectedAttendeeDrawer] = useState<Registration | null>(null);
  const [gameTaggingReg, setGameTaggingReg] = useState<Registration | null>(null);
  const [isWalkInModalOpen, setIsWalkInModalOpen] = useState(false);

  // QR Scanner Modal state
  const [isQrScannerOpen, setIsQrScannerOpen] = useState(false);

  // Collapsible modal body states
  const [isGameTagCollapsed, setIsGameTagCollapsed] = useState(false);
  const [isWalkInCollapsed, setIsWalkInCollapsed] = useState(false);
  const [isDrawerCollapsed, setIsDrawerCollapsed] = useState(false);
  const [isQrScannerCollapsed, setIsQrScannerCollapsed] = useState(false);

  React.useEffect(() => {
    if (gameTaggingReg) setIsGameTagCollapsed(false);
  }, [gameTaggingReg?.id]);

  React.useEffect(() => {
    if (isWalkInModalOpen) setIsWalkInCollapsed(false);
  }, [isWalkInModalOpen]);

  React.useEffect(() => {
    if (selectedAttendeeDrawer) setIsDrawerCollapsed(false);
  }, [selectedAttendeeDrawer?.id]);

  React.useEffect(() => {
    if (isQrScannerOpen) setIsQrScannerCollapsed(false);
  }, [isQrScannerOpen]);

  useEscapeKey(Boolean(gameTaggingReg), () => setGameTaggingReg(null));
  useEscapeKey(isWalkInModalOpen, () => resetWalkInModal());
  useEscapeKey(Boolean(selectedAttendeeDrawer), () => setSelectedAttendeeDrawer(null));
  useEscapeKey(isQrScannerOpen, () => setIsQrScannerOpen(false));
  const [qrCodeInput, setQrCodeInput] = useState('');
  const [qrScanMessage, setQrScanMessage] = useState<{
    type: 'success' | 'warning' | 'error';
    text: string;
    reg?: Registration;
  } | null>(null);

  // Walk-in form state
  const [walkInName, setWalkInName] = useState('');
  const [walkInPhone, setWalkInPhone] = useState('');
  const [walkInArea, setWalkInArea] = useState('Koregaon Park');
  const [walkInCustomArea, setWalkInCustomArea] = useState('');
  const [walkInPax, setWalkInPax] = useState(1);
  const [walkInGuests, setWalkInGuests] = useState<GuestInfo[]>([]);
  const [walkInPayment, setWalkInPayment] = useState<PaymentStatus>('Confirmed');
  const [showSpotPaymentQr, setShowSpotPaymentQr] = useState(false);
  const [spotUpiVpa, setSpotUpiVpa] = useState<string>(() => {
    try {
      return localStorage.getItem('ss_spot_upi_vpa') || '9284983072@upi';
    } catch {
      return '9284983072@upi';
    }
  });
  const [spotUpiDraft, setSpotUpiDraft] = useState(spotUpiVpa);
  const [isEditingSpotUpi, setIsEditingSpotUpi] = useState(false);
  const [walkInError, setWalkInError] = useState<string | null>(null);
  const [walkInBanner, setWalkInBanner] = useState<string | null>(null);

  const currentEvent = events.find(e => e.id === selectedEventId) || events[0];

  // Registrations for the current selected event
  const currentEventRegistrations = registrations.filter(r => r.eventId === selectedEventId);

  // Counters
  const totalRegisteredPax = currentEventRegistrations.reduce((acc, curr) => acc + curr.paxCount, 0);
  const checkedInRegs = currentEventRegistrations.filter(r => r.attendanceStatus === 'Checked In');
  const checkedInPax = checkedInRegs.reduce((acc, curr) => acc + curr.paxCount, 0);
  const pendingRegs = currentEventRegistrations.filter(r => r.attendanceStatus === 'Pending');

  const capacityUtilization = currentEvent
    ? Math.min(100, Math.round((totalRegisteredPax / (currentEvent.capacity || 1)) * 100))
    : 0;

  // Filtered registrations
  const filteredRegistrations = currentEventRegistrations.filter(reg => {
    const matchesSearch =
      reg.participantName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      reg.participantPhone.includes(searchQuery) ||
      reg.participantEmail.toLowerCase().includes(searchQuery.toLowerCase()) ||
      reg.guests.some(g => g.name.toLowerCase().includes(searchQuery.toLowerCase()));

    const matchesAtt = attendanceFilter === 'all' || reg.attendanceStatus === attendanceFilter;
    const matchesPay = paymentFilter === 'all' || reg.paymentStatus === paymentFilter;

    return matchesSearch && matchesAtt && matchesPay;
  });

  const ticketPrice = currentEvent?.ticketPrice || 250;
  const safeWalkInPax = Math.max(1, Number(walkInPax) || 1);
  const walkInTotalAmount = safeWalkInPax * ticketPrice;
  const cleanSpotUpiVpa = (spotUpiVpa || '9284983072@upi').trim();
  const upiNote = `Social Shuffle #${currentEvent?.number || ''} Walk-In${
    walkInName.trim() ? ` - ${walkInName.trim()}` : ''
  } (${safeWalkInPax} Pax)`.slice(0, 60);
  const walkInUpiUri = `upi://pay?pa=${encodeURIComponent(cleanSpotUpiVpa)}&pn=${encodeURIComponent(
    'Social Shuffle Pune'
  )}&am=${walkInTotalAmount.toFixed(2)}&cu=INR&tn=${encodeURIComponent(upiNote)}`;
  const walkInQrImageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=240x240&margin=10&data=${encodeURIComponent(
    walkInUpiUri
  )}`;

  const handleWalkInPaxChange = (nextCount: number) => {
    const clamped = Math.max(1, Math.min(10, Number.isFinite(nextCount) ? nextCount : 1));
    setWalkInPax(clamped);
    const neededGuests = Math.max(0, clamped - 1);
    setWalkInGuests(prev =>
      Array.from({ length: neededGuests }, (_, idx) => prev[idx] || { id: `walkin-guest-${idx + 1}`, name: '' })
    );
  };

  const resetWalkInModal = () => {
    setIsWalkInModalOpen(false);
    setIsWalkInCollapsed(false);
    setWalkInName('');
    setWalkInPhone('');
    setWalkInArea('Koregaon Park');
    setWalkInCustomArea('');
    setWalkInPax(1);
    setWalkInGuests([]);
    setWalkInPayment('Confirmed');
    setShowSpotPaymentQr(false);
    setIsEditingSpotUpi(false);
    setWalkInError(null);
  };

  const submitWalkIn = (overridePayment?: PaymentStatus) => {
    if (!selectedEventId) return;
    if (!walkInName.trim()) {
      setWalkInError('Please enter the primary walk-in attendee name before checking in.');
      return;
    }
    if (!walkInPhone.trim()) {
      setWalkInError('Please enter the walk-in phone number before checking in.');
      return;
    }
    const resolvedWalkInArea = resolvePuneLocality(walkInArea, walkInCustomArea, 'Pune');
    if (walkInArea === OTHER_PUNE_LOCALITY && !resolvedWalkInArea) {
      setWalkInError('Please enter the walk-in attendee’s Pune locality.');
      return;
    }
    setWalkInError(null);

    const cleanGuests = walkInGuests
      .slice(0, Math.max(0, safeWalkInPax - 1))
      .map((g, idx) => ({
        id: g.id || `walkin-guest-${Date.now().toString(36)}-${idx + 1}`,
        name: g.name.trim()
      }))
      .filter(g => g.name.length > 0);

    const finalPayment = overridePayment || walkInPayment;
    const sanitizedHandle = walkInName.trim().toLowerCase().replace(/[^a-z0-9]+/g, '') || 'walkin';

    addWalkInRegistration(selectedEventId, {
      name: walkInName.trim(),
      phone: walkInPhone.trim(),
      email: `${sanitizedHandle}@pune.shuffle`,
      area: resolvedWalkInArea || 'Pune',
      paxCount: safeWalkInPax,
      paymentStatus: finalPayment,
      guests: cleanGuests,
      amountPaid: walkInTotalAmount,
      notes: 'Walk-in registration at venue'
    });

    if (attendanceFilter !== 'all' && attendanceFilter !== 'Checked In') {
      setAttendanceFilter('all');
    }
    if (paymentFilter !== 'all' && paymentFilter !== finalPayment) {
      setPaymentFilter('all');
    }

    const allNames = [walkInName.trim(), ...cleanGuests.map(g => g.name)].join(', ');
    setWalkInBanner(
      `${allNames} (${safeWalkInPax} ${safeWalkInPax > 1 ? 'Pax' : 'Solo'} • ₹${walkInTotalAmount}) added to attendee list & marked Checked In.`
    );
    resetWalkInModal();
  };

  const handleWalkInSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submitWalkIn();
  };

  const handleVerifyQr = (overrideCode?: string) => {
    const code = (overrideCode !== undefined ? overrideCode : qrCodeInput).trim();
    if (!code) {
      setQrScanMessage({
        type: 'error',
        text: 'Please enter or scan a QR code token (e.g. SS-REG-xxxx).'
      });
      return;
    }

    const res = verifyAttendeeQrCode(code, selectedEventId);
    if (res.success) {
      if (res.alreadyCheckedIn) {
        setQrScanMessage({
          type: 'warning',
          text: res.message,
          reg: res.registration
        });
      } else {
        setQrScanMessage({
          type: 'success',
          text: res.message,
          reg: res.registration
        });
        setQrCodeInput('');
      }
    } else {
      setQrScanMessage({
        type: 'error',
        text: res.message,
        reg: res.registration
      });
    }
  };

  const handleExportCheckInPdf = () => {
    if (!currentEvent) return;
    const rowsToExport = currentEventRegistrations.filter(
      r => r.attendanceStatus !== 'Cancelled'
    );

    try {
      exportAttendanceCheckInPdf({
        event: currentEvent,
        registrations: rowsToExport
      });
      const exportedPax = rowsToExport.reduce((sum, r) => sum + Math.max(1, r.paxCount || 1), 0);
      setWalkInBanner(
        `Downloaded Check-In PDF for #${currentEvent.number} (${rowsToExport.length} ${rowsToExport.length === 1 ? 'entry' : 'entries'} • ${exportedPax} pax).`
      );
    } catch (err: any) {
      console.error('Check-in PDF export error:', err);
      setWalkInBanner('Unable to generate Check-In PDF. Please try again.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Event Selection & Header */}
      <div className="card-cushion flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-5">
        <div className="space-y-1">
          <h2 className="text-xl sm:text-2xl font-heading font-bold text-[#1B1D2A] tracking-tight">
            Live Attendance &amp; Check-In
          </h2>

          <div className="text-xs text-[#4A4C5C] flex items-center gap-3 flex-wrap">
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-[#E85D1A]" />
              <span>{currentEvent?.time}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-[#226F53]" />
              <span>{currentEvent?.venue} ({currentEvent?.area})</span>
            </span>
          </div>
        </div>

        {/* Event selector dropdown & Walk-in & QR Scan buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <select
            id="select-event-attendance"
            value={selectedEventId}
            onChange={e => setSelectedEventId(e.target.value)}
            className="bg-[#FDFCF4] border border-[#1B1D2A]/16 rounded-xl px-3.5 py-2 text-xs font-bold text-[#1B1D2A] focus:outline-none focus:border-[#182A5C] max-w-xs"
          >
            {events.map(ev => (
              <option key={ev.id} value={ev.id}>
                #{ev.number} — {ev.title} ({ev.status})
              </option>
            ))}
          </select>

          {/* QR Code Scanner Button */}
          <button
            id="btn-open-qr-scanner"
            onClick={() => {
              setQrScanMessage(null);
              setQrCodeInput('');
              setIsQrScannerOpen(true);
            }}
            className="btn-tactile-orange px-3.5 py-2 text-xs flex items-center gap-1.5 cursor-pointer"
            title="Open QR scanner for attendee check-in"
          >
            <QrCode className="w-4 h-4 text-white" />
            <span>Scan QR Pass</span>
          </button>

          <button
            id="btn-add-walk-in"
            onClick={() => {
              setWalkInError(null);
              setIsWalkInModalOpen(true);
            }}
            className="btn-tactile-cream px-3.5 py-2 text-xs flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4 text-[#E85D1A]" />
            <span>Walk-In</span>
          </button>

          {/* Export Printable B&W Check-In PDF Button */}
          <button
            id="btn-export-checkin-pdf"
            type="button"
            onClick={handleExportCheckInPdf}
            disabled={!currentEvent}
            className="btn-tactile-cream px-3.5 py-2 text-xs flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
            title="Download a clean black & white A4 printable participant check-in list (PDF)"
          >
            <Printer className="w-4 h-4 text-[#182A5C]" />
            <span className="hidden sm:inline">Print Check-ins</span>
            <span className="sm:hidden">Print</span>
          </button>

          {/* Push Email Notification Button */}
          <button
            id="btn-attendance-push-notif"
            onClick={() => setIsNotificationModalOpen(true)}
            className="px-3.5 py-2 rounded-full bg-[#FDE4CF] hover:bg-[#FBD6B6] border border-[#E85D1A]/30 text-[#B8430D] font-heading font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
            title="Push real email notification with digital QR passes to all event attendees"
          >
            <Bell className="w-3.5 h-3.5 text-[#E85D1A]" />
            <span className="hidden sm:inline">Push Email Notification</span>
            <span className="sm:hidden">Notify</span>
          </button>
        </div>
      </div>

      {/* Real-time Attendance KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5 tabular-nums">
        <motion.div
          initial={{ opacity: 0, y: 10, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          whileHover={{ y: -3 }}
          transition={{ duration: 0.24, delay: 0.02, ease: EASE_SETTLE }}
          className="card-cushion p-4 text-center"
        >
          <span className="text-[11px] text-[#6B6E80] font-semibold block">
            Total Expected Pax
          </span>
          <span className="text-xl sm:text-2xl font-heading font-bold text-[#1B1D2A] mt-0.5 block">
            <AnimatedNumber value={totalRegisteredPax} />
          </span>
          <span className="text-[10px] text-[#6B6E80]">{currentEventRegistrations.length} bookings</span>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          whileHover={{ y: -3 }}
          transition={{ duration: 0.24, delay: 0.06, ease: EASE_SETTLE }}
          className="card-cushion p-4 text-center"
        >
          <span className="text-[11px] text-[#226F53] font-semibold block">
            Checked-In Pax
          </span>
          <span className="text-xl sm:text-2xl font-heading font-bold text-[#226F53] mt-0.5 block">
            <AnimatedNumber value={checkedInPax} />
          </span>
          <span className="text-[10px] text-[#1B5E44] font-semibold">{checkedInRegs.length} shufflers</span>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          whileHover={{ y: -3 }}
          transition={{ duration: 0.24, delay: 0.1, ease: EASE_SETTLE }}
          className="card-cushion p-4 text-center"
        >
          <span className="text-[11px] text-[#945D06] font-semibold block">
            Pending Arrival
          </span>
          <span className="text-xl sm:text-2xl font-heading font-bold text-[#945D06] mt-0.5 block">
            <AnimatedNumber value={pendingRegs.reduce((acc, curr) => acc + curr.paxCount, 0)} />
          </span>
          <span className="text-[10px] text-[#945D06] font-semibold">{pendingRegs.length} shufflers</span>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          whileHover={{ y: -3 }}
          transition={{ duration: 0.24, delay: 0.14, ease: EASE_SETTLE }}
          className="card-cushion p-4 text-center"
        >
          <span className="text-[11px] text-[#6B6E80] font-semibold block">
            Capacity
          </span>
          <span className="text-xl sm:text-2xl font-heading font-bold text-[#182A5C] mt-0.5 block">
            <AnimatedNumber value={capacityUtilization} suffix="%" />
          </span>
          <div className="mt-1.5 h-1.5 w-full rounded-full bg-[#F7F1E3] overflow-hidden">
            <AnimatedBar
              percent={capacityUtilization}
              className={`h-full rounded-full ${capacityUtilization >= 85 ? 'bg-[#E85D1A]' : 'bg-[#226F53]'}`}
            />
          </div>
          <span className="text-[10px] text-[#6B6E80] mt-1 block">{currentEvent?.capacity} max venue</span>
        </motion.div>
      </div>

      {/* Fast Search & Filters */}
      <div className="flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3.5 top-2.5 text-[#6B6E80]" />
          <input
            id="input-attendance-search"
            type="text"
            placeholder="Search by attendee name, phone, email, guest name..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="w-full bg-white border border-[#1B1D2A]/16 rounded-xl pl-10 pr-3.5 py-2 text-xs text-[#1B1D2A] focus:outline-none focus:border-[#182A5C] placeholder:text-[#8C8F9E]"
          />
        </div>

        <div className="flex gap-2 flex-wrap">
          <select
            value={attendanceFilter}
            onChange={e => setAttendanceFilter(e.target.value)}
            className="bg-white border border-[#1B1D2A]/16 rounded-xl px-3.5 py-2 text-xs text-[#1B1D2A] font-medium focus:outline-none focus:border-[#182A5C]"
          >
            <option value="all">All Attendance</option>
            <option value="Checked In">Checked In</option>
            <option value="Pending">Pending</option>
            <option value="Cancelled">Cancelled</option>
            <option value="No Show">No Show</option>
          </select>

          <select
            value={paymentFilter}
            onChange={e => setPaymentFilter(e.target.value)}
            className="bg-white border border-[#1B1D2A]/16 rounded-xl px-3.5 py-2 text-xs text-[#1B1D2A] font-medium focus:outline-none focus:border-[#182A5C]"
          >
            <option value="all">All Payments</option>
            <option value="Confirmed">Confirmed</option>
            <option value="Pending">Pending</option>
            <option value="Waived">Waived</option>
          </select>
        </div>
      </div>

      <PopBanner
        show={Boolean(walkInBanner)}
        bannerKey={walkInBanner || 'walkin'}
        id="banner-walkin-added"
        className="p-3.5 rounded-2xl bg-[#E6F4EE] border border-[#226F53]/30 flex items-center justify-between gap-3 text-xs text-[#1B5E44]"
      >
        <div className="flex items-center gap-2 font-semibold">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-[#226F53]" />
          <span>{walkInBanner}</span>
        </div>
        <button
          type="button"
          onClick={() => setWalkInBanner(null)}
          className="text-[#1B5E44] hover:text-[#1B1D2A] p-1 rounded-full cursor-pointer"
          title="Dismiss notification"
        >
          <X className="w-4 h-4" />
        </button>
      </PopBanner>

      {/* Main Attendance Table / Cards (Optimized for 1-tap operation) */}
      <div key={`${selectedEventId}-${attendanceFilter}-${paymentFilter}`} className="space-y-3">
        {filteredRegistrations.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={SPRING_POP}
            className="card-cushion p-8 text-center space-y-2"
          >
            <Users className="w-8 h-8 text-[#8C8F9E] mx-auto" />
            <h4 className="text-sm font-heading font-bold text-[#1B1D2A]">No registrations match current filters</h4>
            <p className="text-xs text-[#6B6E80]">
              Try adjusting the search query or use &quot;Walk-In&quot; to register an attendee on the spot.
            </p>
          </motion.div>
        ) : (
          filteredRegistrations.map((reg, idx) => {
            const isCheckedIn = reg.attendanceStatus === 'Checked In';
            const participantRecord = participants.find(p => p.id === reg.participantId);

            return (
              <motion.div
                key={reg.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                whileHover={{ y: -2 }}
                transition={{
                  opacity: { duration: 0.2, delay: Math.min(idx * 0.025, 0.2), ease: EASE_SETTLE },
                  y: SPRING_PLAYFUL
                }}
                className={`p-4 rounded-[20px] border transition-colors duration-200 flex flex-col md:flex-row md:items-center justify-between gap-4 ${
                  isCheckedIn
                    ? 'bg-[#E6F4EE] border-[#226F53]/35 shadow-[0_2px_0_rgba(34,111,83,0.12)]'
                    : reg.attendanceStatus === 'Cancelled'
                    ? 'bg-[#F7F1E3]/60 border-[#D61E26]/20 opacity-70'
                    : 'bg-white border-[#1B1D2A]/11 hover:border-[#182A5C]/30 hover:shadow-[0_6px_16px_rgba(24,42,92,0.07)]'
                }`}
              >
                {/* Attendee Info & Quick Details */}
                <div
                  onClick={() => setSelectedAttendeeDrawer(reg)}
                  className="flex-1 cursor-pointer group"
                >
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <span className="text-base font-heading font-bold text-[#1B1D2A] group-hover:text-[#E85D1A] transition-colors">
                      {reg.participantName}
                    </span>

                    {(reg.id.startsWith('reg-walkin-') || reg.notes?.toLowerCase().includes('walk-in')) && (
                      <span className="text-[11px] font-bold text-[#E85D1A]">
                        Walk-In
                      </span>
                    )}

                    <span className="text-xs font-bold text-[#182A5C] tabular-nums">
                      {reg.paxCount} {reg.paxCount > 1 ? 'Pax' : 'Solo'}
                    </span>

                    <span className="text-xs text-[#6B6E80] font-medium tabular-nums">
                      {reg.participantPhone}
                    </span>

                    {/* Interactive Payment status toggle */}
                    <button
                      type="button"
                      onClick={e => {
                        e.stopPropagation();
                        const nextPay: PaymentStatus =
                          reg.paymentStatus === 'Confirmed'
                            ? 'Pending'
                            : reg.paymentStatus === 'Pending'
                            ? 'Waived'
                            : 'Confirmed';
                        updatePaymentStatus(reg.id, nextPay);
                      }}
                      title="Tap to toggle payment status"
                      className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full cursor-pointer transition-colors ${
                        reg.paymentStatus === 'Confirmed'
                          ? 'bg-[#E6F4EE] text-[#1B5E44] border border-[#226F53]/25 hover:bg-[#D5ECE1]'
                          : reg.paymentStatus === 'Pending'
                          ? 'bg-[#FEF4D6] text-[#8A5600] border border-[#F4B63F]/45 hover:bg-[#FDEAB2]'
                          : 'bg-[#F7F1E3] text-[#4A4C5C] border border-[#1B1D2A]/12'
                      }`}
                    >
                      <CreditCard className="w-3 h-3" />
                      <span>{reg.paymentStatus}</span>
                    </button>

                    {reg.checkInTime && (
                      <span className="text-[11px] text-[#1B5E44] font-semibold tabular-nums">
                        Checked in @ {reg.checkInTime}
                      </span>
                    )}
                  </div>

                  {/* Accompanying guests preview */}
                  {reg.guests.length > 0 && (
                    <div className="text-xs text-[#6B6E80] mt-1 flex items-center gap-1.5 flex-wrap">
                      <Users className="w-3.5 h-3.5 text-[#8C8F9E]" />
                      <span>Guests:</span>
                      <span className="font-medium text-[#1B1D2A]">
                        {reg.guests.map((g, idx) => g.name || `Guest #${idx + 1}`).join(', ')}
                      </span>
                    </div>
                  )}

                  {/* Games played tagged for this attendee */}
                  <div className="flex items-center gap-2 mt-1.5 flex-wrap text-xs">
                    <span className="text-[#6B6E80] flex items-center gap-1">
                      <Dices className="w-3.5 h-3.5 text-[#E85D1A]" />
                      <span>Games:</span>
                    </span>
                    {reg.gamesPlayed.length === 0 ? (
                      <span className="text-[#8C8F9E] italic">None tagged</span>
                    ) : (
                      <span className="text-[#4A4C5C] font-medium">
                        {reg.gamesPlayed
                          .map(gid => games.find(g => g.id === gid)?.name || gid)
                          .join(', ')}
                      </span>
                    )}
                    <button
                      onClick={e => {
                        e.stopPropagation();
                        setGameTaggingReg(reg);
                      }}
                      className="text-[11px] font-bold text-[#182A5C] hover:text-[#E85D1A] hover:underline cursor-pointer"
                    >
                      + Tag Games
                    </button>
                  </div>
                </div>

                {/* 1-TAP CHECK-IN ACTION & STATUS DROPDOWN (1-Tap Touch Target) */}
                <div className="flex items-center gap-2.5 shrink-0 self-start md:self-center">
                  {/* Status Dropdown */}
                  <select
                    value={reg.attendanceStatus}
                    onChange={e => markAttendance(reg.id, e.target.value as AttendanceStatus)}
                    className="bg-white border border-[#1B1D2A]/16 rounded-xl px-2.5 py-2 text-xs font-semibold text-[#1B1D2A] focus:outline-none focus:border-[#182A5C]"
                  >
                    <option value="Pending">Pending</option>
                    <option value="Checked In">Checked In</option>
                    <option value="Cancelled">Cancelled</option>
                    <option value="No Show">No Show</option>
                  </select>

                  {/* 1-Tap Check-In / Undo Button */}
                  {isCheckedIn ? (
                    <motion.button
                      id={`btn-undo-checkin-${reg.id}`}
                      whileTap={{ scale: 0.93 }}
                      onClick={() => markAttendance(reg.id, 'Pending')}
                      className="btn-tactile-cream px-4 py-2 text-xs flex items-center gap-1.5 cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4 text-[#226F53]" />
                      <span>Undo</span>
                    </motion.button>
                  ) : (
                    <motion.button
                      id={`btn-1tap-checkin-${reg.id}`}
                      whileHover={{ scale: 1.03 }}
                      whileTap={{ scale: 0.93 }}
                      transition={SPRING_PLAYFUL}
                      onClick={() => markAttendance(reg.id, 'Checked In')}
                      className="btn-tactile-green px-5 py-2 text-xs flex items-center gap-1.5 cursor-pointer"
                    >
                      <UserCheck className="w-4 h-4" />
                      <span>Check In</span>
                    </motion.button>
                  )}

                  <motion.button
                    whileTap={{ scale: 0.92 }}
                    onClick={() => setSelectedAttendeeDrawer(reg)}
                    title="View Profile Drawer"
                    className="p-2 rounded-xl bg-[#FDFCF4] hover:bg-[#F7F1E3] text-[#4A4C5C] hover:text-[#1B1D2A] border border-[#1B1D2A]/14 transition-colors cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </motion.button>
                </div>
              </motion.div>
            );
          })
        )}
      </div>

      {/* GAME TAGGING MODAL (Record games played by attendee at this event) */}
      <AdminModal
        isOpen={Boolean(gameTaggingReg)}
        onClose={() => setGameTaggingReg(null)}
        panelClassName="bg-[#FDFCF4] border border-[#1B1D2A]/14 rounded-[26px] max-w-lg w-full p-6 shadow-2xl space-y-4 max-h-[85vh] overflow-y-auto cursor-default"
      >
        {gameTaggingReg && (
          <>
            <div className="flex items-center justify-between pb-3 border-b border-[#1B1D2A]/10">
              <div>
                <h3 className="text-base font-heading font-bold text-[#1B1D2A]">Record Games Played</h3>
                <p className="text-xs text-[#E85D1A] font-semibold">{gameTaggingReg.participantName}</p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setIsGameTagCollapsed(prev => !prev)}
                  title={isGameTagCollapsed ? 'Expand modal' : 'Collapse modal'}
                  className="text-[#4A4C5C] hover:text-[#1B1D2A] p-1.5 rounded-full hover:bg-[#F7F1E3] transition-colors cursor-pointer"
                >
                  <ChevronDown className={`w-4 h-4 transition-transform duration-150 ${isGameTagCollapsed ? '' : 'rotate-180'}`} />
                </button>
                <button type="button" onClick={() => setGameTaggingReg(null)} className="text-[#4A4C5C] hover:text-[#1B1D2A] p-1.5 rounded-full hover:bg-[#F7F1E3] cursor-pointer">
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <SmoothAccordion isOpen={!isGameTagCollapsed}>
              <div className="space-y-4">
                <p className="text-xs text-[#4A4C5C]">
                  Select which games this attendee played at this meetup to save them to their profile.
                </p>

                {/* Quick Game Chips */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {games.map(game => {
                    const isSelected = gameTaggingReg.gamesPlayed.includes(game.id);
                    return (
                      <motion.button
                        key={game.id}
                        whileTap={{ scale: 0.94 }}
                        onClick={() => {
                          toggleGamePlayedForAttendee(gameTaggingReg.id, game.id);
                          const updatedPlayed = isSelected
                            ? gameTaggingReg.gamesPlayed.filter(g => g !== game.id)
                            : [...gameTaggingReg.gamesPlayed, game.id];
                          setGameTaggingReg({ ...gameTaggingReg, gamesPlayed: updatedPlayed });
                        }}
                        className={`p-2.5 rounded-xl text-left text-xs font-semibold border transition-colors flex items-center justify-between cursor-pointer ${
                          isSelected
                            ? 'bg-[#182A5C] border-[#182A5C] text-[#FDFCF4]'
                            : 'bg-white border-[#1B1D2A]/12 text-[#4A4C5C] hover:text-[#1B1D2A] hover:bg-[#F7F1E3]'
                        }`}
                      >
                        <span className="truncate">{game.name}</span>
                        {isSelected && <CheckCircle2 className="w-3.5 h-3.5 shrink-0 ml-1 text-[#F8D987]" />}
                      </motion.button>
                    );
                  })}
                </div>

                <div className="pt-3 border-t border-[#1B1D2A]/10 flex justify-end">
                  <button
                    onClick={() => setGameTaggingReg(null)}
                    className="btn-tactile-orange px-5 py-2.5 text-xs cursor-pointer"
                  >
                    Done Tagging
                  </button>
                </div>
              </div>
            </SmoothAccordion>
          </>
        )}
      </AdminModal>

      {/* WALK-IN REGISTRATION MODAL */}
      <AdminModal
        isOpen={isWalkInModalOpen}
        onClose={resetWalkInModal}
        panelClassName="bg-[#FDFCF4] border border-[#1B1D2A]/14 rounded-[26px] max-w-lg w-full p-6 shadow-2xl space-y-4 max-h-[92vh] overflow-y-auto cursor-default"
      >
        <div className="flex items-center justify-between pb-3 border-b border-[#1B1D2A]/10">
          <div>
            <h3 className="text-base font-heading font-bold text-[#1B1D2A]">Walk-In Registration</h3>
            <p className="text-xs text-[#6B6E80] mt-0.5">{currentEvent?.title}</p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setIsWalkInCollapsed(prev => !prev)}
              title={isWalkInCollapsed ? 'Expand modal' : 'Collapse modal'}
              className="text-[#4A4C5C] hover:text-[#1B1D2A] p-1.5 rounded-full hover:bg-[#F7F1E3] transition-colors cursor-pointer"
            >
              <ChevronDown className={`w-4 h-4 transition-transform duration-150 ${isWalkInCollapsed ? '' : 'rotate-180'}`} />
            </button>
            <button type="button" onClick={resetWalkInModal} className="text-[#4A4C5C] hover:text-[#1B1D2A] p-1.5 rounded-full hover:bg-[#F7F1E3] cursor-pointer">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <SmoothAccordion isOpen={!isWalkInCollapsed}>
          <div className="space-y-3.5">

            {walkInError && (
              <div className="p-3 rounded-xl bg-[#FDE8E8] border border-[#D61E26]/25 text-[#9B1C1C] text-xs font-semibold">
                {walkInError}
              </div>
            )}

            <form onSubmit={handleWalkInSubmit} className="space-y-3.5 text-xs">
              <div>
                <label className="block text-[#4A4C5C] font-semibold mb-1">Walk-In Attendee Full Name *</label>
                <input
                  id="input-walkin-name"
                  type="text"
                  required
                  value={walkInName}
                  onChange={e => {
                    setWalkInName(e.target.value);
                    if (walkInError) setWalkInError(null);
                  }}
                  placeholder="e.g. Vikram Seth"
                  className="w-full bg-white border border-[#1B1D2A]/16 rounded-xl px-3.5 py-2.5 text-[#1B1D2A] placeholder:text-[#8C8F9E] focus:outline-none focus:border-[#182A5C]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[#4A4C5C] font-semibold mb-1">Phone Number *</label>
                  <input
                    id="input-walkin-phone"
                    type="tel"
                    required
                    value={walkInPhone}
                    onChange={e => {
                      setWalkInPhone(e.target.value);
                      if (walkInError) setWalkInError(null);
                    }}
                    placeholder="+91 98220 12345"
                    className="w-full bg-white border border-[#1B1D2A]/16 rounded-xl px-3.5 py-2.5 text-[#1B1D2A] placeholder:text-[#8C8F9E] focus:outline-none focus:border-[#182A5C]"
                  />
                </div>
                <div>
                  <label className="block text-[#4A4C5C] font-semibold mb-1">Pune Locality</label>
                  <select
                    id="select-walkin-area"
                    value={walkInArea}
                    onChange={e => {
                      const next = e.target.value;
                      setWalkInArea(next);
                      if (next !== OTHER_PUNE_LOCALITY) {
                        setWalkInCustomArea('');
                      }
                      if (walkInError) setWalkInError(null);
                    }}
                    className="w-full bg-white border border-[#1B1D2A]/16 rounded-xl px-3.5 py-2.5 text-[#1B1D2A] focus:outline-none focus:border-[#182A5C]"
                  >
                    {PUNE_LOCALITIES.map(loc => (
                      <option key={loc} value={loc}>
                        {loc}
                      </option>
                    ))}
                    <option value={OTHER_PUNE_LOCALITY}>
                      Other area in Pune (Specify...)
                    </option>
                  </select>
                </div>

                {walkInArea === OTHER_PUNE_LOCALITY && (
                  <div className="col-span-2 animate-in fade-in slide-in-from-top-1 duration-150">
                    <label
                      htmlFor="input-walkin-custom-area"
                      className="block text-[#4A4C5C] font-semibold mb-1"
                    >
                      Enter Pune locality <span className="text-[#E85D1A]">*</span>
                    </label>
                    <input
                      id="input-walkin-custom-area"
                      type="text"
                      required
                      maxLength={80}
                      value={walkInCustomArea}
                      onChange={e => {
                        setWalkInCustomArea(e.target.value);
                        if (walkInError) setWalkInError(null);
                      }}
                      placeholder="e.g. Lohegaon, Wagholi, Sus, Warje, Ravet..."
                      className="w-full bg-white border border-[#E85D1A]/45 rounded-xl px-3.5 py-2.5 text-[#1B1D2A] placeholder:text-[#8C8F9E] focus:outline-none focus:border-[#182A5C]"
                    />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[#4A4C5C] font-semibold mb-1">Pax Count</label>
                  <input
                    id="input-walkin-pax"
                    type="number"
                    min="1"
                    max="10"
                    value={walkInPax}
                    onChange={e => handleWalkInPaxChange(Number(e.target.value))}
                    className="w-full bg-white border border-[#1B1D2A]/16 rounded-xl px-3.5 py-2.5 text-[#1B1D2A] focus:outline-none focus:border-[#182A5C]"
                  />
                </div>
                <div>
                  <label className="block text-[#4A4C5C] font-semibold mb-1">Payment Status</label>
                  <select
                    id="select-walkin-payment"
                    value={walkInPayment}
                    onChange={e => setWalkInPayment(e.target.value as PaymentStatus)}
                    className="w-full bg-white border border-[#1B1D2A]/16 rounded-xl px-3.5 py-2.5 text-[#1B1D2A] focus:outline-none focus:border-[#182A5C]"
                  >
                    <option value="Confirmed">Confirmed (Cash / UPI)</option>
                    <option value="Pending">Pending</option>
                    <option value="Waived">Waived</option>
                  </select>
                </div>
              </div>

              {safeWalkInPax > 1 && (
                <div className="p-3.5 rounded-2xl bg-[#F7F1E3] border border-[#1B1D2A]/10 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#182A5C]">
                      Accompanying Walk-In Names ({safeWalkInPax - 1})
                    </span>
                    <span className="text-[10px] text-[#6B6E80]">Added to Attendee List</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {walkInGuests.map((guest, idx) => (
                      <input
                        key={guest.id}
                        id={`input-walkin-guest-${idx + 2}`}
                        type="text"
                        value={guest.name}
                        onChange={e => {
                          const nextVal = e.target.value;
                          setWalkInGuests(prev =>
                            prev.map((item, itemIdx) => (itemIdx === idx ? { ...item, name: nextVal } : item))
                          );
                        }}
                        placeholder={`Walk-In Attendee #${idx + 2} Name`}
                        className="w-full bg-white border border-[#1B1D2A]/16 rounded-xl px-3 py-2 text-[#1B1D2A] placeholder:text-[#8C8F9E] focus:outline-none focus:border-[#182A5C]"
                      />
                    ))}
                  </div>
                </div>
              )}

              {/* Total Amount Summary Before QR Button */}
              <div
                id="walkin-total-amount-row"
                className="p-3.5 rounded-2xl bg-[#F7F1E3] border border-[#1B1D2A]/10 flex items-center justify-between"
              >
                <span className="text-xs font-semibold text-[#4A4C5C]">Total Amount</span>
                <span className="text-base font-heading font-extrabold text-[#182A5C] tabular-nums">
                  ₹{walkInTotalAmount}
                </span>
              </div>

              {/* Generate Spot Payment QR Button */}
              <div className="pt-1">
                <button
                  id="btn-generate-walkin-qr"
                  type="button"
                  onClick={() => setShowSpotPaymentQr(prev => !prev)}
                  className={`w-full px-4 py-2.5 text-xs flex items-center justify-center gap-2 cursor-pointer ${
                    showSpotPaymentQr
                      ? 'btn-tactile-cream'
                      : 'btn-tactile-green'
                  }`}
                >
                  <QrCode className="w-4 h-4" />
                  <span>{showSpotPaymentQr ? 'Hide Payment QR' : 'Generate Payment QR'}</span>
                </button>
              </div>

              {/* Spot Payment UPI QR Code Panel */}
              {showSpotPaymentQr && (
                <div
                  id="walkin-spot-qr-panel"
                  className="p-4 rounded-2xl bg-[#182A5C] border border-[#0C1740] text-center space-y-3 text-[#FDFCF4]"
                >
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-[#6EE7B7]">
                      Spot UPI Payment QR
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#F8D987]/20 text-[#F8D987] font-bold border border-[#F8D987]/35 tabular-nums">
                      Amount Locked: ₹{walkInTotalAmount}
                    </span>
                  </div>

                  <div className="bg-white p-3 rounded-2xl inline-block shadow-md">
                    <img
                      id="img-walkin-payment-qr"
                      src={walkInQrImageUrl}
                      alt={`UPI QR Code for ₹${walkInTotalAmount}`}
                      className="w-44 h-44 block"
                    />
                  </div>

                  <div className="space-y-1">
                    <p className="text-xs font-bold text-[#FDFCF4]">
                      Scan with GPay / PhonePe / Paytm to pay ₹{walkInTotalAmount}
                    </p>
                    <p className="text-[11px] text-[#C8D1E8]">
                      Social Shuffle Pune · {safeWalkInPax} {safeWalkInPax > 1 ? 'Tickets' : 'Ticket'}
                      {walkInName.trim() ? ` (${walkInName.trim()})` : ''}
                    </p>
                  </div>

                  {/* UPI ID Display / Inline Edit */}
                  <div className="pt-1 flex items-center justify-center gap-2 flex-wrap text-[11px]">
                    {isEditingSpotUpi ? (
                      <div className="flex items-center gap-1.5 w-full max-w-xs mx-auto">
                        <input
                          id="input-spot-upi-vpa"
                          type="text"
                          value={spotUpiDraft}
                          onChange={e => setSpotUpiDraft(e.target.value)}
                          placeholder="merchant@upi"
                          className="flex-1 bg-white border border-white/20 rounded-xl px-2.5 py-1.5 text-xs text-[#1B1D2A] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const nextVpa = spotUpiDraft.trim() || '9284983072@upi';
                            setSpotUpiVpa(nextVpa);
                            try {
                              localStorage.setItem('ss_spot_upi_vpa', nextVpa);
                            } catch {}
                            setIsEditingSpotUpi(false);
                          }}
                          className="btn-tactile-green px-3 py-1.5 text-xs flex items-center gap-1 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Save</span>
                        </button>
                      </div>
                    ) : (
                      <>
                        <span className="text-[#C8D1E8]">
                          UPI ID: <strong className="text-[#FDFCF4] font-mono">{cleanSpotUpiVpa}</strong>
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setSpotUpiDraft(cleanSpotUpiVpa);
                            setIsEditingSpotUpi(true);
                          }}
                          className="text-[#F8D987] hover:underline font-semibold flex items-center gap-1 cursor-pointer"
                        >
                          <Edit2 className="w-3 h-3" />
                          <span>Change UPI</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>
              )}

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={resetWalkInModal}
                  className="btn-tactile-cream flex-1 py-2.5 text-xs cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  id="btn-submit-walkin"
                  type="submit"
                  className="btn-tactile-orange flex-1 py-2.5 text-xs cursor-pointer"
                >
                  Add Walk-ins
                </button>
              </div>
            </form>
          </div>
        </SmoothAccordion>
      </AdminModal>

      {/* SLIDE-OUT RIGHT DRAWER FOR TABLET / DESKTOP */}
      <AdminDrawer
        isOpen={Boolean(selectedAttendeeDrawer)}
        onClose={() => setSelectedAttendeeDrawer(null)}
      >
        {selectedAttendeeDrawer && (
          <>
            <div className="flex items-center justify-between pb-3 border-b border-[#1B1D2A]/10">
              <span className="text-sm font-heading font-bold text-[#1B1D2A]">
                Participant Profile
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setIsDrawerCollapsed(prev => !prev)}
                  title={isDrawerCollapsed ? 'Expand drawer' : 'Collapse drawer'}
                  className="text-[#4A4C5C] hover:text-[#1B1D2A] p-1.5 rounded-full hover:bg-[#F7F1E3] transition-colors cursor-pointer"
                >
                  <ChevronDown className={`w-4 h-4 transition-transform duration-150 ${isDrawerCollapsed ? '' : 'rotate-180'}`} />
                </button>
                <button
                  onClick={() => setSelectedAttendeeDrawer(null)}
                  className="text-[#4A4C5C] hover:text-[#1B1D2A] p-1.5 rounded-full hover:bg-[#F7F1E3] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <SmoothAccordion isOpen={!isDrawerCollapsed}>
              <div className="space-y-5">

            {/* Profile Header */}
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-[#182A5C] flex items-center justify-center text-[#F8D987] text-lg font-heading font-bold shadow-[0_3px_0_#0C1740]">
                {selectedAttendeeDrawer.participantName[0]}
              </div>
              <div>
                <h3 className="text-lg font-heading font-bold text-[#1B1D2A]">
                  {selectedAttendeeDrawer.participantName}
                </h3>
                <span className="text-xs text-[#E85D1A] font-semibold tabular-nums">
                  {selectedAttendeeDrawer.participantPhone}
                </span>
                <span className="text-xs text-[#6B6E80] block">
                  {selectedAttendeeDrawer.participantEmail}
                </span>
              </div>
            </div>

            {/* Current Event Booking Details */}
            <div className="p-4 rounded-2xl bg-[#F7F1E3] border border-[#1B1D2A]/10 space-y-2 text-xs">
              <span className="text-xs font-bold text-[#1B1D2A] block">
                Today&apos;s Booking
              </span>
              <div className="flex justify-between">
                <span className="text-[#6B6E80]">Attendance Status:</span>
                <span className="font-bold text-[#1B1D2A]">{selectedAttendeeDrawer.attendanceStatus}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6B6E80]">Pax Count:</span>
                <span className="font-bold text-[#1B1D2A] tabular-nums">{selectedAttendeeDrawer.paxCount}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6B6E80]">Payment:</span>
                <span className="font-bold text-[#945D06]">{selectedAttendeeDrawer.paymentStatus}</span>
              </div>
              {selectedAttendeeDrawer.notes && (
                <div className="pt-1 text-[#4A4C5C] italic">
                  Note: &quot;{selectedAttendeeDrawer.notes}&quot;
                </div>
              )}
            </div>

            {/* Lifetime Stats */}
            {(() => {
              const part = participants.find(p => p.id === selectedAttendeeDrawer.participantId);
              if (!part) return null;

              return (
                <div className="space-y-3">
                  <span className="text-xs font-bold text-[#1B1D2A] block">Lifetime Shuffle History</span>
                  <div className="grid grid-cols-2 gap-2.5 text-center text-xs">
                    <div className="p-3 rounded-2xl bg-white border border-[#1B1D2A]/10">
                      <span className="text-[#6B6E80] text-[10px] block">Events Attended</span>
                      <span className="text-lg font-heading font-bold text-[#E85D1A] tabular-nums">{part.totalEventsAttended}</span>
                    </div>
                    <div className="p-3 rounded-2xl bg-white border border-[#1B1D2A]/10">
                      <span className="text-[#6B6E80] text-[10px] block">Games Mastered</span>
                      <span className="text-lg font-heading font-bold text-[#226F53] tabular-nums">{part.gamesPlayedIds.length}</span>
                    </div>
                    <div className="p-3 rounded-2xl bg-white border border-[#1B1D2A]/10">
                      <span className="text-[#6B6E80] text-[10px] block">Friends Brought</span>
                      <span className="text-lg font-heading font-bold text-[#182A5C] tabular-nums">{part.totalPaxBrought}</span>
                    </div>
                    <div className="p-3 rounded-2xl bg-white border border-[#1B1D2A]/10">
                      <span className="text-[#6B6E80] text-[10px] block">Locality</span>
                      <span className="text-xs font-bold text-[#1B1D2A] mt-1 block">{part.area}</span>
                    </div>
                  </div>

                  {/* Games Played List */}
                  {part.gamesPlayedIds.length > 0 && (
                    <div className="pt-2">
                      <span className="text-[11px] font-bold text-[#6B6E80] block mb-1.5">
                        Games Played In Total:
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {part.gamesPlayedIds.map(gid => {
                          const g = games.find(item => item.id === gid);
                          return (
                            <span
                              key={gid}
                              className="text-[11px] px-2.5 py-0.5 rounded-full bg-[#F7F1E3] text-[#182A5C] font-semibold border border-[#1B1D2A]/12"
                            >
                              {g ? g.name : gid}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}

            <div className="pt-4 border-t border-[#1B1D2A]/10">
              <button
                onClick={() => setSelectedAttendeeDrawer(null)}
                className="btn-tactile-cream w-full py-2.5 text-xs cursor-pointer"
              >
                Close Profile
              </button>
            </div>
              </div>
            </SmoothAccordion>
          </>
        )}
      </AdminDrawer>

      {/* Door QR & Ticket Scanner Modal */}
      <AdminModal
        isOpen={isQrScannerOpen}
        onClose={() => setIsQrScannerOpen(false)}
        panelClassName="bg-[#FDFCF4] border border-[#1B1D2A]/14 rounded-[26px] max-w-lg w-full p-6 shadow-2xl space-y-5 max-h-[92vh] overflow-y-auto relative cursor-default"
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-[#1B1D2A]/10">
          <div className="flex items-center gap-2.5">
            <QrCode className="w-5 h-5 text-[#E85D1A] shrink-0" />
            <div>
              <h3 className="text-base font-heading font-bold text-[#1B1D2A]">Door QR Scanner &amp; Check-In</h3>
              <p className="text-[11px] text-[#6B6E80]">
                {currentEvent?.title} (#{currentEvent?.number})
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setIsQrScannerCollapsed(prev => !prev)}
              title={isQrScannerCollapsed ? 'Expand modal' : 'Collapse modal'}
              className="text-[#4A4C5C] hover:text-[#1B1D2A] p-1.5 rounded-full hover:bg-[#F7F1E3] transition-colors cursor-pointer"
            >
              <ChevronDown className={`w-4 h-4 transition-transform duration-150 ${isQrScannerCollapsed ? '' : 'rotate-180'}`} />
            </button>
            <button
              onClick={() => setIsQrScannerOpen(false)}
              className="text-[#4A4C5C] hover:text-[#1B1D2A] p-1.5 rounded-full hover:bg-[#F7F1E3] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <SmoothAccordion isOpen={!isQrScannerCollapsed}>
          <div className="space-y-4">
            {/* Viewfinder Frame */}
            <div className="relative rounded-2xl bg-[#182A5C] border border-[#0C1740] p-6 flex flex-col items-center justify-center overflow-hidden">
              <div className="w-40 h-40 border border-[#6EE7B7]/40 rounded-2xl flex flex-col items-center justify-center relative bg-[#0C1740]/50 overflow-hidden">
                <div className="absolute top-2 left-2 w-4 h-4 border-t-2 border-l-2 border-[#6EE7B7]" />
                <div className="absolute top-2 right-2 w-4 h-4 border-t-2 border-r-2 border-[#6EE7B7]" />
                <div className="absolute bottom-2 left-2 w-4 h-4 border-b-2 border-l-2 border-[#6EE7B7]" />
                <div className="absolute bottom-2 right-2 w-4 h-4 border-b-2 border-r-2 border-[#6EE7B7]" />

                <motion.div
                  animate={{ y: [-52, 52, -52] }}
                  transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
                  className="absolute inset-x-3 h-0.5 bg-gradient-to-r from-transparent via-[#6EE7B7] to-transparent opacity-80"
                  aria-hidden="true"
                />

                <Camera className="w-9 h-9 text-[#6EE7B7] mb-2" />
                <span className="text-xs font-medium text-[#6EE7B7] text-center px-2">
                  Scanner Ready
                </span>
              </div>

              <span className="text-[11px] text-[#C8D1E8] mt-3 text-center">
                Point device camera at attendee pass or use scanner gun below.
              </span>
            </div>

            {/* Scanner Input / Barcode Gun Form */}
            <form
              onSubmit={e => {
                e.preventDefault();
                handleVerifyQr();
              }}
              className="space-y-3"
            >
              <div className="flex gap-2">
                <input
                  type="text"
                  autoFocus
                  value={qrCodeInput}
                  onChange={e => setQrCodeInput(e.target.value)}
                  placeholder="Paste or scan QR code token (e.g., SS-REG-...)..."
                  className="flex-1 bg-white border border-[#1B1D2A]/16 rounded-xl px-3.5 py-2.5 text-xs text-[#1B1D2A] placeholder:text-[#8C8F9E] focus:outline-none focus:border-[#182A5C] font-mono"
                />
                <button
                  type="submit"
                  className="btn-tactile-orange px-4 py-2.5 text-xs cursor-pointer"
                >
                  Verify
                </button>
              </div>
            </form>

            {/* Scan Feedback Message */}
            <PopBanner
              show={Boolean(qrScanMessage)}
              bannerKey={qrScanMessage?.text || 'qr'}
              className={`p-3.5 rounded-2xl text-xs space-y-1.5 border ${
                qrScanMessage?.type === 'success'
                  ? 'bg-[#E6F4EE] border-[#226F53]/30 text-[#1B5E44]'
                  : qrScanMessage?.type === 'warning'
                  ? 'bg-[#FEF4D6] border-[#F4B63F]/45 text-[#8A5600]'
                  : 'bg-[#FDE8E8] border-[#D61E26]/25 text-[#9B1C1C]'
              }`}
            >
              {qrScanMessage && (
                <>
                  <div className="flex items-center gap-2 font-bold text-sm">
                    {qrScanMessage.type === 'success' ? (
                      <CheckCircle2 className="w-5 h-5 text-[#226F53] shrink-0" />
                    ) : qrScanMessage.type === 'warning' ? (
                      <Clock className="w-5 h-5 text-[#945D06] shrink-0" />
                    ) : (
                      <XCircle className="w-5 h-5 text-[#D61E26] shrink-0" />
                    )}
                    <span>{qrScanMessage.text}</span>
                  </div>

                  {qrScanMessage.reg && (
                    <div className="pt-2 mt-1 border-t border-[#1B1D2A]/10 text-[11px] grid grid-cols-2 gap-2 text-[#4A4C5C]">
                      <div><strong className="text-[#1B1D2A]">Participant:</strong> {qrScanMessage.reg.participantName}</div>
                      <div><strong className="text-[#1B1D2A]">Pax:</strong> {qrScanMessage.reg.paxCount} Shuffler(s)</div>
                      <div><strong className="text-[#1B1D2A]">Phone:</strong> {qrScanMessage.reg.participantPhone}</div>
                      <div><strong className="text-[#1B1D2A]">Payment:</strong> {qrScanMessage.reg.paymentStatus}</div>
                    </div>
                  )}
                </>
              )}
            </PopBanner>

            {/* Footer */}
            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => setIsQrScannerOpen(false)}
                className="btn-tactile-cream px-4 py-2 text-xs cursor-pointer"
              >
                Done Scanning
              </button>
            </div>
          </div>
        </SmoothAccordion>
      </AdminModal>
      {/* Push Email Notification Modal */}
      {isNotificationModalOpen && currentEvent && (
        <AdminEventNotificationModal
          event={currentEvent}
          registrations={registrations}
          isOpen={isNotificationModalOpen}
          onClose={() => setIsNotificationModalOpen(false)}
          onBroadcast={sendEventBroadcast}
        />
      )}
    </div>
  );
};
