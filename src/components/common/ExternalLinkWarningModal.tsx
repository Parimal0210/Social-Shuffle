import React from 'react';
import { ShieldAlert, ExternalLink, X, AlertTriangle, ChevronDown } from 'lucide-react';
import { isTrustedExternalUrl } from '../../utils/security';
import { useEscapeKey } from '../../hooks/useEscapeKey';

interface ExternalLinkWarningModalProps {
  url: string | null;
  isOpen: boolean;
  onClose: () => void;
  onProceed: () => void;
}

export const ExternalLinkWarningModal: React.FC<ExternalLinkWarningModalProps> = ({
  url,
  isOpen,
  onClose,
  onProceed
}) => {
  const [isModalCollapsed, setIsModalCollapsed] = React.useState(false);

  React.useEffect(() => {
    if (isOpen && url) setIsModalCollapsed(false);
  }, [isOpen, url]);

  useEscapeKey(Boolean(isOpen && url), onClose);

  if (!isOpen || !url) return null;

  const isTrusted = isTrustedExternalUrl(url);

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C1740]/60 backdrop-blur-sm p-4 modal-backdrop-enter cursor-pointer"
    >
      <div
        onClick={e => e.stopPropagation()}
        className="w-full max-w-md bg-[#FDFCF4] border border-[#1B1D2A]/14 rounded-[24px] shadow-2xl overflow-hidden p-6 space-y-4 modal-panel-enter cursor-default"
      >
        <div className="flex items-center justify-between pb-3 border-b border-[#1B1D2A]/10">
          <div className="flex items-center gap-2.5">
            {isTrusted ? (
              <ExternalLink className="w-5 h-5 text-[#226F53]" />
            ) : (
              <ShieldAlert className="w-5 h-5 text-[#E85D1A]" />
            )}
            <h3 className="font-heading font-bold text-[#1B1D2A] text-base">
              {isTrusted ? 'Navigating to External Link' : 'Anti-Phishing Safety Warning'}
            </h3>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setIsModalCollapsed(prev => !prev)}
              title={isModalCollapsed ? 'Expand modal' : 'Collapse modal'}
              className="p-1.5 text-[#4A4C5C] hover:text-[#1B1D2A] rounded-full hover:bg-[#F7F1E3] transition-colors"
            >
              <ChevronDown className={`w-4 h-4 transition-transform duration-150 ${isModalCollapsed ? '' : 'rotate-180'}`} />
            </button>
            <button
              onClick={onClose}
              className="p-1.5 text-[#4A4C5C] hover:text-[#1B1D2A] rounded-full hover:bg-[#F7F1E3] transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {!isModalCollapsed && (
          <>

        <div className="space-y-2 text-xs text-[#4A4C5C]">
          {!isTrusted && (
            <div className="flex items-start gap-2 p-3 rounded-2xl bg-[#FDE8E8] border border-[#D61E26]/20 text-[#9B1C1C]">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#D61E26]" />
              <span>
                <strong>Caution:</strong> You are about to leave Social Shuffle to visit an external website that is outside our verified partner network. Never enter your password or UPI pin on third-party pages.
              </span>
            </div>
          )}

          <p className="text-[#4A4C5C] font-medium">Destination link:</p>
          <div className="p-3 rounded-xl bg-[#F7F1E3] border border-[#1B1D2A]/10 font-mono text-[11px] text-[#182A5C] break-all select-all">
            {url}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-bold text-[#4A4C5C] hover:text-[#1B1D2A] rounded-full hover:bg-[#F7F1E3] transition-colors cursor-pointer"
          >
            Cancel & Stay Safe
          </button>
          <button
            type="button"
            onClick={onProceed}
            className={`px-5 py-2 text-xs font-heading font-bold flex items-center gap-1.5 cursor-pointer ${
              isTrusted ? 'btn-tactile-green' : 'btn-tactile-orange'
            }`}
          >
            <span>Proceed to External Site</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </button>
        </div>
          </>
        )}
      </div>
    </div>
  );
};
