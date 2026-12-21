import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { onAuthStateChanged, User } from 'firebase/auth';
import { doc, setDoc, onSnapshot, collection, query, where, deleteDoc } from 'firebase/firestore';
import { auth, db } from './services/firebase';
import Sidebar from './components/Sidebar';
import Editor from './components/Editor';
import Login from './components/Login';
import MobileSettings from './components/MobileSettings';
import EBookReader from './components/EBookReader';
import ShareModal from './components/ShareModal';
import { sharePiece, unsharePiece } from './services/shareService';
import { motion, AnimatePresence } from 'framer-motion';
import { Note } from './types';
import { BookIcon, StarIcon, PlusIcon, PenIcon, SettingsIcon, FeatherIcon } from './components/Icons';

const STORAGE_KEY = 'atheria-journal-notes';
const LEGACY_STORAGE_KEY = 'serenity-journal-notes';

const App: React.FC = () => {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [notes, setNotes] = useState<Note[]>([]);
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [moodFilter, setMoodFilter] = useState<string | null>(null);
  const [showFavorites, setShowFavorites] = useState(false);
  const [appMode, setAppMode] = useState<'journal' | 'novel'>('journal');
  const [savingStatus, setSavingStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [isReadingMode, setIsReadingMode] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const saveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  // Sharing & E-Book Reader Route Detection
  const [readingSharedPieceId, setReadingSharedPieceId] = useState<string | null>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const readId = params.get('read') || params.get('share');
      if (readId) return readId;

      const hash = window.location.hash;
      const match = hash.match(/#\/(?:read|share)\/([^&?]+)/);
      if (match) return match[1];
    } catch {}
    return null;
  });

  const [sharingNote, setSharingNote] = useState<Note | null>(null);
  const [mobileTab, setMobileTab] = useState<'journal' | 'favorites' | 'novel' | 'settings'>('journal');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  // Global keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsReadingMode(false);
        setIsSidebarCollapsed(false);
        setTimeout(() => searchInputRef.current?.focus(), 0);
      } else if ((e.metaKey || e.ctrlKey) && e.key === '\\') {
        e.preventDefault();
        setIsSidebarCollapsed((prev) => !prev);
      } else if (e.key === 'Escape') {
        if (sharingNote) {
          setSharingNote(null);
        } else if (isSidebarOpen) {
          setIsSidebarOpen(false);
        } else if (isReadingMode) {
          setIsReadingMode(false);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [sharingNote, isSidebarOpen, isReadingMode]);

  // Keep mobileTab and showFavorites / appMode in sync
  useEffect(() => {
    if (mobileTab === 'favorites') {
      setShowFavorites(true);
    } else if (mobileTab !== 'settings') {
      setShowFavorites(false);
      if (appMode === 'journal' && mobileTab !== 'journal') {
        setMobileTab('journal');
      } else if (appMode === 'novel' && mobileTab !== 'novel') {
        setMobileTab('novel');
      }
    }
  }, [appMode, mobileTab]);

  const handleMobileTabChange = (tab: 'journal' | 'favorites' | 'novel' | 'settings') => {
    setMobileTab(tab);
    setIsSidebarOpen(false);
    if (tab === 'journal' || tab === 'novel') {
      setAppMode(tab);
      setShowFavorites(false);
    } else if (tab === 'favorites') {
      setShowFavorites(true);
    }
  };

  // Calculate Streak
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

  // Theme State
  const [isDarkMode, setIsDarkMode] = useState(() => {
    const savedTheme = localStorage.getItem('atheria-theme');
    if (savedTheme) return savedTheme === 'dark';
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  });

  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('atheria-theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('atheria-theme', 'light');
    }
  }, [isDarkMode]);

  const toggleTheme = () => setIsDarkMode((prev) => !prev);

  const [theme, setTheme] = useState(() => {
    return localStorage.getItem('atheria-color-theme') || 'stone';
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('atheria-color-theme', theme);
  }, [theme]);

  // Sorting State
  const [sortBy, setSortBy] = useState<'createdAt' | 'updatedAt' | 'title'>('updatedAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  // Reset selection when switching modes
  useEffect(() => {
    setSelectedNoteId(null);
    setSearchTerm('');
    setMoodFilter(null);
    setShowFavorites(false);
  }, [appMode]);

  // Auth Listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthLoading(false);
    });
    return () => unsubscribe();
  }, []);

  // Sync / Load Notes from Firestore
  useEffect(() => {
    if (!user) {
      setNotes([]);
      return;
    }

    const q = query(collection(db, 'notes'), where('userId', '==', user.uid));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const fetchedNotes = snapshot.docs.map((d) => d.data() as Note);

      setNotes((prevNotes) => {
        const localNotesMap = new Map(prevNotes.map((n) => [n.id, n]));
        return fetchedNotes.map((serverNote) => {
          const localNote = localNotesMap.get(serverNote.id);
          if (localNote && localNote.updatedAt > serverNote.updatedAt) {
            return localNote;
          }
          return serverNote;
        });
      });
    });

    return () => unsubscribe();
  }, [user]);

  const saveNoteToFirestore = async (note: Note) => {
    if (!user) return;
    try {
      const noteToSave = Object.entries(note).reduce((acc, [key, value]) => {
        if (value !== undefined) acc[key] = value;
        return acc;
      }, {} as Record<string, any>);

      await setDoc(doc(db, 'notes', note.id), { ...noteToSave, userId: user.uid }, { merge: true });

      if (note.isShared) {
        await sharePiece(note, user);
      }
    } catch (error) {
      console.error('Error saving note: ', error);
      throw error;
    }
  };

  const debouncedSave = useCallback(
    (note: Note) => {
      if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
      setSavingStatus('saving');

      saveTimeoutRef.current = setTimeout(async () => {
        try {
          await saveNoteToFirestore(note);
          setSavingStatus('saved');
          setTimeout(() => setSavingStatus('idle'), 2000);
        } catch {
          setSavingStatus('error');
        }
      }, 500);
    },
    [user]
  );

  // Warn before closing tab with unsaved changes
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (savingStatus === 'saving' || saveTimeoutRef.current) {
        e.preventDefault();
        e.returnValue = '';
        return '';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [savingStatus]);

  // Load notes from local storage on mount
  useEffect(() => {
    const savedNotes = localStorage.getItem(STORAGE_KEY);
    if (savedNotes) {
      try {
        setNotes(JSON.parse(savedNotes));
        return;
      } catch (e) {
        console.error('Failed to parse notes from new key', e);
      }
    }
    const legacyNotes = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (legacyNotes) {
      try {
        setNotes(JSON.parse(legacyNotes));
      } catch (e) {
        console.error('Failed to parse notes from legacy key', e);
      }
    }
  }, []);

  useEffect(() => {
    if (user) {
      localStorage.setItem(`${STORAGE_KEY}-${user.uid}`, JSON.stringify(notes));
    }
  }, [notes, user]);

  const createNote = (novelCategory?: 'chapter' | 'character' | 'location' | 'lore' | 'idea') => {
    const newNote: Note = {
      id: uuidv4(),
      title: '',
      content: '',
      createdAt: Date.now(),
      updatedAt: Date.now(),
      tags: [],
      isFavorite: false,
      type: appMode,
      novelCategory: appMode === 'novel' ? novelCategory || 'chapter' : undefined,
    };

    setNotes((prev) => [newNote, ...prev]);
    saveNoteToFirestore(newNote);

    setSelectedNoteId(newNote.id);
    if (mobileTab === 'settings') setMobileTab(appMode);
    setSearchTerm('');
    setMoodFilter(null);
    setShowFavorites(false);
    setSortBy('createdAt');
    setSortOrder('desc');
  };

  const importNote = (title: string, content: string, date: number) => {
    const newNote: Note = {
      id: uuidv4(),
      title,
      content,
      createdAt: date,
      updatedAt: Date.now(),
      tags: [],
      isFavorite: false,
      type: appMode,
    };

    setNotes((prev) => [newNote, ...prev]);
    saveNoteToFirestore(newNote);

    setSelectedNoteId(newNote.id);
    if (mobileTab === 'settings') setMobileTab(appMode);
    setSearchTerm('');
    setMoodFilter(null);
    setShowFavorites(false);
    setSortBy('createdAt');
    setSortOrder('desc');
  };

  const updateNote = useCallback(
    (updates: Partial<Note>) => {
      if (!selectedNoteId) return;
      setNotes((prevNotes) =>
        prevNotes.map((note) => {
          if (note.id === selectedNoteId) {
            const updatedNote = { ...note, ...updates, updatedAt: Date.now() };
            debouncedSave(updatedNote);
            return updatedNote;
          }
          return note;
        })
      );
    },
    [selectedNoteId, debouncedSave]
  );

  const toggleFavorite = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const noteToUpdate = notes.find((n) => n.id === id);
    if (noteToUpdate) {
      const updatedNote = { ...noteToUpdate, isFavorite: !noteToUpdate.isFavorite };
      setNotes((prev) => prev.map((n) => (n.id === id ? updatedNote : n)));
      saveNoteToFirestore(updatedNote);
    }
  };

  const deleteNote = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const targetNote = notes.find((n) => n.id === id);
    setNotes((prevNotes) => prevNotes.filter((n) => n.id !== id));
    if (selectedNoteId === id) {
      setSelectedNoteId(null);
    }

    if (user) {
      try {
        await deleteDoc(doc(db, 'notes', id));
        if (targetNote?.isShared) {
          await unsharePiece(id);
        }
      } catch (err) {
        console.error('Failed to delete', err);
      }
    }
  };

  const handleOpenShare = (note: Note, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setSharingNote(note);
  };

  const availableMoods = useMemo(() => {
    const moods = new Set<string>();
    notes.forEach((note) => {
      if (note.mood) moods.add(note.mood);
    });
    return Array.from(moods).sort();
  }, [notes]);

  const sortedFilteredNotes = useMemo(() => {
    const queryLower = searchTerm.toLowerCase();
    const filtered = notes.filter((note) => {
      const matchesSearch =
        note.title.toLowerCase().includes(queryLower) ||
        note.content.toLowerCase().includes(queryLower) ||
        note.tags.some((tag) => tag.toLowerCase().includes(queryLower));

      const matchesMood = moodFilter ? note.mood === moodFilter : true;
      const matchesFavorite = showFavorites ? note.isFavorite : true;
      const matchesType =
        appMode === 'novel' ? note.type === 'novel' : !note.type || note.type === 'journal';

      return matchesSearch && matchesMood && matchesFavorite && matchesType;
    });

    return filtered.sort((a, b) => {
      let comparison = 0;
      switch (sortBy) {
        case 'title':
          comparison = (a.title || '').localeCompare(b.title || '');
          break;
        case 'createdAt':
          comparison = a.createdAt - b.createdAt;
          break;
        case 'updatedAt':
          comparison = a.updatedAt - b.updatedAt;
          break;
      }
      return sortOrder === 'asc' ? comparison : -comparison;
    });
  }, [notes, searchTerm, moodFilter, showFavorites, sortBy, sortOrder, appMode]);

  const selectedNote = notes.find((n) => n.id === selectedNoteId);

  // Auto-select the first note if none is selected
  useEffect(() => {
    if (!selectedNoteId && sortedFilteredNotes.length > 0 && mobileTab !== 'settings') {
      setSelectedNoteId(sortedFilteredNotes[0].id);
    }
  }, [sortedFilteredNotes, selectedNoteId, mobileTab]);

  // 1. Public E-Book Reader Route
  if (readingSharedPieceId) {
    return (
      <EBookReader
        pieceId={readingSharedPieceId}
        onExit={() => {
          setReadingSharedPieceId(null);
          const cleanUrl = window.location.origin + window.location.pathname;
          window.history.pushState(null, '', cleanUrl);
        }}
        isAuthorLoggedIn={!!user && notes.some((n) => n.id === readingSharedPieceId)}
      />
    );
  }

  // 2. Auth Loading State
  if (authLoading) {
    return (
      <div className="flex h-screen w-screen surface-sidebar items-center justify-center">
        <div className="flex flex-col items-center gap-3 animate-pulse">
          <div className="w-10 h-10 rounded-xl bg-stone-200 dark:bg-stone-800" />
          <div className="h-3 w-24 bg-stone-200 dark:bg-stone-800 rounded-full" />
        </div>
      </div>
    );
  }

  // 3. Unauthenticated State
  if (!user) {
    return <Login />;
  }

  const sidebarProps = {
    notes: sortedFilteredNotes,
    selectedNoteId,
    onDeleteNote: deleteNote,
    onToggleFavorite: toggleFavorite,
    onOpenShare: handleOpenShare,
    searchTerm,
    onSearchChange: setSearchTerm,
    searchInputRef,
    moodFilter,
    onMoodFilterChange: setMoodFilter,
    showFavorites,
    onToggleFavoritesFilter: () => setShowFavorites((prev) => !prev),
    availableMoods,
    sortBy,
    onSortByChange: setSortBy,
    sortOrder,
    onSortOrderChange: setSortOrder,
    user,
    isDarkMode,
    toggleTheme,
    currentTheme: theme,
    onThemeChange: setTheme,
    appMode,
    onAppModeChange: setAppMode,
    mobileTab,
  };

  const isMobileSettingsOpen = mobileTab === 'settings';

  // 4. Main Workspace
  return (
    <div className="flex h-screen w-screen surface-canvas text-stone-900 dark:text-stone-100 font-sans overflow-hidden transition-colors duration-200">
      {/* Desktop Collapsible Sidebar */}
      {!isReadingMode && !isSidebarCollapsed && (
        <div className="hidden md:block w-72 lg:w-80 h-full flex-shrink-0">
          <Sidebar
            {...sidebarProps}
            onSelectNote={setSelectedNoteId}
            onAddNote={createNote}
            onImportNote={importNote}
          />
        </div>
      )}

      {/* Mobile Sidebar Drawer */}
      <AnimatePresence>
        {!isReadingMode && isSidebarOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsSidebarOpen(false)}
              className="fixed inset-0 bg-stone-950/40 backdrop-blur-sm z-40 md:hidden"
            />
            <motion.div
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', damping: 30, stiffness: 320 }}
              className="fixed inset-y-0 left-0 w-[85vw] max-w-[320px] h-full z-50 md:hidden shadow-2xl"
            >
              <Sidebar
                {...sidebarProps}
                onSelectNote={(id) => {
                  setSelectedNoteId(id);
                  setMobileTab(appMode);
                  setIsSidebarOpen(false);
                }}
                onAddNote={(cat) => {
                  createNote(cat);
                  setIsSidebarOpen(false);
                }}
                onImportNote={(t, c, d) => {
                  importNote(t, c, d);
                  setIsSidebarOpen(false);
                }}
                onClose={() => setIsSidebarOpen(false)}
              />
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Mobile Settings View (replaces editor on mobile when Settings tab is active) */}
      {!isReadingMode && isMobileSettingsOpen && (
        <MobileSettings
          user={user}
          streak={streak}
          isDarkMode={isDarkMode}
          toggleTheme={toggleTheme}
          currentTheme={theme}
          onThemeChange={setTheme}
        />
      )}

      {/* Main Editor Area (hidden on mobile when Settings tab is active) */}
      <div className={`${!isReadingMode && isMobileSettingsOpen ? 'hidden md:flex' : 'flex'} flex-1 h-full min-w-0`}>
        {selectedNote ? (
          <Editor
            note={selectedNote}
            onChange={updateNote}
            savingStatus={savingStatus}
            isReadingMode={isReadingMode}
            onToggleReadingMode={() => setIsReadingMode((prev) => !prev)}
            isSidebarCollapsed={isSidebarCollapsed}
            onToggleSidebarCollapse={() => setIsSidebarCollapsed((prev) => !prev)}
            onBack={() => setSelectedNoteId(null)}
            onToggleSidebar={() => setIsSidebarOpen((prev) => !prev)}
            onOpenShare={() => handleOpenShare(selectedNote)}
            onOpenEBookPreview={() => setReadingSharedPieceId(selectedNote.id)}
          />
        ) : (
          <main className="flex flex-1 flex-col items-center justify-center surface-canvas px-6 text-center">
            <div className="w-14 h-14 mb-5 rounded-2xl paper-card flex items-center justify-center text-stone-500 dark:text-stone-400">
              <FeatherIcon className="w-6 h-6" />
            </div>
            <h2 className="text-2xl font-serif font-bold text-stone-900 dark:text-stone-100 mb-2">
              {appMode === 'novel' ? 'Your Manuscript' : 'Your Journal'}
            </h2>
            <p className="max-w-sm text-sm text-stone-500 dark:text-stone-400 mb-6 leading-relaxed">
              {appMode === 'novel'
                ? 'Start a new chapter, character sheet, or world-building note.'
                : 'Capture a thought, reflection, or daily entry in a quiet space.'}
            </p>
            <button
              onClick={() => createNote()}
              className="btn-primary px-5 py-2.5 text-sm inline-flex items-center gap-2"
            >
              <PlusIcon className="w-4 h-4" />
              <span>{appMode === 'novel' ? 'New Chapter' : 'New Entry'}</span>
            </button>
          </main>
        )}
      </div>

      {/* Mobile Floating Bottom Navigation */}
      {!isReadingMode && (
        <nav
          aria-label="Primary navigation"
          className="fixed bottom-4 left-4 right-4 z-30 md:hidden flex items-center justify-between paper-card px-2 py-1.5 backdrop-blur-xl bg-white/90 dark:bg-stone-900/90 shadow-lg"
        >
          {([
            { id: 'journal', label: 'Journal', icon: BookIcon },
            { id: 'favorites', label: 'Saved', icon: StarIcon },
          ] as const).map(({ id, label, icon: Icon }) => {
            const active = mobileTab === id;
            return (
              <button
                key={id}
                onClick={() => handleMobileTabChange(id)}
                className={`flex-1 flex flex-col items-center gap-0.5 py-1.5 rounded-lg transition-colors ${
                  active ? 'text-stone-900 dark:text-stone-50' : 'text-stone-400 dark:text-stone-500'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[10px] font-medium">{label}</span>
              </button>
            );
          })}

          <button
            onClick={() => createNote()}
            className="mx-1 w-11 h-11 btn-primary rounded-full flex items-center justify-center shadow-md flex-shrink-0"
            aria-label="New Entry"
          >
            <PlusIcon className="w-5 h-5" />
          </button>

          {([
            { id: 'novel', label: 'Novel', icon: PenIcon },
            { id: 'settings', label: 'Settings', icon: SettingsIcon },
          ] as const).map(({ id, label, icon: Icon }) => {
            const active = mobileTab === id;
            return (
              <button
                key={id}
                onClick={() => handleMobileTabChange(id)}
                className={`flex-1 flex flex-col items-center gap-0.5 py-1.5 rounded-lg transition-colors ${
                  active ? 'text-stone-900 dark:text-stone-50' : 'text-stone-400 dark:text-stone-500'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[10px] font-medium">{label}</span>
              </button>
            );
          })}
        </nav>
      )}

      {/* Share Modal */}
      {sharingNote && user && (
        <ShareModal
          note={sharingNote}
          user={user}
          isOpen={!!sharingNote}
          onClose={() => setSharingNote(null)}
          onUpdateNote={(updates) => {
            updateNote(updates);
            setSharingNote((prev) => (prev ? { ...prev, ...updates } : null));
          }}
          onOpenPreview={(noteId) => {
            setSharingNote(null);
            setReadingSharedPieceId(noteId);
          }}
        />
      )}
    </div>
  );
};

export default App;
