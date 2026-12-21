import React, { useState, useEffect, useMemo } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { SharedPiece } from '../types';
import { getSharedPiece, getAuthorSharedPieces } from '../services/shareService';
import { ChevronLeftIcon, ChevronRightIcon } from './Icons';

interface EBookReaderProps {
  pieceId: string;
  onExit?: () => void;
  isAuthorLoggedIn?: boolean;
}

type ReaderTone = 'paper' | 'sepia' | 'night';
type ReaderSize = 'sm' | 'md' | 'lg';

const TONE_STYLES: Record<ReaderTone, { bg: string; text: string; hoverText: string; muted: string; border: string; bar: string; selection: string }> = {
  paper: {
    bg: 'bg-[#FAF9F7]',
    text: 'text-[#24211E]',
    hoverText: 'hover:text-[#24211E]',
    muted: 'text-[#736D65]',
    border: 'border-[#E7E4DE]',
    bar: 'bg-[#FAF9F7]/90',
    selection: 'selection:bg-amber-200/80 selection:text-stone-900',
  },
  sepia: {
    bg: 'bg-[#F4ECD8]',
    text: 'text-[#3B2F23]',
    hoverText: 'hover:text-[#3B2F23]',
    muted: 'text-[#7B6A58]',
    border: 'border-[#E2D6BD]',
    bar: 'bg-[#F4ECD8]/90',
    selection: 'selection:bg-amber-300/60 selection:text-[#2B2118]',
  },
  night: {
    bg: 'bg-[#171513]',
    text: 'text-[#DDD8D0]',
    hoverText: 'hover:text-[#DDD8D0]',
    muted: 'text-[#958E85]',
    border: 'border-[#2B2723]',
    bar: 'bg-[#171513]/90',
    selection: 'selection:bg-amber-500/45 selection:text-stone-50',
  },
};

const SIZE_CLASSES: Record<ReaderSize, string> = {
  sm: 'text-[1rem] sm:text-[1.06rem]',
  md: 'text-[1.1rem] sm:text-[1.18rem]',
  lg: 'text-[1.22rem] sm:text-[1.32rem]',
};

const EBookReader: React.FC<EBookReaderProps> = ({ pieceId, onExit }) => {
  const [currentId, setCurrentId] = useState<string>(pieceId);
  const [piece, setPiece] = useState<SharedPiece | null>(null);
  const [authorPieces, setAuthorPieces] = useState<SharedPiece[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);

  const [tone, setTone] = useState<ReaderTone>(() => {
    const saved = localStorage.getItem('atheria-reader-tone');
    if (saved === 'paper' || saved === 'sepia' || saved === 'night') return saved;
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'night' : 'paper';
  });

  const [size, setSize] = useState<ReaderSize>(() => {
    const saved = localStorage.getItem('atheria-reader-size');
    if (saved === 'sm' || saved === 'md' || saved === 'lg') return saved;
    return 'md';
  });

  useEffect(() => {
    localStorage.setItem('atheria-reader-tone', tone);
  }, [tone]);

  useEffect(() => {
    localStorage.setItem('atheria-reader-size', size);
  }, [size]);

  // Reading progress indicator
  useEffect(() => {
    const handleScroll = () => {
      const scrollTop = window.scrollY;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      if (docHeight <= 0) {
        setProgress(0);
        return;
      }
      setProgress(Math.min(100, Math.max(0, (scrollTop / docHeight) * 100)));
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [piece]);

  // Load piece data
  useEffect(() => {
    let isMounted = true;
    const fetchPiece = async () => {
      setLoading(true);
      setError(null);
      try {
        const data = await getSharedPiece(currentId);
        if (!isMounted) return;
        if (!data) {
          setError('This piece is not available.');
          setPiece(null);
        } else {
          setPiece(data);
          if (data.authorId) {
            getAuthorSharedPieces(data.authorId).then((pieces) => {
              if (isMounted && pieces.length > 0) setAuthorPieces(pieces);
            });
          }
        }
      } catch {
        if (!isMounted) return;
        setError('Unable to load this piece.');
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchPiece();
    return () => {
      isMounted = false;
    };
  }, [currentId]);

  const currentIndex = useMemo(() => {
    if (!authorPieces.length || !piece) return -1;
    return authorPieces.findIndex((p) => p.id === piece.id);
  }, [authorPieces, piece]);

  const prevPiece = currentIndex > 0 ? authorPieces[currentIndex - 1] : null;
  const nextPiece =
    currentIndex >= 0 && currentIndex < authorPieces.length - 1 ? authorPieces[currentIndex + 1] : null;

  const navigateToPiece = (newId: string) => {
    setCurrentId(newId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    const newUrl = `${window.location.origin}${window.location.pathname}?read=${encodeURIComponent(newId)}`;
    window.history.pushState(null, '', newUrl);
  };

  const t = TONE_STYLES[tone];

  return (
    <div className={`min-h-screen w-full ${t.bg} ${t.text} ${t.selection} font-serif transition-colors duration-200`}>
      {/* Reading progress hairline */}
      <div className="fixed top-0 inset-x-0 h-[2px] z-30 bg-transparent pointer-events-none">
        <div
          className="h-full bg-amber-600/70 transition-[width] duration-150"
          style={{ width: `${progress}%` }}
        />
      </div>

      {/* Subtle Sticky Reader Bar */}
      <header className={`sticky top-0 z-20 ${t.bar} backdrop-blur-md border-b ${t.border} transition-colors duration-200`}>
        <div className="max-w-3xl mx-auto h-12 px-4 sm:px-6 flex items-center justify-between gap-3 font-sans">
          {onExit ? (
            <button
              onClick={onExit}
              className={`inline-flex items-center gap-1 text-xs font-medium ${t.muted} ${t.hoverText} transition-colors`}
            >
              <ChevronLeftIcon className="w-4 h-4" />
              <span>Back</span>
            </button>
          ) : (
            <span className={`text-xs font-serif font-semibold ${t.muted}`}>Atheria</span>
          )}

          {/* Reader Display Controls */}
          <div className="flex items-center gap-3">
            {/* Paper tone selector */}
            <div className="flex items-center gap-1.5" role="group" aria-label="Reading theme">
              {([
                { id: 'paper', bg: '#FAF9F7', label: 'Paper' },
                { id: 'sepia', bg: '#F4ECD8', label: 'Sepia' },
                { id: 'night', bg: '#171513', label: 'Night' },
              ] as const).map((opt) => (
                <button
                  key={opt.id}
                  onClick={() => setTone(opt.id)}
                  title={opt.label}
                  aria-label={`${opt.label} tone`}
                  aria-pressed={tone === opt.id}
                  className={`w-5 h-5 rounded-full border transition-transform ${
                    tone === opt.id
                      ? 'scale-110 ring-2 ring-amber-600/60 border-amber-700/40'
                      : 'border-stone-400/50 opacity-80 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: opt.bg }}
                />
              ))}
            </div>

            <span className={`h-4 w-px border-l ${t.border}`} />

            {/* Font size selector */}
            <div className="flex items-center gap-0.5 text-xs font-medium" role="group" aria-label="Text size">
              {(['sm', 'md', 'lg'] as const).map((opt) => (
                <button
                  key={opt}
                  onClick={() => setSize(opt)}
                  aria-pressed={size === opt}
                  className={`px-1.5 py-0.5 rounded transition-colors uppercase ${
                    size === opt
                      ? 'bg-stone-500/20 font-semibold'
                      : `${t.muted} hover:opacity-100 opacity-70`
                  }`}
                >
                  {opt === 'sm' ? 'A-' : opt === 'md' ? 'A' : 'A+'}
                </button>
              ))}
            </div>
          </div>
        </div>
      </header>

      {/* Main Book Column */}
      <main className="max-w-[65ch] mx-auto px-6 sm:px-8 py-14 sm:py-20">
        {loading ? (
          <div className="py-24 text-center">
            <p className={`${t.muted} italic text-sm`}>Opening book...</p>
          </div>
        ) : error ? (
          <div className="py-24 text-center space-y-5">
            <p className={`${t.muted} italic text-sm`}>{error}</p>
            {onExit && (
              <button onClick={onExit} className="text-xs font-sans underline underline-offset-4">
                Return to Atheria
              </button>
            )}
          </div>
        ) : piece ? (
          <article>
            <header className="text-center mb-12">
              <h1 className="font-serif text-3xl sm:text-4xl font-bold tracking-tight leading-snug mb-3">
                {piece.title || 'Untitled'}
              </h1>
              {piece.authorName && (
                <p className={`font-serif italic text-sm ${t.muted}`}>by {piece.authorName}</p>
              )}
              <div className={`mt-6 ${t.muted} text-xs select-none opacity-60`}>❖</div>
            </header>

            <div className={`font-serif ${SIZE_CLASSES[size]} leading-[1.9]`}>
              <ReactMarkdown
                remarkPlugins={[remarkGfm]}
                components={{
                  h1: ({ node, ...props }) => <h2 className="text-2xl font-serif font-bold mt-12 mb-5 leading-tight" {...props} />,
                  h2: ({ node, ...props }) => <h3 className="text-xl font-serif font-semibold mt-10 mb-4 leading-snug" {...props} />,
                  h3: ({ node, ...props }) => <h4 className="text-lg font-serif font-semibold mt-8 mb-3" {...props} />,
                  p: ({ node, ...props }) => <p className="mb-6 leading-[1.9]" {...props} />,
                  a: ({ node, ...props }) => <a className="underline underline-offset-2 opacity-90 hover:opacity-70" target="_blank" rel="noopener noreferrer" {...props} />,
                  blockquote: ({ node, ...props }) => (
                    <blockquote className={`border-l-2 ${t.border} pl-5 my-8 italic opacity-85`} {...props} />
                  ),
                  ul: ({ node, ...props }) => <ul className="list-disc pl-6 mb-6 space-y-2" {...props} />,
                  ol: ({ node, ...props }) => <ol className="list-decimal pl-6 mb-6 space-y-2" {...props} />,
                  hr: () => <div className={`my-10 text-center ${t.muted} text-xs select-none opacity-60`}>* * *</div>,
                  code: ({ node, className, children, ...props }: any) =>
                    className ? (
                      <code className={`${className} font-mono text-sm`} {...props}>{children}</code>
                    ) : (
                      <code className="px-1.5 py-0.5 rounded bg-stone-500/15 font-mono text-[0.88em]" {...props}>{children}</code>
                    ),
                  pre: ({ node, ...props }) => (
                    <pre className={`p-4 rounded-xl bg-stone-500/10 border ${t.border} overflow-x-auto my-6 text-sm leading-relaxed`} {...props} />
                  ),
                  table: ({ node, ...props }) => (
                    <div className="overflow-x-auto my-6">
                      <table className="w-full border-collapse text-sm" {...props} />
                    </div>
                  ),
                  th: ({ node, ...props }) => <th className={`border ${t.border} bg-stone-500/10 px-3 py-2 text-left font-semibold`} {...props} />,
                  td: ({ node, ...props }) => <td className={`border ${t.border} px-3 py-2`} {...props} />,
                }}
              >
                {piece.content || ''}
              </ReactMarkdown>
            </div>

            <div className={`my-14 text-center ${t.muted} text-sm select-none opacity-60`}>❧</div>

            {(prevPiece || nextPiece) && (
              <nav className={`flex items-center justify-between gap-4 pt-8 border-t ${t.border} font-serif text-sm`}>
                {prevPiece ? (
                  <button
                    onClick={() => navigateToPiece(prevPiece.id)}
                    className={`${t.muted} ${t.hoverText} transition-colors inline-flex items-center gap-1.5 py-2 text-left`}
                  >
                    <ChevronLeftIcon className="w-4 h-4 flex-shrink-0" />
                    <span className="italic line-clamp-1">{prevPiece.title || 'Previous'}</span>
                  </button>
                ) : (
                  <div />
                )}
                {nextPiece ? (
                  <button
                    onClick={() => navigateToPiece(nextPiece.id)}
                    className={`${t.muted} ${t.hoverText} transition-colors inline-flex items-center gap-1.5 py-2 text-right ml-auto`}
                  >
                    <span className="italic line-clamp-1">{nextPiece.title || 'Next'}</span>
                    <ChevronRightIcon className="w-4 h-4 flex-shrink-0" />
                  </button>
                ) : (
                  <div />
                )}
              </nav>
            )}
          </article>
        ) : null}
      </main>
    </div>
  );
};

export default EBookReader;
