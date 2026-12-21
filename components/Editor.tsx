import React, { useEffect, useMemo, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Note } from '../types';
import {
  PenIcon,
  EyeIcon,
  ShareIcon,
  BookOpenIcon,
  SidebarIcon,
  MenuIcon,
  BoldIcon,
  ItalicIcon,
  HeadingIcon,
  QuoteIcon,
  ListIcon,
  ListOrderedIcon,
  CodeIcon,
  LinkIcon,
  MinusIcon,
  ColumnsIcon,
  CalendarIcon,
} from './Icons';

interface EditorProps {
  note: Note;
  onChange: (updates: Partial<Note>) => void;
  savingStatus: 'idle' | 'saving' | 'saved' | 'error';
  isReadingMode: boolean;
  onToggleReadingMode: () => void;
  isSidebarCollapsed?: boolean;
  onToggleSidebarCollapse?: () => void;
  onBack: () => void;
  onToggleSidebar: () => void;
  onOpenShare?: () => void;
  onOpenEBookPreview?: () => void;
}

type ViewTab = 'write' | 'split' | 'preview';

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
  h1: ({ node, ...props }: any) => (
    <h1 className="text-3xl font-serif font-bold text-stone-900 dark:text-stone-50 mt-8 mb-4 leading-tight tracking-tight" {...props} />
  ),
  h2: ({ node, ...props }: any) => (
    <h2 className="text-2xl font-serif font-bold text-stone-900 dark:text-stone-100 mt-7 mb-3 leading-snug tracking-tight" {...props} />
  ),
  h3: ({ node, ...props }: any) => (
    <h3 className="text-xl font-serif font-semibold text-stone-800 dark:text-stone-100 mt-6 mb-2 leading-snug" {...props} />
  ),
  h4: ({ node, ...props }: any) => (
    <h4 className="text-lg font-serif font-semibold text-stone-800 dark:text-stone-200 mt-5 mb-2" {...props} />
  ),
  p: ({ node, ...props }: any) => (
    <p className="mb-5 leading-[1.8]" {...props} />
  ),
  a: ({ node, ...props }: any) => (
    <a className="text-accent underline underline-offset-2 hover:opacity-80 transition-opacity" target="_blank" rel="noopener noreferrer" {...props} />
  ),
  blockquote: ({ node, ...props }: any) => (
    <blockquote className="border-l-2 border-accent/50 pl-4 my-6 italic text-stone-600 dark:text-stone-300" {...props} />
  ),
  ul: ({ node, ...props }: any) => <ul className="list-disc pl-6 mb-5 space-y-1.5" {...props} />,
  ol: ({ node, ...props }: any) => <ol className="list-decimal pl-6 mb-5 space-y-1.5" {...props} />,
  hr: () => <hr className="my-8 border-stone-200 dark:border-stone-700/70" />,
  code: ({ node, className, children, ...props }: any) =>
    className ? (
      <code className={`${className} font-mono text-sm`} {...props}>{children}</code>
    ) : (
      <code className="px-1.5 py-0.5 rounded bg-stone-100 dark:bg-stone-800 text-stone-800 dark:text-stone-200 font-mono text-[0.88em]" {...props}>{children}</code>
    ),
  pre: ({ node, ...props }: any) => (
    <pre className="p-4 rounded-xl bg-stone-100 dark:bg-stone-950 border border-stone-200/80 dark:border-stone-800 overflow-x-auto my-5 text-sm leading-relaxed" {...props} />
  ),
  table: ({ node, ...props }: any) => (
    <div className="overflow-x-auto my-6">
      <table className="w-full border-collapse text-sm" {...props} />
    </div>
  ),
  th: ({ node, ...props }: any) => (
    <th className="border border-stone-200 dark:border-stone-700 bg-stone-100 dark:bg-stone-800 px-3 py-2 text-left font-semibold" {...props} />
  ),
  td: ({ node, ...props }: any) => (
    <td className="border border-stone-200 dark:border-stone-700 px-3 py-2" {...props} />
  ),
};

const Editor: React.FC<EditorProps> = ({
  note,
  onChange,
  savingStatus,
  isReadingMode,
  onToggleReadingMode,
  isSidebarCollapsed,
  onToggleSidebarCollapse,
  onToggleSidebar,
  onOpenShare,
  onOpenEBookPreview,
}) => {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [isEditingDate, setIsEditingDate] = useState(false);
  const [viewTab, setViewTab] = useState<ViewTab>('write');

  // Auto-resize textarea in write mode
  useEffect(() => {
    if (textareaRef.current && viewTab === 'write') {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
    } else if (textareaRef.current && viewTab === 'split') {
      textareaRef.current.style.height = '100%';
    }
  }, [note.content, viewTab, isReadingMode]);

  const stats = useMemo(() => {
    const trimmed = (note.content || '').trim();
    const words = trimmed ? trimmed.split(/\s+/).length : 0;
    const chars = (note.content || '').length;
    const readMinutes = words === 0 ? 0 : Math.max(1, Math.ceil(words / 200));
    return { words, chars, readMinutes };
  }, [note.content]);

  const formatDateForInput = (timestamp: number) => {
    const d = new Date(timestamp);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };

  const handleDateChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.value) return;
    const [y, m, d] = e.target.value.split('-').map(Number);
    const newDate = new Date(note.createdAt);
    newDate.setFullYear(y, m - 1, d);
    onChange({ createdAt: newDate.getTime() });
  };

  const getPlaceholders = () => {
    if (note.type === 'novel') {
      switch (note.novelCategory) {
        case 'character':
          return { title: 'Character name', content: 'Describe their appearance, personality, and arc...' };
        case 'location':
          return { title: 'Location name', content: 'Describe the atmosphere, geography, and history...' };
        case 'lore':
          return { title: 'Concept or myth', content: 'Explain the magic system, history, or law...' };
        case 'idea':
          return { title: 'Idea title', content: 'Capture your scene ideas and fragments...' };
        default:
          return { title: 'Chapter title', content: 'Begin your chapter...' };
      }
    }
    return { title: 'Untitled entry', content: 'Start writing... Markdown is supported.' };
  };

  const placeholders = getPlaceholders();

  // Markdown formatting helper
  const applyWrap = (before: string, after: string, fallback = '') => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selected = note.content.substring(start, end) || fallback;
    const updated = note.content.substring(0, start) + before + selected + after + note.content.substring(end);
    onChange({ content: updated });
    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(start + before.length, start + before.length + selected.length);
    }, 0);
  };

  const applyLinePrefix = (prefix: string) => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const lineStart = note.content.lastIndexOf('\n', start - 1) + 1;
    const lineEndIdx = note.content.indexOf('\n', end);
    const lineEnd = lineEndIdx === -1 ? note.content.length : lineEndIdx;
    const block = note.content.substring(lineStart, lineEnd);
    const prefixed = block
      .split('\n')
      .map((line, i) => (prefix === '1. ' ? `${i + 1}. ${line}` : `${prefix}${line}`))
      .join('\n');
    const updated = note.content.substring(0, lineStart) + prefixed + note.content.substring(lineEnd);
    onChange({ content: updated });
    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(lineStart, lineStart + prefixed.length);
    }, 0);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (!(e.ctrlKey || e.metaKey)) return;
    const key = e.key.toLowerCase();
    if (key === 'b') {
      e.preventDefault();
      applyWrap('**', '**', 'bold');
    } else if (key === 'i') {
      e.preventDefault();
      applyWrap('*', '*', 'italic');
    } else if (key === 'e') {
      e.preventDefault();
      setViewTab((prev) => (prev === 'preview' ? 'write' : 'preview'));
    } else if (key === 'l') {
      e.preventDefault();
      applyWrap('[', '](https://)', 'link text');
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
    const updated = note.content.substring(0, start) + md + note.content.substring(end);
    onChange({ content: updated });

    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(start + md.length, start + md.length);
    }, 0);
  };

  const toolbarActions = [
    { icon: BoldIcon, label: 'Bold (⌘B)', onClick: () => applyWrap('**', '**', 'bold') },
    { icon: ItalicIcon, label: 'Italic (⌘I)', onClick: () => applyWrap('*', '*', 'italic') },
    { icon: HeadingIcon, label: 'Heading', onClick: () => applyLinePrefix('## ') },
    { icon: QuoteIcon, label: 'Quote', onClick: () => applyLinePrefix('> ') },
    { icon: ListIcon, label: 'Bullet list', onClick: () => applyLinePrefix('- ') },
    { icon: ListOrderedIcon, label: 'Numbered list', onClick: () => applyLinePrefix('1. ') },
    { icon: CodeIcon, label: 'Inline code', onClick: () => applyWrap('`', '`', 'code') },
    { icon: LinkIcon, label: 'Link (⌘L)', onClick: () => applyWrap('[', '](https://)', 'link text') },
    { icon: MinusIcon, label: 'Divider', onClick: () => applyWrap('\n\n---\n\n', '') },
  ];

  const isEditing = !isReadingMode && viewTab !== 'preview';
  const showPreview = isReadingMode || viewTab === 'preview';

  const renderedMarkdown = note.content ? (
    <ReactMarkdown remarkPlugins={[remarkGfm]} components={markdownComponents}>
      {note.content}
    </ReactMarkdown>
  ) : (
    <p className="text-stone-400 dark:text-stone-500 italic">Nothing written yet. Switch to Write to begin.</p>
  );

  return (
    <div className="flex-1 h-full surface-canvas relative flex flex-col transition-colors duration-200 min-w-0">
      {/* Persistent Top Editor Bar */}
      <header className="flex-shrink-0 h-13 px-3 sm:px-5 border-b border-stone-200/70 dark:border-stone-800/70 flex items-center justify-between gap-2 surface-canvas/95 backdrop-blur-md z-20 min-h-[52px]">
        {/* Left: Sidebar Toggle + Date */}
        <div className="flex items-center gap-2 min-w-0">
          {/* Mobile menu button */}
          <button
            onClick={onToggleSidebar}
            className="md:hidden p-1.5 rounded-lg text-stone-500 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
            aria-label="Open entries list"
          >
            <MenuIcon className="w-5 h-5" />
          </button>

          {/* Desktop sidebar collapse toggle */}
          {!isReadingMode && onToggleSidebarCollapse && (
            <button
              onClick={onToggleSidebarCollapse}
              className="hidden md:flex p-1.5 rounded-lg text-stone-500 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
              title={isSidebarCollapsed ? 'Show sidebar (⌘\\)' : 'Hide sidebar (⌘\\)'}
              aria-label="Toggle sidebar"
            >
              <SidebarIcon className="w-4 h-4" />
            </button>
          )}

          {/* Save status dot */}
          <div
            className="flex items-center gap-1.5 text-[11px] font-mono text-stone-400 dark:text-stone-500 px-1.5"
            title={`Status: ${savingStatus}`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full transition-colors ${
                savingStatus === 'saving'
                  ? 'bg-amber-400'
                  : savingStatus === 'saved'
                    ? 'bg-emerald-500'
                    : savingStatus === 'error'
                      ? 'bg-rose-500'
                      : 'bg-stone-300 dark:bg-stone-700'
              }`}
            />
            <span className="hidden sm:inline">
              {savingStatus === 'saving'
                ? 'Saving...'
                : savingStatus === 'saved'
                  ? 'Saved'
                  : savingStatus === 'error'
                    ? 'Save error'
                    : 'Synced'}
            </span>
          </div>

          {note.isShared && (
            <span className="hidden lg:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200/70 dark:border-emerald-800/50">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              Shared
            </span>
          )}
        </div>

        {/* Center: Write / Split / Preview Switcher */}
        {!isReadingMode && (
          <div className="flex items-center p-0.5 rounded-lg bg-stone-100 dark:bg-stone-900 border border-stone-200/80 dark:border-stone-800">
            <button
              onClick={() => setViewTab('write')}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                viewTab === 'write'
                  ? 'bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 shadow-sm'
                  : 'text-stone-500 dark:text-stone-400 hover:text-stone-700 dark:hover:text-stone-200'
              }`}
            >
              Write
            </button>
            <button
              onClick={() => setViewTab('split')}
              className={`hidden lg:inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                viewTab === 'split'
                  ? 'bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 shadow-sm'
                  : 'text-stone-500 dark:text-stone-400 hover:text-stone-700 dark:hover:text-stone-200'
              }`}
              title="Side-by-side live preview"
            >
              <ColumnsIcon className="w-3.5 h-3.5" />
              <span>Split</span>
            </button>
            <button
              onClick={() => setViewTab('preview')}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                viewTab === 'preview'
                  ? 'bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 shadow-sm'
                  : 'text-stone-500 dark:text-stone-400 hover:text-stone-700 dark:hover:text-stone-200'
              }`}
            >
              Preview
            </button>
          </div>
        )}

        {/* Right: Actions */}
        <div className="flex items-center gap-1.5">
          {onOpenShare && (
            <button
              onClick={onOpenShare}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                note.isShared
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200/80 dark:border-emerald-800/60'
                  : 'border-stone-200/80 dark:border-stone-800 text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800'
              }`}
              title="Share read-only E-Book link"
              aria-label="Share entry"
            >
              <ShareIcon className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{note.isShared ? 'Shared' : 'Share'}</span>
            </button>
          )}

          {onOpenEBookPreview && (
            <button
              onClick={onOpenEBookPreview}
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-stone-200/80 dark:border-stone-800 text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
              title="Open in E-Book Reader"
            >
              <BookOpenIcon className="w-3.5 h-3.5" />
              <span className="hidden lg:inline">E-Book</span>
            </button>
          )}

          <button
            onClick={onToggleReadingMode}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors border ${
              isReadingMode
                ? 'bg-stone-900 text-white border-stone-900 dark:bg-stone-100 dark:text-stone-900 dark:border-stone-100'
                : 'border-stone-200/80 dark:border-stone-800 text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800'
            }`}
            title={isReadingMode ? 'Exit focus mode (Esc)' : 'Focus reading mode'}
            aria-label={isReadingMode ? 'Exit reading mode' : 'Enter reading mode'}
          >
            {isReadingMode ? <PenIcon className="w-3.5 h-3.5" /> : <EyeIcon className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{isReadingMode ? 'Edit' : 'Focus'}</span>
          </button>
        </div>
      </header>

      {/* Main Workspace */}
      {viewTab === 'split' && !isReadingMode ? (
        /* Split Side-by-Side Markdown View (Desktop) */
        <div className="flex-1 flex flex-col min-h-0">
          {/* Compact Formatting Bar */}
          <div className="flex items-center gap-0.5 px-4 py-1.5 border-b border-stone-200/60 dark:border-stone-800/60 overflow-x-auto no-scrollbar surface-sidebar/50">
            {toolbarActions.map(({ icon: Icon, label, onClick }) => (
              <button
                key={label}
                onClick={onClick}
                title={label}
                aria-label={label}
                className="p-1.5 rounded-md text-stone-500 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100 hover:bg-stone-200/60 dark:hover:bg-stone-800 transition-colors flex-shrink-0"
              >
                <Icon className="w-3.5 h-3.5" />
              </button>
            ))}
          </div>

          <div className="flex-1 grid grid-cols-2 divide-x divide-stone-200/70 dark:divide-stone-800/70 min-h-0">
            {/* Left: Source Editor */}
            <div className="flex flex-col p-6 overflow-y-auto min-h-0">
              <input
                type="text"
                value={note.title}
                onChange={(e) => onChange({ title: e.target.value })}
                placeholder={placeholders.title}
                className="text-2xl font-serif font-bold text-stone-900 dark:text-stone-50 placeholder-stone-300 dark:placeholder-stone-700 border-none outline-none bg-transparent w-full mb-4 p-0 focus:ring-0"
              />
              <textarea
                ref={textareaRef}
                value={note.content}
                onChange={(e) => onChange({ content: e.target.value })}
                onKeyDown={handleKeyDown}
                onPaste={handlePaste}
                placeholder={placeholders.content}
                className="flex-1 w-full resize-none outline-none border-none text-[15px] leading-relaxed font-mono text-stone-800 dark:text-stone-200 bg-transparent placeholder-stone-400 dark:placeholder-stone-600 focus:ring-0 p-0 min-h-[50vh]"
                spellCheck={false}
              />
            </div>

            {/* Right: Live Markdown Preview */}
            <div className="p-8 overflow-y-auto min-h-0">
              <div className="max-w-[65ch] mx-auto">
                <h1 className="text-3xl font-serif font-bold text-stone-900 dark:text-stone-50 mb-6 leading-tight tracking-tight">
                  {note.title || placeholders.title}
                </h1>
                <div className="text-[17px] leading-[1.8] text-stone-800 dark:text-stone-200 font-serif select-text">
                  {renderedMarkdown}
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* Single Centered Writing / Reading Column */
        <div className="flex-1 overflow-y-auto">
          <div className="max-w-[68ch] mx-auto w-full px-5 sm:px-8 pt-8 sm:pt-12 pb-36 md:pb-24">
            {/* Editable Date Meta */}
            <div className="flex items-center gap-2 text-xs font-mono text-stone-400 dark:text-stone-500 mb-3">
              <CalendarIcon className="w-3.5 h-3.5 flex-shrink-0" />
              {isEditingDate ? (
                <input
                  type="date"
                  autoFocus
                  value={formatDateForInput(note.createdAt)}
                  onChange={handleDateChange}
                  onBlur={() => setIsEditingDate(false)}
                  onKeyDown={(e) => e.key === 'Enter' && setIsEditingDate(false)}
                  className="bg-transparent border-none outline-none font-mono text-stone-700 dark:text-stone-200 p-0 focus:ring-0"
                />
              ) : (
                <button
                  onClick={() => !isReadingMode && setIsEditingDate(true)}
                  disabled={isReadingMode}
                  className={`transition-colors ${
                    isReadingMode
                      ? 'cursor-default'
                      : 'hover:text-stone-700 dark:hover:text-stone-300 cursor-pointer'
                  }`}
                  title={isReadingMode ? undefined : 'Click to change entry date'}
                >
                  {new Date(note.createdAt).toLocaleDateString('en-US', {
                    weekday: 'long',
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric',
                  })}
                </button>
              )}
              {note.novelCategory && (
                <>
                  <span>·</span>
                  <span className="capitalize text-stone-500 dark:text-stone-400">{note.novelCategory}</span>
                </>
              )}
            </div>

            {/* Title */}
            {showPreview ? (
              <h1 className="text-3xl sm:text-4xl font-serif font-bold text-stone-900 dark:text-stone-50 w-full mb-6 leading-tight tracking-tight">
                {note.title || placeholders.title}
              </h1>
            ) : (
              <input
                type="text"
                value={note.title}
                onChange={(e) => onChange({ title: e.target.value })}
                placeholder={placeholders.title}
                className="text-3xl sm:text-4xl font-serif font-bold text-stone-900 dark:text-stone-50 placeholder-stone-300 dark:placeholder-stone-700 border-none outline-none bg-transparent w-full mb-5 leading-tight tracking-tight focus:ring-0 p-0"
              />
            )}

            {/* Quiet Formatting Toolbar (Write mode only) */}
            {isEditing && (
              <div className="flex items-center gap-0.5 py-2 mb-5 border-y border-stone-200/60 dark:border-stone-800/70 overflow-x-auto no-scrollbar">
                {toolbarActions.map(({ icon: Icon, label, onClick }) => (
                  <button
                    key={label}
                    onClick={onClick}
                    title={label}
                    aria-label={label}
                    className="p-2 sm:p-1.5 rounded-md text-stone-500 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors flex-shrink-0"
                  >
                    <Icon className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                  </button>
                ))}
              </div>
            )}

            {/* Main Body */}
            {showPreview ? (
              <article className="w-full text-[17px] sm:text-[18px] leading-[1.8] text-stone-800 dark:text-stone-200 font-serif select-text">
                {renderedMarkdown}
              </article>
            ) : (
              <textarea
                ref={textareaRef}
                value={note.content}
                onChange={(e) => onChange({ content: e.target.value })}
                onKeyDown={handleKeyDown}
                onPaste={handlePaste}
                placeholder={placeholders.content}
                className="w-full resize-none outline-none border-none text-[17px] sm:text-[18px] leading-[1.8] text-stone-800 dark:text-stone-200 font-serif bg-transparent min-h-[55vh] placeholder-stone-300 dark:placeholder-stone-600 focus:ring-0 p-0"
                spellCheck={true}
              />
            )}

            {/* Tags Footer (if any) */}
            {note.tags && note.tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-10 pt-5 border-t border-stone-200/60 dark:border-stone-800/70">
                {note.tags.map((tag, i) => (
                  <span
                    key={i}
                    className="text-xs px-2 py-0.5 rounded-md bg-stone-100 dark:bg-stone-800/80 text-stone-500 dark:text-stone-400"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Subtle Bottom Status Bar (Desktop) */}
      <footer className="hidden md:flex flex-shrink-0 h-8 px-5 border-t border-stone-200/60 dark:border-stone-800/60 items-center justify-between text-[11px] font-mono text-stone-400 dark:text-stone-500 surface-canvas">
        <div className="flex items-center gap-4">
          <span>{stats.words.toLocaleString()} {stats.words === 1 ? 'word' : 'words'}</span>
          <span>{stats.chars.toLocaleString()} chars</span>
          {stats.readMinutes > 0 && <span>~{stats.readMinutes} min read</span>}
        </div>
        <div className="flex items-center gap-3 opacity-80">
          <span>⌘B Bold</span>
          <span>⌘I Italic</span>
          <span>⌘E Preview</span>
        </div>
      </footer>
    </div>
  );
};

export default Editor;
