import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  User,
  Mail,
  Phone,
  Lock,
  MapPin,
  ArrowRight,
  ShieldCheck,
  Dices,
  CheckCircle2,
  AlertCircle,
  KeyRound,
  RefreshCw,
  Edit2,
  ChevronDown,
  Eye,
  EyeOff
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useApp } from '../../context/AppContext';
import { SocialShuffleIcon } from '../SocialShuffleLogo';
import { GoogleUserProfile } from '../../types';
import { api } from '../../services/api';
import { SPRING_POP, SPRING_NAV_PILL } from '../common/MotionPrimitives';
import {
  OTHER_PUNE_LOCALITY,
  PUNE_LOCALITIES,
  resolvePuneLocality,
  splitPuneLocality
} from '../../constants/puneLocalities';

// Official Google 'G' Multicolor Logo
const GoogleLogoSvg: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg className={className} viewBox="0 0 24 24">
    <path
      fill="#4285F4"
      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.25v3.15C3.26 21.36 7.34 24 12 24z"
    />
    <path
      fill="#FBBC05"
      d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.25C.45 8.18 0 10.03 0 12s.45 3.82 1.25 5.42l4.03-3.15z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.34 0 3.26 2.64 1.25 6.58l4.03 3.15c.95-2.83 3.6-4.98 6.72-4.98z"
    />
  </svg>
);

import { promptGoogleAccountChooser, prewarmGoogleAuth } from '../../utils/googleIdentity';

export const AuthModal: React.FC = () => {
  const {
    showAuthModal,
    closeAuthModal,
    authModalMode,
    setAuthModalMode,
    login,
    registerParticipant,
    sendRegistrationOtp,
    verifyRegistrationOtp,
    signUpWithGoogle,
    continueWithGoogle,
    navigateToHome,
    adminsList
  } = useApp();

  const [activeTab, setActiveTab] = useState<'login' | 'register'>('login');
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState<string>('');
  const [isModalCollapsed, setIsModalCollapsed] = useState(false);

  // Registration multi-step state: 'form' -> 'otp_verify'
  const [regStep, setRegStep] = useState<'form' | 'otp_verify'>('form');
  const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [otpTimer, setOtpTimer] = useState<number>(60);
  const [isEmailVerified, setIsEmailVerified] = useState<boolean>(false);
  const [otpSending, setOtpSending] = useState<boolean>(false);
  const otpInputRefs = useRef<(HTMLInputElement | null)[]>([]);

  const [unregisteredAccountNotice, setUnregisteredAccountNotice] = useState<GoogleUserProfile | null>(null);

  // Unified Sign In form state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginName, setLoginName] = useState('');
  const [loginPhone, setLoginPhone] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);

  // Register form state
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [regArea, setRegArea] = useState('Koregaon Park');
  const [regCustomArea, setRegCustomArea] = useState('');
  const [regBio, setRegBio] = useState('');

  // 60-second OTP Countdown Timer
  useEffect(() => {
    let interval: any = null;
    if (regStep === 'otp_verify' && otpTimer > 0) {
      interval = setInterval(() => {
        setOtpTimer(prev => Math.max(0, prev - 1));
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [regStep, otpTimer]);

  // Keep activeTab in sync with context and reset form to completely blank every time
  useEffect(() => {
    if (showAuthModal) {
      api.warmBackend(true);
      prewarmGoogleAuth();
      setActiveTab(authModalMode);
      setError(null);
      setSuccessMessage(null);
      setLoading(false);
      setLoadingMessage('');
      setRegStep('form');
      setOtpDigits(['', '', '', '', '', '']);
      setOtpTimer(60);
      setIsEmailVerified(false);
      setUnregisteredAccountNotice(null);
      setIsModalCollapsed(false);

      // Reset all sign-in and registration fields so the window opens 100% blank every time
      setLoginEmail('');
      setLoginPassword('');
      setShowLoginPassword(false);
      setLoginName('');
      setLoginPhone('');
      setRegName('');
      setRegEmail('');
      setRegPhone('');
      setRegPassword('');
      setShowRegPassword(false);
      setRegBio('');
      setRegArea('Koregaon Park');
      setRegCustomArea('');
    }
  }, [authModalMode, showAuthModal]);

  // Collapse on Escape key
  useEffect(() => {
    if (!showAuthModal) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeAuthModal();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showAuthModal, closeAuthModal]);

  const handleAuthSuccess = (message: string) => {
    setError(null);
    setSuccessMessage(message);
    closeAuthModal();
    navigateToHome();
  };

  const handleAuthFailure = (message: string) => {
    if (/\b(login successful|registration successful|registered successfully)\b/i.test(message)) {
      handleAuthSuccess(message);
      return;
    }
    setSuccessMessage(null);
    setError(message);
  };

  /**
   * Directly invokes official Google Identity Services API (GIS OAuth 2.0).
   * Prompts the browser's native account chooser window for logged-in accounts.
   */
  const handleGoogleAuth = async (mode: 'login' | 'register') => {
    setError(null);
    setSuccessMessage(null);
    setUnregisteredAccountNotice(null);
    setLoading(true);
    setLoadingMessage(
      mode === 'register'
        ? 'Opening Google Registration...'
        : 'Connecting to Google API...'
    );

    // Start waking up the backend immediately while the user picks their Google account
    api.warmBackend(true);

    let slowTimer: ReturnType<typeof setTimeout> | null = null;
    let slowerTimer: ReturnType<typeof setTimeout> | null = null;
    try {
      // Calls official Google API to prompt browser's logged in accounts directly
      const googleAccount = await promptGoogleAccountChooser({
        prompt: 'select_account'
      });

      slowTimer = setTimeout(() => {
        setLoadingMessage('Waking up authentication server, please hold on...');
      }, 4000);
      slowerTimer = setTimeout(() => {
        setLoadingMessage('Server is starting up — almost ready...');
      }, 18000);

      if (mode === 'register') {
        // Register new participant with Google Profile
        setLoadingMessage(`Registering ${googleAccount.name} in database...`);
        const res = await signUpWithGoogle(googleAccount);
        setLoading(false);
        if (res.success) {
          handleAuthSuccess(res.message || 'Registration successful!');
        } else {
          handleAuthFailure(res.message || 'Unable to register with Google.');
        }
      } else {
        // Continue with Google (Login)
        setLoadingMessage(`Verifying ${googleAccount.email}...`);
        const res = await continueWithGoogle(googleAccount);
        setLoading(false);

        if (res.success) {
          handleAuthSuccess(res.message || 'Login successful!');
        } else {
          if (res.code === 'USER_NOT_REGISTERED' || res.message === 'Username not registered') {
            setError(null);
            setUnregisteredAccountNotice(googleAccount);

            // Redirect automatically to participant registration view
            setActiveTab('register');
            setAuthModalMode('register');
            setRegStep('form');
            setRegName(googleAccount.name);
            setRegEmail(googleAccount.email);
            if (googleAccount.phone) setRegPhone(googleAccount.phone);
            if (googleAccount.area) {
              const split = splitPuneLocality(googleAccount.area, 'Koregaon Park');
              setRegArea(split.selectedArea);
              setRegCustomArea(split.customArea);
            }
          } else {
            handleAuthFailure(res.message || 'Unable to authenticate with Google');
          }
        }
      }
    } catch (err: any) {
      setLoading(false);
      const rawMsg = String(err?.message || '');
      const errMsg = (err?.name === 'AbortError' || rawMsg.toLowerCase().includes('aborted'))
        ? 'The sign-in request was interrupted or timed out. Please try again.'
        : (rawMsg || 'Google account sign-in failed. Please try again.');
      console.warn('Google Auth notice:', errMsg);
      setError(errMsg);
    } finally {
      if (slowTimer) clearTimeout(slowTimer);
      if (slowerTimer) clearTimeout(slowerTimer);
    }
  };

  // Unified Sign In: Validates credentials and automatically matches administrators
  // by ALL details (Name, Email, Phone) combined with the database admins table
  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginEmail.trim()) {
      setError('Please enter your email address');
      return;
    }
    if (!loginPassword) {
      setError('Please enter your password');
      return;
    }

    setLoading(true);
    setLoadingMessage('Verifying credentials against database...');
    setError(null);
    setSuccessMessage(null);

    const res = await login({
      emailOrPhone: loginEmail.trim(),
      email: loginEmail.trim(),
      password: loginPassword
    });

    setLoading(false);
    if (res.success) {
      handleAuthSuccess(res.message || 'Login successful!');
    } else {
      handleAuthFailure(res.message || 'Invalid credentials.');
    }
  };

  // --- Step 1: User submits Participant Registration Form ---
  // Triggers sending 6-digit OTP to user's email address
  const handleInitiateEmailOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!regName.trim()) {
      setError('Please enter your full name');
      return;
    }
    if (!regEmail.trim()) {
      setError('Please enter your email address');
      return;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(regEmail.trim())) {
      setError('Please enter a valid email address (e.g. yourname@example.com)');
      return;
    }
    if (!regPhone.trim()) {
      setError('Please enter your phone number');
      return;
    }
    if (!regPassword || regPassword.length < 6) {
      setError('Please create a password (at least 6 characters)');
      return;
    }
    if (regArea === OTHER_PUNE_LOCALITY && !regCustomArea.trim()) {
      setError('Please enter your Pune locality');
      return;
    }

    // STRICT ACCESS CONTROL: Registration is strictly for participants
    const cleanMail = regEmail.trim().toLowerCase();
    const cleanPhoneDigits = regPhone.trim().replace(/[^0-9]/g, '').slice(-10);
    const isReservedAdmin =
      cleanMail.includes('admin@') ||
      cleanPhoneDigits === '9284983072' ||
      adminsList.some(a => a.email?.trim().toLowerCase() === cleanMail);
    if (isReservedAdmin) {
      setError('Administrator accounts cannot be registered from the application. Please sign in via the Sign In tab.');
      return;
    }

    // If email is already verified, proceed to finish registration
    if (isEmailVerified) {
      await handleCompleteRegistration();
      return;
    }

    setOtpSending(true);
    setError(null);

    try {
      const res = await sendRegistrationOtp(cleanMail, regName.trim());
      setOtpSending(false);

      if (res.success) {
        setOtpTimer(15);
        setOtpDigits(['', '', '', '', '', '']);
        setRegStep('otp_verify');
        // Auto-focus first digit input after transition
        setTimeout(() => {
          otpInputRefs.current[0]?.focus();
        }, 100);
      } else {
        setError(res.message || 'Failed to dispatch verification email');
      }
    } catch {
      setOtpSending(false);
      setError('Could not send verification email. Please check internet connection.');
    }
  };

  // Resend OTP code
  const handleResendOtp = async () => {
    if (otpTimer > 0 || otpSending) return;
    setOtpSending(true);
    setError(null);

    try {
      const res = await sendRegistrationOtp(regEmail.trim().toLowerCase(), regName.trim());
      setOtpSending(false);
      if (res.success) {
        setOtpTimer(15);
        setOtpDigits(['', '', '', '', '', '']);
        otpInputRefs.current[0]?.focus();
      } else {
        setError(res.message);
      }
    } catch {
      setOtpSending(false);
      setError('Failed to resend verification OTP');
    }
  };

  // Handle individual digit input in OTP boxes
  const handleOtpDigitChange = (index: number, value: string) => {
    // Handle paste of full 6 digits
    if (value.length > 1) {
      const cleaned = value.replace(/[^0-9]/g, '').slice(0, 6);
      if (cleaned.length > 0) {
        const newDigits = [...otpDigits];
        for (let i = 0; i < 6; i++) {
          newDigits[i] = cleaned[i] || '';
        }
        setOtpDigits(newDigits);
        const nextFocus = Math.min(cleaned.length, 5);
        otpInputRefs.current[nextFocus]?.focus();
        return;
      }
    }

    const digit = value.replace(/[^0-9]/g, '').slice(-1);
    const newDigits = [...otpDigits];
    newDigits[index] = digit;
    setOtpDigits(newDigits);

    // Auto-advance to next box if digit typed
    if (digit && index < 5) {
      otpInputRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      otpInputRefs.current[index - 1]?.focus();
    }
  };

  // --- Step 2: Verify entered OTP and finish registration ---
  // Only users with verified emails can finish signup process!
  const handleVerifyOtpAndFinish = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const fullOtp = otpDigits.join('');

    if (fullOtp.length < 6) {
      setError('Please enter the complete 6-digit verification code');
      return;
    }

    setLoading(true);
    setLoadingMessage('Verifying OTP code...');
    setError(null);

    try {
      const cleanEmail = regEmail.trim().toLowerCase();
      const verifyRes = await verifyRegistrationOtp(cleanEmail, fullOtp);

      if (!verifyRes.success || !verifyRes.verified) {
        setLoading(false);
        setError(verifyRes.message || 'Invalid verification code. Please check your email.');
        return;
      }

      // Email matches and is verified!
      setIsEmailVerified(true);
      setLoadingMessage('Email verified! Finalizing Shuffler account...');

      // Finish participant signup process with verified flag
      const resolvedRegArea = resolvePuneLocality(regArea, regCustomArea, 'Pune');
      const regRes = await registerParticipant(
        {
          name: regName.trim(),
          email: cleanEmail,
          phone: regPhone.trim(),
          password: regPassword,
          area: resolvedRegArea,
          bio: regBio.trim() || 'Pune board game lover!'
        },
        { verifiedByOtp: true }
      );

      setLoading(false);
      if (regRes.success) {
        handleAuthSuccess(regRes.message || 'Registration successful!');
      } else {
        handleAuthFailure(regRes.message || 'Registration failed.');
      }
    } catch {
      setLoading(false);
      setError('Failed to verify OTP. Please try again.');
    }
  };

  // Direct registration if email was previously verified
  const handleCompleteRegistration = async () => {
    setLoading(true);
    setLoadingMessage('Creating Shuffler Account...');
    setError(null);
    setSuccessMessage(null);

    const resolvedRegArea = resolvePuneLocality(regArea, regCustomArea, 'Pune');
    const res = await registerParticipant(
      {
        name: regName.trim(),
        email: regEmail.trim().toLowerCase(),
        phone: regPhone.trim(),
        password: regPassword,
        area: resolvedRegArea,
        bio: regBio.trim() || 'Pune board game lover!'
      },
      { verifiedByOtp: true }
    );

    setLoading(false);
    if (res.success) {
      handleAuthSuccess(res.message || 'Registration successful!');
    } else {
      handleAuthFailure(res.message || 'Registration failed.');
    }
  };

  return (
    <AnimatePresence>
      {showAuthModal && (
        <motion.div
          key="auth-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16, ease: 'easeOut' }}
          onClick={closeAuthModal}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0C1740]/60 backdrop-blur-sm p-0 sm:p-4 cursor-pointer"
        >
          <motion.div
            key="auth-modal-panel"
            initial={{ opacity: 0, scale: 0.94, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={SPRING_POP}
            className="w-full sm:max-w-md bg-[#FDFCF4] border border-[#1B1D2A]/14 rounded-t-[26px] sm:rounded-[26px] shadow-2xl overflow-hidden flex flex-col max-h-[92vh] cursor-default"
            onClick={e => e.stopPropagation()}
          >
            {/* Top Header */}
            <div className="relative p-5 pb-4 bg-[#F7F1E3] border-b border-[#1B1D2A]/10">
              <div className="absolute top-4 right-4 flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setIsModalCollapsed(prev => !prev)}
                  title={isModalCollapsed ? 'Expand modal' : 'Collapse modal'}
                  className="p-2 text-[#4A4C5C] hover:text-[#1B1D2A] rounded-full hover:bg-[#1B1D2A]/8 transition-colors cursor-pointer"
                >
                  <ChevronDown className={`w-4 h-4 transition-transform duration-150 ${isModalCollapsed ? '' : 'rotate-180'}`} />
                </button>
                <button
                  onClick={closeAuthModal}
                  className="p-2 text-[#4A4C5C] hover:text-[#1B1D2A] rounded-full hover:bg-[#1B1D2A]/8 transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex items-center gap-3 pr-16">
                <SocialShuffleIcon size={38} />
                <div>
                  <h2 className="text-lg font-bold text-[#1B1D2A] tracking-tight flex items-center gap-2 font-heading">
                    {activeTab === 'login' ? 'Sign In to Social Shuffle' : 'Join Pune Board Game Community'}
                  </h2>
                  <p className="text-xs text-[#4A4C5C]">
                    {activeTab === 'login'
                      ? 'Access your Gaming Passport, RSVPs, community, or host dashboard'
                      : (regStep === 'otp_verify' ? 'Step 2 of 2: Verify email address' : 'Register free with Google or email verification')}
                  </p>
                </div>
              </div>

              {!isModalCollapsed && (
              <>
              {/* Tab Selector: Sign In | Register with sliding spring pill */}
              <div className="flex bg-[#FDFCF4] p-1 rounded-full mt-4 border border-[#1B1D2A]/12 gap-1">
                <button
                  type="button"
                  id="btn-modal-tab-signin"
                  onClick={() => {
                    setActiveTab('login');
                    setAuthModalMode('login');
                    setError(null);
                    setSuccessMessage(null);
                    setUnregisteredAccountNotice(null);
                    setRegStep('form');
                  }}
                  className={`relative flex-1 py-2 text-xs font-bold rounded-full transition-colors cursor-pointer ${
                    activeTab === 'login'
                      ? 'text-[#FDFCF4]'
                      : 'text-[#4A4C5C] hover:text-[#1B1D2A]'
                  }`}
                >
                  {activeTab === 'login' && (
                    <motion.span
                      layoutId="auth-mode-pill"
                      transition={SPRING_NAV_PILL}
                      className="absolute inset-0 rounded-full bg-[#182A5C]"
                    />
                  )}
                  <span className="relative z-10">Sign In</span>
                </button>
                <button
                  type="button"
                  id="btn-modal-tab-register"
                  onClick={() => {
                    setActiveTab('register');
                    setAuthModalMode('register');
                    setError(null);
                    setSuccessMessage(null);
                  }}
                  className={`relative flex-1 py-2 text-xs font-bold rounded-full transition-colors cursor-pointer ${
                    activeTab === 'register'
                      ? 'text-white'
                      : 'text-[#4A4C5C] hover:text-[#1B1D2A]'
                  }`}
                >
                  {activeTab === 'register' && (
                    <motion.span
                      layoutId="auth-mode-pill"
                      transition={SPRING_NAV_PILL}
                      className="absolute inset-0 rounded-full bg-[#E85D1A]"
                    />
                  )}
                  <span className="relative z-10">Register</span>
                </button>
              </div>
              </>
              )}
            </div>

        {!isModalCollapsed && (
          <>
        {/* Scrollable Form Body */}
        <div key={`${activeTab}-${regStep}`} className="p-5 overflow-y-auto space-y-4 view-settle-enter">
          {/* USERNAME NOT REGISTERED REDIRECTION NOTICE */}
          {unregisteredAccountNotice && activeTab === 'register' && (
            <div className="p-3.5 bg-[#FEF4D6] border border-[#F4B63F]/50 rounded-2xl space-y-2 animate-in fade-in">
              <div className="flex items-center gap-2 text-[#8A5600] font-bold text-xs">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>Account not registered yet: {unregisteredAccountNotice.email}</span>
              </div>
              <p className="text-[11px] text-[#4A4C5C] leading-relaxed">
                This Google account is not registered in our database yet. Complete registration below or click <strong className="text-[#226F53]">Register with {unregisteredAccountNotice.name} now</strong> to finish in 1 tap.
              </p>
              <button
                type="button"
                onClick={async () => {
                  setLoading(true);
                  setLoadingMessage(`Registering ${unregisteredAccountNotice.name} via Google...`);
                  const res = await signUpWithGoogle(unregisteredAccountNotice);
                  setLoading(false);
                  if (res.success) {
                    handleAuthSuccess(res.message || 'Registration successful!');
                  } else {
                    handleAuthFailure(res.message || 'Unable to register with Google.');
                  }
                }}
                className="btn-tactile-green w-full py-2 px-3 font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
              >
                <GoogleLogoSvg className="w-3.5 h-3.5" />
                <span>Register with {unregisteredAccountNotice.name} now</span>
              </button>
            </div>
          )}

          {successMessage && (
            <div className="flex items-center gap-2 p-3 text-xs rounded-2xl bg-[#E6F4EE] border border-[#226F53]/25 text-[#1B5E44] animate-in fade-in">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-[#226F53]" />
              <span>{successMessage}</span>
            </div>
          )}

          {error && !unregisteredAccountNotice && (
            <div className="flex items-center gap-2 p-3 text-xs rounded-2xl bg-[#FDE8E8] border border-[#D61E26]/25 text-[#9B1C1C] animate-in fade-in">
              <AlertCircle className="w-4 h-4 shrink-0 text-[#D61E26]" />
              <span>{error}</span>
            </div>
          )}

          {/* PRIMARY GOOGLE SIGN-IN / SIGN-UP BUTTON */}
          {regStep === 'form' && (
            <div className="space-y-3">
              <button
                type="button"
                id="btn-google-auth"
                onClick={() => handleGoogleAuth(activeTab)}
                disabled={loading}
                className="btn-tactile-cream w-full py-2.5 px-4 font-bold text-sm flex items-center justify-center gap-3 disabled:opacity-50 cursor-pointer"
              >
                <GoogleLogoSvg className="w-4 h-4 shrink-0" />
                <span>
                  {activeTab === 'login' ? 'Continue with Google' : 'Sign up with Google Account'}
                </span>
              </button>

              {/* Divider */}
              <div className="relative flex py-1 items-center">
                <div className="flex-grow border-t border-[#1B1D2A]/12"></div>
                <span className="flex-shrink mx-3 text-xs text-[#4A4C5C]">
                  {activeTab === 'login' ? 'or sign in with email' : 'or sign up with email'}
                </span>
                <div className="flex-grow border-t border-[#1B1D2A]/12"></div>
              </div>
            </div>
          )}

          {/* UNIFIED SIGN IN FORM: Ask only email and password */}
          {activeTab === 'login' && (
            <form
              key={showAuthModal ? 'signin-form-open' : 'signin-form-closed'}
              onSubmit={handleLoginSubmit}
              autoComplete="off"
              className="space-y-3.5"
            >
              {/* Email Address */}
              <div>
                <label className="block text-xs font-bold text-[#1B1D2A] mb-1">
                  Email Address <span className="text-[#E85D1A]">*</span>
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#4A4C5C] absolute left-3.5 top-3" />
                  <input
                    type="email"
                    name="ss_login_email"
                    autoComplete="off"
                    required
                    value={loginEmail}
                    onChange={e => setLoginEmail(e.target.value)}
                    placeholder="e.g. yourname@example.com"
                    className="w-full bg-white border border-[#1B1D2A]/16 focus:border-[#182A5C] focus:ring-2 focus:ring-[#182A5C]/15 rounded-xl pl-10 pr-3 py-2.5 text-sm text-[#1B1D2A] placeholder-[#8C8F9E] outline-none transition-colors"
                  />
                </div>
              </div>

              {/* Password */}
              <div>
                <label className="block text-xs font-bold text-[#1B1D2A] mb-1">
                  Password <span className="text-[#E85D1A]">*</span>
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#4A4C5C] absolute left-3.5 top-3" />
                  <input
                    type={showLoginPassword ? 'text' : 'password'}
                    name="ss_login_password"
                    autoComplete="new-password"
                    required
                    value={loginPassword}
                    onChange={e => setLoginPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full bg-white border border-[#1B1D2A]/16 focus:border-[#182A5C] focus:ring-2 focus:ring-[#182A5C]/15 rounded-xl pl-10 pr-10 py-2.5 text-sm text-[#1B1D2A] placeholder-[#8C8F9E] outline-none transition-colors"
                  />
                  <button
                    type="button"
                    id="btn-toggle-login-password"
                    onClick={() => setShowLoginPassword(prev => !prev)}
                    aria-label={showLoginPassword ? 'Hide password' : 'Show password'}
                    title={showLoginPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-2.5 p-1 rounded-md text-[#4A4C5C] hover:text-[#1B1D2A] hover:bg-[#F7F1E3] transition-colors cursor-pointer"
                  >
                    {showLoginPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                id="btn-submit-signin"
                className="btn-tactile-navy w-full py-3 px-5 font-extrabold text-sm flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
              >
                {loading ? 'Verifying & Signing In...' : 'Sign In'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}

          {/* REGISTER STEP 1: PARTICIPANT DETAILS FORM */}
          {activeTab === 'register' && regStep === 'form' && (
            <form onSubmit={handleInitiateEmailOtp} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-[#1B1D2A] mb-1">
                  Full Name <span className="text-[#E85D1A]">*</span>
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-[#4A4C5C] absolute left-3.5 top-3" />
                  <input
                    type="text"
                    required
                    value={regName}
                    onChange={e => setRegName(e.target.value)}
                    placeholder="e.g. Priya Sharma"
                    className="w-full bg-white border border-[#1B1D2A]/16 focus:border-[#226F53] focus:ring-2 focus:ring-[#226F53]/15 rounded-xl pl-10 pr-3 py-2.5 text-sm text-[#1B1D2A] placeholder-[#8C8F9E] outline-none transition-all"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-bold text-[#1B1D2A]">
                      Email Address <span className="text-[#E85D1A]">*</span>
                    </label>
                    {isEmailVerified && (
                      <span className="text-[10px] text-[#226F53] font-bold flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" /> Verified
                      </span>
                    )}
                  </div>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[#4A4C5C] absolute left-3.5 top-3" />
                    <input
                      type="email"
                      required
                      value={regEmail}
                      onChange={e => {
                        setRegEmail(e.target.value);
                        setIsEmailVerified(false);
                      }}
                      placeholder="priya@example.com"
                      className="w-full bg-white border border-[#1B1D2A]/16 focus:border-[#226F53] focus:ring-2 focus:ring-[#226F53]/15 rounded-xl pl-10 pr-3 py-2.5 text-sm text-[#1B1D2A] placeholder-[#8C8F9E] outline-none transition-all"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#1B1D2A] mb-1">
                    Phone / WhatsApp <span className="text-[#E85D1A]">*</span>
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-[#4A4C5C] absolute left-3.5 top-3" />
                    <input
                      type="tel"
                      required
                      value={regPhone}
                      onChange={e => setRegPhone(e.target.value)}
                      placeholder="+91 98220 54321"
                      className="w-full bg-white border border-[#1B1D2A]/16 focus:border-[#226F53] focus:ring-2 focus:ring-[#226F53]/15 rounded-xl pl-10 pr-3 py-2.5 text-sm text-[#1B1D2A] placeholder-[#8C8F9E] outline-none transition-all"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#1B1D2A] mb-1">
                    Pune Locality
                  </label>
                  <div className="relative">
                    <MapPin className="w-4 h-4 text-[#4A4C5C] absolute left-3.5 top-3 pointer-events-none" />
                    <select
                      id="select-reg-pune-locality"
                      value={regArea}
                      onChange={e => {
                        const next = e.target.value;
                        setRegArea(next);
                        if (next !== OTHER_PUNE_LOCALITY) {
                          setRegCustomArea('');
                        }
                      }}
                      className="w-full bg-white border border-[#1B1D2A]/16 focus:border-[#226F53] focus:ring-2 focus:ring-[#226F53]/15 rounded-xl pl-10 pr-3 py-2.5 text-sm text-[#1B1D2A] outline-none transition-all"
                    >
                      {PUNE_LOCALITIES.map(area => (
                        <option key={area} value={area} className="bg-white text-[#1B1D2A]">
                          {area}
                        </option>
                      ))}
                      <option value={OTHER_PUNE_LOCALITY} className="bg-white text-[#1B1D2A] font-semibold">
                        Other area in Pune (Specify...)
                      </option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#1B1D2A] mb-1">
                    Password <span className="text-[#E85D1A]">*</span>
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#4A4C5C] absolute left-3.5 top-3" />
                    <input
                      type={showRegPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={regPassword}
                      onChange={e => setRegPassword(e.target.value)}
                      placeholder="Min 6 characters"
                      className="w-full bg-white border border-[#1B1D2A]/16 focus:border-[#226F53] focus:ring-2 focus:ring-[#226F53]/15 rounded-xl pl-10 pr-10 py-2.5 text-sm text-[#1B1D2A] placeholder-[#8C8F9E] outline-none transition-all"
                    />
                    <button
                      type="button"
                      id="btn-toggle-reg-password"
                      onClick={() => setShowRegPassword(prev => !prev)}
                      aria-label={showRegPassword ? 'Hide password' : 'Show password'}
                      title={showRegPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-2.5 p-1 rounded-md text-[#4A4C5C] hover:text-[#1B1D2A] hover:bg-[#F7F1E3] transition-colors cursor-pointer"
                    >
                      {showRegPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {regArea === OTHER_PUNE_LOCALITY && (
                  <div className="sm:col-span-2 animate-in fade-in slide-in-from-top-1 duration-150">
                    <label
                      htmlFor="input-reg-custom-pune-locality"
                      className="block text-xs font-bold text-[#1B1D2A] mb-1"
                    >
                      Enter your Pune locality <span className="text-[#E85D1A]">*</span>
                    </label>
                    <div className="relative">
                      <MapPin className="w-4 h-4 text-[#E85D1A] absolute left-3.5 top-3 pointer-events-none" />
                      <input
                        id="input-reg-custom-pune-locality"
                        type="text"
                        required
                        maxLength={80}
                        value={regCustomArea}
                        onChange={e => setRegCustomArea(e.target.value)}
                        placeholder="e.g. Kharadi, Pimple Saudagar, Pashan, NIBM, Balewadi..."
                        className="w-full bg-white border border-[#E85D1A]/45 focus:border-[#226F53] focus:ring-2 focus:ring-[#226F53]/15 rounded-xl pl-10 pr-3 py-2.5 text-sm text-[#1B1D2A] placeholder-[#8C8F9E] outline-none transition-all"
                      />
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-[#1B1D2A] mb-1">
                  About you & Favorite Games (Optional)
                </label>
                <div className="relative">
                  <Dices className="w-4 h-4 text-[#4A4C5C] absolute left-3.5 top-3" />
                  <input
                    type="text"
                    value={regBio}
                    onChange={e => setRegBio(e.target.value)}
                    placeholder="e.g. Love Catan, Codenames, Secret Hitler! Looking to play on weekends."
                    className="w-full bg-white border border-[#1B1D2A]/16 focus:border-[#226F53] focus:ring-2 focus:ring-[#226F53]/15 rounded-xl pl-10 pr-3 py-2.5 text-sm text-[#1B1D2A] placeholder-[#8C8F9E] outline-none transition-all"
                  />
                </div>
              </div>

              {/* Requirement reminder notice */}
              <div className="p-3 bg-[#F7F1E3] border border-[#1B1D2A]/10 rounded-2xl flex items-start gap-2.5 text-xs text-[#4A4C5C]">
                <ShieldCheck className="w-4 h-4 text-[#226F53] shrink-0 mt-0.5" />
                <span>
                  <strong className="text-[#1B1D2A]">Email Verification Required:</strong> An OTP will be sent to your email to verify ownership before finishing signup.
                </span>
              </div>

              <button
                type="submit"
                disabled={otpSending || loading}
                className="btn-tactile-orange w-full py-3 px-5 font-extrabold text-sm flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
              >
                {otpSending ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Sending Verification OTP...</span>
                  </>
                ) : (
                  <>
                    <span>Verify Email & Complete Signup</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>
          )}

          {/* REGISTER STEP 2: EMAIL OTP VERIFICATION SCREEN */}
          {activeTab === 'register' && regStep === 'otp_verify' && (
            <div className="space-y-4 animate-in fade-in zoom-in-95 duration-200">
              {/* OTP Header Card */}
              <div className="text-center p-4 rounded-2xl bg-[#F7F1E3] border border-[#1B1D2A]/10 space-y-2">
                <div className="w-12 h-12 mx-auto rounded-full bg-[#E6F4EE] border border-[#226F53]/25 flex items-center justify-center text-[#226F53]">
                  <KeyRound className="w-6 h-6" />
                </div>
                <h3 className="text-base font-bold text-[#1B1D2A] tracking-tight font-heading">Verify Your Email Address</h3>
                <p className="text-xs text-[#4A4C5C]">
                  We sent a 6-digit verification code to:
                </p>
                <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-white border border-[#1B1D2A]/12 rounded-full text-xs font-mono text-[#182A5C]">
                  <Mail className="w-3.5 h-3.5 text-[#226F53]" />
                  <span>{regEmail}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setRegStep('form');
                      setError(null);
                    }}
                    title="Change Email"
                    className="ml-1 text-[#4A4C5C] hover:text-[#1B1D2A]"
                  >
                    <Edit2 className="w-3 h-3" />
                  </button>
                </div>
              </div>

              {/* 6-DIGIT OTP INPUT BOXES */}
              <div className="space-y-2">
                <label className="block text-center text-xs font-bold text-[#1B1D2A]">
                  Enter 6-Digit OTP Code
                </label>
                <div className="flex justify-center gap-2 sm:gap-2.5">
                  {otpDigits.map((digit, idx) => (
                    <input
                      key={idx}
                      ref={el => {
                        otpInputRefs.current[idx] = el;
                      }}
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={idx === 0 ? 6 : 1}
                      value={digit}
                      onChange={e => handleOtpDigitChange(idx, e.target.value)}
                      onKeyDown={e => handleOtpKeyDown(idx, e)}
                      className={`w-11 h-13 text-center text-xl font-bold font-mono rounded-xl border transition-all outline-none ${
                        digit
                          ? 'border-[#226F53] bg-white text-[#1B1D2A] shadow-sm ring-2 ring-[#226F53]/20'
                          : 'border-[#1B1D2A]/16 bg-white text-[#1B1D2A] focus:border-[#226F53] focus:ring-2 focus:ring-[#226F53]/20'
                      }`}
                    />
                  ))}
                </div>
              </div>

              {/* Action Buttons: Verify & Finish Signup */}
              <div className="space-y-2.5 pt-2">
                <button
                  type="button"
                  onClick={handleVerifyOtpAndFinish}
                  disabled={loading || otpDigits.join('').length < 6}
                  className="btn-tactile-green w-full py-3 px-5 font-extrabold text-sm flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                >
                  {loading ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>{loadingMessage || 'Verifying...'}</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Verify Email & Finish Signup</span>
                    </>
                  )}
                </button>

                {/* Resend OTP & Back Controls */}
                <div className="flex items-center justify-between text-xs text-[#4A4C5C] px-1 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setRegStep('form');
                      setError(null);
                    }}
                    className="hover:text-[#1B1D2A] font-semibold transition-colors flex items-center gap-1 cursor-pointer"
                  >
                    <span>← Back to details</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleResendOtp}
                    disabled={otpTimer > 0 || otpSending}
                    className={`font-bold transition-colors flex items-center gap-1 ${
                      otpTimer > 0
                        ? 'text-[#8C8F9E] cursor-not-allowed'
                        : 'text-[#226F53] hover:underline cursor-pointer'
                    }`}
                  >
                    <RefreshCw className={`w-3 h-3 ${otpSending ? 'animate-spin' : ''}`} />
                    <span>
                      {otpTimer > 0 ? `Resend code in ${otpTimer}s` : 'Resend OTP Code'}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer info */}
        <div className="p-3 bg-[#F7F1E3] border-t border-[#1B1D2A]/10 text-center text-[11px] text-[#4A4C5C] flex items-center justify-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-[#226F53]" />
          <span>Email Verification Required</span>
        </div>
          </>
        )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
