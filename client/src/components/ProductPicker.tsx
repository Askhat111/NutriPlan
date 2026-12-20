import clsx from "clsx";
import { useEffect, useId, useRef, useState } from "react";
import { useProductSearch } from "../hooks/queries";
import { localName } from "../lib/format";
import type { Product } from "../lib/types";
import { CATEGORY_EMOJI } from "../lib/types";
import { usePrefs } from "../state/prefs";

interface Props {
  onSelect: (p: Product) => void;
  placeholder?: string;
  label?: string;
  id?: string;
  autoFocus?: boolean;
}

export const ProductPicker = ({ onSelect, placeholder, label, id, autoFocus }: Props) => {
  const { t, lang } = usePrefs();
  const [text, setText] = useState("");
  const [debounced, setDebounced] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const uid = useId();
  const inputId = id ?? `picker-${uid}`;
  const boxRef = useRef<HTMLDivElement>(null);
  const { data, isFetching } = useProductSearch(debounced);

  useEffect(() => {
    const h = setTimeout(() => setDebounced(text.trim()), 180);
    return () => clearTimeout(h);
  }, [text]);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);

  const results = debounced ? (data ?? []) : [];
  const pick = (p: Product) => {
    onSelect(p);
    setText("");
    setDebounced("");
    setOpen(false);
  };

  return (
    <div ref={boxRef} className="relative">
      {label && (
        <label htmlFor={inputId} className="label">
          {label}
        </label>
      )}
      <input
        id={inputId}
        className="input"
        autoComplete="off"
        autoFocus={autoFocus}
        role="combobox"
        aria-expanded={open && results.length > 0}
        aria-controls={`${inputId}-list`}
        aria-autocomplete="list"
        aria-activedescendant={open && results[active] ? `${inputId}-opt-${active}` : undefined}
        placeholder={placeholder ?? t("pantry.search")}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setOpen(true);
          setActive(0);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setActive((a) => Math.min(a + 1, results.length - 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((a) => Math.max(a - 1, 0));
          } else if (e.key === "Enter" && open && results[active]) {
            e.preventDefault();
            pick(results[active]);
          } else if (e.key === "Escape") setOpen(false);
        }}
      />
      {open && debounced && (
        <ul id={`${inputId}-list`} role="listbox" className="card absolute z-20 mt-1 max-h-72 w-full overflow-y-auto p-1 shadow-lift">
          {results.length === 0 && <li className="px-3 py-2 text-sm text-slate-500">{isFetching ? t("common.loading") : t("pantry.noResults")}</li>}
          {results.map((p, i) => (
            <li
              key={p.id}
              id={`${inputId}-opt-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseEnter={() => setActive(i)}
              onMouseDown={(e) => {
                e.preventDefault();
                pick(p);
              }}
              className={clsx("flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-sm", i === active ? "bg-brand-50 dark:bg-brand-900/30" : "")}
            >
              <span className="text-lg" aria-hidden="true">
                {p.emoji || CATEGORY_EMOJI[p.category] || "🍽️"}
              </span>
              <span className="flex-1 font-medium">{localName(p, lang)}</span>
              <span className="text-xs text-slate-400">
                {p.kcal} {t("unit.kcal")}/100g
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
