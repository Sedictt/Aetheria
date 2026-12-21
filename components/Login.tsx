import React, { useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { auth, googleProvider } from '../services/firebase';
import { motion } from 'framer-motion';

const Login: React.FC = () => {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLogin = async () => {
    setError(null);
    setIsLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      console.error('Error signing in with Google', err);
      setError('Could not sign in with Google. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-screen w-screen surface-sidebar items-center justify-center font-sans px-5 py-12 overflow-hidden transition-colors duration-200">
      {/* Subtle literary paper warmth */}
      <div
        className="pointer-events-none absolute inset-0 opacity-40 dark:opacity-20"
        style={{
          backgroundImage:
            'radial-gradient(ellipse 60% 50% at 50% 0%, rgb(var(--accent) / 0.14), transparent)',
        }}
      />

      <motion.main
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: 'easeOut' }}
        className="relative z-10 w-full max-w-sm paper-card p-8 sm:p-10 text-center"
      >
        <div className="w-16 h-16 mx-auto mb-6 rounded-2xl overflow-hidden border border-stone-200/80 dark:border-stone-700/60 bg-white dark:bg-stone-800 shadow-sm">
          <img
            src="/logo.png"
            alt="Atheria Logo"
            className="w-full h-full object-cover"
          />
        </div>

        <h1 className="text-3xl font-serif font-bold text-stone-900 dark:text-stone-50 tracking-tight mb-2">
          Atheria
        </h1>

        <p className="text-sm text-stone-500 dark:text-stone-400 leading-relaxed mb-8">
          A quiet place for daily reflection, notes, and long-form writing.
        </p>

        {error && (
          <div
            role="alert"
            className="mb-4 px-3 py-2 rounded-lg text-xs text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 border border-rose-200/80 dark:border-rose-800/50"
          >
            {error}
          </div>
        )}

        <button
          onClick={handleLogin}
          disabled={isLoading}
          className="w-full flex items-center justify-center gap-3 btn-secondary py-3 px-4 text-sm font-semibold disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {isLoading ? (
            <span className="w-4 h-4 rounded-full border-2 border-stone-400 border-t-stone-800 dark:border-stone-500 dark:border-t-stone-100 animate-spin" />
          ) : (
            <img
              src="https://www.google.com/favicon.ico"
              alt=""
              className="w-4 h-4"
            />
          )}
          <span>{isLoading ? 'Signing in...' : 'Continue with Google'}</span>
        </button>

        <p className="mt-6 text-[11px] text-stone-400 dark:text-stone-500">
          Your entries sync privately to your account.
        </p>
      </motion.main>
    </div>
  );
};

export default Login;
