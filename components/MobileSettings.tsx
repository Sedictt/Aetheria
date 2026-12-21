import React from 'react';
import { User, signOut } from 'firebase/auth';
import { auth } from '../services/firebase';
import { SunIcon, MoonIcon, FlameIcon, LogOutIcon } from './Icons';

interface MobileSettingsProps {
  user: User | null;
  streak: number;
  isDarkMode: boolean;
  toggleTheme: () => void;
  currentTheme: string;
  onThemeChange: (theme: string) => void;
}

const AURA_THEMES = [
  { id: 'stone', color: '#8f8980', label: 'Stone' },
  { id: 'rose', color: '#e11d48', label: 'Rose' },
  { id: 'lavender', color: '#7c3aed', label: 'Lavender' },
  { id: 'midnight', color: '#2563eb', label: 'Midnight' },
  { id: 'forest', color: '#16a34a', label: 'Forest' },
];

const MobileSettings: React.FC<MobileSettingsProps> = ({
  user,
  streak,
  isDarkMode,
  toggleTheme,
  currentTheme,
  onThemeChange,
}) => {
  const handleSignOut = () => {
    signOut(auth).catch((error) => console.error('Error signing out', error));
  };

  return (
    <div className="w-full h-full overflow-y-auto surface-sidebar px-5 pt-8 pb-32 md:hidden flex flex-col transition-colors duration-200">
      <header className="mb-6">
        <h2 className="text-2xl font-serif font-bold text-stone-900 dark:text-stone-50 tracking-tight">
          Settings
        </h2>
        <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
          Customize your writing space
        </p>
      </header>

      <div className="space-y-4">
        {/* Profile Card */}
        {user && (
          <section className="paper-card p-5 flex items-center gap-3.5">
            {user.photoURL ? (
              <img
                src={user.photoURL}
                alt={user.displayName || 'User'}
                className="w-12 h-12 rounded-full border border-stone-200 dark:border-stone-700 object-cover flex-shrink-0"
              />
            ) : (
              <div className="w-12 h-12 rounded-full bg-stone-200 dark:bg-stone-800 flex items-center justify-center text-stone-700 dark:text-stone-200 font-bold text-lg flex-shrink-0">
                {user.displayName ? user.displayName[0].toUpperCase() : 'U'}
              </div>
            )}
            <div className="flex-1 min-w-0">
              <h3 className="text-base font-serif font-bold text-stone-900 dark:text-stone-100 truncate">
                {user.displayName || 'Writer'}
              </h3>
              <p className="text-xs text-stone-500 dark:text-stone-400 font-mono truncate">
                {user.email}
              </p>
            </div>
          </section>
        )}

        {/* Streak Card */}
        <section className="paper-card p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200/70 dark:border-amber-900/50 flex items-center justify-center flex-shrink-0">
            <FlameIcon className="w-5 h-5 fill-amber-500 text-amber-500" />
          </div>
          <div>
            <h4 className="text-sm font-semibold text-stone-900 dark:text-stone-100">
              {streak > 0 ? `${streak}-day writing streak` : 'Start your streak'}
            </h4>
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
              {streak > 0
                ? 'Consistent writing builds clarity.'
                : 'Write an entry today to begin tracking.'}
            </p>
          </div>
        </section>

        {/* Appearance Card */}
        <section className="paper-card p-4 space-y-4">
          <h4 className="text-xs font-semibold text-stone-500 dark:text-stone-400 uppercase tracking-wider">
            Appearance
          </h4>

          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-stone-800 dark:text-stone-200">Color mode</span>
            <div className="flex items-center p-0.5 rounded-lg bg-stone-100 dark:bg-stone-900 border border-stone-200/80 dark:border-stone-800">
              <button
                onClick={() => isDarkMode && toggleTheme()}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                  !isDarkMode
                    ? 'bg-white text-stone-900 shadow-sm'
                    : 'text-stone-400 hover:text-stone-200'
                }`}
              >
                <SunIcon className="w-3.5 h-3.5" />
                <span>Light</span>
              </button>
              <button
                onClick={() => !isDarkMode && toggleTheme()}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                  isDarkMode
                    ? 'bg-stone-800 text-stone-100 shadow-sm'
                    : 'text-stone-500 hover:text-stone-800'
                }`}
              >
                <MoonIcon className="w-3.5 h-3.5" />
                <span>Dark</span>
              </button>
            </div>
          </div>

          <div className="pt-3 border-t border-stone-200/60 dark:border-stone-800/60">
            <span className="text-sm font-medium text-stone-800 dark:text-stone-200 block mb-3">
              Aura theme
            </span>
            <div className="grid grid-cols-5 gap-2">
              {AURA_THEMES.map((t) => {
                const isSelected = currentTheme === t.id;
                return (
                  <button
                    key={t.id}
                    onClick={() => onThemeChange(t.id)}
                    aria-pressed={isSelected}
                    className={`flex flex-col items-center gap-1.5 py-2.5 px-1 rounded-xl border transition-colors ${
                      isSelected
                        ? 'bg-stone-100 dark:bg-stone-800 border-stone-300 dark:border-stone-600'
                        : 'bg-transparent border-transparent hover:bg-stone-100/60 dark:hover:bg-stone-800/50'
                    }`}
                  >
                    <span
                      className={`w-5 h-5 rounded-full flex items-center justify-center ${
                        isSelected ? 'ring-2 ring-offset-2 ring-stone-400 dark:ring-stone-500 ring-offset-[var(--bg-elevated)]' : ''
                      }`}
                      style={{ backgroundColor: t.color }}
                    />
                    <span className="text-[11px] font-medium text-stone-600 dark:text-stone-300">
                      {t.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Sign Out */}
        {user && (
          <button
            onClick={handleSignOut}
            className="w-full py-2.5 px-4 rounded-xl text-sm font-medium text-rose-600 dark:text-rose-400 bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200/70 dark:border-rose-900/50 hover:bg-rose-100 dark:hover:bg-rose-950/50 transition-colors flex items-center justify-center gap-2"
          >
            <LogOutIcon className="w-4 h-4" />
            <span>Sign out</span>
          </button>
        )}
      </div>
    </div>
  );
};

export default MobileSettings;
