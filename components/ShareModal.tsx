import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Note } from '../types';
import { User } from 'firebase/auth';
import { sharePiece, unsharePiece, getShareUrl } from '../services/shareService';
import { ShareIcon, CheckIcon, CopyIcon, BookOpenIcon, XIcon } from './Icons';

interface ShareModalProps {
  note: Note;
  user: User;
  isOpen: boolean;
  onClose: () => void;
  onUpdateNote: (updates: Partial<Note>) => void;
  onOpenPreview: (noteId: string) => void;
}

const ShareModal: React.FC<ShareModalProps> = ({
  note,
  user,
  isOpen,
  onClose,
  onUpdateNote,
  onOpenPreview,
}) => {
  const [isShared, setIsShared] = useState<boolean>(!!note.isShared);
  const [isProcessing, setIsProcessing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setIsShared(!!note.isShared);
  }, [note.isShared]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const shareUrl = getShareUrl(note.id);
  const words = (note.content || '').trim().split(/\s+/).filter(Boolean).length;
  const readTimeMins = Math.max(1, Math.ceil(words / 200));

  const handleToggleShare = async () => {
    setError(null);
    setIsProcessing(true);
    try {
      if (isShared) {
        await unsharePiece(note.id);
        setIsShared(false);
        onUpdateNote({ isShared: false });
      } else {
        await sharePiece(note, user);
        setIsShared(true);
        onUpdateNote({ isShared: true, sharedAt: Date.now() });
      }
    } catch (err) {
      console.error('Error toggling share:', err);
      setError('Could not update sharing settings. Please try again.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleCopy = async () => {
    setError(null);
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(shareUrl);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = shareUrl;
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setError('Failed to copy link. Please copy it manually from the box above.');
    }
  };

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: note.title || 'Literary Piece on Atheria',
          text: `Read "${note.title || 'Untitled'}" by ${user.displayName || 'Author'} on Atheria`,
          url: shareUrl,
        });
      } catch {
        // User cancelled share
      }
    } else {
      handleCopy();
    }
  };

  return (
    <AnimatePresence>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="share-modal-title"
      >
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 bg-stone-950/50 backdrop-blur-sm"
        />

        <motion.div
          initial={{ opacity: 0, scale: 0.97, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.97, y: 10 }}
          transition={{ duration: 0.18, ease: 'easeOut' }}
          className="relative w-full max-w-md paper-card p-6 text-stone-900 dark:text-stone-100 z-10 shadow-xl"
        >
          {/* Header */}
          <div className="flex items-start justify-between gap-3 pb-4 border-b border-stone-200/70 dark:border-stone-800/70 mb-5">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-stone-100 dark:bg-stone-800 flex items-center justify-center text-stone-700 dark:text-stone-200">
                <ShareIcon className="w-4 h-4" />
              </div>
              <div>
                <h3 id="share-modal-title" className="font-serif font-bold text-base leading-snug">
                  Share Entry
                </h3>
                <p className="text-xs text-stone-500 dark:text-stone-400">Read-only E-Book link</p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
              aria-label="Close modal"
            >
              <XIcon className="w-4 h-4" />
            </button>
          </div>

          {/* Entry Preview */}
          <div className="p-3.5 rounded-xl bg-stone-100/70 dark:bg-stone-900/70 border border-stone-200/60 dark:border-stone-800/60 mb-4">
            <div className="flex items-center justify-between text-[11px] text-stone-500 dark:text-stone-400 font-mono mb-1">
              <span className="uppercase tracking-wider">
                {note.type === 'novel' ? note.novelCategory || 'Chapter' : 'Journal'}
              </span>
              <span>{words} words · ~{readTimeMins} min read</span>
            </div>
            <h4 className="font-serif font-semibold text-sm text-stone-800 dark:text-stone-100 truncate">
              {note.title || 'Untitled'}
            </h4>
          </div>

          {/* Public Toggle */}
          <div className="flex items-center justify-between gap-4 py-3 mb-4">
            <div>
              <p className="text-sm font-medium text-stone-900 dark:text-stone-100">Public link</p>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                {isShared ? 'Anyone with the link can read' : 'Private — only visible to you'}
              </p>
            </div>
            <button
              role="switch"
              aria-checked={isShared}
              onClick={handleToggleShare}
              disabled={isProcessing}
              className={`relative inline-flex h-6 w-11 flex-shrink-0 items-center rounded-full transition-colors disabled:opacity-60 ${
                isShared ? 'bg-emerald-600 dark:bg-emerald-500' : 'bg-stone-300 dark:bg-stone-700'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${
                  isShared ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          {error && (
            <div
              role="alert"
              className="mb-4 px-3 py-2 rounded-lg text-xs text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 border border-rose-200/80 dark:border-rose-800/50"
            >
              {error}
            </div>
          )}

          {/* Share Link Controls */}
          {isShared ? (
            <div className="space-y-3">
              <div className="flex items-center gap-1.5 paper-input p-1 pl-3">
                <input
                  type="text"
                  readOnly
                  value={shareUrl}
                  aria-label="Share URL"
                  className="flex-1 bg-transparent border-none outline-none text-xs text-stone-600 dark:text-stone-300 font-mono truncate select-all focus:ring-0"
                />
                <button
                  onClick={handleCopy}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors flex-shrink-0 ${
                    copied
                      ? 'bg-emerald-600 text-white'
                      : 'btn-primary'
                  }`}
                >
                  {copied ? (
                    <>
                      <CheckIcon className="w-3.5 h-3.5" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <CopyIcon className="w-3.5 h-3.5" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  onClick={handleNativeShare}
                  className="btn-secondary py-2 px-3 text-xs flex items-center justify-center gap-1.5"
                >
                  <ShareIcon className="w-3.5 h-3.5" />
                  <span>Send Link</span>
                </button>
                <button
                  onClick={() => {
                    onClose();
                    onOpenPreview(note.id);
                  }}
                  className="btn-primary py-2 px-3 text-xs flex items-center justify-center gap-1.5"
                >
                  <BookOpenIcon className="w-3.5 h-3.5" />
                  <span>Open E-Book</span>
                </button>
              </div>

              <p className="text-[11px] text-center text-stone-400 dark:text-stone-500 pt-1">
                Readers open a clean, sign-in-free E-Book view.
              </p>
            </div>
          ) : (
            <p className="text-xs text-center text-stone-400 dark:text-stone-500 pt-1">
              Enable the public link to share this entry as a formatted E-Book.
            </p>
          )}
        </motion.div>
      </div>
    </AnimatePresence>
  );
};

export default ShareModal;
