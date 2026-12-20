import React, { useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Note } from '../types';
import { SparklesIcon, PenIcon, CloudIcon, EyeIcon, ShareIcon, BookOpenIcon } from './Icons';
import { motion, AnimatePresence } from 'framer-motion';

const SEMANTIC_HTML_RE = /<(h[1-6]|strong|b|em|i|del|s|strike|code|pre|blockquote|ul|ol|li|a\s|hr|table)\b/i;
const RAW_MARKDOWN_RE = /^(#{1,6}\s|```|>\s|[-*+]\s|\d+\.\s)|(\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\))/m;

function htmlToMarkdown(html: string): string {
  const doc = new DOMParser().parseFromString(html, 'text/html');

  const nodeToMd = (node: Node): string => {
    if (node.nodeType === Node.TEXT_NODE) return node.textContent || '';
    if (node.nodeType !== Node.ELEMENT_NODE) return '';

    const el = node as HTMLElement;
    const tag = el.tagName.toLowerCase();
    const inner = () => Array.from(el.childNodes).map(nodeToMd).join('');

    if (tag === 'script' || tag === 'style') return '';
    if (tag === 'br') return '\n';
    if (tag === 'hr') return '\n\n---\n\n';
    if (/^h[1-6]$/.test(tag)) {
      const content = inner().trim();
      return content ? `\n\n${'#'.repeat(Number(tag[1]))} ${content}\n\n` : '';
    }
    if (tag === 'strong' || tag === 'b') {
      const content = inner().trim();
      return content ? `**${content}**` : '';
    }
    if (tag === 'em' || tag === 'i') {
      const content = inner().trim();
      return content ? `*${content}*` : '';
    }
    if (tag === 'del' || tag === 's' || tag === 'strike') {
      const content = inner().trim();
      return content ? `~~${content}~~` : '';
    }
    if (tag === 'pre') {
      const codeEl = el.querySelector('code');
      const lang = codeEl?.className.match(/language-([\w-]+)/)?.[1] || '';
      const text = (codeEl?.textContent ?? el.textContent ?? '').replace(/\n$/, '');
      return `\n\n\`\`\`${lang}\n${text}\n\`\`\`\n\n`;
    }
    if (tag === 'code') {
      return `\`${el.textContent || ''}\``;
    }
    if (tag === 'a') {
      const href = el.getAttribute('href');
      const label = inner().trim();
      return href ? `[${label || href}](${href})` : label;
    }
    if (tag === 'blockquote') {
      const content = inner().trim();
      return content ? `\n\n${content.split('\n').map((l) => `> ${l}`).join('\n')}\n\n` : '';
    }
    if (tag === 'ul' || tag === 'ol') {
      const items = Array.from(el.children)
        .filter((c) => c.tagName.toLowerCase() === 'li')
        .map((li, i) => {
          const prefix = tag === 'ol' ? `${i + 1}. ` : '- ';
          const text = nodeToMd(li).trim().replace(/\n/g, '\n  ');
          return `${prefix}${text}`;
        });
      return items.length ? `\n\n${items.join('\n')}\n\n` : '';
    }
    if (tag === 'table') {
      const rows = Array.from(el.querySelectorAll('tr')).map((tr) =>
        Array.from(tr.children).map((cell) => nodeToMd(cell).replace(/\s+/g, ' ').trim())
      );
      if (!rows.length) return '';
      const line = (r: string[]) => `| ${r.join(' | ')} |`;
      const sep = `| ${rows[0].map(() => '---').join(' | ')} |`;
      return `\n\n${[line(rows[0]), sep, ...rows.slice(1).map(line)].join('\n')}\n\n`;
    }
    if (tag === 'p' || tag === 'div') {
      const content = inner().trim();
      return content ? `\n\n${content}\n\n` : '';
    }
    return inner();
  };

  return nodeToMd(doc.body)
    .replace(/\u00a0/g, ' ')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

const markdownComponents = {
  h1: ({ node, ...props }: any) => <h1 className="text-3xl font-serif font-bold text-stone-900 dark:text-stone-50 mt-8 mb-4 leading-tight" {...props} />,
  h2: ({ node, ...props }: any) => <h2 className="text-2xl font-serif font-bold text-stone-900 dark:text-stone-100 mt-7 mb-3 leading-snug" {...props} />,
  h3: ({ node, ...props }: any) => <h3 className="text-xl font-serif font-semibold text-stone-800 dark:text-stone-100 mt-6 mb-2" {...props} />,
  h4: ({ node, ...props }: any) => <h4 className="text-lg font-serif font-semibold text-stone-800 dark:text-stone-200 mt-5 mb-2" {...props} />,
  p: ({ node, ...props }: any) => <p className="mb-4 leading-loose" {...props} />,
  a: ({ node, ...props }: any) => <a className="text-indigo-600 dark:text-indigo-400 underline underline-offset-2 hover:opacity-80" target="_blank" rel="noopener noreferrer" {...props} />,
  blockquote: ({ node, ...props }: any) => (
    <blockquote className="border-l-2 border-stone-300 dark:border-stone-600 pl-4 my-5 italic text-stone-600 dark:text-stone-300" {...props} />
  ),
  ul: ({ node, ...props }: any) => <ul className="list-disc pl-6 mb-4 space-y-1.5" {...props} />,
  ol: ({ node, ...props }: any) => <ol className="list-decimal pl-6 mb-4 space-y-1.5" {...props} />,
  hr: () => <hr className="my-8 border-stone-200 dark:border-stone-700" />,
  code: ({ node, className, children, ...props }: any) =>
    className ? (
      <code className={`${className} font-mono text-sm`} {...props}>{children}</code>
    ) : (
      <code className="px-1.5 py-0.5 rounded bg-stone-100 dark:bg-stone-800 text-stone-800 dark:text-stone-200 font-mono text-[0.9em]" {...props}>{children}</code>
    ),
  pre: ({ node, ...props }: any) => (
    <pre className="p-4 rounded-xl bg-stone-100 dark:bg-stone-950 border border-stone-200/70 dark:border-stone-800 overflow-x-auto my-5 text-sm leading-relaxed" {...props} />
  ),
  table: ({ node, ...props }: any) => (
    <div className="overflow-x-auto my-5">
      <table className="w-full border-collapse text-sm" {...props} />
    </div>
  ),
  th: ({ node, ...props }: any) => <th className="border border-stone-200 dark:border-stone-700 bg-stone-100 dark:bg-stone-800 px-3 py-2 text-left font-semibold" {...props} />,
  td: ({ node, ...props }: any) => <td className="border border-stone-200 dark:border-stone-700 px-3 py-2" {...props} />,
};

interface EditorProps {
  note: Note;
  onChange: (updates: Partial<Note>) => void;
  savingStatus: 'idle' | 'saving' | 'saved' | 'error';
  isReadingMode: boolean;
  onToggleReadingMode: () => void;
  onBack: () => void;
  onToggleSidebar: () => void;
  onOpenShare?: () => void;
  onOpenEBookPreview?: () => void;
}

const Editor: React.FC<EditorProps> = ({
  note,
  onChange,
  savingStatus,
  isReadingMode,
  onToggleReadingMode,
  onBack,
  onToggleSidebar,
  onOpenShare,
  onOpenEBookPreview,
}) => {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [isEditingDate, setIsEditingDate] = useState(false);
  const [isPreview, setIsPreview] = useState(false);

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = textareaRef.current.scrollHeight + 'px';
    }
  }, [note.content, isPreview, isReadingMode]);

  const formatDateForInput = (timestamp: number) => {
    const d = new Date(timestamp);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const handleDateChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.value) return;
    const parts = e.target.value.split('-');
    const newDate = new Date(note.createdAt);
    newDate.setFullYear(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
    onChange({ createdAt: newDate.getTime() });
  };

  const getPlaceholders = () => {
    if (note.type === 'novel') {
      switch (note.novelCategory) {
        case 'character':
          return { title: "Character Name...", content: "Describe their appearance, personality, and backstory..." };
        case 'location':
          return { title: "Location Name...", content: "Describe the atmosphere, geography, and history..." };
        case 'lore':
          return { title: "Concept / Myth...", content: "Explain the magic system, history, or law..." };
        case 'idea':
          return { title: "Idea...", content: "Jot down your brainstorming..." };
        default:
          return { title: "Chapter Title...", content: "Start writing your chapter..." };
      }
    }
    return { title: "Title your thoughts...", content: "Start writing..." };
  };

  const placeholders = getPlaceholders();

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.ctrlKey || e.metaKey) && (e.key === 'b' || e.key === 'i')) {
      e.preventDefault();
      const textarea = textareaRef.current;
      if (!textarea) return;

      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;
      const selectedText = note.content.substring(start, end);
      const wrapper = e.key === 'b' ? '**' : '*';

      const before = note.content.substring(0, start);
      const after = note.content.substring(end);
      const newContent = `${before}${wrapper}${selectedText}${wrapper}${after}`;

      onChange({ content: newContent });

      setTimeout(() => {
        textarea.focus();
        textarea.setSelectionRange(start + wrapper.length, end + wrapper.length);
      }, 0);
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const html = e.clipboardData.getData('text/html');
    const plain = e.clipboardData.getData('text/plain');
    if (!html || !SEMANTIC_HTML_RE.test(html) || (plain && RAW_MARKDOWN_RE.test(plain))) return;

    const md = htmlToMarkdown(html);
    if (!md) return;

    e.preventDefault();
    const textarea = textareaRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const before = note.content.substring(0, start);
    const after = note.content.substring(end);
    onChange({ content: `${before}${md}${after}` });

    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(start + md.length, start + md.length);
    }, 0);
  };

  return (
    <div className="flex-1 h-full overflow-y-auto bg-white dark:bg-stone-900 relative flex flex-col transition-colors duration-300">
      {/* Floating Mobile Top Navigation Controls */}
      <div className="md:hidden fixed top-4 inset-x-4 z-30 flex items-center justify-between pointer-events-none">
        {/* Left: Burger Menu */}
        <motion.button
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          onClick={onToggleSidebar}
          className="pointer-events-auto p-2 bg-white/80 dark:bg-stone-900/80 hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-500 dark:text-stone-400 rounded-full border border-stone-200/10 dark:border-stone-800/20 shadow-md backdrop-blur-md flex items-center justify-center w-10 h-10 clay-card"
          title="Open Notes List"
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5">
            <line x1="3" y1="12" x2="21" y2="12"></line>
            <line x1="3" y1="6" x2="21" y2="6"></line>
            <line x1="3" y1="18" x2="21" y2="18"></line>
          </svg>
        </motion.button>

        {/* Right: Mobile Share & Reading Controls */}
        <div className="flex items-center gap-2 pointer-events-auto">
          {onOpenShare && (
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={onOpenShare}
              className={`p-2 rounded-full border shadow-md backdrop-blur-md flex items-center justify-center w-10 h-10 clay-card ${
                note.isShared
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500/40 text-emerald-600 dark:text-emerald-400'
                  : 'bg-white/80 dark:bg-stone-900/80 border-stone-200/10 dark:border-stone-800/20 text-stone-500 dark:text-stone-400'
              }`}
              title="Share Read-Only Link"
            >
              <ShareIcon className="w-4 h-4" />
            </motion.button>
          )}

          {onOpenEBookPreview && (
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={onOpenEBookPreview}
              className="p-2 bg-stone-900 text-white dark:bg-stone-100 dark:text-stone-900 rounded-full shadow-md backdrop-blur-md flex items-center justify-center w-10 h-10 clay-button"
              title="Read as E-Book"
            >
              <BookOpenIcon className="w-4 h-4" />
            </motion.button>
          )}
        </div>
      </div>

      <div className="max-w-3xl mx-auto w-full px-6 py-16 md:px-8 md:py-12 flex-1 flex flex-col relative">
        
        {/* Claymorphic Date Header */}
        <div className="text-stone-400 dark:text-stone-500 text-sm font-mono mb-4 h-6 flex items-center justify-between">
          {isEditingDate ? (
            <input
              type="date"
              autoFocus
              value={formatDateForInput(note.createdAt)}
              onChange={handleDateChange}
              onBlur={() => setIsEditingDate(false)}
              onKeyDown={(e) => e.key === 'Enter' && setIsEditingDate(false)}
              className="bg-transparent border-none outline-none font-mono text-stone-600 dark:text-stone-300 p-0"
            />
          ) : (
            <motion.span
              whileHover={{ scale: 1.01, x: 2 }}
              onClick={() => !isReadingMode && setIsEditingDate(true)}
              className={`transition-colors font-semibold ${isReadingMode ? 'pointer-events-none' : 'cursor-pointer hover:text-stone-600 dark:hover:text-stone-300'}`}
              title={isReadingMode ? undefined : "Click to edit date"}
            >
              {new Date(note.createdAt).toLocaleDateString('en-US', {
                weekday: 'long',
                year: 'numeric',
                month: 'long',
                day: 'numeric'
              })}
            </motion.span>
          )}

          {note.isShared && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-sans font-semibold bg-emerald-100/60 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-300/40 dark:border-emerald-800/40">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Shared E-Book Link
            </span>
          )}
        </div>

        {/* Title Input */}
        {isReadingMode ? (
          <h1 className="text-4xl font-serif font-extrabold text-stone-800 dark:text-stone-550 w-full mb-8 leading-tight tracking-tight">
            {note.title || (placeholders.title.replace('...', ''))}
          </h1>
        ) : (
          <input
            type="text"
            value={note.title}
            onChange={(e) => onChange({ title: e.target.value })}
            placeholder={placeholders.title}
            className="text-4xl font-serif font-extrabold text-stone-800 dark:text-stone-50 placeholder-stone-300 dark:placeholder-stone-800 border-none outline-none bg-transparent w-full mb-8 leading-tight tracking-tight focus:ring-0 p-0"
          />
        )}

        {/* Floating Glassmorphic / Claymorphic Desktop Toolbar */}
        <div className="hidden md:flex items-center gap-3 mb-8 sticky top-0 bg-white/80 dark:bg-stone-900/80 backdrop-blur-md py-2.5 px-4 z-10 rounded-2xl border border-stone-200/20 dark:border-stone-800/20 shadow-sm transition-all duration-300 clay-flat">
          
          {/* Reading Mode Button */}
          <motion.button
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.97 }}
            onClick={onToggleReadingMode}
            className={`flex p-2.5 rounded-xl transition-all border items-center justify-center ${isReadingMode
              ? 'bg-stone-800 border-stone-800 text-white dark:bg-stone-100 dark:border-white dark:text-stone-950 shadow-sm'
              : 'bg-white dark:bg-stone-800 border-stone-200/60 dark:border-stone-700 text-stone-500 dark:text-stone-400 hover:bg-stone-50 dark:hover:bg-stone-800 shadow-sm'
              }`}
            title={isReadingMode ? "Exit Reading Mode" : "Enter Reading Mode"}
          >
            {isReadingMode ? <PenIcon className="w-4 h-4" /> : <EyeIcon className="w-4 h-4" />}
          </motion.button>

          {/* Write / Markdown Preview Toggle */}
          {!isReadingMode && (
            <div className="flex items-center p-0.5 rounded-xl bg-stone-100 dark:bg-stone-950/60 border border-stone-200/60 dark:border-stone-800">
              <button
                onClick={() => setIsPreview(false)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  !isPreview
                    ? 'bg-white dark:bg-stone-800 text-stone-800 dark:text-stone-100 shadow-sm'
                    : 'text-stone-500 dark:text-stone-400 hover:text-stone-700 dark:hover:text-stone-200'
                }`}
              >
                Write
              </button>
              <button
                onClick={() => setIsPreview(true)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  isPreview
                    ? 'bg-white dark:bg-stone-800 text-stone-800 dark:text-stone-100 shadow-sm'
                    : 'text-stone-500 dark:text-stone-400 hover:text-stone-700 dark:hover:text-stone-200'
                }`}
              >
                Preview
              </button>
            </div>
          )}

          {/* Share Button */}
          {onOpenShare && (
            <motion.button
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              onClick={onOpenShare}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all border shadow-sm ${
                note.isShared
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-300/60 dark:border-emerald-800/60'
                  : 'bg-white dark:bg-stone-800 text-stone-600 dark:text-stone-300 border-stone-200/60 dark:border-stone-700 hover:bg-stone-50 dark:hover:bg-stone-800'
              }`}
              title="Share read-only E-Book link"
            >
              <ShareIcon className="w-3.5 h-3.5" />
              <span>{note.isShared ? 'Shared' : 'Share'}</span>
              {note.isShared && <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />}
            </motion.button>
          )}

          {/* E-Book Reader Preview Button */}
          {onOpenEBookPreview && (
            <motion.button
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              onClick={onOpenEBookPreview}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-white dark:bg-stone-800 text-stone-600 dark:text-stone-300 border border-stone-200/60 dark:border-stone-700 hover:bg-stone-50 dark:hover:bg-stone-800 transition-all shadow-sm"
              title="Preview in Mobile-First E-Book Reader"
            >
              <BookOpenIcon className="w-3.5 h-3.5" />
              <span>E-Book Preview</span>
            </motion.button>
          )}

          <div className="flex-1" />

          {/* Glowing Physical LED saving status */}
          <div className="flex items-center gap-2.5 text-xs font-mono font-bold text-stone-400 dark:text-stone-500 transition-colors duration-200 bg-stone-100/50 dark:bg-stone-950/30 px-3 py-1.5 rounded-xl border border-stone-200/20 dark:border-stone-800/10 shadow-inner">
            {savingStatus === 'saving' && (
              <>
                <div className="w-2.5 h-2.5 rounded-full bg-amber-400 animate-ping shadow-[0_0_8px_rgba(251,191,36,0.8)]" />
                <span className="text-amber-500 dark:text-amber-400">Saving</span>
              </>
            )}
            {savingStatus === 'saved' && (
              <>
                <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.8)] transition-all" />
                <span className="text-emerald-600 dark:text-emerald-500">Saved</span>
              </>
            )}
            {savingStatus === 'error' && (
              <>
                <div className="w-2.5 h-2.5 rounded-full bg-rose-500 shadow-[0_0_8px_rgba(239,68,68,0.8)]" />
                <span className="text-rose-550">Error</span>
              </>
            )}
            {savingStatus === 'idle' && (
              <>
                <div className="w-2 h-2 rounded-full bg-stone-300 dark:bg-stone-700" />
                <span>Synced</span>
              </>
            )}
          </div>
        </div>

        {/* Main Content Area */}
        {isReadingMode || isPreview ? (
          <div className="w-full text-lg leading-loose text-stone-800 dark:text-stone-200 font-serif pb-[40vh] selection:bg-indigo-200 selection:text-stone-900 dark:selection:bg-indigo-500/55 dark:selection:text-stone-50 select-text">
            {note.content ? (
              <ReactMarkdown remarkPlugins={[remarkGfm]} components={markdownComponents}>
                {note.content}
              </ReactMarkdown>
            ) : (
              <span className="text-stone-350 dark:text-stone-650 italic">Write some notes to read them here...</span>
            )}
          </div>
        ) : (
          <textarea
            ref={textareaRef}
            value={note.content}
            onChange={(e) => {
              onChange({ content: e.target.value });
            }}
            onKeyDown={handleKeyDown}
            onPaste={handlePaste}
            placeholder={placeholders.content}
            className="w-full resize-none outline-none border-none text-lg leading-loose text-stone-700 dark:text-stone-300 font-serif bg-transparent flex-1 min-h-[50vh] pb-[40vh] placeholder-stone-300 dark:placeholder-stone-800 focus:ring-0 p-0 selection:bg-indigo-200 selection:text-stone-900 dark:selection:bg-indigo-500/55 dark:selection:text-stone-50"
            spellCheck={false}
          />
        )}
        
        <div className="h-20" />
      </div>
    </div>
  );
};

export default Editor;
