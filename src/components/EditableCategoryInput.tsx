import React, { useId, useMemo, useState } from 'react';
import { Check, Loader2, Tag } from 'lucide-react';

interface EditableCategoryInputProps {
  value: string;
  onChange: (next: string) => void;
  suggestions: string[];
  placeholder?: string;
  label?: string;
  required?: boolean;
  maxLength?: number;
  accent?: 'amber' | 'emerald';
  compact?: boolean;
  /** Optional auto-save handler triggered on suggestion click, Enter, or blur when value changes */
  onCommit?: (committedValue: string) => void | Promise<void>;
  saving?: boolean;
  savedLabel?: string;
}

export const EditableCategoryInput: React.FC<EditableCategoryInputProps> = ({
  value,
  onChange,
  suggestions,
  placeholder = 'Pick a suggestion or type any category...',
  label,
  required = false,
  maxLength = 60,
  accent = 'amber',
  compact = false,
  onCommit,
  saving = false,
  savedLabel,
}) => {
  const listId = useId();
  const [lastCommitted, setLastCommitted] = useState(value.trim());
  const [showSuggestions, setShowSuggestions] = useState(false);

  const uniqueSuggestions = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const raw of suggestions) {
      const clean = (raw || '').trim();
      if (!clean) continue;
      const key = clean.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        list.push(clean);
      }
    }
    return list;
  }, [suggestions]);

  const filteredChips = useMemo(() => {
    const q = value.trim().toLowerCase();
    if (!q) return uniqueSuggestions.slice(0, 8);
    const matches = uniqueSuggestions.filter((s) => s.toLowerCase().includes(q));
    return (matches.length > 0 ? matches : uniqueSuggestions).slice(0, 8);
  }, [uniqueSuggestions, value]);

  const commitValue = (nextVal: string) => {
    const trimmed = nextVal.trim().slice(0, maxLength);
    if (!onCommit || trimmed.length < 2) return;
    if (trimmed === lastCommitted) return;
    setLastCommitted(trimmed);
    void onCommit(trimmed);
  };

  const borderFocus =
    accent === 'emerald'
      ? 'focus:border-emerald-400'
      : 'focus:border-amber-400';

  const activeChipClass =
    accent === 'emerald'
      ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
      : 'bg-amber-500/20 border-amber-400 text-yellow-200';

  return (
    <div className="space-y-1.5">
      {label && (
        <div className="flex items-center justify-between gap-2">
          <label className="block text-xs font-bold text-zinc-400">{label}</label>
          {saving ? (
            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-300">
              <Loader2 className="w-3 h-3 animate-spin" />
              Saving...
            </span>
          ) : savedLabel ? (
            <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-emerald-300">
              <Check className="w-3 h-3 stroke-[2.5]" />
              {savedLabel}
            </span>
          ) : null}
        </div>
      )}

      <div className="relative">
        <Tag className="w-3.5 h-3.5 text-amber-400/80 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          list={listId}
          required={required}
          maxLength={maxLength}
          value={value}
          onFocus={() => setShowSuggestions(true)}
          onBlur={() => {
            setTimeout(() => setShowSuggestions(false), 160);
            commitValue(value);
          }}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && onCommit) {
              e.preventDefault();
              commitValue(value);
            }
          }}
          placeholder={placeholder}
          className={`w-full pl-8 pr-3 ${
            compact ? 'py-2 text-xs' : 'py-2.5 text-sm'
          } font-bold bg-zinc-950 text-white placeholder:text-zinc-500 rounded-xl border border-zinc-700 focus:outline-none ${borderFocus}`}
        />
        <datalist id={listId}>
          {uniqueSuggestions.map((item) => (
            <option key={item} value={item} />
          ))}
        </datalist>
      </div>

      {(showSuggestions || filteredChips.length > 0) && (
        <div className="flex flex-wrap items-center gap-1 pt-0.5">
          {filteredChips.slice(0, compact ? 5 : 6).map((chip) => {
            const isSelected = value.trim().toLowerCase() === chip.toLowerCase();
            return (
              <button
                key={chip}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  onChange(chip);
                  commitValue(chip);
                }}
                className={`px-2 py-0.5 rounded-md text-[10px] font-bold border transition-colors whitespace-nowrap ${
                  isSelected
                    ? activeChipClass
                    : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:border-amber-500/40 hover:text-zinc-200'
                }`}
              >
                {chip}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
