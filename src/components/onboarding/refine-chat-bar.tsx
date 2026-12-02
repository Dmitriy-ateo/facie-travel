"use client";

import { useState, type FormEvent } from "react";
import { Send, Sparkles } from "lucide-react";

interface RefineChatBarProps {
  placeholder: string;
  helperText: string;
  onSubmit: (message: string) => void;
}

export function RefineChatBar({ placeholder, helperText, onSubmit }: RefineChatBarProps) {
  const [value, setValue] = useState("");

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = value.trim();
    if (!trimmed) return;
    onSubmit(trimmed);
    setValue("");
  };

  return (
    <div className="p-3 sm:p-4 bg-surface-sandstone/30 border-t border-surface-container">
      <form onSubmit={handleSubmit} className="relative flex items-center gap-2">
        <Sparkles className="w-[18px] h-[18px] absolute left-3.5 text-on-surface-variant pointer-events-none" />
        <input
          type="text"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder={placeholder}
          className="w-full pl-10 pr-24 py-2.5 bg-surface-container-lowest rounded-xl border border-border-stone text-sm text-on-surface placeholder:text-on-surface-variant/70 focus:outline-none focus:border-secondary focus:ring-1 focus:ring-secondary transition-all"
        />
        <button
          type="submit"
          className="absolute right-1.5 px-3 py-1.5 rounded-lg bg-secondary text-white text-xs font-semibold hover:bg-on-secondary-container transition-colors flex items-center gap-1"
        >
          <span>Send</span>
          <Send className="w-3.5 h-3.5" />
        </button>
      </form>
      <div className="mt-2 px-1 flex items-center justify-between text-[11px] text-on-surface-variant gap-2">
        <span>{helperText}</span>
        <span className="text-secondary font-semibold shrink-0">Auto-syncs to room link</span>
      </div>
    </div>
  );
}
