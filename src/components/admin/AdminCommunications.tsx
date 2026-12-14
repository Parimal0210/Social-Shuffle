import React, { useEffect, useState } from 'react';
import {
  Mail,
  Send,
  KeyRound,
  CheckCircle2,
  AlertCircle,
  Server,
  ShieldCheck,
  RefreshCw,
  ExternalLink,
  Eye,
  EyeOff,
  X
} from 'lucide-react';
import { api } from '../../services/api';
import { requestGoogleGmailScopeAccess } from '../../utils/googleIdentity';
import { useApp } from '../../context/AppContext';
import { motion } from 'motion/react';
import { EASE_SETTLE } from '../common/MotionPrimitives';

const GoogleLogoIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg className={className} viewBox="0 0 48 48" aria-hidden="true">
    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
  </svg>
);

export const AdminCommunications: React.FC = () => {
  const { currentUser } = useApp();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [connectingGmail, setConnectingGmail] = useState(false);
  const [sendingTest, setSendingTest] = useState(false);
  const [showSendConfirm, setShowSendConfirm] = useState(false);

  const [smtpHost, setSmtpHost] = useState('smtp.gmail.com');
  const [smtpPort, setSmtpPort] = useState<number>(587);
  const [smtpUser, setSmtpUser] = useState('socialshuffle.pune@gmail.com');
  const [smtpPass, setSmtpPass] = useState('');
  const [smtpFrom, setSmtpFrom] = useState('socialshuffle.pune@gmail.com');
  const [adminNotificationEmail, setAdminNotificationEmail] = useState('socialshuffle.pune@gmail.com');
  const [resendApiKey, setResendApiKey] = useState('');

  const [smtpPassConfigured, setSmtpPassConfigured] = useState(false);
  const [resendConfigured, setResendConfigured] = useState(false);
  const [gmailConnected, setGmailConnected] = useState(false);
  const [gmailEmail, setGmailEmail] = useState('');
  const [showPass, setShowPass] = useState(false);

  const [testToEmail, setTestToEmail] = useState('parimalmshete@gmail.com');
  const [testSubject, setTestSubject] = useState('Social Shuffle Pune - Email Verification Test');
  const [testMessage, setTestMessage] = useState(
    'Your Social Shuffle Pune email delivery transport (OTP & event passes) is verified and operational.'
  );

  const [statusBanner, setStatusBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [testResult, setTestResult] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const loadConfig = async () => {
    setLoading(true);
    try {
      const [cfg, gmail] = await Promise.all([
        api.getCommunicationsConfig(),
        api.getGmailStatus()
      ]);
      if (cfg && cfg.success !== false) {
        if (cfg.smtpHost) setSmtpHost(cfg.smtpHost);
        if (cfg.smtpPort) setSmtpPort(Number(cfg.smtpPort) || 587);
        if (cfg.smtpUser !== undefined) setSmtpUser(cfg.smtpUser || '');
        if (cfg.smtpPass !== undefined) setSmtpPass(cfg.smtpPass || '');
        if (cfg.smtpFrom !== undefined) setSmtpFrom(cfg.smtpFrom || '');
        if (cfg.adminNotificationEmail) setAdminNotificationEmail(cfg.adminNotificationEmail);
        setSmtpPassConfigured(Boolean(cfg.smtpPassConfigured));
        setResendConfigured(Boolean(cfg.resendConfigured));
        if (cfg.resendConfigured) setResendApiKey('••••••••configured');
        setGmailConnected(Boolean(gmail?.gmailConnected ?? cfg.gmailConnected));
        setGmailEmail(gmail?.gmailEmail || cfg.gmailEmail || '');
      }
    } catch (err: any) {
      setStatusBanner({ type: 'error', text: err?.message || 'Unable to load mail configuration.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadConfig();
  }, []);

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatusBanner(null);
    try {
      const payload: Record<string, any> = {
        smtpHost: smtpHost.trim() || 'smtp.gmail.com',
        smtpPort: Number(smtpPort) || 587,
        smtpUser: smtpUser.trim(),
        smtpFrom: smtpFrom.trim() || smtpUser.trim(),
        adminNotificationEmail: adminNotificationEmail.trim() || 'socialshuffle.pune@gmail.com'
      };
      if (smtpPass.trim() && !smtpPass.includes('••••')) {
        payload.smtpPass = smtpPass.trim();
      }
      if (resendApiKey.trim() && !resendApiKey.includes('••••')) {
        payload.resendApiKey = resendApiKey.trim();
      }

      const res = await api.updateCommunicationsConfig(payload);
      if (res.success) {
        setStatusBanner({
          type: 'success',
          text: res.message || 'Mail transport configuration saved to Supabase database.'
        });
        await loadConfig();
      } else {
        setStatusBanner({
          type: 'error',
          text: res.message || 'Failed to save configuration.'
        });
      }
    } catch (err: any) {
      setStatusBanner({ type: 'error', text: err?.message || 'Failed to save configuration.' });
    } finally {
      setSaving(false);
    }
  };

  const handleConnectGmailOAuth = async () => {
    setConnectingGmail(true);
    setStatusBanner(null);
    try {
      const { email, accessToken } = await requestGoogleGmailScopeAccess();
      const res = await api.setGmailToken(accessToken, email, 3500);
      if (res.success) {
        setGmailConnected(true);
        setGmailEmail(res.gmailEmail || email);
        setStatusBanner({
          type: 'success',
          text: `Gmail OAuth2 linked for ${res.gmailEmail || email}. OTP & confirmation emails can now send directly via Gmail API.`
        });
      } else {
        setStatusBanner({
          type: 'error',
          text: res.message || 'Failed to save Gmail OAuth token.'
        });
      }
    } catch (err: any) {
      setStatusBanner({
        type: 'error',
        text: err?.message || 'Google OAuth authorization was cancelled or failed.'
      });
    } finally {
      setConnectingGmail(false);
    }
  };

  const handleRequestSendTestEmail = (e: React.FormEvent) => {
    e.preventDefault();
    if (!testToEmail.trim()) return;
    setTestResult(null);
    setShowSendConfirm(true);
  };

  const handleConfirmSendTestEmail = async () => {
    setShowSendConfirm(false);
    setSendingTest(true);
    setTestResult(null);
    try {
      const res = await api.testSendEmail(testToEmail.trim(), testSubject.trim(), testMessage.trim());
      if (res.success) {
        setTestResult({
          type: 'success',
          text: `Test email sent via ${res.provider || 'configured mail provider'}! (${res.messageId || 'delivered'})`
        });
      } else {
        setTestResult({
          type: 'error',
          text: res.error || res.message || 'Test email delivery failed.'
        });
      }
    } catch (err: any) {
      setTestResult({ type: 'error', text: err?.message || 'Failed to send test email.' });
    } finally {
      setSendingTest(false);
    }
  };

  const anyTransportActive = gmailConnected || (Boolean(smtpUser) && smtpPassConfigured) || resendConfigured;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#1B1D2A]/10">
        <div>
          <h1 className="text-2xl font-heading font-extrabold text-[#1B1D2A] flex items-center gap-2.5 tracking-tight">
            <Mail className="w-6 h-6 text-[#E85D1A]" />
            Mail Communications Hub
          </h1>
          <p className="text-xs text-[#6B6E80] mt-1">
            Configure outbound email delivery for 6-digit registration OTPs, event QR passes, and community alerts.
          </p>
        </div>

        <button
          type="button"
          onClick={loadConfig}
          disabled={loading}
          className="btn-tactile-cream inline-flex items-center gap-2 px-4 py-2 text-xs self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh Status
        </button>
      </div>

      {/* Transport Readiness Summary */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, delay: 0.02, ease: EASE_SETTLE }}
          className="card-cushion card-interactive p-5"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-heading font-bold uppercase tracking-[0.12em] text-[#6B6E80]">
              1. Gmail OAuth2 API
            </span>
            <span
              className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                gmailConnected
                  ? 'bg-[#E6F4EE] text-[#1B5E44] border border-[#226F53]/25'
                  : 'bg-[#F7F1E3] text-[#6B6E80] border border-[#1B1D2A]/12'
              }`}
            >
              {gmailConnected ? 'Connected' : 'Not Connected'}
            </span>
          </div>
          <p className="text-xs text-[#4A4C5C] truncate">
            {gmailConnected ? gmailEmail || 'Authorized Google account' : '1-click Google OAuth2 authorization'}
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, delay: 0.06, ease: EASE_SETTLE }}
          className="card-cushion card-interactive p-5"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-heading font-bold uppercase tracking-[0.12em] text-[#6B6E80]">
              2. SMTP Relay
            </span>
            <span
              className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                smtpUser && smtpPassConfigured
                  ? 'bg-[#E6F4EE] text-[#1B5E44] border border-[#226F53]/25'
                  : 'bg-[#F7F1E3] text-[#6B6E80] border border-[#1B1D2A]/12'
              }`}
            >
              {smtpUser && smtpPassConfigured ? 'Configured' : 'Unconfigured'}
            </span>
          </div>
          <p className="text-xs text-[#4A4C5C] truncate tabular-nums">
            {smtpUser ? `${smtpUser} (${smtpHost}:${smtpPort})` : 'Gmail App Password or custom SMTP'}
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, delay: 0.1, ease: EASE_SETTLE }}
          className="card-cushion card-interactive p-5"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-heading font-bold uppercase tracking-[0.12em] text-[#6B6E80]">
              3. Resend HTTPS API
            </span>
            <span
              className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                resendConfigured
                  ? 'bg-[#E6F4EE] text-[#1B5E44] border border-[#226F53]/25'
                  : 'bg-[#F7F1E3] text-[#6B6E80] border border-[#1B1D2A]/12'
              }`}
            >
              {resendConfigured ? 'Configured' : 'Optional Fallback'}
            </span>
          </div>
          <p className="text-xs text-[#4A4C5C] truncate">
            {resendConfigured ? 'API Key active in Supabase app_configs' : 'Fast HTTPS fallback when SMTP blocked'}
          </p>
        </motion.div>
      </div>

      {!loading && !anyTransportActive && (
        <div className="bg-[#FEF4D6] border border-[#F4B63F]/50 rounded-2xl p-4 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-[#945D06] shrink-0 mt-0.5" />
          <div className="text-xs text-[#4A4C5C] leading-relaxed">
            <strong className="text-[#8A5600] font-heading block mb-1">
              Action Required to Send Real Verification OTP Emails
            </strong>
            No mail provider is saved in Supabase yet. Either authorize with{' '}
            <strong className="text-[#1B1D2A]">Connect Gmail via Google OAuth2</strong> below, or save a <strong className="text-[#1B1D2A]">Gmail App Password</strong> /{' '}
            <strong className="text-[#1B1D2A]">Resend API Key</strong> and send a test email to confirm delivery.
          </div>
        </div>
      )}

      {statusBanner && (
        <div
          className={`view-settle-enter rounded-2xl p-4 flex items-start gap-3 border text-xs ${
            statusBanner.type === 'success'
              ? 'bg-[#E6F4EE] border-[#226F53]/30 text-[#1B5E44]'
              : 'bg-[#FDE8E8] border-[#D61E26]/30 text-[#9B1C1C]'
          }`}
        >
          {statusBanner.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-[#226F53] shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-4 h-4 text-[#D61E26] shrink-0 mt-0.5" />
          )}
          <span className="font-medium">{statusBanner.text}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left: Gmail OAuth2 + SMTP / Resend Config */}
        <div className="space-y-6">
          {/* 1-Click Gmail OAuth Card */}
          <div className="card-cushion p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-heading font-extrabold text-[#1B1D2A] flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#226F53]" />
                  Quick Setup: Connect Gmail OAuth2
                </h2>
                <p className="text-xs text-[#6B6E80] mt-1">
                  Sign in with <strong className="text-[#1B1D2A]">socialshuffle.pune@gmail.com</strong> to dispatch OTP &amp; ticket emails via Gmail REST API without storing a password.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleConnectGmailOAuth}
              disabled={connectingGmail}
              className="w-full py-2.5 px-4 rounded-full bg-white hover:bg-[#F7F1E3] text-[#1B1D2A] border border-[#1B1D2A]/18 shadow-[0_2px_0_rgba(27,29,42,0.12)] font-heading font-bold text-xs flex items-center justify-center gap-2.5 transition-all disabled:opacity-50"
            >
              {connectingGmail ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin text-[#4285F4]" />
                  Connecting Google Account...
                </>
              ) : (
                <>
                  <GoogleLogoIcon className="w-4 h-4 shrink-0" />
                  {gmailConnected ? `Reconnect Gmail (${gmailEmail || 'Connected'})` : 'Sign in with Google & Connect Gmail'}
                </>
              )}
            </button>
          </div>

          {/* Persistent SMTP + Resend Form */}
          <form onSubmit={handleSaveConfig} className="card-cushion p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-heading font-extrabold text-[#1B1D2A] flex items-center gap-2">
                <Server className="w-4 h-4 text-[#E85D1A]" />
                Persistent SMTP &amp; Resend Settings
              </h2>
              <a
                href="https://myaccount.google.com/apppasswords"
                target="_blank"
                rel="noreferrer"
                className="text-[11px] text-[#182A5C] hover:underline font-bold inline-flex items-center gap-1"
              >
                Gmail App Password <ExternalLink className="w-3 h-3" />
              </a>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-bold text-[#4A4C5C] mb-1">SMTP Host</label>
                <input
                  type="text"
                  value={smtpHost}
                  onChange={e => setSmtpHost(e.target.value)}
                  placeholder="smtp.gmail.com"
                  className="w-full bg-white border border-[#1B1D2A]/16 rounded-xl px-3.5 py-2 text-xs text-[#1B1D2A] focus:outline-none focus:border-[#182A5C]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#4A4C5C] mb-1">Port</label>
                <select
                  value={smtpPort}
                  onChange={e => setSmtpPort(Number(e.target.value))}
                  className="w-full bg-white border border-[#1B1D2A]/16 rounded-xl px-3.5 py-2 text-xs text-[#1B1D2A] focus:outline-none focus:border-[#182A5C]"
                >
                  <option value={587}>587 (STARTTLS)</option>
                  <option value={465}>465 (SSL)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-[#4A4C5C] mb-1">SMTP Username / Email</label>
                <input
                  type="email"
                  value={smtpUser}
                  onChange={e => setSmtpUser(e.target.value)}
                  placeholder="socialshuffle.pune@gmail.com"
                  className="w-full bg-white border border-[#1B1D2A]/16 rounded-xl px-3.5 py-2 text-xs text-[#1B1D2A] focus:outline-none focus:border-[#182A5C]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#4A4C5C] mb-1">SMTP App Password</label>
                <div className="relative">
                  <input
                    type={showPass ? 'text' : 'password'}
                    value={smtpPass}
                    onChange={e => setSmtpPass(e.target.value)}
                    placeholder="16-char Gmail App Password"
                    className="w-full bg-white border border-[#1B1D2A]/16 rounded-xl pl-3.5 pr-9 py-2 text-xs text-[#1B1D2A] focus:outline-none focus:border-[#182A5C]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass(!showPass)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6B6E80] hover:text-[#1B1D2A]"
                    aria-label="Toggle password visibility"
                  >
                    {showPass ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-[#4A4C5C] mb-1">Sender (&quot;From&quot;) Email</label>
                <input
                  type="email"
                  value={smtpFrom}
                  onChange={e => setSmtpFrom(e.target.value)}
                  placeholder="socialshuffle.pune@gmail.com"
                  className="w-full bg-white border border-[#1B1D2A]/16 rounded-xl px-3.5 py-2 text-xs text-[#1B1D2A] focus:outline-none focus:border-[#182A5C]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#4A4C5C] mb-1">Admin Alert Email</label>
                <input
                  type="email"
                  value={adminNotificationEmail}
                  onChange={e => setAdminNotificationEmail(e.target.value)}
                  placeholder="socialshuffle.pune@gmail.com"
                  className="w-full bg-white border border-[#1B1D2A]/16 rounded-xl px-3.5 py-2 text-xs text-[#1B1D2A] focus:outline-none focus:border-[#182A5C]"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#4A4C5C] mb-1 flex items-center gap-1.5">
                <KeyRound className="w-3 h-3 text-[#945D06]" />
                Resend API Key (Optional HTTPS Fallback)
              </label>
              <input
                type="password"
                value={resendApiKey}
                onChange={e => setResendApiKey(e.target.value)}
                placeholder="re_xxxxxxxxxxxxxxxxxxxxxxxx"
                className="w-full bg-white border border-[#1B1D2A]/16 rounded-xl px-3.5 py-2 text-xs text-[#1B1D2A] focus:outline-none focus:border-[#182A5C]"
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full btn-tactile-orange py-2.5 px-4 text-xs disabled:opacity-50"
            >
              {saving ? 'Saving to Supabase...' : 'Save Mail Configuration'}
            </button>
          </form>
        </div>

        {/* Right: Live Verification Test Email Tool */}
        <form onSubmit={handleRequestSendTestEmail} className="card-cushion p-5 space-y-4 self-start">
          <div>
            <h2 className="text-base font-heading font-extrabold text-[#1B1D2A] flex items-center gap-2">
              <Send className="w-4 h-4 text-[#226F53]" />
              Send Live Test Email
            </h2>
            <p className="text-xs text-[#6B6E80] mt-1">
              Verify end-to-end delivery using Gmail OAuth2, SMTP, or Resend.
            </p>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-[#4A4C5C] mb-1">Test Recipient Email (Testing Purpose Only)</label>
            <input
              type="email"
              required
              value={testToEmail}
              onChange={e => setTestToEmail(e.target.value)}
              placeholder="parimalmshete@gmail.com"
              className="w-full bg-white border border-[#1B1D2A]/16 rounded-xl px-3.5 py-2 text-xs text-[#1B1D2A] focus:outline-none focus:border-[#182A5C]"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-[#4A4C5C] mb-1">Subject</label>
            <input
              type="text"
              required
              value={testSubject}
              onChange={e => setTestSubject(e.target.value)}
              className="w-full bg-white border border-[#1B1D2A]/16 rounded-xl px-3.5 py-2 text-xs text-[#1B1D2A] focus:outline-none focus:border-[#182A5C]"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-[#4A4C5C] mb-1">Message Body</label>
            <textarea
              rows={4}
              value={testMessage}
              onChange={e => setTestMessage(e.target.value)}
              className="w-full bg-white border border-[#1B1D2A]/16 rounded-xl px-3.5 py-2 text-xs text-[#1B1D2A] focus:outline-none focus:border-[#182A5C]"
            />
          </div>

          {testResult && (
            <div
              className={`view-settle-enter rounded-2xl p-3 text-xs border flex items-start gap-2.5 ${
                testResult.type === 'success'
                  ? 'bg-[#E6F4EE] border-[#226F53]/30 text-[#1B5E44]'
                  : 'bg-[#FDE8E8] border-[#D61E26]/30 text-[#9B1C1C]'
              }`}
            >
              {testResult.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-[#226F53] shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 text-[#D61E26] shrink-0 mt-0.5" />
              )}
              <span className="break-words font-medium">{testResult.text}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={sendingTest}
            className="w-full btn-tactile-green py-2.5 px-4 text-xs flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <Send className="w-3.5 h-3.5" />
            {sendingTest ? 'Dispatching Email...' : 'Send Test Email'}
          </button>
        </form>
      </div>

      {/* Explicit Confirmation Modal before sending email via Gmail / SMTP / Resend */}
      {showSendConfirm && (
        <div
          onClick={() => setShowSendConfirm(false)}
          className="modal-backdrop-enter fixed inset-0 z-50 bg-[#0C1740]/60 backdrop-blur-sm flex items-center justify-center p-4 cursor-pointer"
        >
          <div
            onClick={e => e.stopPropagation()}
            className="modal-panel-enter w-full max-w-md bg-[#FDFCF4] border border-[#1B1D2A]/14 rounded-[26px] p-6 space-y-4 shadow-2xl cursor-default"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#E6F4EE] border border-[#226F53]/25 flex items-center justify-center">
                  <Send className="w-4 h-4 text-[#226F53]" />
                </div>
                <div>
                  <h3 className="text-sm font-heading font-extrabold text-[#1B1D2A]">Confirm Outbound Email</h3>
                  <p className="text-[11px] text-[#6B6E80]">Please review the recipient and subject before sending.</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowSendConfirm(false)}
                className="text-[#6B6E80] hover:text-[#1B1D2A] p-1 rounded-full hover:bg-[#F7F1E3]"
                aria-label="Cancel email send"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-[#F7F1E3] border border-[#1B1D2A]/10 rounded-2xl p-4 space-y-2 text-xs">
              <div>
                <span className="text-[#6B6E80] font-bold">To:</span>{' '}
                <span className="text-[#1B1D2A] font-mono">{testToEmail.trim()}</span>
              </div>
              <div>
                <span className="text-[#6B6E80] font-bold">Subject:</span>{' '}
                <span className="text-[#1B1D2A] font-semibold">{testSubject.trim()}</span>
              </div>
              <div>
                <span className="text-[#6B6E80] font-bold">Transport:</span>{' '}
                <span className="text-[#226F53] font-bold">
                  {gmailConnected
                    ? `Gmail (${gmailEmail || 'Connected Account'})`
                    : smtpUser && smtpPassConfigured
                    ? `SMTP (${smtpHost}:${smtpPort})`
                    : resendConfigured
                    ? 'Resend API'
                    : 'Not configured yet'}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setShowSendConfirm(false)}
                className="btn-tactile-cream px-4 py-2 text-xs"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmSendTestEmail}
                className="btn-tactile-green px-4 py-2 text-xs flex items-center gap-1.5"
              >
                <Send className="w-3.5 h-3.5" />
                Confirm &amp; Send Email
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
