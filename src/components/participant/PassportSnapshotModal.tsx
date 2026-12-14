import React, { useEffect, useState } from 'react';
import {
  X,
  Download,
  Share2,
  Copy,
  Check,
  Loader2,
  AlertCircle
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useEscapeKey } from '../../hooks/useEscapeKey';
import {
  PassportSnapshotData,
  buildPassportShareText,
  renderPassportSnapshot
} from '../../utils/passportSnapshotRenderer';
import { SPRING_POP, EASE_SETTLE } from '../common/MotionPrimitives';

interface PassportSnapshotModalProps {
  isOpen: boolean;
  onClose: () => void;
  snapshotInput: PassportSnapshotData;
}

export const PassportSnapshotModal: React.FC<PassportSnapshotModalProps> = ({
  isOpen,
  onClose,
  snapshotInput
}) => {
  useEscapeKey(isOpen, onClose);

  const [snapshot, setSnapshot] = useState<{ blob: Blob; dataUrl: string } | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [renderError, setRenderError] = useState('');
  const [actionFeedback, setActionFeedback] = useState<{
    type: 'success' | 'info' | 'error';
    message: string;
  } | null>(null);
  const [copiedImage, setCopiedImage] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setActionFeedback(null);
      setCopiedImage(false);
      return;
    }

    let cancelled = false;
    setIsGenerating(true);
    setRenderError('');

    renderPassportSnapshot(snapshotInput)
      .then(result => {
        if (!cancelled) {
          setSnapshot(result);
        }
      })
      .catch(err => {
        if (!cancelled) {
          setRenderError(err?.message || 'Unable to generate Gaming Passport snapshot.');
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsGenerating(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, snapshotInput]);

  const fileSlug = (snapshotInput.playerName || 'player')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'player';
  const fileName = `social-shuffle-passport-${fileSlug}.png`;

  const copySummaryTextFallback = async (messageOnSuccess: string) => {
    const summaryText = buildPassportShareText(snapshotInput);
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(summaryText);
        setActionFeedback({ type: 'success', message: messageOnSuccess });
        return;
      }
    } catch {
      // Fall through to execCommand fallback
    }

    try {
      const textarea = document.createElement('textarea');
      textarea.value = summaryText;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setActionFeedback({ type: 'success', message: messageOnSuccess });
    } catch {
      setActionFeedback({
        type: 'info',
        message: 'Use Download PNG above to save and share your passport image.'
      });
    }
  };

  const handleDownloadPng = () => {
    if (!snapshot) return;
    const url = URL.createObjectURL(snapshot.blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setActionFeedback({
      type: 'success',
      message: `Saved ${fileName} to your downloads.`
    });
  };

  const handleCopyImage = async () => {
    if (!snapshot) return;
    const ClipboardItemCtor = (window as any).ClipboardItem;
    if (navigator.clipboard?.write && ClipboardItemCtor) {
      try {
        await navigator.clipboard.write([
          new ClipboardItemCtor({ 'image/png': snapshot.blob })
        ]);
        setCopiedImage(true);
        setActionFeedback({
          type: 'success',
          message: 'Snapshot image copied to clipboard. Paste anywhere to share!'
        });
        setTimeout(() => setCopiedImage(false), 2500);
        return;
      } catch {
        // Browser/iframe blocked image clipboard; fall back cleanly to summary text
      }
    }

    await copySummaryTextFallback(
      'Image clipboard is restricted in this browser — passport stats summary copied instead! Use Download PNG for the image.'
    );
  };

  const handleShare = async () => {
    if (!snapshot) return;
    const shareText = buildPassportShareText(snapshotInput);
    const shareTitle = `${snapshotInput.playerName}'s Social Shuffle Gaming Passport`;
    const file = new File([snapshot.blob], fileName, { type: 'image/png' });

    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({
            title: shareTitle,
            text: shareText,
            files: [file]
          });
          setActionFeedback({ type: 'success', message: 'Passport snapshot shared!' });
          return;
        }
      } catch (err: any) {
        if (err?.name === 'AbortError') return;
      }

      try {
        await navigator.share({
          title: shareTitle,
          text: shareText
        });
        setActionFeedback({ type: 'success', message: 'Passport summary shared!' });
        return;
      } catch (err: any) {
        if (err?.name === 'AbortError') return;
      }
    }

    await copySummaryTextFallback(
      'Passport summary copied to clipboard! Use Download PNG to attach your snapshot card.'
    );
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="passport-snapshot-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16, ease: 'easeOut' }}
          onClick={onClose}
          className="fixed inset-0 z-50 bg-[#0C1740]/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 cursor-pointer"
        >
          <motion.div
            key="passport-snapshot-panel"
            initial={{ opacity: 0, scale: 0.94, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={SPRING_POP}
            onClick={e => e.stopPropagation()}
            className="bg-[#FDFCF4] border border-[#1B1D2A]/14 rounded-[26px] max-w-xl w-full flex flex-col max-h-[92vh] shadow-2xl overflow-hidden cursor-default"
          >
        {/* Modal Header */}
        <div className="px-6 py-4 bg-[#F7F1E3] border-b border-[#1B1D2A]/10 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-base sm:text-lg font-heading font-extrabold text-[#1B1D2A] truncate">
              Gaming Passport Snapshot
            </h3>
            <p className="text-xs text-[#4A4C5C] truncate">
              Save or share your summary card
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close passport snapshot modal"
            className="p-2 rounded-full bg-white hover:bg-[#EFE6D2] border border-[#1B1D2A]/12 text-[#4A4C5C] hover:text-[#1B1D2A] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Preview Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-4">
          {/* Rendered PNG Preview */}
          <div className="bg-[#F7F1E3] border border-[#1B1D2A]/10 rounded-[20px] p-3 flex items-center justify-center min-h-[320px]">
            {isGenerating && !snapshot ? (
              <div className="flex flex-col items-center justify-center gap-2.5 py-16 text-xs text-[#4A4C5C]">
                <Loader2 className="w-6 h-6 animate-spin text-[#E85D1A]" />
                <span>Generating snapshot...</span>
              </div>
            ) : renderError ? (
              <div className="flex flex-col items-center justify-center gap-2 py-12 px-4 text-center text-xs text-[#9B1C1C]">
                <AlertCircle className="w-6 h-6 text-[#D61E26]" />
                <p>{renderError}</p>
              </div>
            ) : snapshot ? (
              <motion.img
                key={snapshot.dataUrl.slice(0, 64)}
                initial={{ opacity: 0, scale: 0.96, y: 6 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                transition={{ duration: 0.26, ease: EASE_SETTLE }}
                src={snapshot.dataUrl}
                alt={`${snapshotInput.playerName} Social Shuffle Gaming Passport Snapshot`}
                className="w-full max-w-[420px] h-auto rounded-xl shadow-md select-none"
              />
            ) : null}
          </div>

          {actionFeedback && (
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2, ease: EASE_SETTLE }}
              className={`px-4 py-3 rounded-2xl border text-xs font-semibold flex items-center gap-2 ${
                actionFeedback.type === 'success'
                  ? 'bg-[#E6F4EE] border-[#226F53]/25 text-[#1B5E44]'
                  : actionFeedback.type === 'error'
                  ? 'bg-[#FDE8E8] border-[#D61E26]/25 text-[#9B1C1C]'
                  : 'bg-[#F7F1E3] border-[#1B1D2A]/12 text-[#1B1D2A]'
              }`}
            >
              <Check className="w-3.5 h-3.5 shrink-0" />
              <span>{actionFeedback.message}</span>
            </motion.div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 bg-[#F7F1E3] border-t border-[#1B1D2A]/10 flex flex-wrap sm:flex-nowrap items-center gap-2.5">
          <button
            id="btn-download-passport-png"
            type="button"
            disabled={!snapshot || isGenerating}
            onClick={handleDownloadPng}
            className="btn-tactile-orange flex-1 min-w-[130px] px-4 py-2.5 disabled:opacity-50 font-heading font-bold text-xs flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-4 h-4" />
            <span>Download PNG</span>
          </button>

          <button
            id="btn-copy-passport-image"
            type="button"
            disabled={!snapshot || isGenerating}
            onClick={handleCopyImage}
            className="btn-tactile-cream flex-1 min-w-[120px] px-4 py-2.5 disabled:opacity-50 font-heading font-bold text-xs flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
          >
            {copiedImage ? (
              <>
                <Check className="w-4 h-4 text-[#226F53]" />
                <span>Image Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4 text-[#182A5C]" />
                <span>Copy Image</span>
              </>
            )}
          </button>

          <button
            id="btn-share-passport-snapshot"
            type="button"
            disabled={!snapshot || isGenerating}
            onClick={handleShare}
            className="btn-tactile-green flex-1 min-w-[110px] px-4 py-2.5 disabled:opacity-50 font-heading font-bold text-xs flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Share2 className="w-4 h-4" />
            <span>Share</span>
          </button>
        </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
