import React, { useMemo, useState } from 'react';
import { Note } from '../types';
import {
  PlusIcon,
  SearchIcon,
  TrashIcon,
  FlameIcon,
  StarIcon,
  SunIcon,
  MoonIcon,
  CloudIcon,
  ZapIcon,
  HeartIcon,
  ArrowUpIcon,
  ArrowDownIcon,
  UploadIcon,
  BookIcon,
  UserIcon,
  MapIcon,
  ShareIcon,
  XIcon,
  ScrollTextIcon,
  LightbulbIcon,
  LogOutIcon,
} from './Icons';
import { motion, AnimatePresence } from 'framer-motion';
import { User, signOut } from 'firebase/auth';
import { auth } from '../services/firebase';
import mammoth from 'mammoth';

interface SidebarProps {
  notes: Note[];
  selectedNoteId: string | null;
  onSelectNote: (id: string) => void;
  onAddNote: (category?: 'chapter' | 'character' | 'location' | 'lore' | 'idea') => void;
  onImportNote: (title: string, content: string, date: number) => void;
  onDeleteNote: (id: string, e: React.MouseEvent) => void;
  onToggleFavorite: (id: string, e: React.MouseEvent) => void;
  onOpenShare?: (note: Note, e: React.MouseEvent) => void;
  searchTerm: string;
  onSearchChange: (term: string) => void;
  searchInputRef?: React.RefObject<HTMLInputElement | null>;
  moodFilter: string | null;
  onMoodFilterChange: (mood: string | null) => void;
  showFavorites: boolean;
  onToggleFavoritesFilter: () => void;
  availableMoods: string[];
  sortBy: 'createdAt' | 'updatedAt' | 'title';
  onSortByChange: (value: 'createdAt' | 'updatedAt' | 'title') => void;
  sortOrder: 'asc' | 'desc';
  onSortOrderChange: (value: 'asc' | 'desc') => void;

  user: User | null;
  isDarkMode: boolean;
  toggleTheme: () => void;
  currentTheme: string;
  onThemeChange: (theme: string) => void;
  appMode: 'journal' | 'novel';
  onAppModeChange: (mode: 'journal' | 'novel') => void;
  mobileTab?: 'journal' | 'novel' | 'settings' | 'favorites';
  onClose?: () => void;
}

const AURA_THEMES = [
  { id: 'stone', color: '#8f8980', label: 'Stone' },
  { id: 'rose', color: '#e11d48', label: 'Rose' },
  { id: 'lavender', color: '#7c3aed', label: 'Lavender' },
  { id: 'midnight', color: '#2563eb', label: 'Midnight' },
  { id: 'forest', color: '#16a34a', label: 'Forest' },
];

const NOVEL_CATEGORIES = [
  { id: 'chapter', label: 'Chapters', icon: BookIcon },
  { id: 'character', label: 'Characters', icon: UserIcon },
  { id: 'location', label: 'World', icon: MapIcon },
  { id: 'lore', label: 'Lore', icon: ScrollTextIcon },
  { id: 'idea', label: 'Ideas', icon: LightbulbIcon },
] as const;

const getMoodIcon = (mood: string, className: string, style: React.CSSProperties) => {
  const m = mood.toLowerCase();

  if (['happy', 'joy', 'excited', 'optimistic', 'positive', 'great', 'good', 'radiant', 'sunny', 'cheerful'].some(k => m.includes(k))) {
    return <SunIcon className={className} style={style} />;
  }
  if (['sad', 'gloomy', 'melancholy', 'depressed', 'negative', 'cry', 'lonely', 'grief', 'down', 'rain'].some(k => m.includes(k))) {
    return <CloudIcon className={className} style={style} />;
  }
  if (['calm', 'peaceful', 'relaxed', 'chill', 'content', 'quiet', 'sleepy', 'tired', 'rest', 'zen'].some(k => m.includes(k))) {
    return <MoonIcon className={className} style={style} />;
  }
  if (['angry', 'frustrated', 'anxious', 'stress', 'nervous', 'mad', 'energy', 'power', 'intense'].some(k => m.includes(k))) {
    return <ZapIcon className={className} style={style} />;
  }
  if (['love', 'grateful', 'thankful', 'blessed', 'heart', 'kind', 'romantic', 'appreciate'].some(k => m.includes(k))) {
    return <HeartIcon className={className} style={style} />;
  }

  return (
    <span
      className="inline-block w-2 h-2 rounded-full flex-shrink-0"
      style={style}
    />
  );
};

const Sidebar: React.FC<SidebarProps> = ({
  notes,
  selectedNoteId,
  onSelectNote,
  onAddNote,
  onImportNote,
  onDeleteNote,
  onToggleFavorite,
  onOpenShare,
  searchTerm,
  onSearchChange,
  searchInputRef,
  moodFilter,
  onMoodFilterChange,
  showFavorites,
  onToggleFavoritesFilter,
  availableMoods,
  sortBy,
  onSortByChange,
  sortOrder,
  onSortOrderChange,
  user,
  isDarkMode,
  toggleTheme,
  currentTheme,
  onThemeChange,
  appMode,
  onAppModeChange,
  onClose,
}) => {
  const [activeNovelCategory, setActiveNovelCategory] = useState<'chapter' | 'character' | 'location' | 'lore' | 'idea'>('chapter');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const visibleNotes = useMemo(() => {
    if (appMode !== 'novel') return notes;
    return notes.filter((note) => {
      if (!note.novelCategory) return activeNovelCategory === 'chapter';
      return note.novelCategory === activeNovelCategory;
    });
  }, [notes, appMode, activeNovelCategory]);

  // Quiet writing streak
  const streak = useMemo(() => {
    const uniqueDates = new Set(notes.map((note) => new Date(note.createdAt).toDateString()));
    const today = new Date();
    const yesterday = new Date();
    yesterday.setDate(today.getDate() - 1);

    const todayStr = today.toDateString();
    const yesterdayStr = yesterday.toDateString();
    if (!uniqueDates.has(todayStr) && !uniqueDates.has(yesterdayStr)) return 0;

    let currentStreak = 0;
    const checkDate = uniqueDates.has(todayStr) ? today : yesterday;
    while (uniqueDates.has(checkDate.toDateString())) {
      currentStreak++;
      checkDate.setDate(checkDate.getDate() - 1);
    }
    return currentStreak;
  }, [notes]);

  const formatDate = (timestamp: number) => {
    const date = new Date(timestamp);
    const now = new Date();
    const isToday = date.toDateString() === now.toDateString();
    if (isToday) {
      return new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' }).format(date);
    }
    return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(date);
  };

  const handleSignOut = () => {
    signOut(auth).catch((error) => console.error('Error signing out', error));
  };

  const processImportedContent = (content: string, lastModified: number) => {
    if (!content) return;
    const lines = content.split('\n');
    const title = lines[0].replace(/^#+\s*/, '').substring(0, 60).trim() || 'Imported Note';

    const textToScan = content.substring(0, 500);
    let detectedDate = lastModified;
    const datePatterns = [
      /\b(\d{4})[-/](\d{1,2})[-/](\d{1,2})\b/,
      /\b(\d{1,2})[-/](\d{1,2})[-/](\d{4})\b/,
      /\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})\b/i,
      /\b(\d{1,2})(?:st|nd|rd|th)?\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?,?\s+(\d{4})\b/i,
    ];

    for (const pattern of datePatterns) {
      const match = textToScan.match(pattern);
      if (match) {
        const parsed = Date.parse(match[0]);
        if (!isNaN(parsed)) {
          detectedDate = parsed;
          break;
        }
      }
    }

    onImportNote(title, content.trim(), detectedDate);
  };

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      let content = '';
      if (file.name.endsWith('.docx')) {
        const arrayBuffer = await file.arrayBuffer();
        const result = await mammoth.extractRawText({ arrayBuffer });
        content = result.value;
      } else {
        content = await file.text();
      }
      processImportedContent(content, file.lastModified);
    } catch (error) {
      console.error('Failed to read file', error);
      alert('Error reading file. Please try again.');
    }
    event.target.value = '';
  };

  const stripMarkdown = (text: string) =>
    text
      .replace(/^#{1,6}\s+/gm, '')
      .replace(/(\*\*|__|\*|_|~~|`)/g, '')
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      .replace(/^>\s+/gm, '')
      .replace(/\s+/g, ' ')
      .trim();

  const hasActiveFilters = Boolean(searchTerm || moodFilter || showFavorites);

  return (
    <aside className="w-full h-full surface-sidebar border-r border-stone-200/80 dark:border-stone-800/80 flex flex-col flex-shrink-0 transition-colors duration-200 select-none">
      {/* Top Header */}
      <div className="px-4 pt-4 pb-3 border-b border-stone-200/70 dark:border-stone-800/70 space-y-3">
        {/* Brand Row */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-7 h-7 rounded-lg overflow-hidden border border-stone-200/80 dark:border-stone-700/60 bg-white dark:bg-stone-800 flex-shrink-0">
              <img src="/logo.png" alt="Atheria Logo" className="w-full h-full object-cover" />
            </div>
            <h1 className="text-base font-serif font-bold text-stone-900 dark:text-stone-100 tracking-tight truncate">
              Atheria
            </h1>
            {streak > 0 && (
              <span
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[11px] font-medium bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border border-amber-200/60 dark:border-amber-900/50"
                title={`${streak} day writing streak`}
              >
                <FlameIcon className="w-3 h-3 fill-amber-500 text-amber-500" />
                <span>{streak}</span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-1">
            <label
              className="p-1.5 rounded-lg text-stone-500 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100 hover:bg-stone-200/60 dark:hover:bg-stone-800/80 transition-colors cursor-pointer"
              title="Import .txt, .md, or .docx"
              aria-label="Import file"
            >
              <input
                type="file"
                accept=".txt,.md,.docx"
                className="hidden"
                onChange={handleFileUpload}
              />
              <UploadIcon className="w-4 h-4" />
            </label>
            <button
              onClick={() => onAddNote(appMode === 'novel' ? activeNovelCategory : undefined)}
              className="p-1.5 btn-primary flex items-center justify-center"
              title="New entry"
              aria-label="New entry"
            >
              <PlusIcon className="w-4 h-4" />
            </button>
            {onClose && (
              <button
                onClick={onClose}
                className="md:hidden p-1.5 rounded-lg text-stone-500 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100 hover:bg-stone-200/60 dark:hover:bg-stone-800/80 transition-colors"
                aria-label="Close sidebar"
              >
                <XIcon className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Mode Switcher (Journal / Novel) */}
        <div className="hidden md:flex p-1 rounded-lg bg-stone-200/60 dark:bg-stone-900/90 border border-stone-200/80 dark:border-stone-800/80">
          {(['journal', 'novel'] as const).map((mode) => (
            <button
              key={mode}
              onClick={() => onAppModeChange(mode)}
              className={`flex-1 py-1.5 text-xs font-semibold rounded-md transition-all capitalize relative ${
                appMode === mode
                  ? 'text-stone-900 dark:text-stone-100'
                  : 'text-stone-500 dark:text-stone-400 hover:text-stone-700 dark:hover:text-stone-200'
              }`}
            >
              {appMode === mode && (
                <motion.span
                  layoutId="sidebarModePill"
                  transition={{ type: 'spring', stiffness: 450, damping: 35 }}
                  className="absolute inset-0 bg-white dark:bg-stone-800 rounded-md shadow-sm border border-stone-200/70 dark:border-stone-700/60"
                />
              )}
              <span className="relative z-10">{mode}</span>
            </button>
          ))}
        </div>

        {/* Search Input */}
        <div className="relative flex items-center paper-input px-2.5">
          <SearchIcon className="w-3.5 h-3.5 text-stone-400 flex-shrink-0" />
          <input
            ref={searchInputRef}
            type="text"
            placeholder={appMode === 'novel' ? 'Search manuscript...' : 'Search entries...'}
            value={searchTerm}
            onChange={(e) => onSearchChange(e.target.value)}
            className="w-full py-1.5 px-2 bg-transparent border-none outline-none text-sm text-stone-800 dark:text-stone-100 placeholder-stone-400 dark:placeholder-stone-500 select-text"
          />
          {searchTerm ? (
            <button
              onClick={() => onSearchChange('')}
              className="p-0.5 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 rounded"
              aria-label="Clear search"
            >
              <XIcon className="w-3.5 h-3.5" />
            </button>
          ) : (
            <kbd className="hidden md:inline-block text-[10px] font-mono text-stone-400 dark:text-stone-500 border border-stone-200 dark:border-stone-700/70 rounded px-1 py-0.2 leading-4">
              ⌘K
            </kbd>
          )}
        </div>

        {/* Novel Categories (All 5 supported) */}
        {appMode === 'novel' && (
          <div className="flex gap-1 overflow-x-auto no-scrollbar -mx-1 px-1 pb-0.5">
            {NOVEL_CATEGORIES.map(({ id, label, icon: Icon }) => {
              const isActive = activeNovelCategory === id;
              return (
                <button
                  key={id}
                  onClick={() => setActiveNovelCategory(id)}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap transition-colors border ${
                    isActive
                      ? 'bg-accent-soft/80 dark:bg-accent-soft/40 text-accent border-accent/25'
                      : 'bg-transparent text-stone-600 dark:text-stone-400 border-transparent hover:bg-stone-200/50 dark:hover:bg-stone-800/70'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Journal Filters Row */}
        {appMode === 'journal' && (
          <div className="flex items-center gap-1.5">
            <button
              onClick={onToggleFavoritesFilter}
              className={`p-1.5 rounded-md border transition-colors flex-shrink-0 ${
                showFavorites
                  ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-300/70 dark:border-amber-800/60 text-amber-500'
                  : 'bg-transparent border-transparent text-stone-400 hover:text-amber-500 hover:bg-stone-200/50 dark:hover:bg-stone-800/70'
              }`}
              title={showFavorites ? 'Showing favorites' : 'Filter favorites'}
              aria-label="Toggle favorites filter"
              aria-pressed={showFavorites}
            >
              <StarIcon className="w-3.5 h-3.5" filled={showFavorites} />
            </button>

            {availableMoods.length > 0 && (
              <>
                <span className="h-4 w-px bg-stone-200 dark:bg-stone-800 flex-shrink-0" />
                <div className="flex-1 overflow-x-auto no-scrollbar flex items-center gap-1">
                  <button
                    onClick={() => onMoodFilterChange(null)}
                    className={`whitespace-nowrap px-2 py-0.5 rounded-md text-[11px] font-medium transition-colors ${
                      moodFilter === null
                        ? 'bg-stone-800 dark:bg-stone-100 text-stone-50 dark:text-stone-900'
                        : 'text-stone-500 dark:text-stone-400 hover:bg-stone-200/60 dark:hover:bg-stone-800/70'
                    }`}
                  >
                    All
                  </button>
                  {availableMoods.map((mood) => (
                    <button
                      key={mood}
                      onClick={() => onMoodFilterChange(mood === moodFilter ? null : mood)}
                      className={`whitespace-nowrap px-2 py-0.5 rounded-md text-[11px] font-medium transition-colors capitalize ${
                        moodFilter === mood
                          ? 'bg-stone-800 dark:bg-stone-100 text-stone-50 dark:text-stone-900'
                          : 'text-stone-500 dark:text-stone-400 hover:bg-stone-200/60 dark:hover:bg-stone-800/70'
                      }`}
                    >
                      {mood}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        )}

        {/* List Meta & Sort Row */}
        <div className="flex items-center justify-between text-[11px] text-stone-500 dark:text-stone-400 px-0.5">
          <span className="font-mono">
            {visibleNotes.length} {visibleNotes.length === 1 ? 'entry' : 'entries'}
          </span>
          <div className="flex items-center gap-1">
            <select
              value={sortBy}
              onChange={(e) => onSortByChange(e.target.value as 'createdAt' | 'updatedAt' | 'title')}
              aria-label="Sort entries by"
              className="bg-transparent border-none outline-none text-[11px] font-medium text-stone-500 dark:text-stone-400 hover:text-stone-800 dark:hover:text-stone-200 cursor-pointer p-0 pr-1 focus:ring-0"
            >
              <option value="updatedAt" className="bg-white dark:bg-stone-900">Updated</option>
              <option value="createdAt" className="bg-white dark:bg-stone-900">Created</option>
              <option value="title" className="bg-white dark:bg-stone-900">Title</option>
            </select>
            <button
              onClick={() => onSortOrderChange(sortOrder === 'asc' ? 'desc' : 'asc')}
              className="p-1 rounded hover:bg-stone-200/60 dark:hover:bg-stone-800/80 text-stone-500 dark:text-stone-400 transition-colors"
              title={sortOrder === 'asc' ? 'Ascending' : 'Descending'}
              aria-label={sortOrder === 'asc' ? 'Sort descending' : 'Sort ascending'}
            >
              {sortOrder === 'asc' ? <ArrowUpIcon className="w-3 h-3" /> : <ArrowDownIcon className="w-3 h-3" />}
            </button>
          </div>
        </div>
      </div>

      {/* Notes List */}
      <div className="flex-1 overflow-y-auto px-2 py-2 space-y-0.5">
        {visibleNotes.length === 0 ? (
          <div className="text-center py-14 px-4">
            <p className="text-sm font-medium text-stone-500 dark:text-stone-400">
              {hasActiveFilters
                ? 'No matching entries'
                : appMode === 'novel'
                  ? `No ${activeNovelCategory}s yet`
                  : 'No entries yet'}
            </p>
            <p className="text-xs text-stone-400 dark:text-stone-500 mt-1">
              {hasActiveFilters
                ? 'Try adjusting your search or filters.'
                : 'Create your first entry to begin writing.'}
            </p>
            {hasActiveFilters ? (
              <button
                onClick={() => {
                  onSearchChange('');
                  onMoodFilterChange(null);
                  if (showFavorites) onToggleFavoritesFilter();
                }}
                className="mt-3 text-xs font-semibold text-accent hover:underline"
              >
                Clear filters
              </button>
            ) : (
              <button
                onClick={() => onAddNote(appMode === 'novel' ? activeNovelCategory : undefined)}
                className="mt-3 px-3 py-1.5 text-xs btn-secondary inline-flex items-center gap-1.5"
              >
                <PlusIcon className="w-3.5 h-3.5" />
                <span>New entry</span>
              </button>
            )}
          </div>
        ) : (
          <AnimatePresence initial={false}>
            {visibleNotes.map((note) => {
              const latestMood =
                note.moodHistory && note.moodHistory.length > 0
                  ? note.moodHistory[note.moodHistory.length - 1]
                  : null;
              const moodColor = latestMood?.color || (note.mood ? '#e11d48' : undefined);
              const moodText = latestMood?.mood || note.mood;
              const isSelected = selectedNoteId === note.id;
              const isConfirmingDelete = confirmDeleteId === note.id;
              const snippet = note.content ? stripMarkdown(note.content) : '';

              return (
                <motion.div
                  key={note.id}
                  layout="position"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.16 }}
                  onClick={() => {
                    if (!isConfirmingDelete) onSelectNote(note.id);
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectNote(note.id);
                    }
                  }}
                  className={`group relative rounded-xl px-3 py-2.5 cursor-pointer transition-colors border ${
                    isSelected
                      ? 'bg-white dark:bg-stone-800/90 border-stone-200/90 dark:border-stone-700/70 shadow-sm'
                      : 'bg-transparent border-transparent hover:bg-stone-200/45 dark:hover:bg-stone-800/40'
                  }`}
                >
                  {/* Active Accent Indicator */}
                  {isSelected && (
                    <span
                      className="absolute left-0 top-2.5 bottom-2.5 w-[3px] rounded-r-full bg-accent"
                      aria-hidden="true"
                    />
                  )}

                  {/* Row 1: Title + Date / Inline Delete Confirm */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      {moodText && moodColor && (
                        <span title={`Mood: ${moodText}`} className="flex-shrink-0 flex items-center">
                          {getMoodIcon(moodText, 'w-3.5 h-3.5', {
                            color: moodColor,
                            backgroundColor: ['sun', 'cloud', 'moon', 'zap', 'heart'].some(k => moodText.toLowerCase().includes(k)) ? undefined : moodColor,
                          })}
                        </span>
                      )}
                      <h3
                        className={`text-sm font-semibold truncate ${
                          isSelected
                            ? 'text-stone-900 dark:text-stone-50'
                            : 'text-stone-800 dark:text-stone-200'
                        }`}
                      >
                        {note.title || 'Untitled'}
                      </h3>
                    </div>
                    <span className="text-[11px] font-mono text-stone-400 dark:text-stone-500 flex-shrink-0 mt-0.5">
                      {formatDate(note.updatedAt)}
                    </span>
                  </div>

                  {/* Row 2: Snippet */}
                  <p className="text-xs text-stone-500 dark:text-stone-400 line-clamp-2 leading-relaxed mt-1 min-h-[1rem]">
                    {snippet || <span className="italic opacity-60">Empty entry</span>}
                  </p>

                  {/* Row 3: Meta Pills & Hover Actions (no overlap!) */}
                  <div className="flex items-center justify-between gap-2 mt-2 min-h-[1.25rem]">
                    <div className="flex items-center gap-1.5 min-w-0 overflow-hidden">
                      {note.isShared && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-medium text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-1.5 py-0.5 rounded border border-emerald-200/70 dark:border-emerald-800/50 flex-shrink-0">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                          Shared
                        </span>
                      )}
                      {note.mood && (
                        <span
                          className="text-[10px] font-medium px-1.5 py-0.5 rounded capitalize truncate"
                          style={
                            moodColor
                              ? { backgroundColor: `${moodColor}18`, color: moodColor }
                              : undefined
                          }
                        >
                          {note.mood}
                        </span>
                      )}
                      {!note.mood && note.tags?.slice(0, 2).map((tag, i) => (
                        <span
                          key={i}
                          className="text-[10px] text-stone-500 dark:text-stone-400 bg-stone-200/50 dark:bg-stone-800/80 px-1.5 py-0.5 rounded truncate"
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>

                    {isConfirmingDelete ? (
                      <div
                        className="flex items-center gap-1 flex-shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          onClick={() => setConfirmDeleteId(null)}
                          className="text-[10px] font-medium px-1.5 py-0.5 rounded text-stone-500 hover:bg-stone-200 dark:hover:bg-stone-700"
                        >
                          Cancel
                        </button>
                        <button
                          onClick={(e) => {
                            setConfirmDeleteId(null);
                            onDeleteNote(note.id, e);
                          }}
                          className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-rose-600 text-white hover:bg-rose-700"
                        >
                          Delete
                        </button>
                      </div>
                    ) : (
                      <div
                        className={`flex items-center gap-0.5 flex-shrink-0 transition-opacity ${
                          isSelected || note.isFavorite || note.isShared
                            ? 'opacity-100'
                            : 'opacity-0 group-hover:opacity-100 focus-within:opacity-100'
                        }`}
                      >
                        {onOpenShare && (
                          <button
                            onClick={(e) => onOpenShare(note, e)}
                            className={`p-1 rounded transition-colors ${
                              note.isShared
                                ? 'text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40'
                                : 'text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 hover:bg-stone-200/60 dark:hover:bg-stone-700/60'
                            }`}
                            title={note.isShared ? 'Manage shared link' : 'Share as E-Book'}
                            aria-label="Share entry"
                          >
                            <ShareIcon className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          onClick={(e) => onToggleFavorite(note.id, e)}
                          className={`p-1 rounded transition-colors ${
                            note.isFavorite
                              ? 'text-amber-500 hover:bg-amber-50 dark:hover:bg-amber-950/30'
                              : 'text-stone-400 hover:text-amber-500 hover:bg-stone-200/60 dark:hover:bg-stone-700/60'
                          }`}
                          title={note.isFavorite ? 'Remove from favorites' : 'Add to favorites'}
                          aria-label={note.isFavorite ? 'Unfavorite' : 'Favorite'}
                        >
                          <StarIcon className="w-3.5 h-3.5" filled={note.isFavorite} />
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setConfirmDeleteId(note.id);
                          }}
                          className="p-1 rounded text-stone-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
                          title="Delete entry"
                          aria-label="Delete entry"
                        >
                          <TrashIcon className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        )}
      </div>

      {/* Desktop Footer: User + Theme Controls */}
      {user && (
        <div className="hidden md:block px-4 py-3 border-t border-stone-200/70 dark:border-stone-800/70 space-y-2.5">
          {/* Aura Theme Swatches */}
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-stone-500 dark:text-stone-400">Theme</span>
            <div className="flex items-center gap-2">
              {AURA_THEMES.map((t) => {
                const isSelected = currentTheme === t.id;
                return (
                  <button
                    key={t.id}
                    onClick={() => onThemeChange(t.id)}
                    aria-label={`${t.label} theme`}
                    aria-pressed={isSelected}
                    title={t.label}
                    className={`w-4 h-4 rounded-full transition-transform ${
                      isSelected
                        ? 'scale-110 ring-2 ring-offset-2 ring-stone-400 dark:ring-stone-500 ring-offset-[var(--bg-sidebar)]'
                        : 'opacity-75 hover:opacity-100 hover:scale-110'
                    }`}
                    style={{ backgroundColor: t.color }}
                  />
                );
              })}
            </div>
          </div>

          {/* Profile Row */}
          <div className="flex items-center gap-2.5">
            {user.photoURL ? (
              <img
                src={user.photoURL}
                alt={user.displayName || 'User'}
                className="w-7 h-7 rounded-full border border-stone-200/80 dark:border-stone-700/70 object-cover flex-shrink-0"
              />
            ) : (
              <div className="w-7 h-7 rounded-full bg-stone-200 dark:bg-stone-800 flex items-center justify-center text-stone-700 dark:text-stone-200 font-semibold text-xs flex-shrink-0">
                {user.displayName ? user.displayName[0].toUpperCase() : 'U'}
              </div>
            )}
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-stone-800 dark:text-stone-200 truncate">
                {user.displayName || 'Writer'}
              </p>
              <p className="text-[10px] text-stone-400 dark:text-stone-500 truncate">
                {user.email}
              </p>
            </div>

            <button
              onClick={toggleTheme}
              className="p-1.5 rounded-lg text-stone-500 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100 hover:bg-stone-200/60 dark:hover:bg-stone-800/80 transition-colors"
              title={isDarkMode ? 'Switch to light mode' : 'Switch to dark mode'}
              aria-label={isDarkMode ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {isDarkMode ? <SunIcon className="w-4 h-4" /> : <MoonIcon className="w-4 h-4" />}
            </button>
            <button
              onClick={handleSignOut}
              className="p-1.5 rounded-lg text-stone-500 dark:text-stone-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
              title="Sign out"
              aria-label="Sign out"
            >
              <LogOutIcon className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </aside>
  );
};

export default Sidebar;
