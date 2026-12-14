import React, { useState } from 'react';
import {
  MessageSquare,
  AlertTriangle,
  PhoneCall,
  HeartHandshake,
  Star,
  CheckCircle2,
  Send,
  ShieldAlert,
  Instagram,
  Mail,
  MessageCircle,
  Users,
  Lock
} from 'lucide-react';
import { motion } from 'motion/react';
import { useApp } from '../../context/AppContext';
import { ReportCategory } from '../../types';
import {
  SPRING_PLAYFUL,
  DirectionalTabPanel,
  StaggerContainer,
  StaggerItem
} from '../common/MotionPrimitives';

const COMMUNITY_TABS: Array<'feedback' | 'report' | 'contacts' | 'volunteer'> = [
  'feedback',
  'report',
  'contacts',
  'volunteer'
];

export const ParticipantCommunity: React.FC = () => {
  const {
    currentParticipant,
    events,
    submitFeedback,
    submitSafetyReport,
    submitVolunteerApplication,
    volunteersList,
    isAuthenticated,
    openAuthModal,
    communityStats
  } = useApp();

  const [activeTab, setActiveTabState] = useState<'feedback' | 'report' | 'contacts' | 'volunteer'>(
    isAuthenticated ? 'feedback' : 'contacts'
  );
  const [tabDirection, setTabDirection] = useState<number>(1);

  const setActiveTab = (next: 'feedback' | 'report' | 'contacts' | 'volunteer') => {
    setActiveTabState(prev => {
      if (prev !== next) {
        setTabDirection(COMMUNITY_TABS.indexOf(next) >= COMMUNITY_TABS.indexOf(prev) ? 1 : -1);
      }
      return next;
    });
  };

  // Feedback form state
  const [feedbackEventId, setFeedbackEventId] = useState<string>(events[0]?.id || '');
  const [overallRating, setOverallRating] = useState<number>(5);
  const [venueRating, setVenueRating] = useState<number>(5);
  const [gameRating, setGameRating] = useState<number>(5);
  const [hostRating, setHostRating] = useState<number>(5);
  const [feedbackText, setFeedbackText] = useState<string>('');
  const [isAnonymousFeedback, setIsAnonymousFeedback] = useState<boolean>(false);
  const [feedbackSuccess, setFeedbackSuccess] = useState<boolean>(false);

  // Safety Report form state
  const [reportType, setReportType] = useState<ReportCategory>('Community concern');
  const [reportEventId, setReportEventId] = useState<string>('');
  const [reportDesc, setReportDesc] = useState<string>('');
  const [personInvolved, setPersonInvolved] = useState<string>('');
  const [isAnonymousReport, setIsAnonymousReport] = useState<boolean>(false);
  const [reportSuccess, setReportSuccess] = useState<boolean>(false);

  // Volunteer form state
  const [volReason, setVolReason] = useState<string>('');
  const [volExperience, setVolExperience] = useState<string>('');
  const [volSkills, setVolSkills] = useState<string>('');
  const [volAvailability, setVolAvailability] = useState<string>('Sundays 3 PM - 8 PM');
  const [selectedResponsibilities, setSelectedResponsibilities] = useState<string[]>([
    'Teaching Board Games'
  ]);
  const [volSuccess, setVolSuccess] = useState<boolean>(false);

  // Existing application check
  const existingApp = volunteersList.find(v => v.email.toLowerCase() === currentParticipant.email.toLowerCase());

  const handleFeedbackSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const ev = events.find(item => item.id === feedbackEventId);
    submitFeedback({
      eventId: feedbackEventId,
      eventTitle: ev?.title || 'Social Shuffle Meetup',
      participantId: isAnonymousFeedback ? undefined : currentParticipant.id,
      participantName: isAnonymousFeedback ? undefined : currentParticipant.name,
      isAnonymous: isAnonymousFeedback,
      overallRating,
      venueRating,
      gameRating,
      hostRating,
      suggestions: feedbackText
    });
    setFeedbackSuccess(true);
    setFeedbackText('');
    setTimeout(() => setFeedbackSuccess(false), 4000);
  };

  const handleReportSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const ev = events.find(item => item.id === reportEventId);
    submitSafetyReport({
      eventId: reportEventId || undefined,
      eventTitle: ev?.title || undefined,
      type: reportType,
      description: reportDesc,
      personInvolved: personInvolved || undefined,
      isAnonymous: isAnonymousReport,
      reporterName: isAnonymousReport ? undefined : currentParticipant.name,
      reporterContact: isAnonymousReport ? undefined : currentParticipant.phone
    });
    setReportSuccess(true);
    setReportDesc('');
    setPersonInvolved('');
    setTimeout(() => setReportSuccess(false), 4000);
  };

  const handleVolunteerSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submitVolunteerApplication({
      name: currentParticipant.name,
      email: currentParticipant.email,
      phone: currentParticipant.phone,
      area: currentParticipant.area,
      reason: volReason,
      experience: volExperience,
      skills: volSkills,
      availability: volAvailability,
      preferredResponsibilities: selectedResponsibilities
    });
    setVolSuccess(true);
  };

  const toggleResponsibility = (roleName: string) => {
    if (selectedResponsibilities.includes(roleName)) {
      setSelectedResponsibilities(selectedResponsibilities.filter(r => r !== roleName));
    } else {
      setSelectedResponsibilities([...selectedResponsibilities, roleName]);
    }
  };

  return (
    <div className="space-y-6 pb-20 md:pb-8">
      {/* Navigation sub-tabs with sliding spring indicator */}
      <div className="flex items-center gap-1.5 p-1.5 rounded-full bg-[#F7F1E3] border border-[#1B1D2A]/10 overflow-x-auto scrollbar-none w-full sm:w-fit mx-auto">
        <motion.button
          id="tab-community-feedback"
          whileTap={{ scale: 0.95 }}
          onClick={() => setActiveTab('feedback')}
          className={`relative flex items-center gap-2 py-2 px-4 rounded-full text-xs font-heading font-bold transition-colors whitespace-nowrap cursor-pointer ${
            activeTab === 'feedback'
              ? 'text-[#FDFCF4]'
              : 'text-[#4A4C5C] hover:text-[#1B1D2A]'
          }`}
        >
          {activeTab === 'feedback' && (
            <motion.span
              layoutId="community-subtab-pill"
              transition={SPRING_PLAYFUL}
              className="absolute inset-0 rounded-full bg-[#182A5C] shadow-[0_2px_0_#0C1740]"
            />
          )}
          <MessageSquare className={`relative z-10 w-3.5 h-3.5 ${activeTab === 'feedback' ? 'text-[#F8D987]' : 'text-[#E85D1A]'}`} />
          <span className="relative z-10">Feedback</span>
        </motion.button>

        <motion.button
          id="tab-community-report"
          whileTap={{ scale: 0.95 }}
          onClick={() => setActiveTab('report')}
          className={`relative flex items-center gap-2 py-2 px-4 rounded-full text-xs font-heading font-bold transition-colors whitespace-nowrap cursor-pointer ${
            activeTab === 'report'
              ? 'text-white'
              : 'text-[#4A4C5C] hover:text-[#1B1D2A]'
          }`}
        >
          {activeTab === 'report' && (
            <motion.span
              layoutId="community-subtab-pill"
              transition={SPRING_PLAYFUL}
              className="absolute inset-0 rounded-full bg-[#D61E26] shadow-[0_2px_0_#8B1117]"
            />
          )}
          <AlertTriangle className={`relative z-10 w-3.5 h-3.5 ${activeTab === 'report' ? 'text-white' : 'text-[#D61E26]'}`} />
          <span className="relative z-10">Report an Issue</span>
        </motion.button>

        <motion.button
          id="tab-community-contacts"
          whileTap={{ scale: 0.95 }}
          onClick={() => setActiveTab('contacts')}
          className={`relative flex items-center gap-2 py-2 px-4 rounded-full text-xs font-heading font-bold transition-colors whitespace-nowrap cursor-pointer ${
            activeTab === 'contacts'
              ? 'text-[#FDFCF4]'
              : 'text-[#4A4C5C] hover:text-[#1B1D2A]'
          }`}
        >
          {activeTab === 'contacts' && (
            <motion.span
              layoutId="community-subtab-pill"
              transition={SPRING_PLAYFUL}
              className="absolute inset-0 rounded-full bg-[#182A5C] shadow-[0_2px_0_#0C1740]"
            />
          )}
          <PhoneCall className={`relative z-10 w-3.5 h-3.5 ${activeTab === 'contacts' ? 'text-[#F8D987]' : 'text-[#182A5C]'}`} />
          <span className="relative z-10">Host Contacts</span>
        </motion.button>

        <motion.button
          id="tab-community-volunteer"
          whileTap={{ scale: 0.95 }}
          onClick={() => setActiveTab('volunteer')}
          className={`relative flex items-center gap-2 py-2 px-4 rounded-full text-xs font-heading font-bold transition-colors whitespace-nowrap cursor-pointer ${
            activeTab === 'volunteer'
              ? 'text-[#FDFCF4]'
              : 'text-[#4A4C5C] hover:text-[#1B1D2A]'
          }`}
        >
          {activeTab === 'volunteer' && (
            <motion.span
              layoutId="community-subtab-pill"
              transition={SPRING_PLAYFUL}
              className="absolute inset-0 rounded-full bg-[#226F53] shadow-[0_2px_0_#144734]"
            />
          )}
          <HeartHandshake className={`relative z-10 w-3.5 h-3.5 ${activeTab === 'volunteer' ? 'text-[#F8D987]' : 'text-[#226F53]'}`} />
          <span className="relative z-10">Join as Volunteer</span>
        </motion.button>
      </div>

      <DirectionalTabPanel tabKey={activeTab} direction={tabDirection} axis="x">
      {/* 1. FEEDBACK SUB-TAB */}
      {activeTab === 'feedback' && (
        <div className="max-w-2xl mx-auto p-6 sm:p-7 card-cushion space-y-5">
          <div>
            <h3 className="text-xl font-heading font-extrabold text-[#1B1D2A]">Meetup Feedback</h3>
            <p className="text-xs text-[#4A4C5C] mt-1 leading-relaxed">
              Share what worked well and what we can improve for future meetups.
            </p>
          </div>

          {feedbackSuccess && (
            <div className="p-3.5 rounded-2xl bg-[#E6F4EE] border border-[#226F53]/25 text-[#1B5E44] text-xs font-semibold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#226F53]" />
              <span>Thank you! Your feedback has been sent to the host team.</span>
            </div>
          )}

          <form onSubmit={handleFeedbackSubmit} className="space-y-4 text-xs">
            <div>
              <label className="block text-[#1B1D2A] font-semibold mb-1.5">Select Event</label>
              <select
                value={feedbackEventId}
                onChange={e => setFeedbackEventId(e.target.value)}
                className="w-full bg-[#FDFCF4] border border-[#1B1D2A]/16 rounded-xl px-3.5 py-2.5 text-[#1B1D2A] focus:outline-none focus:border-[#182A5C]"
              >
                {events.map(ev => (
                  <option key={ev.id} value={ev.id}>
                    {ev.title} ({ev.venue})
                  </option>
                ))}
              </select>
            </div>

            {/* Star ratings with playful spring pops */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 py-4 border-y border-[#1B1D2A]/10">
              {[
                { label: 'Overall Experience', value: overallRating, setter: setOverallRating },
                { label: 'Venue & Atmosphere', value: venueRating, setter: setVenueRating },
                { label: 'Board Game Selection', value: gameRating, setter: setGameRating },
                { label: 'Host Explanations & Energy', value: hostRating, setter: setHostRating }
              ].map(row => (
                <div key={row.label}>
                  <span className="block text-[#4A4C5C] font-semibold mb-1">{row.label}</span>
                  <div className="flex gap-1">
                    {[1, 2, 3, 4, 5].map(star => {
                      const active = star <= row.value;
                      return (
                        <motion.button
                          key={star}
                          type="button"
                          onClick={() => row.setter(star)}
                          whileHover={{ scale: 1.24, rotate: -8 }}
                          whileTap={{ scale: 0.84 }}
                          transition={SPRING_PLAYFUL}
                          className="p-1 cursor-pointer"
                          aria-label={`Rate ${row.label} ${star} out of 5`}
                        >
                          <Star
                            className={`w-5 h-5 transition-colors duration-150 ${
                              active ? 'text-[#F4B63F] fill-[#F4B63F]' : 'text-[#D5D2C6]'
                            }`}
                          />
                        </motion.button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            <div>
              <label className="block text-[#1B1D2A] font-semibold mb-1.5">
                Suggestions, Comments or Game Requests
              </label>
              <textarea
                rows={3}
                required
                value={feedbackText}
                onChange={e => setFeedbackText(e.target.value)}
                placeholder="What did you enjoy? Which games should we bring next?"
                className="w-full bg-[#FDFCF4] border border-[#1B1D2A]/16 rounded-xl p-3.5 text-[#1B1D2A] placeholder-[#8C8F9E] focus:outline-none focus:border-[#182A5C]"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <label className="flex items-center gap-2 cursor-pointer text-[#4A4C5C] font-medium">
                <input
                  type="checkbox"
                  checked={isAnonymousFeedback}
                  onChange={e => setIsAnonymousFeedback(e.target.checked)}
                  className="rounded border-[#1B1D2A]/25 accent-[#182A5C]"
                />
                <span>Submit anonymously</span>
              </label>

              <button
                type="submit"
                className="btn-tactile-orange px-6 py-2.5 font-heading font-bold flex items-center gap-2 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Submit Feedback</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* 2. REPORT AN ISSUE SUB-TAB */}
      {activeTab === 'report' && (
        <div className="max-w-2xl mx-auto p-6 sm:p-7 card-cushion border-[#D61E26]/20 space-y-5">
          <div>
            <h3 className="text-xl font-heading font-extrabold text-[#1B1D2A]">Report an Issue</h3>
            <p className="text-xs text-[#4A4C5C] mt-1 leading-relaxed">
              All reports go directly to Parimal and Diksha and are kept confidential.
            </p>
          </div>

          {reportSuccess && (
            <div className="p-3.5 rounded-2xl bg-[#E6F4EE] border border-[#226F53]/25 text-[#1B5E44] text-xs font-semibold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#226F53]" />
              <span>Report submitted. Our hosts will follow up discreetly.</span>
            </div>
          )}

          <form onSubmit={handleReportSubmit} className="space-y-4 text-xs">
            <div>
              <label className="block text-[#1B1D2A] font-semibold mb-1.5">Issue Category</label>
              <select
                value={reportType}
                onChange={e => setReportType(e.target.value as ReportCategory)}
                className="w-full bg-[#FDFCF4] border border-[#1B1D2A]/16 rounded-xl px-3.5 py-2.5 text-[#1B1D2A] focus:outline-none focus:border-[#D61E26]"
              >
                <option value="Uncomfortable interaction">Uncomfortable interaction</option>
                <option value="Harassment">Harassment / Boundary violation</option>
                <option value="Community concern">Community concern</option>
                <option value="Venue issue">Venue safety or comfort issue</option>
                <option value="Event issue">Event organization issue</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div>
              <label className="block text-[#1B1D2A] font-semibold mb-1.5">Relevant Event (Optional)</label>
              <select
                value={reportEventId}
                onChange={e => setReportEventId(e.target.value)}
                className="w-full bg-[#FDFCF4] border border-[#1B1D2A]/16 rounded-xl px-3.5 py-2.5 text-[#1B1D2A] focus:outline-none focus:border-[#D61E26]"
              >
                <option value="">General / Not tied to specific event</option>
                {events.map(ev => (
                  <option key={ev.id} value={ev.id}>
                    {ev.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[#1B1D2A] font-semibold mb-1.5">
                What happened?
              </label>
              <textarea
                rows={4}
                required
                value={reportDesc}
                onChange={e => setReportDesc(e.target.value)}
                placeholder="Describe what happened, roughly when it occurred, and how we can help."
                className="w-full bg-[#FDFCF4] border border-[#1B1D2A]/16 rounded-xl p-3.5 text-[#1B1D2A] placeholder-[#8C8F9E] focus:outline-none focus:border-[#D61E26]"
              />
            </div>

            <div>
              <label className="block text-[#1B1D2A] font-semibold mb-1.5">
                Person Involved (Optional)
              </label>
              <input
                type="text"
                value={personInvolved}
                onChange={e => setPersonInvolved(e.target.value)}
                placeholder="Name or table location if known"
                className="w-full bg-[#FDFCF4] border border-[#1B1D2A]/16 rounded-xl px-3.5 py-2.5 text-[#1B1D2A] placeholder-[#8C8F9E] focus:outline-none focus:border-[#D61E26]"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <label className="flex items-center gap-2 cursor-pointer text-[#4A4C5C] font-medium">
                <input
                  type="checkbox"
                  checked={isAnonymousReport}
                  onChange={e => setIsAnonymousReport(e.target.checked)}
                  className="rounded border-[#1B1D2A]/25 accent-[#D61E26]"
                />
                <span className="flex items-center gap-1">
                  <Lock className="w-3 h-3 text-[#D61E26]" />
                  Submit anonymously
                </span>
              </label>

              <button
                type="submit"
                className="px-6 py-2.5 rounded-full bg-[#D61E26] hover:bg-[#B8181F] text-white font-heading font-bold shadow-[0_4px_0_#8B1117] hover:-translate-y-0.5 active:translate-y-0.5 transition-all flex items-center gap-2 cursor-pointer"
              >
                <ShieldAlert className="w-3.5 h-3.5" />
                <span>Submit Report</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* 3. HOST CONTACTS SUB-TAB */}
      {activeTab === 'contacts' && (
        <div className="max-w-2xl mx-auto space-y-4">
          <div className="p-6 sm:p-7 card-cushion space-y-5">
            <div>
              <h3 className="text-xl font-heading font-extrabold text-[#1B1D2A]">Social Shuffle Pune Hosts</h3>
              <p className="text-xs text-[#4A4C5C] mt-1 leading-relaxed">
                Questions before coming alone, or looking to suggest a venue? Reach out anytime.
              </p>
            </div>

            <StaggerContainer className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
              {/* WhatsApp Community */}
              <StaggerItem className="p-4 rounded-[18px] bg-[#F7F1E3] border border-[#1B1D2A]/8 card-interactive space-y-2">
                <div className="flex items-center gap-2 text-[#226F53] font-bold text-sm">
                  <MessageCircle className="w-4 h-4" />
                  <span>WhatsApp Community</span>
                </div>
                <p className="text-xs text-[#4A4C5C] leading-relaxed">
                  Join our WhatsApp group for weekly RSVP updates, table chats, and spot drops.
                </p>
                <div className="pt-1">
                  <a
                    href="https://chat.whatsapp.com/socialshuffle-pune"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#226F53] link-wavy"
                  >
                    <span>Join {communityStats?.membersCount || '2,400+'} Pune Shufflers</span>
                  </a>
                </div>
              </StaggerItem>

              {/* Instagram */}
              <StaggerItem className="p-4 rounded-[18px] bg-[#F7F1E3] border border-[#1B1D2A]/8 card-interactive space-y-2">
                <div className="flex items-center gap-2 text-[#E85D1A] font-bold text-sm">
                  <Instagram className="w-4 h-4" />
                  <span>Instagram</span>
                </div>
                <p className="text-xs text-[#4A4C5C] leading-relaxed">
                  Meetup photos, weekend clips, and upcoming cafe locations.
                </p>
                <div className="pt-1">
                  <a
                    href="https://instagram.com/socialshufflepune"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#E85D1A] link-wavy"
                  >
                    <span>@socialshufflepune</span>
                  </a>
                </div>
              </StaggerItem>

              {/* Email */}
              <StaggerItem className="p-4 rounded-[18px] bg-[#F7F1E3] border border-[#1B1D2A]/8 card-interactive space-y-2">
                <div className="flex items-center gap-2 text-[#182A5C] font-bold text-sm">
                  <Mail className="w-4 h-4" />
                  <span>Email</span>
                </div>
                <p className="text-xs text-[#4A4C5C] leading-relaxed">
                  For venue partnerships, private game nights, and inquiries.
                </p>
                <div className="pt-1 text-xs font-bold text-[#182A5C]">
                  socialshuffle.pune@gmail.com
                </div>
              </StaggerItem>

              {/* Lead Hosts */}
              <StaggerItem className="p-4 rounded-[18px] bg-[#F7F1E3] border border-[#1B1D2A]/8 card-interactive space-y-2">
                <div className="flex items-center gap-2 text-[#945D06] font-bold text-sm">
                  <Users className="w-4 h-4" />
                  <span>Hosts</span>
                </div>
                <p className="text-xs text-[#1B1D2A]">
                  <strong>Parimal &amp; Diksha</strong> — Co-Founders &amp; Hosts
                </p>
                <div className="pt-1 text-xs text-[#4A4C5C] font-medium tabular-nums">
                  Phone: +91 92849 83072
                </div>
              </StaggerItem>
            </StaggerContainer>
          </div>

          {/* First Timer FAQ card */}
          <div className="p-5 sm:p-6 card-cream space-y-2 text-xs text-[#4A4C5C]">
            <h4 className="font-heading font-bold text-[#1B1D2A] text-sm">Coming to Social Shuffle for the first time?</h4>
            <p><strong className="text-[#1B1D2A]">Do I need to know board games?</strong> Not at all. Our hosts explain every game before you start.</p>
            <p><strong className="text-[#1B1D2A]">Can I come solo?</strong> Over {communityStats?.soloPercentage || '60%'} of attendees come solo, and we seat you at a table right away.</p>
          </div>
        </div>
      )}

      {/* 4. JOIN AS VOLUNTEER SUB-TAB */}
      {activeTab === 'volunteer' && (
        <div className="max-w-2xl mx-auto p-6 sm:p-7 card-cushion space-y-5">
          <div>
            <h3 className="text-xl font-heading font-extrabold text-[#1B1D2A]">Join as a Volunteer</h3>
            <p className="text-xs text-[#4A4C5C] mt-1 leading-relaxed">
              Help welcome newcomers, teach board games, and run Sunday tables.
            </p>
          </div>

          {existingApp ? (
            <div className="p-4 rounded-[18px] bg-[#F7F1E3] border border-[#1B1D2A]/10 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-[#1B1D2A]">Your Volunteer Application</span>
                <span className={`font-bold text-xs ${
                  existingApp.status === 'Accepted'
                    ? 'text-[#226F53]'
                    : existingApp.status === 'Under Review'
                    ? 'text-[#945D06]'
                    : 'text-[#4A4C5C]'
                }`}>
                  {existingApp.status}
                </span>
              </div>
              <p className="text-[#4A4C5C]">
                Submitted on {existingApp.submittedAt}. Our organizing team is reviewing your application and will reach out on WhatsApp.
              </p>
            </div>
          ) : volSuccess ? (
            <div className="p-4 rounded-2xl bg-[#E6F4EE] border border-[#226F53]/25 text-[#1B5E44] text-xs font-semibold flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-[#226F53]" />
              <span>Application received. We&apos;ll reach out soon.</span>
            </div>
          ) : (
            <form onSubmit={handleVolunteerSubmit} className="space-y-4 text-xs">
              <div className="pb-3.5 border-b border-[#1B1D2A]/10 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-[#6B6E80] text-[11px] font-medium block">Applicant</span>
                  <span className="font-heading font-bold text-[#1B1D2A] text-sm">{currentParticipant.name}</span>
                </div>
                <div className="text-right">
                  <span className="text-[#6B6E80] text-[11px] font-medium block">Contact</span>
                  <span className="text-[#4A4C5C] font-medium tabular-nums">{currentParticipant.phone} · {currentParticipant.area}</span>
                </div>
              </div>

              <div>
                <label className="block text-[#1B1D2A] font-semibold mb-1.5">
                  Why do you want to volunteer with Social Shuffle?
                </label>
                <textarea
                  rows={2}
                  required
                  value={volReason}
                  onChange={e => setVolReason(e.target.value)}
                  placeholder="Tell us what you enjoy about board games and hosting..."
                  className="w-full bg-[#FDFCF4] border border-[#1B1D2A]/16 rounded-xl p-3.5 text-[#1B1D2A] placeholder-[#8C8F9E] focus:outline-none focus:border-[#226F53]"
                />
              </div>

              <div>
                <label className="block text-[#1B1D2A] font-semibold mb-1.5">
                  Previous Event or Volunteering Experience
                </label>
                <input
                  type="text"
                  required
                  value={volExperience}
                  onChange={e => setVolExperience(e.target.value)}
                  placeholder="e.g. Hosted game nights, college fest organizer, hospitality..."
                  className="w-full bg-[#FDFCF4] border border-[#1B1D2A]/16 rounded-xl px-3.5 py-2.5 text-[#1B1D2A] placeholder-[#8C8F9E] focus:outline-none focus:border-[#226F53]"
                />
              </div>

              <div>
                <label className="block text-[#1B1D2A] font-semibold mb-1.5">
                  Key Skills &amp; Favorite Games to Teach
                </label>
                <input
                  type="text"
                  required
                  value={volSkills}
                  onChange={e => setVolSkills(e.target.value)}
                  placeholder="e.g. Can teach Catan, Avalon, Coup..."
                  className="w-full bg-[#FDFCF4] border border-[#1B1D2A]/16 rounded-xl px-3.5 py-2.5 text-[#1B1D2A] placeholder-[#8C8F9E] focus:outline-none focus:border-[#226F53]"
                />
              </div>

              <div>
                <label className="block text-[#1B1D2A] font-semibold mb-1.5">
                  Preferred Responsibilities
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {[
                    'Teaching Board Games',
                    'Welcoming & Check-in Desk',
                    'Tournament Referee',
                    'Photography & Socials',
                    'Logistics & Game Organization'
                  ].map(roleName => (
                    <motion.button
                      key={roleName}
                      type="button"
                      whileTap={{ scale: 0.96 }}
                      onClick={() => toggleResponsibility(roleName)}
                      className={`p-3 rounded-xl border text-left font-semibold transition-colors cursor-pointer ${
                        selectedResponsibilities.includes(roleName)
                          ? 'bg-[#E6F4EE] border-[#226F53]/45 text-[#1B5E44]'
                          : 'bg-[#FDFCF4] border-[#1B1D2A]/12 text-[#4A4C5C] hover:text-[#1B1D2A] hover:bg-[#F7F1E3]'
                      }`}
                    >
                      {roleName}
                    </motion.button>
                  ))}
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  className="btn-tactile-green w-full py-3 font-heading font-bold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <HeartHandshake className="w-4 h-4" />
                  <span>Submit Volunteer Application</span>
                </button>
              </div>
            </form>
          )}
        </div>
      )}
      </DirectionalTabPanel>
    </div>
  );
};
