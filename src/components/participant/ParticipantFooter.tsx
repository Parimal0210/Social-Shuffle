import React, { useState } from 'react';
import {
  Instagram,
  Mail,
  Phone,
  X,
  ChevronDown
} from 'lucide-react';
import { SocialShuffleLogo } from '../SocialShuffleLogo';
import { ParticipantTab } from './ParticipantNav';
import { useEscapeKey } from '../../hooks/useEscapeKey';

interface ParticipantFooterProps {
  onNavigateTab?: (tab: ParticipantTab) => void;
}

export const ParticipantFooter: React.FC<ParticipantFooterProps> = ({ onNavigateTab }) => {
  const [showPrivacyModal, setShowPrivacyModal] = useState(false);
  const [showTermsModal, setShowTermsModal] = useState(false);
  const [isPrivacyCollapsed, setIsPrivacyCollapsed] = useState(false);
  const [isTermsCollapsed, setIsTermsCollapsed] = useState(false);

  React.useEffect(() => {
    if (showPrivacyModal) setIsPrivacyCollapsed(false);
  }, [showPrivacyModal]);

  React.useEffect(() => {
    if (showTermsModal) setIsTermsCollapsed(false);
  }, [showTermsModal]);

  useEscapeKey(showPrivacyModal, () => setShowPrivacyModal(false));
  useEscapeKey(showTermsModal, () => setShowTermsModal(false));

  const handleTabClick = (tab: ParticipantTab) => {
    if (onNavigateTab) {
      onNavigateTab(tab);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <>
      <footer className="w-full bg-[#182A5C] text-[#DCE3F2] mt-16 border-t-4 border-[#F8D987]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-5 pb-7 border-b border-white/15">
            <div>
              <h3 className="text-lg font-extrabold text-[#FDFCF4] tracking-tight font-heading">
                Connect with Social Shuffle Pune
              </h3>
              <p className="text-xs sm:text-sm text-[#CBD5E1] mt-1">
                Weekly RSVP updates and meetup photos on WhatsApp and Instagram.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <a
                href="https://chat.whatsapp.com/socialshuffle-pune"
                target="_blank"
                rel="noopener noreferrer"
                className="btn-tactile-green inline-flex items-center gap-2 px-5 py-2.5 font-heading font-bold text-xs whitespace-nowrap"
              >
                <span>Join WhatsApp Group</span>
              </a>

              <a
                href="https://instagram.com/socialshufflepune"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white/10 hover:bg-white/18 border border-white/20 text-[#FDFCF4] font-heading font-bold text-xs transition-colors whitespace-nowrap"
              >
                <Instagram className="w-3.5 h-3.5 text-[#F8D987] shrink-0" />
                <span>@socialshufflepune</span>
              </a>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-7 text-xs">
            <div className="space-y-2.5">
              <SocialShuffleLogo size="sm" showWordmark={true} showTagline={false} variant="dark" />
              <p className="text-[#CBD5E1] leading-relaxed">
                Sunday board game meetups across Koregaon Park, Baner, Viman Nagar, and FC Road.
              </p>
            </div>

            <div className="space-y-2.5">
              <h4 className="text-xs font-bold text-[#F8D987] font-heading">
                Explore
              </h4>
              <ul className="space-y-1.5">
                <li>
                  <button
                    onClick={() => handleTabClick('events')}
                    className="text-[#DCE3F2] hover:text-white transition-colors cursor-pointer"
                  >
                    Upcoming Meetups
                  </button>
                </li>
                <li>
                  <button
                    onClick={() => handleTabClick('profile')}
                    className="text-[#DCE3F2] hover:text-white transition-colors cursor-pointer"
                  >
                    Gaming Passport
                  </button>
                </li>
                <li>
                  <button
                    onClick={() => handleTabClick('community')}
                    className="text-[#DCE3F2] hover:text-white transition-colors cursor-pointer"
                  >
                    Community &amp; Volunteering
                  </button>
                </li>
              </ul>
            </div>

            <div className="space-y-2.5">
              <h4 className="text-xs font-bold text-[#F8D987] font-heading">
                Host Desk
              </h4>
              <ul className="space-y-1.5">
                <li className="flex items-center gap-2">
                  <Mail className="w-3.5 h-3.5 text-[#F8D987] shrink-0" />
                  <a
                    href="mailto:socialshuffle.pune@gmail.com"
                    className="hover:text-white transition-colors"
                  >
                    socialshuffle.pune@gmail.com
                  </a>
                </li>
                <li className="flex items-center gap-2 tabular-nums">
                  <Phone className="w-3.5 h-3.5 text-[#F8D987] shrink-0" />
                  <span>+91 92849 83072 (Parimal &amp; Diksha)</span>
                </li>
              </ul>
            </div>
          </div>

          <div className="pt-5 border-t border-white/15 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#CBD5E1]">
            <span>© {new Date().getFullYear()} Social Shuffle Pune</span>

            <div className="flex items-center gap-4 font-semibold">
              <button
                id="footer-privacy-policy-btn"
                onClick={() => setShowPrivacyModal(true)}
                className="hover:text-[#F8D987] transition-colors cursor-pointer"
              >
                Privacy Policy
              </button>
              <span className="text-white/30">·</span>
              <button
                id="footer-terms-btn"
                onClick={() => setShowTermsModal(true)}
                className="hover:text-[#F8D987] transition-colors cursor-pointer"
              >
                Community Guidelines
              </button>
            </div>
          </div>
        </div>
      </footer>

      {/* Privacy Policy Modal */}
      {showPrivacyModal && (
        <div
          onClick={() => setShowPrivacyModal(false)}
          className="modal-backdrop-enter fixed inset-0 z-50 flex items-center justify-center bg-[#0C1740]/60 backdrop-blur-sm p-4 cursor-pointer"
        >
          <div
            onClick={e => e.stopPropagation()}
            className="modal-panel-enter w-full max-w-2xl bg-[#FDFCF4] border border-[#1B1D2A]/14 rounded-[24px] shadow-2xl overflow-hidden p-6 sm:p-7 space-y-5 max-h-[85vh] flex flex-col cursor-default"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#1B1D2A]/10 shrink-0">
              <div>
                <h3 className="font-bold text-[#1B1D2A] text-base font-heading">Privacy Policy</h3>
                <p className="text-xs text-[#4A4C5C]">Social Shuffle Pune · Effective 2026</p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setIsPrivacyCollapsed(prev => !prev)}
                  title={isPrivacyCollapsed ? 'Expand modal' : 'Collapse modal'}
                  className="p-1.5 text-[#4A4C5C] hover:text-[#1B1D2A] rounded-full hover:bg-[#F7F1E3] transition-colors"
                >
                  <ChevronDown className={`w-4 h-4 transition-transform duration-150 ${isPrivacyCollapsed ? '' : 'rotate-180'}`} />
                </button>
                <button
                  onClick={() => setShowPrivacyModal(false)}
                  className="p-1.5 text-[#4A4C5C] hover:text-[#1B1D2A] rounded-full hover:bg-[#F7F1E3] transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {!isPrivacyCollapsed && (
              <>
                <div className="overflow-y-auto space-y-4 text-xs text-[#4A4C5C] pr-1 leading-relaxed">
                  <section className="space-y-1.5">
                    <h4 className="font-bold text-[#1B1D2A] text-sm font-heading">1. Commitment to Privacy</h4>
                    <p>
                      Social Shuffle Pune does not sell, rent, or trade your personal contact details with third parties or advertisers.
                    </p>
                  </section>

                  <section className="space-y-1.5">
                    <h4 className="font-bold text-[#1B1D2A] text-sm font-heading">2. Information We Collect</h4>
                    <ul className="list-disc pl-5 space-y-1">
                      <li><strong className="text-[#1B1D2A]">Account Details:</strong> Name, email address, locality, and phone number.</li>
                      <li><strong className="text-[#1B1D2A]">Bookings:</strong> Event date, venue, seat count, and payment status.</li>
                      <li><strong className="text-[#1B1D2A]">Game Logs:</strong> Games logged at meetups or in your passport, plus optional feedback.</li>
                    </ul>
                  </section>

                  <section className="space-y-1.5">
                    <h4 className="font-bold text-[#1B1D2A] text-sm font-heading">3. How Your Information Is Used</h4>
                    <ul className="list-disc pl-5 space-y-1">
                      <li>Generating your entry pass QR code for venue check-in.</li>
                      <li>Sending booking confirmations, directions, and event updates.</li>
                      <li>Contacting you in case of schedule or venue changes.</li>
                    </ul>
                  </section>

                  <section className="space-y-1.5">
                    <h4 className="font-bold text-[#1B1D2A] text-sm font-heading">4. Payments</h4>
                    <p>
                      Ticket payments are processed via Razorpay. Social Shuffle does not store card numbers, CVVs, or UPI PINs.
                    </p>
                  </section>

                  <section className="space-y-1.5">
                    <h4 className="font-bold text-[#1B1D2A] text-sm font-heading">5. Safety Reports</h4>
                    <p>
                      Safety reports submitted through the Community tab are reviewed confidentially by the hosts.
                    </p>
                  </section>

                  <section className="space-y-1.5">
                    <h4 className="font-bold text-[#1B1D2A] text-sm font-heading">6. Data Requests</h4>
                    <p>
                      Email <a href="mailto:socialshuffle.pune@gmail.com" className="text-[#226F53] font-bold underline">socialshuffle.pune@gmail.com</a> anytime to inspect, update, or delete your profile.
                    </p>
                  </section>
                </div>

                <div className="pt-3 border-t border-[#1B1D2A]/10 flex justify-end shrink-0">
                  <button
                    onClick={() => setShowPrivacyModal(false)}
                    className="btn-tactile-navy px-6 py-2 font-bold text-xs cursor-pointer"
                  >
                    Close
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Community Terms & Guidelines Modal */}
      {showTermsModal && (
        <div
          onClick={() => setShowTermsModal(false)}
          className="modal-backdrop-enter fixed inset-0 z-50 flex items-center justify-center bg-[#0C1740]/60 backdrop-blur-sm p-4 cursor-pointer"
        >
          <div
            onClick={e => e.stopPropagation()}
            className="modal-panel-enter w-full max-w-xl bg-[#FDFCF4] border border-[#1B1D2A]/14 rounded-[24px] shadow-2xl overflow-hidden p-6 sm:p-7 space-y-4 max-h-[85vh] flex flex-col cursor-default"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#1B1D2A]/10 shrink-0">
              <div>
                <h3 className="font-bold text-[#1B1D2A] text-base font-heading">Community Guidelines</h3>
                <p className="text-xs text-[#4A4C5C]">Social Shuffle Pune Code of Conduct</p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setIsTermsCollapsed(prev => !prev)}
                  title={isTermsCollapsed ? 'Expand modal' : 'Collapse modal'}
                  className="p-1.5 text-[#4A4C5C] hover:text-[#1B1D2A] rounded-full hover:bg-[#F7F1E3] transition-colors"
                >
                  <ChevronDown className={`w-4 h-4 transition-transform duration-150 ${isTermsCollapsed ? '' : 'rotate-180'}`} />
                </button>
                <button
                  onClick={() => setShowTermsModal(false)}
                  className="p-1.5 text-[#4A4C5C] hover:text-[#1B1D2A] rounded-full hover:bg-[#F7F1E3] transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {!isTermsCollapsed && (
              <>
                <div className="overflow-y-auto space-y-3 text-xs text-[#4A4C5C] pr-1 leading-relaxed">
                  <p>
                    Social Shuffle is a welcoming meetup for adults in Pune to play board games and meet people.
                  </p>
                  <ul className="list-disc pl-5 space-y-1.5">
                    <li><strong className="text-[#1B1D2A]">Respect Everyone:</strong> Treat attendees, cafe staff, and hosts respectfully. Harassment or unwanted advances result in immediate removal.</li>
                    <li><strong className="text-[#1B1D2A]">Good Sportsmanship:</strong> Welcome new players, teach patiently, and let people make their own turns.</li>
                    <li><strong className="text-[#1B1D2A]">Take Care of Games:</strong> Keep drinks off game boards and handle cards with clean hands.</li>
                    <li><strong className="text-[#1B1D2A]">Arrive On Time:</strong> Try to arrive near the start of your slot so tables can start together.</li>
                  </ul>
                </div>

                <div className="pt-3 border-t border-[#1B1D2A]/10 flex justify-end shrink-0">
                  <button
                    onClick={() => setShowTermsModal(false)}
                    className="btn-tactile-orange px-6 py-2 font-bold text-xs cursor-pointer"
                  >
                    Got It
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
};

