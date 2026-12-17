import React, { useEffect, useRef, useState } from 'react';
import {
  Calendar,
  MapPin,
  Dices,
  Users,
  CheckCircle2,
  Plus,
  Minus,
  UserPlus,
  AlertCircle,
  QrCode,
  Mail,
  Ticket,
  CreditCard,
  Lock,
  Smartphone,
  Building,
  Loader2,
  Send,
  ChevronDown,
  Tag,
  Info,
  X
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { ShuffleEvent, GuestInfo, Registration } from '../../types';
import { openGoogleCalendar, downloadIcsFile } from '../../utils/calendarUtils';
import { getEventGoogleMapsUrl, openEventGoogleMaps } from '../../utils/googleMapsUtils';
import { GuestRegistrationPromptModal } from '../auth/GuestRegistrationPromptModal';
import { LogAttendedGamesModal } from './LogAttendedGamesModal';
import {
  createRazorpayOrder,
  openNativeRazorpayCheckout,
  verifyRazorpayPayment
} from '../../services/razorpayService';
import { motion } from 'motion/react';
import { downloadRegistrationPdf } from '../../utils/pdfPassGenerator';
import { useEscapeKey } from '../../hooks/useEscapeKey';
import {
  EASE_SETTLE,
  SPRING_PLAYFUL,
  DirectionalTabPanel,
  StaggerContainer,
  StaggerItem,
  AnimatedBar
} from '../common/MotionPrimitives';
import { RsvpCheckmarkPop, fireRsvpConfetti } from '../common/RsvpCelebration';

interface ParticipantEventsProps {
  preselectedEventId?: string;
}

export const ParticipantEvents: React.FC<ParticipantEventsProps> = ({ preselectedEventId }) => {
  const {
    events,
    games,
    registrations,
    currentParticipant,
    registerForEvent,
    sendRegistrationConfirmationEmail,
    isAuthenticated,
    isGuest,
    openAuthModal,
    pendingEventIdForRegistration,
    setPendingEventIdForRegistration
  } = useApp();

  const [activeSubTab, setActiveSubTab] = useState<'upcoming' | 'my-events'>('upcoming');
  const [selectedEvent, setSelectedEvent] = useState<ShuffleEvent | null>(() => {
    if (preselectedEventId) {
      return events.find(e => e.id === preselectedEventId) || null;
    }
    return null;
  });

  const [loggingGamesReg, setLoggingGamesReg] = useState<{
    registration: Registration;
    event: ShuffleEvent;
  } | null>(null);

  // Guest prompt modal state
  const [showGuestPromptModal, setShowGuestPromptModal] = useState<boolean>(false);
  const [guestPromptEvent, setGuestPromptEvent] = useState<ShuffleEvent | null>(null);

  // Registration modal state
  const [showRegisterModal, setShowRegisterModal] = useState<boolean>(false);
  const [registeringEvent, setRegisteringEvent] = useState<ShuffleEvent | null>(null);
  const [resentToast, setResentToast] = useState(false);
  const [resendingEmail, setResendingEmail] = useState(false);
  const [resendError, setResendError] = useState(false);
  const [totalParticipants, setTotalParticipants] = useState<number>(1);
  const [additionalParticipants, setAdditionalParticipants] = useState<GuestInfo[]>([]);
  const [notes, setNotes] = useState<string>('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [regFeedback, setRegFeedback] = useState<{ message: string; success: boolean } | null>(null);
  // Track recently registered event for smooth RSVP button transition animation
  const [recentlyRegisteredEventId, setRecentlyRegisteredEventId] = useState<string | null>(null);
  const [isFreshRsvpCelebration, setIsFreshRsvpCelebration] = useState<boolean>(false);
  const [celebrationBurstKey, setCelebrationBurstKey] = useState<number>(0);
  const celebrationCleanupsRef = useRef<Array<() => void>>([]);

  useEffect(() => {
    return () => {
      celebrationCleanupsRef.current.forEach(fn => fn());
      celebrationCleanupsRef.current = [];
    };
  }, []);

  const triggerRsvpCelebration = (targetEventId: string, registration?: Registration) => {
    setCelebrationBurstKey(prev => prev + 1);
    setRecentlyRegisteredEventId(targetEventId);

    const stopMainConfetti = fireRsvpConfetti('full');
    celebrationCleanupsRef.current.push(stopMainConfetti);

    const clearBadgeTimer = window.setTimeout(() => {
      setRecentlyRegisteredEventId(prev => (prev === targetEventId ? null : prev));
    }, 6000);
    celebrationCleanupsRef.current.push(() => window.clearTimeout(clearBadgeTimer));

    if (registration) {
      const openModalTimer = window.setTimeout(() => {
        setActiveTicketReg(registration);
        setIsFreshRsvpCelebration(true);
        setShowTicketModal(true);
        const stopAccentConfetti = fireRsvpConfetti('accent');
        celebrationCleanupsRef.current.push(stopAccentConfetti);
      }, 1150);
      celebrationCleanupsRef.current.push(() => window.clearTimeout(openModalTimer));
    }
  };

  const samplePuneNames = ['Tanvi Joshi', 'Rahul Kulkarni', 'Aditi Patil', 'Rohan Shinde', 'Sneha Deshpande', 'Siddharth More'];

  // Digital Ticket Pass Modal
  const [activeTicketReg, setActiveTicketReg] = useState<Registration | null>(null);
  const [showTicketModal, setShowTicketModal] = useState<boolean>(false);

  // Razorpay Payment Gateway State
  const [razorpayGatewayModal, setRazorpayGatewayModal] = useState<{
    event: ShuffleEvent;
    totalParticipants: number;
    additionalParticipants: GuestInfo[];
    notes: string;
    totalAmount: number;
    orderId: string;
  } | null>(null);
  const [paymentProcessing, setPaymentProcessing] = useState<boolean>(false);
  const [paymentStep, setPaymentStep] = useState<'checkout' | 'authorizing' | 'success'>('checkout');
  const [selectedMethod, setSelectedMethod] = useState<'upi' | 'card' | 'netbanking'>('upi');
  const [upiIdInput, setUpiIdInput] = useState<string>('shuffler@okhdfcbank');
  const [paymentSuccessAlert, setPaymentSuccessAlert] = useState<{
    eventName: string;
    paymentId: string;
    amount: number;
  } | null>(null);
  const [paymentErrorMessage, setPaymentErrorMessage] = useState<string | null>(null);
  const [isRegisterModalCollapsed, setIsRegisterModalCollapsed] = useState(false);
  const [isPaymentModalCollapsed, setIsPaymentModalCollapsed] = useState(false);
  const [isDetailsModalCollapsed, setIsDetailsModalCollapsed] = useState(false);
  const [isTicketModalCollapsed, setIsTicketModalCollapsed] = useState(false);

  React.useEffect(() => {
    if (showRegisterModal) setIsRegisterModalCollapsed(false);
  }, [showRegisterModal]);

  React.useEffect(() => {
    if (razorpayGatewayModal) setIsPaymentModalCollapsed(false);
  }, [razorpayGatewayModal?.orderId]);

  React.useEffect(() => {
    if (selectedEvent) setIsDetailsModalCollapsed(false);
  }, [selectedEvent?.id]);

  React.useEffect(() => {
    if (showTicketModal) setIsTicketModalCollapsed(false);
  }, [showTicketModal]);

  useEscapeKey(showRegisterModal, () => setShowRegisterModal(false));
  useEscapeKey(Boolean(razorpayGatewayModal && !paymentProcessing), () => handleCancelPayment());
  useEscapeKey(Boolean(selectedEvent), () => setSelectedEvent(null));
  useEscapeKey(Boolean(showTicketModal && activeTicketReg), () => setShowTicketModal(false));

  // My registered upcoming events (strictly upcoming events, completed events removed)
  const myRegistrations = registrations.filter(r => {
    if (r.participantId !== currentParticipant.id || r.attendanceStatus === 'Cancelled') return false;
    const event = events.find(e => e.id === r.eventId);
    return event?.status === 'upcoming';
  });

  // Auto-open registration if user just registered/logged in from a pending event
  React.useEffect(() => {
    if (isAuthenticated && pendingEventIdForRegistration) {
      const targetEvent = events.find(e => e.id === pendingEventIdForRegistration);
      if (targetEvent) {
        setRegisteringEvent(targetEvent);
        setTotalParticipants(1);
        setAdditionalParticipants([]);
        setNotes('');
        setValidationError(null);
        setRegFeedback(null);
        setShowRegisterModal(true);
        setPendingEventIdForRegistration(null);
      }
    }
  }, [isAuthenticated, pendingEventIdForRegistration, events, setPendingEventIdForRegistration]);

  const openRegistration = (event: ShuffleEvent) => {
    if (!isAuthenticated) {
      setGuestPromptEvent(event);
      setShowGuestPromptModal(true);
      return;
    }
    setRegisteringEvent(event);
    setTotalParticipants(1);
    setAdditionalParticipants([]);
    setNotes('');
    setValidationError(null);
    setRegFeedback(null);
    setShowRegisterModal(true);
  };

  const handleTotalParticipantsChange = (count: number) => {
    // Default and minimum value is 1
    const validCount = Math.max(1, Math.min(12, Math.floor(count || 1)));
    setTotalParticipants(validCount);
    setValidationError(null);

    const neededAdditional = validCount - 1;

    if (neededAdditional > additionalParticipants.length) {
      const added: GuestInfo[] = [];
      for (let i = additionalParticipants.length; i < neededAdditional; i++) {
        added.push({
          id: `participant-${Date.now()}-${i + 2}`,
          name: '',
          phone: '',
          area: currentParticipant.area || 'Pune'
        });
      }
      setAdditionalParticipants([...additionalParticipants, ...added]);
    } else if (neededAdditional < additionalParticipants.length) {
      setAdditionalParticipants(additionalParticipants.slice(0, neededAdditional));
    }
  };

  const handleAdditionalParticipantNameChange = (index: number, name: string) => {
    setValidationError(null);
    const updated = [...additionalParticipants];
    if (updated[index]) {
      updated[index] = { ...updated[index], name };
      setAdditionalParticipants(updated);
    }
  };

  const handleAdditionalParticipantPhoneChange = (index: number, phone: string) => {
    const updated = [...additionalParticipants];
    if (updated[index]) {
      updated[index] = { ...updated[index], phone };
      setAdditionalParticipants(updated);
    }
  };

  // Step 1: User clicks "Confirm & Pay via Razorpay" -> Validates and Redirects to Razorpay Gateway
  const handleConfirmRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!registeringEvent) return;

    // If totalParticipants > 1, validate that every additional participant has a name
    if (totalParticipants > 1) {
      const neededAdditional = totalParticipants - 1;
      for (let i = 0; i < neededAdditional; i++) {
        const pName = additionalParticipants[i]?.name?.trim();
        if (!pName) {
          setValidationError(`Please enter the full name for Participant #${i + 2} before proceeding to payment.`);
          return;
        }
      }
    }

    const sanitizedAdditional = additionalParticipants.slice(0, totalParticipants - 1).map((p, i) => ({
      ...p,
      name: p.name.trim() || `Participant #${i + 2}`,
      area: p.area || currentParticipant.area || 'Pune'
    }));

    const totalAmount = totalParticipants * registeringEvent.ticketPrice;
    const orderId = `order_SS_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 6)}`;

    // Close the intake form modal
    setShowRegisterModal(false);

    // Direct registration for free events
    if (totalAmount === 0) {
      const result = registerForEvent(
        registeringEvent.id,
        totalParticipants,
        sanitizedAdditional,
        notes
      );
      const targetEventId = registeringEvent.id;
      setActiveSubTab('upcoming');
      setSelectedEvent(null);
      triggerRsvpCelebration(targetEventId, result.success ? result.registration : undefined);
      return;
    }

    // 1. Create Order via Razorpay Backend
    const orderData = await createRazorpayOrder({
      amount: totalAmount,
      eventId: registeringEvent.id,
      eventTitle: registeringEvent.title,
      paxCount: totalParticipants,
      participantName: currentParticipant.name,
      participantEmail: currentParticipant.email,
      participantPhone: currentParticipant.phone,
      notes
    });

    if (!orderData.success || !orderData.orderId) {
      setPaymentErrorMessage(orderData.message || 'Unable to initialize Razorpay order. Please try again.');
      return;
    }

    const activeOrderId = orderData.orderId;
    const modalContext = {
      event: registeringEvent,
      totalParticipants,
      additionalParticipants: sanitizedAdditional,
      notes,
      totalAmount,
      orderId: activeOrderId
    };

    // Set modal state in case native popup is dismissed or ad-blocked
    setRazorpayGatewayModal(modalContext);
    setPaymentErrorMessage(null);
    setPaymentStep('checkout');
    setPaymentProcessing(false);

    // Launch official native Razorpay popup
    openNativeRazorpayCheckout({
      orderId: activeOrderId,
      amount: totalAmount,
      eventTitle: registeringEvent.title,
      paxCount: totalParticipants,
      participantName: currentParticipant.name,
      participantEmail: currentParticipant.email,
      participantPhone: currentParticipant.phone,
      onSuccess: async (res) => {
        const verification = await verifyRazorpayPayment({
          razorpayPaymentId: res.razorpay_payment_id,
          razorpayOrderId: res.razorpay_order_id || activeOrderId,
          razorpaySignature: res.razorpay_signature,
          eventId: registeringEvent.id,
          amount: totalAmount,
          participantId: currentParticipant.id
        });
        if (!verification.success) {
          setPaymentProcessing(false);
          setPaymentErrorMessage(verification.message || 'Payment signature verification failed. Please contact support.');
          return;
        }
        handleCompleteRazorpayPayment(res.razorpay_payment_id, modalContext);
      },
      onDismiss: () => {
        // Keeps the fallback sheet available if user dismissed intentionally
      }
    });
  };

  // Step 2: Razorpay confirms payment was successfully done -> Only then register attendee and trigger smooth RSVP animation
  const handleCompleteRazorpayPayment = (
    paymentId: string,
    ctxOverride?: {
      event: ShuffleEvent;
      totalParticipants: number;
      additionalParticipants: GuestInfo[];
      notes: string;
      totalAmount: number;
      orderId: string;
    }
  ) => {
    const activeCtx = ctxOverride || razorpayGatewayModal;
    if (!activeCtx || !paymentId) {
      console.warn('[Razorpay] Cannot finalize registration without confirmed payment ID');
      setPaymentProcessing(false);
      return;
    }

    setPaymentProcessing(true);
    setPaymentStep('authorizing');

    setTimeout(() => {
      setPaymentStep('success');

      setTimeout(() => {
        // Only now that Razorpay confirms successful payment, finalize registration!
        const result = registerForEvent(
          activeCtx.event.id,
          activeCtx.totalParticipants,
          activeCtx.additionalParticipants,
          activeCtx.notes,
          {
            razorpayPaymentId: paymentId,
            razorpayOrderId: activeCtx.orderId,
            amountPaid: activeCtx.totalAmount
          }
        );

        const targetEventId = activeCtx.event.id;

        setPaymentSuccessAlert({
          eventName: activeCtx.event.title,
          paymentId: paymentId,
          amount: activeCtx.totalAmount
        });

        // Close Razorpay gateway modal and details modal
        setRazorpayGatewayModal(null);
        setPaymentProcessing(false);
        setSelectedEvent(null);

        // Keep activeSubTab on 'upcoming' so user sees the RSVP button smoothly transition right on the card
        setActiveSubTab('upcoming');

        // Trigger smooth checkmark pop & multi-stage celebratory confetti
        triggerRsvpCelebration(targetEventId, result.success ? result.registration : undefined);
      }, 700);
    }, 1000);
  };

  const handleCancelPayment = () => {
    setRazorpayGatewayModal(null);
    setPaymentProcessing(false);
    setPaymentStep('checkout');
    setRegFeedback({
      message: 'Razorpay payment was cancelled. You are not registered for the meetup.',
      success: false
    });
  };

  return (
    <div className="space-y-6 pb-20 md:pb-8">
      {/* Payment Success Alert on Event Page */}
      {paymentSuccessAlert && (
        <div className="view-settle-enter p-4 sm:p-5 rounded-[20px] bg-[#E6F4EE] border border-[#226F53]/30 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <RsvpCheckmarkPop key={`alert-pop-${paymentSuccessAlert.paymentId}`} size="md" animate={true} />
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-heading font-bold text-sm text-[#1B1D2A]">Payment Confirmed via Razorpay</span>
                <span className="text-[11px] font-mono font-bold text-[#1B5E44] bg-white px-2.5 py-0.5 rounded-full border border-[#226F53]/25">
                  {paymentSuccessAlert.paymentId}
                </span>
              </div>
              <p className="text-xs text-[#2B5947] mt-0.5 tabular-nums">
                You are registered for <strong className="text-[#1B1D2A]">{paymentSuccessAlert.eventName}</strong> (₹{paymentSuccessAlert.amount} paid). Your QR check-in pass is ready.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setPaymentSuccessAlert(null)}
            className="text-xs text-[#226F53] hover:text-[#1B1D2A] p-1.5 rounded-full hover:bg-white/70 shrink-0 cursor-pointer"
            aria-label="Dismiss payment notice"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Sub Tabs with sliding spring pill */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1.5 p-1.5 rounded-full bg-[#F7F1E3] border border-[#1B1D2A]/10">
          <motion.button
            id="tab-sub-upcoming"
            whileTap={{ scale: 0.95 }}
            onClick={() => setActiveSubTab('upcoming')}
            className={`relative px-4 py-2 rounded-full text-xs font-heading font-bold tracking-tight transition-colors whitespace-nowrap shrink-0 tabular-nums cursor-pointer ${
              activeSubTab === 'upcoming'
                ? 'text-[#FDFCF4]'
                : 'text-[#4A4C5C] hover:text-[#1B1D2A]'
            }`}
          >
            {activeSubTab === 'upcoming' && (
              <motion.span
                layoutId="events-subtab-pill"
                transition={SPRING_PLAYFUL}
                className="absolute inset-0 rounded-full bg-[#182A5C] shadow-[0_2px_0_#0C1740]"
              />
            )}
            <span className="relative z-10">
              Upcoming Meetups ({events.filter(e => e.status === 'upcoming').length})
            </span>
          </motion.button>
          <motion.button
            id="tab-sub-my-events"
            whileTap={{ scale: 0.95 }}
            onClick={() => setActiveSubTab('my-events')}
            className={`relative px-4 py-2 rounded-full text-xs font-heading font-bold tracking-tight transition-colors whitespace-nowrap shrink-0 tabular-nums cursor-pointer ${
              activeSubTab === 'my-events'
                ? 'text-[#FDFCF4]'
                : 'text-[#4A4C5C] hover:text-[#1B1D2A]'
            }`}
          >
            {activeSubTab === 'my-events' && (
              <motion.span
                layoutId="events-subtab-pill"
                transition={SPRING_PLAYFUL}
                className="absolute inset-0 rounded-full bg-[#182A5C] shadow-[0_2px_0_#0C1740]"
              />
            )}
            <span className="relative z-10">
              My Registrations ({myRegistrations.length})
            </span>
          </motion.button>
        </div>

        <div className="text-xs text-[#4A4C5C] hidden sm:flex items-center gap-1.5 font-semibold">
          <MapPin className="w-3.5 h-3.5 text-[#226F53]" />
          <span>Pune Meetups</span>
        </div>
      </div>

      <DirectionalTabPanel
        tabKey={activeSubTab}
        direction={activeSubTab === 'upcoming' ? -1 : 1}
        axis="x"
      >
      {/* View: Upcoming Events */}
      {activeSubTab === 'upcoming' && (
        <StaggerContainer className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {events
            .filter(e => e.status === 'upcoming')
            .map(event => {
              const isRegistered = registrations.some(
                r => r.eventId === event.id && r.participantId === currentParticipant.id && r.attendanceStatus !== 'Cancelled'
              );

              const totalRegisteredPax = registrations
                .filter(r => r.eventId === event.id && r.attendanceStatus !== 'Cancelled')
                .reduce((acc, curr) => acc + curr.paxCount, 0);

              const availableSeats = Math.max(0, event.capacity - totalRegisteredPax);
              const fillPercent = event.capacity > 0 ? Math.min(100, Math.round((totalRegisteredPax / event.capacity) * 100)) : 0;

              return (
                <StaggerItem
                  key={event.id}
                  className="card-cushion card-interactive hover:border-[#182A5C]/30 p-6 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-xs font-bold text-[#E85D1A]">
                        {event.category}
                      </span>
                      <span className={`text-xs font-semibold tabular-nums ${availableSeats > 0 ? 'text-[#226F53]' : 'text-[#D61E26]'}`}>
                        {availableSeats > 0 ? `${availableSeats} seats left` : 'Fully Booked'}
                      </span>
                    </div>

                    <div>
                      <h3 className="text-xl font-heading font-extrabold text-[#1B1D2A] tracking-tight">
                        {event.title}
                      </h3>
                      <p className="text-xs text-[#4A4C5C] mt-1.5 line-clamp-2 leading-relaxed">
                        {event.description}
                      </p>
                    </div>

                    <div className="space-y-1.5 text-xs text-[#1B1D2A] font-medium pt-1">
                      <div className="flex items-center gap-2">
                        <Calendar className="w-4 h-4 text-[#E85D1A] shrink-0" />
                        <span>{event.time}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <MapPin className="w-4 h-4 text-[#226F53] shrink-0" />
                        <span>{event.venue}, {event.area}</span>
                      </div>
                    </div>

                    {/* Planned Games summary - do not show for guest view */}
                    {isAuthenticated && event.plannedGames.length > 0 && (() => {
                      const featuredNames = event.plannedGames
                        .slice(0, 3)
                        .map(gameId => games.find(g => g.id === gameId)?.name || gameId);
                      const extraCount = event.plannedGames.length - featuredNames.length;
                      return (
                        <p className="text-xs text-[#4A4C5C] pt-1 flex items-center gap-1.5 truncate">
                          <Dices className="w-3.5 h-3.5 text-[#945D06] shrink-0" />
                          <span className="truncate">
                            <span className="text-[#1B1D2A] font-semibold">Featured:</span>{' '}
                            {featuredNames.join(', ')}
                            {extraCount > 0 ? ` + ${extraCount} more` : ''}
                          </span>
                        </p>
                      );
                    })()}
                    {/* Subtle animated capacity progress */}
                    <div className="h-1.5 w-full rounded-full bg-[#F7F1E3] overflow-hidden">
                      <AnimatedBar
                        percent={fillPercent}
                        className={`h-full rounded-full ${
                          availableSeats <= 5 ? 'bg-[#E85D1A]' : 'bg-[#226F53]'
                        }`}
                      />
                    </div>
                  </div>

                  <div className="pt-4 border-t border-[#1B1D2A]/10 flex items-center justify-between gap-3">
                    <button
                      onClick={() => setSelectedEvent(event)}
                      className="text-xs font-bold text-[#182A5C] hover:text-[#E85D1A] link-wavy cursor-pointer"
                    >
                      View Details
                    </button>

                    {!isAuthenticated ? (
                      <button
                        id={`btn-register-participant-first-${event.id}`}
                        onClick={() => openAuthModal('register', event.id)}
                        className="btn-tactile-orange px-5 py-2.5 text-xs font-heading font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        <span>Join Community</span>
                      </button>
                    ) : (
                      <button
                        id={`btn-rsvp-${event.id}`}
                        data-testid={`btn-register-ev-${event.id}`}
                        onClick={() => {
                          if (isRegistered) {
                            const existingReg = registrations.find(
                              r => r.eventId === event.id && r.participantId === currentParticipant.id && r.attendanceStatus !== 'Cancelled'
                            );
                            if (existingReg) {
                              setActiveTicketReg(existingReg);
                              setIsFreshRsvpCelebration(false);
                              setShowTicketModal(true);
                            }
                          } else {
                            openRegistration(event);
                          }
                        }}
                        disabled={!isRegistered && (event.status !== 'upcoming' || availableSeats <= 0)}
                        className={`relative px-5 py-2.5 text-xs font-heading font-bold flex items-center justify-center gap-2 select-none cursor-pointer ${
                          recentlyRegisteredEventId === event.id
                            ? 'btn-tactile-green animate-rsvp-success'
                            : isRegistered
                            ? 'rounded-full bg-[#E6F4EE] hover:bg-[#D5ECE1] text-[#1B5E44] border border-[#226F53]/30 transition-colors'
                            : event.status === 'upcoming' && availableSeats > 0
                            ? 'btn-tactile-orange'
                            : 'rounded-full bg-[#F7F1E3] text-[#6B6E80] cursor-not-allowed border border-[#1B1D2A]/10'
                        }`}
                        title={isRegistered ? 'View your digital QR pass' : 'RSVP for this meetup'}
                      >
                        <span className="inline-flex items-center justify-center">
                          {recentlyRegisteredEventId === event.id ? (
                            <RsvpCheckmarkPop
                              key={`card-pop-${event.id}-${celebrationBurstKey}`}
                              size="xs"
                              tone="on-green"
                              animate={true}
                            />
                          ) : isRegistered ? (
                            <CheckCircle2 className="w-4 h-4" />
                          ) : (
                            <Ticket className="w-3.5 h-3.5 opacity-90" />
                          )}
                        </span>

                        <span className="whitespace-nowrap">
                          {recentlyRegisteredEventId === event.id
                            ? 'RSVP Confirmed'
                            : isRegistered
                            ? 'Registered · View Pass'
                            : event.status !== 'upcoming'
                            ? 'Event Completed'
                            : availableSeats <= 0
                            ? 'Sold Out'
                            : 'RSVP Now'}
                        </span>
                      </button>
                    )}
                  </div>
                </StaggerItem>
              );
            })}
        </StaggerContainer>
      )}

      {/* View: My Registrations */}
      {activeSubTab === 'my-events' && (
        <div className="space-y-4">
          {!isAuthenticated ? (
            <div className="p-8 sm:p-10 card-cushion text-center space-y-4">
              <div className="space-y-1.5">
                <h4 className="text-xl font-heading font-extrabold text-[#1B1D2A]">Sign in to view registrations</h4>
                <p className="text-xs text-[#4A4C5C] max-w-md mx-auto leading-relaxed">
                  Create a free account or sign in to reserve seats at upcoming Pune meetups and access your QR passes.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                <button
                  id="btn-guest-events-register"
                  onClick={() => openAuthModal('register')}
                  className="btn-tactile-orange px-6 py-2.5 text-xs font-heading font-bold cursor-pointer"
                >
                  Join Community
                </button>
                <button
                  id="btn-guest-events-login"
                  onClick={() => openAuthModal('login')}
                  className="btn-tactile-cream px-5 py-2.5 text-xs font-bold cursor-pointer"
                >
                  Sign In
                </button>
              </div>
            </div>
          ) : myRegistrations.length === 0 ? (
            <div className="p-8 sm:p-10 card-cushion text-center space-y-3">
              <Calendar className="w-9 h-9 text-[#6B6E80] mx-auto" />
              <h4 className="text-lg font-heading font-extrabold text-[#1B1D2A]">No active registrations</h4>
              <p className="text-xs text-[#4A4C5C] max-w-sm mx-auto">
                You haven&apos;t registered for any upcoming Social Shuffle meetups yet.
              </p>
              <button
                onClick={() => setActiveSubTab('upcoming')}
                className="btn-tactile-orange px-5 py-2.5 text-xs font-heading font-bold cursor-pointer"
              >
                Browse Upcoming Meetups
              </button>
            </div>
          ) : (
            <StaggerContainer className="space-y-4">
            {myRegistrations.map(reg => {
              const event = events.find(e => e.id === reg.eventId);
              return (
                <StaggerItem
                  key={reg.id}
                  className="p-5 sm:p-6 card-cushion card-interactive flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 flex-wrap text-xs">
                      <span className="font-bold text-[#226F53]">
                        {reg.attendanceStatus === 'Checked In' ? 'Checked In' : 'Confirmed Booking'}
                      </span>
                      <span className="text-[#1B1D2A]/25" aria-hidden="true">·</span>
                      <span className="text-[#4A4C5C] font-semibold tabular-nums">
                        {reg.paxCount} {reg.paxCount > 1 ? 'Participants' : 'Participant (Solo)'}
                      </span>
                    </div>

                    <h3 className="text-lg font-heading font-extrabold text-[#1B1D2A]">
                      {event?.title || `Event #${reg.eventId}`}
                    </h3>

                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#4A4C5C]">
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-[#E85D1A]" />
                        {event?.time}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-[#226F53]" />
                        {event?.venue}, {event?.area}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <CreditCard className="w-3.5 h-3.5 text-[#945D06]" />
                        {reg.paymentStatus}
                      </span>
                    </div>

                    {reg.guests.length > 0 && (
                      <div className="text-xs text-[#4A4C5C] pt-0.5">
                        <span className="font-semibold text-[#1B1D2A]">Guests: </span>
                        {reg.guests.map(g => g.name || 'Participant').join(', ')}
                      </div>
                    )}

                    {reg.notes && (
                      <div className="text-xs text-[#6B6E80] italic">
                        &ldquo;{reg.notes}&rdquo;
                      </div>
                    )}

                    {/* Attended Meetup: Games Played Summary */}
                    {(reg.attendanceStatus === 'Checked In' || event?.status === 'completed') && (
                      <div className="pt-2 border-t border-[#1B1D2A]/10 text-xs flex items-start gap-1.5 text-[#1B1D2A]">
                        <Dices className="w-3.5 h-3.5 text-[#945D06] shrink-0 mt-0.5" />
                        {(reg.gamesPlayed || []).length === 0 ? (
                          <span className="text-[#6B6E80] italic">
                            No games logged yet — click Log Games Played.
                          </span>
                        ) : (
                          <span>
                            <span className="text-[#4A4C5C] font-semibold tabular-nums">
                              Games Played ({(reg.gamesPlayed || []).length}):{' '}
                            </span>
                            {(reg.gamesPlayed || [])
                              .map(gid => games.find(game => game.id === gid)?.name || gid)
                              .join(', ')}
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 self-start md:self-center shrink-0">
                    {(reg.attendanceStatus === 'Checked In' || event?.status === 'completed') && event && (
                      <button
                        id={`btn-reg-log-games-${reg.id}`}
                        onClick={() => setLoggingGamesReg({ registration: reg, event })}
                        className="px-3.5 py-2 rounded-full bg-[#E6F4EE] hover:bg-[#D5ECE1] text-[#1B5E44] border border-[#226F53]/30 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                        title="Add which board games you played during this meetup"
                      >
                        <Dices className="w-3.5 h-3.5 text-[#226F53]" />
                        <span>{(reg.gamesPlayed || []).length > 0 ? 'Edit Games Played' : 'Log Games Played'}</span>
                      </button>
                    )}

                    <button
                      onClick={() => {
                        setActiveTicketReg(reg);
                        setIsFreshRsvpCelebration(false);
                        setShowTicketModal(true);
                      }}
                      className="btn-tactile-navy px-4 py-2 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <QrCode className="w-3.5 h-3.5 text-[#F8D987]" />
                      <span>QR Ticket</span>
                    </button>

                    {event && (
                      <>
                        <button
                          onClick={() => openGoogleCalendar(event, reg)}
                          className="btn-tactile-cream px-3.5 py-2 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                          title="Add this event to Google Calendar for automatic reminders"
                        >
                          <Calendar className="w-3.5 h-3.5 text-[#E85D1A]" />
                          <span>Google Calendar</span>
                        </button>
                        <button
                          onClick={() => openEventGoogleMaps(event)}
                          className="btn-tactile-cream px-3.5 py-2 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                          title="View venue on Google Maps"
                        >
                          <MapPin className="w-3.5 h-3.5 text-[#226F53]" />
                          <span>Maps</span>
                        </button>
                      </>
                    )}
                  </div>
                </StaggerItem>
              );
            })}
            </StaggerContainer>
          )}
        </div>
      )}
      </DirectionalTabPanel>

      {/* Registration Modal (Interactive Flow with Pax count & guest names) */}
      {showRegisterModal && registeringEvent && (
        <div
          onClick={() => setShowRegisterModal(false)}
          className="fixed inset-0 z-50 bg-[#0C1740]/60 backdrop-blur-sm flex items-center justify-center p-4 modal-backdrop-enter cursor-pointer"
        >
          <div
            onClick={e => e.stopPropagation()}
            className="bg-[#FDFCF4] border border-[#1B1D2A]/14 rounded-[26px] max-w-lg w-full p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto modal-panel-enter cursor-default"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#1B1D2A]/10">
              <div>
                <h3 className="text-lg font-heading font-extrabold text-[#1B1D2A]">Register for Social Shuffle</h3>
                <p className="text-xs text-[#4A4C5C] mt-0.5">{registeringEvent.title}</p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setIsRegisterModalCollapsed(prev => !prev)}
                  title={isRegisterModalCollapsed ? 'Expand modal' : 'Collapse modal'}
                  className="text-[#4A4C5C] hover:text-[#1B1D2A] p-2 rounded-full bg-[#F7F1E3] hover:bg-[#EFE6D2] transition-colors cursor-pointer"
                >
                  <ChevronDown className={`w-4 h-4 transition-transform duration-150 ${isRegisterModalCollapsed ? '' : 'rotate-180'}`} />
                </button>
                <button
                  type="button"
                  onClick={() => setShowRegisterModal(false)}
                  className="text-[#4A4C5C] hover:text-[#1B1D2A] p-2 rounded-full bg-[#F7F1E3] hover:bg-[#EFE6D2] transition-colors cursor-pointer"
                  aria-label="Close registration modal"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {!isRegisterModalCollapsed && (
              <>
                {regFeedback && (
                  <div
                    className={`p-3.5 rounded-2xl text-xs font-semibold flex items-center gap-2 ${
                      regFeedback.success
                        ? 'bg-[#E6F4EE] border border-[#226F53]/30 text-[#1B5E44]'
                        : 'bg-[#FDE8E8] border border-[#D61E26]/30 text-[#9B1C1C]'
                    }`}
                  >
                    {regFeedback.success ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
                    <span>{regFeedback.message}</span>
                  </div>
                )}

                <form onSubmit={handleConfirmRegistration} className="space-y-4 text-xs">
                  {/* Event snapshot */}
                  <div className="p-4 rounded-[18px] bg-[#F7F1E3] border border-[#1B1D2A]/10 space-y-1.5">
                    <div className="flex justify-between font-medium text-[#4A4C5C]">
                      <span>Venue &amp; Locality:</span>
                      <span className="text-[#1B1D2A] font-bold text-right">{registeringEvent.venue}, {registeringEvent.area}</span>
                    </div>
                    <div className="flex justify-between font-medium text-[#4A4C5C]">
                      <span>Date &amp; Time:</span>
                      <span className="text-[#1B1D2A] font-semibold">{registeringEvent.time}</span>
                    </div>
                    <div className="flex justify-between font-medium text-[#4A4C5C]">
                      <span>Ticket Price:</span>
                      <span className="text-[#945D06] font-bold">₹{registeringEvent.ticketPrice} per person</span>
                    </div>
                  </div>

                  {/* Total Number of Participants Selector */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="text-[#1B1D2A] font-heading font-bold text-xs flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5 text-[#E85D1A]" />
                        <span>Total Number of Participants</span>
                      </label>
                      <span className="text-[11px] font-bold text-[#B8430D] bg-[#FDE4CF] px-2.5 py-0.5 rounded-full">
                        {totalParticipants} {totalParticipants === 1 ? 'Participant (Solo)' : 'Participants'}
                      </span>
                    </div>

                    {/* Stepper with custom counter - Default and Minimum is 1 */}
                    <div className="flex items-center justify-between p-3.5 rounded-[18px] bg-white border border-[#1B1D2A]/12">
                      <div>
                        <span className="text-xs text-[#1B1D2A] font-semibold block">
                          Number of Participants
                        </span>
                        <span className="text-[10px] text-[#6B6E80]">
                          Default &amp; minimum: 1 (Includes you as Participant #1)
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleTotalParticipantsChange(totalParticipants - 1)}
                          disabled={totalParticipants <= 1}
                          className="w-8 h-8 rounded-full bg-[#F7F1E3] hover:bg-[#EFE6D2] disabled:opacity-35 disabled:cursor-not-allowed text-[#1B1D2A] flex items-center justify-center transition-colors border border-[#1B1D2A]/12 cursor-pointer"
                          title="Decrease participants (minimum 1)"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <input
                          type="number"
                          min={1}
                          max={12}
                          value={totalParticipants}
                          onChange={e => handleTotalParticipantsChange(parseInt(e.target.value, 10) || 1)}
                          className="w-12 text-center bg-[#FDFCF4] border border-[#1B1D2A]/16 rounded-xl py-1.5 text-xs text-[#1B1D2A] font-bold focus:border-[#182A5C] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => handleTotalParticipantsChange(totalParticipants + 1)}
                          disabled={totalParticipants >= 12}
                          className="w-8 h-8 rounded-full bg-[#E85D1A] hover:bg-[#D95111] disabled:opacity-35 disabled:cursor-not-allowed text-white flex items-center justify-center transition-colors shadow-sm cursor-pointer"
                          title="Increase participants"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Validation error alert */}
                  {validationError && (
                    <div className="p-3 rounded-2xl bg-[#FDE8E8] border border-[#D61E26]/30 text-[#9B1C1C] text-xs font-medium flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0 text-[#D61E26]" />
                      <span>{validationError}</span>
                    </div>
                  )}

                  {/* Participant #1 (You / Lead) Profile */}
                  <div className="p-3.5 rounded-[18px] bg-[#F7F1E3] border border-[#1B1D2A]/10 text-[#1B1D2A]">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-[#E85D1A] flex items-center gap-1.5">
                        <span className="w-4 h-4 rounded-full bg-[#E85D1A] text-[9px] flex items-center justify-center text-white font-bold">
                          1
                        </span>
                        Participant #1 (Lead / You)
                      </span>
                      <span className="text-[10px] text-[#226F53] font-bold flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" /> Confirmed
                      </span>
                    </div>
                    <div className="flex justify-between items-center mt-1 text-[11px] text-[#4A4C5C] pl-5">
                      <span className="font-bold text-[#1B1D2A]">{currentParticipant.name}</span>
                      <span>{currentParticipant.phone} • {currentParticipant.area}</span>
                    </div>
                  </div>

                  {/* If value is 1 (Solo) */}
                  {totalParticipants === 1 ? (
                    <div className="p-3.5 rounded-[18px] bg-white border border-[#1B1D2A]/10 flex items-start gap-2.5">
                      <Users className="w-4 h-4 text-[#945D06] shrink-0 mt-0.5" />
                      <div className="text-[11px] text-[#4A4C5C] leading-relaxed">
                        <strong className="text-[#1B1D2A]">Attending Solo:</strong> 1 seat reserved for <strong className="text-[#1B1D2A]">{currentParticipant.name}</strong>. No additional names required. Parimal and Diksha will welcome you and seat you at a fun table with friendly people.
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2.5 pt-1">
                      <div>
                        <label className="text-[#1B1D2A] font-heading font-bold text-xs flex items-center gap-1.5">
                          <UserPlus className="w-3.5 h-3.5 text-[#E85D1A]" />
                          <span>Names for Additional Participants ({totalParticipants - 1})</span>
                          <span className="text-[#E85D1A] font-semibold">*Required</span>
                        </label>
                        <span className="text-[10px] text-[#6B6E80]">
                          Please enter the full name for each additional participant joining with you.
                        </span>
                      </div>

                      <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                        {additionalParticipants.slice(0, totalParticipants - 1).map((p, idx) => {
                          const participantNumber = idx + 2;
                          return (
                            <div
                              key={p.id || idx}
                              className={`p-3 rounded-[16px] border transition-all ${
                                p.name.trim()
                                  ? 'bg-white border-[#1B1D2A]/12'
                                  : validationError
                                  ? 'bg-[#FDE8E8]/50 border-[#D61E26]/60'
                                  : 'bg-white border-[#1B1D2A]/12'
                              }`}
                            >
                              <div className="flex items-center justify-between mb-1.5">
                                <span className="text-[11px] font-bold text-[#E85D1A] flex items-center gap-1.5">
                                  <span className="w-4 h-4 rounded-full bg-[#FDE4CF] text-[9px] flex items-center justify-center text-[#B8430D] font-bold">
                                    {participantNumber}
                                  </span>
                                  Participant #{participantNumber}
                                </span>
                                {p.name.trim() ? (
                                  <span className="text-[10px] text-[#226F53] flex items-center gap-1 font-bold">
                                    <CheckCircle2 className="w-3 h-3" /> Name entered
                                  </span>
                                ) : (
                                  <span className="text-[10px] text-[#945D06] font-semibold">
                                    Name required *
                                  </span>
                                )}
                              </div>

                              <div>
                                <input
                                  type="text"
                                  required
                                  placeholder={`Participant #${participantNumber} Full Name * (e.g. ${samplePuneNames[idx % samplePuneNames.length]})`}
                                  value={p.name}
                                  onChange={e => handleAdditionalParticipantNameChange(idx, e.target.value)}
                                  className={`w-full bg-[#FDFCF4] border rounded-xl px-3 py-2 text-[#1B1D2A] placeholder-[#8C8F9E] text-xs focus:outline-none transition-colors ${
                                    validationError && !p.name.trim()
                                      ? 'border-[#D61E26]'
                                      : 'border-[#1B1D2A]/16 focus:border-[#182A5C]'
                                  }`}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Special Game Requests or Seating Notes */}
                  <div>
                    <label className="block text-[#1B1D2A] font-semibold mb-1">
                      Board Game Wishlist / Seating Notes (Optional)
                    </label>
                    <textarea
                      rows={2}
                      value={notes}
                      onChange={e => setNotes(e.target.value)}
                      placeholder="e.g. Please seat us at Catan, Coup, or Secret Hitler! First time playing modern board games."
                      className="w-full bg-white border border-[#1B1D2A]/16 rounded-xl p-3 text-[#1B1D2A] placeholder-[#8C8F9E] text-xs focus:border-[#182A5C] focus:outline-none"
                    />
                  </div>

                  {/* Total Calculation */}
                  <div className="p-4 rounded-[18px] bg-[#182A5C] text-[#FDFCF4] text-xs space-y-1.5">
                    <div className="flex items-center justify-between text-[#C7D2FE]">
                      <span>Total Participants:</span>
                      <span className="font-bold text-white">{totalParticipants} {totalParticipants === 1 ? 'Participant' : 'Participants'} (PAX)</span>
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t border-white/15">
                      <div>
                        <span className="text-white block font-bold">Total Amount Due</span>
                        <span className="text-[10px] text-[#C7D2FE]">{totalParticipants} ticket(s) × ₹{registeringEvent.ticketPrice}</span>
                      </div>
                      <div className="text-lg font-heading font-extrabold text-[#F8D987] tabular-nums">
                        ₹{totalParticipants * registeringEvent.ticketPrice}
                      </div>
                    </div>
                  </div>

                  <div className="flex gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setShowRegisterModal(false)}
                      className="btn-tactile-cream flex-1 py-2.5 font-bold cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      id="btn-confirm-registration"
                      type="submit"
                      className="btn-tactile-orange flex-1 py-2.5 font-heading font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Lock className="w-3.5 h-3.5" />
                      <span>Proceed to Pay ₹{totalParticipants * registeringEvent.ticketPrice}</span>
                    </button>
                  </div>
                </form>
              </>
            )}
          </div>
        </div>
      )}

      {/* Razorpay Payment Gateway Modal */}
      {razorpayGatewayModal && (
        <div
          onClick={() => {
            if (!paymentProcessing) handleCancelPayment();
          }}
          className="fixed inset-0 bg-[#0C1740]/65 backdrop-blur-md flex items-center justify-center p-4 z-50 modal-backdrop-enter cursor-pointer"
        >
          <div
            onClick={e => e.stopPropagation()}
            className="bg-[#FDFCF4] border border-[#1B1D2A]/14 rounded-[26px] max-w-md w-full shadow-2xl overflow-hidden relative text-[#1B1D2A] flex flex-col max-h-[92vh] modal-panel-enter cursor-default"
          >
            {/* Razorpay Brand Header */}
            <div className="bg-[#182A5C] p-5 text-[#FDFCF4] border-b border-[#0C1740]">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#2F6BFF] text-white font-black flex items-center justify-center text-base">
                    R
                  </div>
                  <div>
                    <span className="font-heading font-bold text-sm text-white block">Razorpay Checkout</span>
                    <span className="text-[11px] text-[#C7D2FE] block font-medium">Social Shuffle Pune</span>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <div className="text-[11px] text-[#C7D2FE] flex items-center justify-end gap-1 font-medium">
                      <Lock className="w-3 h-3 text-[#6EE7B7]" />
                      <span>Secured</span>
                    </div>
                    <div className="text-lg font-heading font-extrabold text-[#F8D987] tabular-nums">
                      ₹{razorpayGatewayModal.totalAmount}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsPaymentModalCollapsed(prev => !prev)}
                    title={isPaymentModalCollapsed ? 'Expand modal' : 'Collapse modal'}
                    className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
                  >
                    <ChevronDown className={`w-4 h-4 transition-transform duration-150 ${isPaymentModalCollapsed ? '' : 'rotate-180'}`} />
                  </button>
                </div>
              </div>
            </div>

            {!isPaymentModalCollapsed && (
              <>
                {/* Order snapshot */}
                <div className="px-5 py-3 bg-[#F7F1E3] border-b border-[#1B1D2A]/10 text-xs flex items-center justify-between gap-2">
                  <div>
                    <span className="font-heading font-bold text-[#1B1D2A] block">{razorpayGatewayModal.event.title}</span>
                    <span className="text-[11px] text-[#4A4C5C]">
                      {razorpayGatewayModal.totalParticipants} Participant{razorpayGatewayModal.totalParticipants > 1 ? 's' : ''} • {razorpayGatewayModal.event.time}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] text-[#6B6E80] block">Order Ref:</span>
                    <span className="font-mono text-[10px] text-[#E85D1A] font-bold">{razorpayGatewayModal.orderId}</span>
                  </div>
                </div>

                {/* Payment Method Selector & Interactive Gateway */}
                <div className="p-5 space-y-4 overflow-y-auto flex-1 text-xs">
                  <div className="flex rounded-full bg-[#F7F1E3] p-1 border border-[#1B1D2A]/10">
                    <button
                      type="button"
                      onClick={() => setSelectedMethod('upi')}
                      className={`flex-1 py-2 rounded-full font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                        selectedMethod === 'upi' ? 'bg-[#182A5C] text-[#FDFCF4] shadow-sm' : 'text-[#4A4C5C] hover:text-[#1B1D2A]'
                      }`}
                    >
                      <Smartphone className="w-3.5 h-3.5" />
                      <span>UPI / QR</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedMethod('card')}
                      className={`flex-1 py-2 rounded-full font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                        selectedMethod === 'card' ? 'bg-[#182A5C] text-[#FDFCF4] shadow-sm' : 'text-[#4A4C5C] hover:text-[#1B1D2A]'
                      }`}
                    >
                      <CreditCard className="w-3.5 h-3.5" />
                      <span>Cards</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedMethod('netbanking')}
                      className={`flex-1 py-2 rounded-full font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                        selectedMethod === 'netbanking' ? 'bg-[#182A5C] text-[#FDFCF4] shadow-sm' : 'text-[#4A4C5C] hover:text-[#1B1D2A]'
                      }`}
                    >
                      <Building className="w-3.5 h-3.5" />
                      <span>NetBanking</span>
                    </button>
                  </div>

                  {/* UPI Tab */}
                  {selectedMethod === 'upi' && (
                    <div className="space-y-3">
                      <div className="grid grid-cols-4 gap-2 text-center text-[11px] font-bold">
                        {['Google Pay', 'PhonePe', 'Paytm', 'BHIM UPI'].map(app => (
                          <div
                            key={app}
                            onClick={() => setUpiIdInput(`${currentParticipant.phone || '9876543210'}@${app.toLowerCase().replace(/\s+/g, '')}`)}
                            className="p-2.5 rounded-2xl bg-white border border-[#1B1D2A]/10 hover:border-[#E85D1A] cursor-pointer transition-colors hover:bg-[#F7F1E3] flex flex-col items-center"
                          >
                            <div className="w-7 h-7 rounded-lg bg-[#FDE4CF] text-[#E85D1A] flex items-center justify-center mb-1">
                              <Smartphone className="w-3.5 h-3.5" />
                            </div>
                            <span className="text-[10px] text-[#1B1D2A]">{app}</span>
                          </div>
                        ))}
                      </div>

                      <div className="space-y-1">
                        <label className="text-[11px] font-semibold text-[#4A4C5C]">UPI ID / VPA</label>
                        <input
                          type="text"
                          value={upiIdInput}
                          onChange={e => setUpiIdInput(e.target.value)}
                          placeholder="e.g. shuffler@okhdfcbank"
                          className="w-full bg-white border border-[#1B1D2A]/16 rounded-xl px-3.5 py-2.5 text-xs text-[#1B1D2A] focus:border-[#182A5C] focus:outline-none"
                        />
                      </div>

                      <div className="p-3.5 rounded-[18px] bg-[#F7F1E3] border border-[#1B1D2A]/10 flex items-center gap-3">
                        <div className="w-12 h-12 bg-white rounded-xl p-1 shrink-0 flex items-center justify-center border border-[#1B1D2A]/10">
                          <QrCode className="w-9 h-9 text-[#182A5C]" />
                        </div>
                        <div>
                          <span className="font-heading font-bold text-[#1B1D2A] text-xs block">Instant Razorpay UPI QR</span>
                          <span className="text-[10px] text-[#4A4C5C]">Accepts Google Pay, PhonePe, Paytm, CRED or any BHIM app</span>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Cards Tab */}
                  {selectedMethod === 'card' && (
                    <div className="space-y-2.5">
                      <div>
                        <label className="text-[11px] font-semibold text-[#4A4C5C]">Card Number</label>
                        <input
                          type="text"
                          readOnly
                          value="•••• •••• •••• 4242"
                          className="w-full bg-white border border-[#1B1D2A]/16 rounded-xl px-3.5 py-2.5 text-xs text-[#1B1D2A]"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="text-[11px] font-semibold text-[#4A4C5C]">Expiry</label>
                          <input
                            type="text"
                            readOnly
                            value="12 / 28"
                            className="w-full bg-white border border-[#1B1D2A]/16 rounded-xl px-3.5 py-2.5 text-xs text-[#1B1D2A]"
                          />
                        </div>
                        <div>
                          <label className="text-[11px] font-semibold text-[#4A4C5C]">CVV</label>
                          <input
                            type="text"
                            readOnly
                            value="•••"
                            className="w-full bg-white border border-[#1B1D2A]/16 rounded-xl px-3.5 py-2.5 text-xs text-[#1B1D2A]"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* NetBanking Tab */}
                  {selectedMethod === 'netbanking' && (
                    <div className="grid grid-cols-3 gap-2">
                      {['HDFC Bank', 'ICICI Bank', 'State Bank of India', 'Axis Bank', 'Kotak Bank', 'Punjab National'].map(b => (
                        <div key={b} className="p-2.5 rounded-xl bg-white border border-[#1B1D2A]/10 text-center hover:border-[#E85D1A] hover:bg-[#F7F1E3] cursor-pointer transition-colors">
                          <span className="text-[11px] font-semibold text-[#1B1D2A]">{b}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Error alert if payment failed or could not launch */}
                  {paymentErrorMessage && (
                    <div className="p-3 rounded-2xl bg-[#FDE8E8] border border-[#D61E26]/30 text-xs text-[#9B1C1C] font-medium">
                      {paymentErrorMessage}
                    </div>
                  )}

                  {/* Status processing message when authorizing or confirmed */}
                  {paymentProcessing && (
                    <div className="p-3.5 rounded-2xl bg-[#E6F4EE] border border-[#226F53]/30 flex items-center gap-3 text-xs text-[#1B5E44]">
                      {paymentStep === 'success' ? (
                        <RsvpCheckmarkPop key={`rzp-success-${razorpayGatewayModal.orderId}`} size="sm" animate={true} />
                      ) : (
                        <Loader2 className="w-5 h-5 animate-spin text-[#226F53] shrink-0" />
                      )}
                      <div>
                        <span className="font-bold block text-[#1B1D2A] text-xs">
                          {paymentStep === 'authorizing' ? 'Verifying payment with Razorpay gateway...' : 'Payment Confirmed! Reserving your seat...'}
                        </span>
                        <span className="text-[10px] text-[#2B5947]">
                          {paymentStep === 'success' ? 'Preparing your QR check-in pass' : 'Secured 256-bit bank handshake in progress'}
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Footer action buttons */}
                <div className="p-4 sm:px-5 bg-[#F7F1E3] border-t border-[#1B1D2A]/10 flex gap-2.5">
                  <button
                    type="button"
                    onClick={handleCancelPayment}
                    disabled={paymentProcessing}
                    className="btn-tactile-cream flex-1 py-2.5 font-bold text-xs disabled:opacity-40 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPaymentProcessing(true);
                      setPaymentErrorMessage(null);
                      openNativeRazorpayCheckout({
                        orderId: razorpayGatewayModal.orderId,
                        amount: razorpayGatewayModal.totalAmount,
                        eventTitle: razorpayGatewayModal.event.title,
                        paxCount: razorpayGatewayModal.totalParticipants,
                        participantName: currentParticipant.name,
                        participantEmail: currentParticipant.email,
                        participantPhone: currentParticipant.phone,
                        onSuccess: async (res) => {
                          if (!res.razorpay_payment_id) {
                            setPaymentProcessing(false);
                            setPaymentErrorMessage('Payment response was incomplete. Registration cancelled.');
                            return;
                          }
                          const verification = await verifyRazorpayPayment({
                            razorpayPaymentId: res.razorpay_payment_id,
                            razorpayOrderId: res.razorpay_order_id || razorpayGatewayModal.orderId,
                            razorpaySignature: res.razorpay_signature,
                            eventId: razorpayGatewayModal.event.id,
                            amount: razorpayGatewayModal.totalAmount,
                            participantId: currentParticipant.id
                          });
                          if (!verification.success) {
                            setPaymentProcessing(false);
                            setPaymentErrorMessage(verification.message || 'Payment signature verification failed. Please contact support.');
                            return;
                          }
                          handleCompleteRazorpayPayment(res.razorpay_payment_id);
                        },
                        onDismiss: () => {
                          setPaymentProcessing(false);
                        }
                      }).then(launched => {
                        if (!launched) {
                          setPaymentProcessing(false);
                          setPaymentErrorMessage('Unable to launch Razorpay popup. Please ensure popups are allowed or try again.');
                        }
                      });
                    }}
                    disabled={paymentProcessing}
                    className="btn-tactile-orange flex-[2] py-2.5 px-4 font-heading font-bold text-xs flex items-center justify-center gap-1.5 disabled:opacity-60 cursor-pointer"
                  >
                    {paymentProcessing ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Verifying with Razorpay...</span>
                      </>
                    ) : (
                      <>
                        <Lock className="w-3.5 h-3.5" />
                        <span>Pay ₹{razorpayGatewayModal.totalAmount} via Razorpay</span>
                      </>
                    )}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Full Event Details Modal */}
      {selectedEvent && (() => {
        const eventRegistration = registrations.find(
          r => r.eventId === selectedEvent.id && r.participantId === currentParticipant.id && r.attendanceStatus !== 'Cancelled'
        );
        const isRegistered = !!eventRegistration;

        return (
          <div
            onClick={() => setSelectedEvent(null)}
            className="fixed inset-0 z-50 bg-[#0C1740]/60 backdrop-blur-sm flex items-center justify-center p-4 modal-backdrop-enter cursor-pointer"
          >
            <div
              onClick={e => e.stopPropagation()}
              className="bg-[#FDFCF4] border border-[#1B1D2A]/14 rounded-[26px] max-w-lg w-full p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto modal-panel-enter cursor-default"
            >
              <div className="flex items-center justify-between pb-2.5 border-b border-[#1B1D2A]/10">
                <span className="text-xs font-bold text-[#E85D1A] tabular-nums">
                  Event #{selectedEvent.number}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setIsDetailsModalCollapsed(prev => !prev)}
                    title={isDetailsModalCollapsed ? 'Expand modal' : 'Collapse modal'}
                    className="text-[#4A4C5C] hover:text-[#1B1D2A] p-2 rounded-full bg-[#F7F1E3] hover:bg-[#EFE6D2] transition-colors cursor-pointer"
                  >
                    <ChevronDown className={`w-4 h-4 transition-transform duration-150 ${isDetailsModalCollapsed ? '' : 'rotate-180'}`} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedEvent(null)}
                    className="text-[#4A4C5C] hover:text-[#1B1D2A] p-2 rounded-full bg-[#F7F1E3] hover:bg-[#EFE6D2] transition-colors cursor-pointer"
                    aria-label="Close event details"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <h3 className="text-xl font-heading font-extrabold text-[#1B1D2A]">{selectedEvent.title}</h3>

              {!isDetailsModalCollapsed && (
                <>
                  <p className="text-xs text-[#4A4C5C] leading-relaxed">{selectedEvent.description}</p>

                  <div className="space-y-2.5 text-xs text-[#4A4C5C] p-4 rounded-[18px] bg-[#F7F1E3] border border-[#1B1D2A]/10">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-start gap-2">
                        <MapPin className="w-3.5 h-3.5 text-[#226F53] shrink-0 mt-0.5" />
                        <span><strong className="text-[#1B1D2A]">Venue:</strong> {selectedEvent.venue} ({selectedEvent.address || selectedEvent.area})</span>
                      </div>
                      <a
                        href={getEventGoogleMapsUrl(selectedEvent)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[#226F53] hover:text-[#182A5C] font-bold link-wavy"
                      >
                        <span>Open Map</span>
                      </a>
                    </div>
                    <div className="flex items-start gap-2">
                      <Calendar className="w-3.5 h-3.5 text-[#E85D1A] shrink-0 mt-0.5" />
                      <span><strong className="text-[#1B1D2A]">Schedule:</strong> {selectedEvent.time}</span>
                    </div>
                    <div className="flex items-start gap-2">
                      <Tag className="w-3.5 h-3.5 text-[#182A5C] shrink-0 mt-0.5" />
                      <span><strong className="text-[#1B1D2A]">Category:</strong> {selectedEvent.category}</span>
                    </div>
                    <div className="flex items-start gap-2">
                      <Info className="w-3.5 h-3.5 text-[#945D06] shrink-0 mt-0.5" />
                      <span><strong className="text-[#1B1D2A]">Host Notes:</strong> {selectedEvent.notes}</span>
                    </div>
                  </div>

                  {isRegistered && eventRegistration && (
                    <div className="p-3.5 rounded-2xl bg-[#E6F4EE] border border-[#226F53]/25 flex items-center justify-between gap-2 text-xs text-[#1B5E44]">
                      <div className="flex items-center gap-2 font-semibold">
                        <CheckCircle2 className="w-4 h-4 text-[#226F53] shrink-0" />
                        <span>Pass confirmed ({eventRegistration.paxCount} pax · Reg #{eventRegistration.id})</span>
                      </div>
                      <button
                        onClick={() => {
                          setSelectedEvent(null);
                          setActiveTicketReg(eventRegistration);
                          setIsFreshRsvpCelebration(false);
                          setShowTicketModal(true);
                        }}
                        className="px-3 py-1 rounded-full bg-white hover:bg-[#F7F1E3] text-[#1B5E44] border border-[#226F53]/25 font-bold text-[11px] shrink-0 cursor-pointer"
                      >
                        View Pass
                      </button>
                    </div>
                  )}

                  <div className="flex flex-col sm:flex-row gap-3 pt-2">
                    <button
                      onClick={() => setSelectedEvent(null)}
                      className="btn-tactile-cream py-2.5 px-5 font-bold text-xs cursor-pointer"
                    >
                      Close
                    </button>
                    {!isAuthenticated ? (
                      <button
                        onClick={() => {
                          const ev = selectedEvent;
                          setSelectedEvent(null);
                          openAuthModal('register', ev.id);
                        }}
                        className="btn-tactile-orange flex-1 py-2.5 px-5 font-heading font-bold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <UserPlus className="w-4 h-4" />
                        <span>Join Community</span>
                      </button>
                    ) : isRegistered ? (
                      <button
                        onClick={() => {
                          if (eventRegistration) {
                            setSelectedEvent(null);
                            setActiveTicketReg(eventRegistration);
                            setIsFreshRsvpCelebration(false);
                            setShowTicketModal(true);
                          }
                        }}
                        className={`flex-1 py-2.5 px-5 font-heading font-bold text-xs sm:text-sm flex items-center justify-center gap-2 select-none cursor-pointer ${
                          recentlyRegisteredEventId === selectedEvent.id
                            ? 'btn-tactile-green animate-rsvp-success'
                            : 'rounded-full bg-[#E6F4EE] hover:bg-[#D5ECE1] text-[#1B5E44] border border-[#226F53]/30 transition-colors'
                        }`}
                      >
                        {recentlyRegisteredEventId === selectedEvent.id ? (
                          <RsvpCheckmarkPop
                            key={`modal-btn-pop-${selectedEvent.id}-${celebrationBurstKey}`}
                            size="xs"
                            tone="on-green"
                            animate={true}
                          />
                        ) : (
                          <CheckCircle2 className="w-4 h-4" />
                        )}
                        <span>{recentlyRegisteredEventId === selectedEvent.id ? 'RSVP Confirmed' : 'Registered · View Pass'}</span>
                      </button>
                    ) : selectedEvent.status === 'upcoming' ? (
                      <button
                        onClick={() => {
                          const ev = selectedEvent;
                          openRegistration(ev);
                        }}
                        className="btn-tactile-orange flex-1 py-2.5 px-5 font-heading font-bold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <Ticket className="w-4 h-4 opacity-90" />
                        <span>RSVP Now</span>
                      </button>
                    ) : null}
                  </div>
                </>
              )}
            </div>
          </div>
        );
      })()}

      {/* Digital Ticket Pass & Confirmation Modal */}
      {showTicketModal && activeTicketReg && (() => {
        const ticketEvent = events.find(e => e.id === activeTicketReg.eventId);
        const qrToken = activeTicketReg.qrCodeToken || `SS-REG-${activeTicketReg.id}`;
        const qrUrl = activeTicketReg.qrCodeUrl || `https://api.qrserver.com/v1/create-qr-code/?size=250x250&margin=10&data=${encodeURIComponent(qrToken)}`;

        return (
          <div
            onClick={() => setShowTicketModal(false)}
            className="fixed inset-0 z-50 bg-[#0C1740]/65 backdrop-blur-md flex items-center justify-center p-4 modal-backdrop-enter cursor-pointer"
          >
            <div
              onClick={e => e.stopPropagation()}
              className="bg-[#FDFCF4] border border-[#1B1D2A]/14 rounded-[26px] max-w-lg w-full p-6 shadow-2xl space-y-5 max-h-[92vh] overflow-y-auto relative modal-panel-enter cursor-default"
            >
              <div className="absolute top-4 right-4 flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setIsTicketModalCollapsed(prev => !prev)}
                  title={isTicketModalCollapsed ? 'Expand modal' : 'Collapse modal'}
                  className="text-[#4A4C5C] hover:text-[#1B1D2A] p-2 rounded-full bg-[#F7F1E3] hover:bg-[#EFE6D2] transition-colors cursor-pointer"
                >
                  <ChevronDown className={`w-4 h-4 transition-transform duration-150 ${isTicketModalCollapsed ? '' : 'rotate-180'}`} />
                </button>
                <button
                  type="button"
                  onClick={() => setShowTicketModal(false)}
                  className="text-[#4A4C5C] hover:text-[#1B1D2A] p-2 rounded-full bg-[#F7F1E3] hover:bg-[#EFE6D2] transition-colors cursor-pointer"
                  aria-label="Close ticket pass"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Confirmation Header */}
              <div className="text-center flex flex-col items-center pt-2 space-y-3">
                <div className="py-1">
                  <RsvpCheckmarkPop
                    key={`ticket-hero-pop-${activeTicketReg.id}-${isFreshRsvpCelebration ? celebrationBurstKey : 'settled'}`}
                    size="lg"
                    animate={isFreshRsvpCelebration}
                  />
                </div>
                <motion.div
                  initial={isFreshRsvpCelebration ? { opacity: 0, y: 8 } : false}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.34, delay: isFreshRsvpCelebration ? 0.18 : 0, ease: EASE_SETTLE }}
                  className="space-y-1"
                >
                  <span className="text-xs font-bold uppercase tracking-wider text-[#226F53] block">
                    {isFreshRsvpCelebration ? 'Seat Confirmed' : 'Booking Confirmed'}
                  </span>
                  <h3 className="text-2xl font-heading font-extrabold text-[#1B1D2A] tracking-tight">
                    You&apos;re In, {activeTicketReg.participantName}
                  </h3>
                </motion.div>
              </div>

              {!isTicketModalCollapsed && (
                <>
                  {/* Host Welcome Note */}
                  <div className="p-4 rounded-[18px] bg-[#F7F1E3] border border-[#1B1D2A]/10 text-xs leading-relaxed space-y-1">
                    <p className="font-heading font-bold text-[#E85D1A] text-sm">
                      Table Reserved
                    </p>
                    <p className="text-[#4A4C5C]">
                      Show the QR pass below when you arrive at <strong className="text-[#1B1D2A]">Social Shuffle Pune</strong>, and Parimal or Diksha will seat you at a table.
                    </p>
                  </div>

                  {/* High-def Scannable QR Code Pass */}
                  <div className="p-5 rounded-[22px] bg-[#182A5C] text-[#FDFCF4] border border-[#0C1740] text-center space-y-3">
                    <div className="flex items-center justify-center gap-2 text-xs font-bold text-[#F8D987]">
                      <QrCode className="w-4 h-4" />
                      <span>Scan at Venue for Check-In</span>
                    </div>

                    <div className="flex justify-center">
                      <div className="p-3 bg-white rounded-2xl shadow-md inline-block">
                        <img
                          src={qrUrl}
                          alt="Attendee Ticket QR"
                          className="w-44 h-44 rounded-lg"
                          loading="eager"
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <div className="font-mono text-sm font-black text-[#F8D987] tracking-wider">
                        {qrToken}
                      </div>
                      <p className="text-[11px] text-[#C7D2FE]">
                        Flash this pass on your phone or let Parimal / Diksha scan it at the entrance.
                      </p>
                    </div>
                  </div>

                  {/* Event Details Grid */}
                  <div className="space-y-2 p-4 rounded-[18px] bg-white border border-[#1B1D2A]/10 text-xs">
                    <div className="flex justify-between">
                      <span className="text-[#6B6E80]">Meetup:</span>
                      <span className="text-[#1B1D2A] font-bold text-right">{ticketEvent?.title || 'Social Shuffle'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#6B6E80]">When:</span>
                      <span className="text-[#1B1D2A] font-semibold">{ticketEvent?.time}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#6B6E80]">Venue:</span>
                      <span className="text-[#1B1D2A] font-semibold text-right">{ticketEvent?.venue} ({ticketEvent?.area})</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#6B6E80]">Seats Reserved:</span>
                      <span className="text-[#226F53] font-bold">{activeTicketReg.paxCount} Shuffler(s)</span>
                    </div>
                    {activeTicketReg.guests && activeTicketReg.guests.length > 0 && (
                      <div className="flex justify-between items-start pt-1.5 border-t border-[#1B1D2A]/10">
                        <span className="text-[#6B6E80]">Additional Participants:</span>
                        <span className="text-[#1B1D2A] font-semibold text-right max-w-[65%]">
                          {activeTicketReg.guests.map(g => g.name || 'Friend').join(', ')}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between items-center pt-1.5 border-t border-[#1B1D2A]/10">
                      <span className="text-[#6B6E80]">Payment:</span>
                      <div className="text-right">
                        <span className="text-[#226F53] font-bold block">
                          ₹{activeTicketReg.amountPaid || (activeTicketReg.paxCount * (ticketEvent?.ticketPrice || 0))} (Paid via Razorpay)
                        </span>
                        {activeTicketReg.razorpayPaymentId && (
                          <span className="text-[10px] font-mono text-[#6B6E80] block">
                            Txn: {activeTicketReg.razorpayPaymentId}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Email Sent Confirmation Banner */}
                  <div className="p-3.5 rounded-2xl bg-[#E6F4EE] border border-[#226F53]/25 flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <Mail className="w-4 h-4 text-[#226F53] shrink-0" />
                      <div>
                        <span className="text-[#1B5E44] font-bold block">Confirmation Email Sent</span>
                        <span className="text-[10px] text-[#2B5947]">Sent to {activeTicketReg.participantEmail}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        disabled={resendingEmail}
                        onClick={async () => {
                          setResendingEmail(true);
                          setResendError(false);
                          const ok = await sendRegistrationConfirmationEmail(activeTicketReg.id);
                          setResendingEmail(false);
                          if (ok) {
                            setResentToast(true);
                            setTimeout(() => setResentToast(false), 3500);
                          } else {
                            setResendError(true);
                            setTimeout(() => setResendError(false), 4000);
                          }
                        }}
                        className={`px-3 py-1.5 rounded-full text-[11px] font-bold flex items-center gap-1 transition-colors disabled:opacity-60 cursor-pointer ${
                          resendError
                            ? 'bg-[#FDE8E8] hover:bg-[#FAD1D1] text-[#9B1C1C]'
                            : 'bg-white hover:bg-[#F7F1E3] text-[#1B5E44] border border-[#226F53]/25'
                        }`}
                        title="Resend email confirmation pass"
                      >
                        {resendingEmail ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <Send className="w-3 h-3" />
                        )}
                        <span>
                          {resendingEmail ? 'Sending...' : resentToast ? 'Sent!' : resendError ? 'Failed — Retry' : 'Resend Email'}
                        </span>
                      </button>
                    </div>
                  </div>

                  {/* Google Calendar Reminder Integration */}
                  {ticketEvent && (
                    <div className="p-4 rounded-[18px] bg-[#F7F1E3] border border-[#1B1D2A]/10 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
                      <div>
                        <span className="font-heading font-bold text-[#1B1D2A] text-xs block">Add to Calendar</span>
                        <span className="text-[11px] text-[#4A4C5C]">Save the date and venue directions</span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                        <button
                          id="btn-add-google-calendar"
                          onClick={() => openGoogleCalendar(ticketEvent, activeTicketReg)}
                          className="btn-tactile-orange flex-1 sm:flex-none px-3.5 py-2 font-heading font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Calendar className="w-3.5 h-3.5" />
                          <span>Google Calendar</span>
                        </button>
                        <button
                          id="btn-open-google-maps"
                          onClick={() => openEventGoogleMaps(ticketEvent)}
                          className="btn-tactile-cream px-3 py-2 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                          title="Open venue in Google Maps"
                        >
                          <MapPin className="w-3.5 h-3.5 text-[#226F53]" />
                          <span>Maps</span>
                        </button>
                        <button
                          id="btn-download-ics"
                          onClick={() => downloadIcsFile(ticketEvent, activeTicketReg)}
                          className="btn-tactile-cream px-3 py-2 text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
                          title="Download .ics file for Apple Calendar or Outlook"
                        >
                          <span>.ICS</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Modal Actions */}
                  <div className="flex gap-2.5 pt-1">
                    <button
                      id="btn-save-qr-pass-pdf"
                      onClick={async () => {
                        await downloadRegistrationPdf(activeTicketReg, ticketEvent);
                      }}
                      className="btn-tactile-cream flex-1 py-2.5 font-heading font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                      title="Download official PDF ticket pass with QR code and registration details"
                    >
                      <QrCode className="w-3.5 h-3.5 text-[#182A5C]" />
                      <span>Save QR Pass (PDF)</span>
                    </button>

                    <button
                      onClick={() => setShowTicketModal(false)}
                      className="btn-tactile-orange flex-1 py-2.5 font-heading font-bold text-xs cursor-pointer"
                    >
                      Done
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        );
      })()}

      {/* Guest registration prompt modal */}
      <GuestRegistrationPromptModal
        isOpen={showGuestPromptModal}
        onClose={() => setShowGuestPromptModal(false)}
        event={guestPromptEvent}
        featureName="Event Seat Booking"
      />

      {/* Log Attended Games Modal */}
      {loggingGamesReg && (
        <LogAttendedGamesModal
          isOpen={!!loggingGamesReg}
          onClose={() => setLoggingGamesReg(null)}
          registration={loggingGamesReg.registration}
          event={loggingGamesReg.event}
        />
      )}
    </div>
  );
};
