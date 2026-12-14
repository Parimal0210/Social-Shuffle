import React from 'react';
import {
  X,
  UserPlus,
  LogIn,
  CheckCircle2,
  Calendar,
  MapPin,
  ChevronDown
} from 'lucide-react';
import { ShuffleEvent } from '../../types';
import { useApp } from '../../context/AppContext';
import { SocialShuffleIcon } from '../SocialShuffleLogo';

interface GuestRegistrationPromptModalProps {
  isOpen: boolean;
  onClose: () => void;
  event?: ShuffleEvent | null;
  featureName?: string; // e.g. "Event Seat Booking", "Participant Profile", "Game Tracker"
}

export const GuestRegistrationPromptModal: React.FC<GuestRegistrationPromptModalProps> = ({
  isOpen,
  onClose,
  event,
  featureName = 'Event Seat Booking'
}) => {
  const { openAuthModal, communityStats } = useApp();
  const [isModalCollapsed, setIsModalCollapsed] = React.useState(false);

  React.useEffect(() => {
    if (isOpen) setIsModalCollapsed(false);
  }, [isOpen]);

  // Collapse on Escape
  React.useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleRegister = () => {
    onClose();
    openAuthModal('register', event?.id);
  };

  const handleLogin = () => {
    onClose();
    openAuthModal('login', event?.id);
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-[#0C1740]/60 backdrop-blur-sm flex items-center justify-center p-4 modal-backdrop-enter cursor-pointer"
    >
      <div
        onClick={e => e.stopPropagation()}
        className="bg-[#FDFCF4] border border-[#1B1D2A]/14 rounded-[24px] max-w-lg w-full p-6 shadow-2xl relative space-y-5 modal-panel-enter cursor-default"
      >
        {/* Collapse & Close Buttons */}
        <div className="absolute top-4 right-4 flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setIsModalCollapsed(prev => !prev)}
            title={isModalCollapsed ? 'Expand modal' : 'Collapse modal'}
            className="text-[#4A4C5C] hover:text-[#1B1D2A] p-2 rounded-full hover:bg-[#F7F1E3] transition-colors cursor-pointer"
          >
            <ChevronDown className={`w-4 h-4 transition-transform duration-150 ${isModalCollapsed ? '' : 'rotate-180'}`} />
          </button>
          <button
            onClick={onClose}
            className="text-[#4A4C5C] hover:text-[#1B1D2A] p-2 rounded-full hover:bg-[#F7F1E3] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Top Header */}
        <div className="flex items-center gap-3 pr-16">
          <SocialShuffleIcon size={34} />
          <div>
            <h3 className="text-lg sm:text-xl font-heading font-bold text-[#1B1D2A] tracking-tight">
              Registration Required
            </h3>
            <p className="text-xs text-[#4A4C5C]">
              Create a free account to continue
            </p>
          </div>
        </div>

        {!isModalCollapsed && (
          <>

        {/* Event Card preview if triggered by event booking */}
        {event ? (
          <div className="p-4 rounded-2xl bg-[#F7F1E3] border border-[#1B1D2A]/10 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#E85D1A] tabular-nums">
                Event #{event.number}
              </span>
              <span className="text-[11px] font-semibold text-[#4A4C5C]">
                {event.category}
              </span>
            </div>
            <div className="text-sm font-heading font-bold text-[#1B1D2A]">
              {event.title}
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#4A4C5C]">
              <span className="flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[#E85D1A]" />
                {event.time}
              </span>
              <span className="flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#226F53]" />
                {event.venue} ({event.area})
              </span>
            </div>
          </div>
        ) : null}

        <div className="space-y-3 text-xs sm:text-sm text-[#4A4C5C] leading-relaxed">
          <p>
            To {event ? 'reserve your seat and get your QR check-in pass' : `access ${featureName}`}, please create a Social Shuffle account first.
          </p>

          <div className="p-4 rounded-2xl bg-white border border-[#1B1D2A]/10 space-y-2 text-xs text-[#1B1D2A]">
            <div className="font-heading font-bold text-[#226F53]">
              Included with your account:
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#226F53] shrink-0" />
                <span>QR check-in pass on your phone</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#226F53] shrink-0" />
                <span>Gaming Passport to log the board games you play</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#226F53] shrink-0" />
                <span>Upcoming meetup updates and booking confirmations</span>
              </div>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="space-y-2.5 pt-1">
          <button
            id="btn-prompt-register"
            onClick={handleRegister}
            className="btn-tactile-orange w-full py-3 px-5 font-heading font-bold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            <span>Join Community</span>
          </button>

          <div className="flex items-center justify-between gap-3">
            <button
              id="btn-prompt-login"
              onClick={handleLogin}
              className="btn-tactile-cream flex-1 py-2.5 px-4 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5 text-[#E85D1A]" />
              <span>Already a member? Sign In</span>
            </button>

            <button
              onClick={onClose}
              className="py-2.5 px-4 rounded-full text-xs font-semibold text-[#4A4C5C] hover:text-[#1B1D2A] hover:bg-[#F7F1E3] transition-colors cursor-pointer"
            >
              Keep Browsing
            </button>
          </div>
        </div>
          </>
        )}
      </div>
    </div>
  );
};
