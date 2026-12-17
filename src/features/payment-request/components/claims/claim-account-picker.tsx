"use client";

import { useEffect, useId, useRef, useState } from "react";
import styles from "./claims.module.css";

export function ClaimAccountPicker({
  value,
  options,
  error,
  onChange,
}: {
  value: string;
  options: readonly string[];
  error?: string;
  onChange: (value: string) => void;
}) {
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState(value);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const allOptions =
    value && !options.includes(value) ? [value, ...options] : options;
  const filtered = allOptions.filter(
    (option) =>
      query === value ||
      option.toLowerCase().includes(query.trim().toLowerCase()),
  );
  useEffect(() => {
    if (open)
      listRef.current
        ?.querySelector<HTMLElement>(`[data-index="${active}"]`)
        ?.scrollIntoView({ block: "nearest" });
  }, [active, open]);
  function choose(option: string) {
    onChange(option);
    setQuery(option);
    setOpen(false);
    inputRef.current?.focus();
  }
  return (
    <div
      className={styles.accountPicker}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          setOpen(false);
          setQuery(value);
        }
      }}
    >
      <div className={styles.accountPickerControl}>
        <input
          ref={inputRef}
          type="text"
          role="combobox"
          aria-label="Type of account"
          autoComplete="off"
          aria-expanded={open}
          aria-controls={id}
          aria-autocomplete="list"
          aria-activedescendant={
            open && filtered[active] ? `${id}-${active}` : undefined
          }
          aria-invalid={Boolean(error)}
          aria-describedby={error ? "claim-entry-account-error" : undefined}
          placeholder="Search or choose account"
          value={query}
          onPointerDown={() => {
            setOpen(!open);
            setActive(0);
          }}
          onFocus={() => {
            setOpen(true);
            setActive(0);
          }}
          onChange={(event) => {
            setQuery(event.target.value);
            onChange("");
            setOpen(true);
            setActive(0);
          }}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown" || event.key === "ArrowUp") {
              event.preventDefault();
              setOpen(true);
              setActive((index) =>
                Math.max(
                  0,
                  Math.min(
                    filtered.length - 1,
                    index + (event.key === "ArrowDown" ? 1 : -1),
                  ),
                ),
              );
            } else if (event.key === "Enter" && open) {
              event.preventDefault();
              if (filtered[active]) choose(filtered[active]);
            } else if (event.key === "Escape" && open) {
              event.preventDefault();
              event.stopPropagation();
              setOpen(false);
              setQuery(value);
            }
          }}
        />
        <button
          type="button"
          aria-label="Show account options"
          tabIndex={-1}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => {
            setOpen(!open);
            inputRef.current?.focus();
          }}
        >
          <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true" focusable="false">
            <path d="m5 7.5 5 5 5-5" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>
      {open && (
        <div
          id={id}
          ref={listRef}
          className={styles.accountOptions}
          role="listbox"
          aria-label="Account codes"
        >
          {filtered.length ? (
            filtered.map((option, index) => (
              <button
                type="button"
                role="option"
                id={`${id}-${index}`}
                key={option}
                data-index={index}
                aria-selected={option === value}
                className={
                  index === active ? styles.activeAccountOption : undefined
                }
                tabIndex={-1}
                onMouseDown={(event) => event.preventDefault()}
                onMouseEnter={() => setActive(index)}
                onClick={() => choose(option)}
              >
                {option}
              </button>
            ))
          ) : (
            <p>No matching accounts</p>
          )}
        </div>
      )}
    </div>
  );
}
