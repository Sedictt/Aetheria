import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Note, MoodEntry } from '../types';
import { BrainIcon, SparklesIcon, XIcon } from './Icons';
import { motion } from 'framer-motion';

interface AIInsightsProps {
  note: Note;
  isOpen: boolean;
  onClose: () => void;
  onUpdateNote: (updates: Partial<Note>) => void;
}

const MoodTimeline: React.FC<{ history: MoodEntry[] }> = ({ history }) => {
  if (history.length < 2) return null;

  const width = 240;
  const height = 64;
  const padding = 10;

  const getX = (index: number) => padding + (index / (history.length - 1)) * (width - 2 * padding);
  const getY = (score: number) => height - padding - (score / 10) * (height - 2 * padding);
  const points = history.map((entry, i) => `${getX(i)},${getY(entry.score)}`).join(' ');

  return (
    <div className="mt-4 pt-4 border-t border-stone-200/70 dark:border-stone-800/70">
      <span className="text-[11px] font-semibold text-stone-500 dark:text-stone-400 uppercase tracking-wider block mb-3">
        Emotional Flow
      </span>

      <div className="h-2 w-full rounded-full mb-4 flex overflow-hidden bg-stone-100 dark:bg-stone-800">
        {history.map((entry, i) => (
          <div
            key={i}
            className="flex-1 h-full transition-opacity hover:opacity-80"
            style={{ backgroundColor: entry.color }}
            title={`${entry.mood} (${entry.score}/10)`}
          />
        ))}
      </div>

      <div className="relative h-16 w-full rounded-lg bg-stone-100/70 dark:bg-stone-900/70 border border-stone-200/60 dark:border-stone-800/60 p-2 overflow-hidden">
        <svg width="100%" height="100%" viewBox={`0 0 ${width} ${height}`} className="overflow-visible">
          <line
            x1="0"
            y1={height / 2}
            x2={width}
            y2={height / 2}
            stroke="currentColor"
            className="text-stone-300 dark:text-stone-700"
            strokeWidth="1"
            strokeDasharray="3 3"
          />
          <motion.polyline
            points={points}
            fill="none"
            stroke="rgb(var(--accent))"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={{ duration: 0.8, ease: 'easeOut' }}
          />
          {history.map((entry, i) => (
            <circle
              key={i}
              cx={getX(i)}
              cy={getY(entry.score)}
              r="4"
              fill={entry.color}
              stroke="var(--bg-elevated)"
              strokeWidth="2"
            >
              <title>{`${entry.mood} (${entry.score}/10)`}</title>
            </circle>
          ))}
        </svg>
      </div>

      <div className="flex justify-between text-[10px] text-stone-400 dark:text-stone-500 font-mono mt-1.5">
        <span>Start</span>
        <span>Now</span>
      </div>
    </div>
  );
};

const AIInsights: React.FC<AIInsightsProps> = ({ note, isOpen, onClose, onUpdateNote }) => {
  const [tagInput, setTagInput] = useState('');

  if (!isOpen) return null;

  const hasAnalysis = !!(note.mood || note.aiSummary || note.aiReflection);
  const displayHistory =
    note.moodHistory && note.moodHistory.length > 0
      ? note.moodHistory
      : note.mood
        ? ([{ mood: note.mood, score: 5, color: '#e11d48', timestamp: note.updatedAt }] as MoodEntry[])
        : [];
  const currentMood = displayHistory[displayHistory.length - 1];

  const handleColorChange = (newColor: string) => {
    if (!note.moodHistory || note.moodHistory.length === 0) {
      if (note.mood) {
        onUpdateNote({
          moodHistory: [{ mood: note.mood, score: 5, color: newColor, timestamp: note.updatedAt }],
        });
      }
      return;
    }
    const updatedHistory = [...note.moodHistory];
    updatedHistory[updatedHistory.length - 1] = {
      ...updatedHistory[updatedHistory.length - 1],
      color: newColor,
    };
    onUpdateNote({ moodHistory: updatedHistory });
  };

  const handleAddTag = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && tagInput.trim()) {
      e.preventDefault();
      const newTag = tagInput.trim().replace(/^#/, '');
      if (!note.tags.includes(newTag)) {
        onUpdateNote({ tags: [...(note.tags || []), newTag] });
      }
      setTagInput('');
    }
  };

  const handleRemoveTag = (tagToRemove: string) => {
    onUpdateNote({ tags: (note.tags || []).filter((t) => t !== tagToRemove) });
  };

  return (
    <motion.aside
      initial={{ x: '100%', opacity: 0.9 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: '100%', opacity: 0.9 }}
      transition={{ type: 'spring', stiffness: 320, damping: 32 }}
      className="w-full md:w-80 surface-sidebar border-l border-stone-200/80 dark:border-stone-800/80 h-full overflow-y-auto p-5 absolute right-0 top-0 z-20 md:static flex flex-col"
    >
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-base font-serif font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2">
          <BrainIcon className="w-4 h-4 text-accent" />
          <span>Insights</span>
        </h2>
        <button
          onClick={onClose}
          className="text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 p-1.5 rounded-lg hover:bg-stone-200/60 dark:hover:bg-stone-800 transition-colors"
          aria-label="Close insights"
        >
          <XIcon className="w-4 h-4" />
        </button>
      </div>

      {!hasAnalysis ? (
        <div className="text-center py-14 px-4 flex-1 flex flex-col items-center justify-center gap-3">
          <div className="w-12 h-12 rounded-2xl paper-card flex items-center justify-center">
            <SparklesIcon className="w-5 h-5 text-stone-400 dark:text-stone-500" />
          </div>
          <p className="text-stone-500 dark:text-stone-400 text-sm leading-relaxed max-w-[220px]">
            No analysis yet. Run insights to detect mood, themes, and a reflection prompt.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {currentMood && (
            <div className="paper-card p-4">
              <div className="flex justify-between items-start gap-2">
                <div>
                  <span className="text-[11px] font-semibold text-stone-500 dark:text-stone-400 uppercase tracking-wider block mb-1">
                    Detected Mood
                  </span>
                  <div className="flex items-center gap-2">
                    <span
                      className="text-2xl font-serif font-bold capitalize leading-tight"
                      style={{ color: currentMood.color }}
                    >
                      {currentMood.mood}
                    </span>
                    <label className="relative w-4 h-4 rounded-full border border-stone-200 dark:border-stone-700 cursor-pointer flex-shrink-0" style={{ backgroundColor: currentMood.color }} title="Change mood color">
                      <input
                        type="color"
                        value={currentMood.color}
                        onChange={(e) => handleColorChange(e.target.value)}
                        className="absolute inset-0 opacity-0 w-full h-full cursor-pointer"
                      />
                    </label>
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-[11px] font-semibold text-stone-400 dark:text-stone-500 uppercase tracking-wider block mb-1">
                    Score
                  </span>
                  <span className="text-sm font-mono font-semibold text-stone-600 dark:text-stone-300">
                    {currentMood.score}/10
                  </span>
                </div>
              </div>
              <MoodTimeline history={displayHistory} />
            </div>
          )}

          <div className="paper-card p-4">
            <span className="text-[11px] font-semibold text-stone-500 dark:text-stone-400 uppercase tracking-wider block mb-3">
              Themes
            </span>
            <div className="flex flex-wrap gap-1.5">
              {(note.tags || []).map((tag) => (
                <span
                  key={tag}
                  className="inline-flex items-center gap-1 px-2 py-1 bg-stone-100 dark:bg-stone-800 border border-stone-200/70 dark:border-stone-700/60 rounded-md text-xs font-medium text-stone-700 dark:text-stone-200"
                >
                  <span>#{tag}</span>
                  <button
                    onClick={() => handleRemoveTag(tag)}
                    className="text-stone-400 hover:text-rose-500 transition-colors"
                    aria-label={`Remove tag ${tag}`}
                  >
                    <XIcon className="w-3 h-3" />
                  </button>
                </span>
              ))}
              <input
                type="text"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={handleAddTag}
                placeholder="+ Add tag"
                className="text-xs paper-input px-2.5 py-1 outline-none text-stone-700 dark:text-stone-200 placeholder-stone-400 w-24 focus:w-32 transition-all"
              />
            </div>
          </div>

          {note.aiSummary && (
            <div className="paper-card p-4">
              <span className="text-[11px] font-semibold text-stone-500 dark:text-stone-400 uppercase tracking-wider block mb-2">
                Summary
              </span>
              <div className="prose prose-sm dark:prose-invert max-w-none text-stone-700 dark:text-stone-200 font-serif leading-relaxed">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>{note.aiSummary}</ReactMarkdown>
              </div>
            </div>
          )}

          {note.aiReflection && (
            <div className="rounded-2xl p-4 bg-accent-soft/60 dark:bg-accent-soft/25 border border-accent/20">
              <span className="text-[11px] font-semibold text-accent uppercase tracking-wider block mb-2">
                Reflection Prompt
              </span>
              <div className="prose prose-sm dark:prose-invert max-w-none text-stone-800 dark:text-stone-100 font-serif italic leading-relaxed">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>{note.aiReflection}</ReactMarkdown>
              </div>
            </div>
          )}
        </div>
      )}
    </motion.aside>
  );
};

export default AIInsights;
