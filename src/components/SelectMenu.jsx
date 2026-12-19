import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { IconCheck, IconChevron, IconSearch } from '../lib/icons.jsx';

// Custom select that follows Tomo's squared Pantry Label Index style. It is
// keyboard accessible (Arrow keys, Enter, Escape, Home/End) and closes on an
// outside press. Pass searchable for long lists such as countries.
export default function SelectMenu({
  id,
  label,
  value,
  onChange,
  options,
  className = '',
  searchable = false,
}) {
  const listId = useId();
  const rootRef = useRef(null);
  const buttonRef = useRef(null);
  const listRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [query, setQuery] = useState('');

  const selected = options.find((option) => option.value === value) || null;
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!searchable || !q) return options;
    return options.filter((option) => option.label.toLowerCase().includes(q));
  }, [options, query, searchable]);

  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (event) => {
      if (rootRef.current && !rootRef.current.contains(event.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [open]);

  useEffect(() => {
    if (!open) {
      setQuery('');
      return;
    }
    const current = options.findIndex((option) => option.value === value);
    setActiveIndex(current >= 0 ? current : 0);
    const frame = window.requestAnimationFrame(() => {
      const node = listRef.current?.querySelector('[data-active="true"]');
      node?.scrollIntoView({ block: 'nearest' });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [open, options, value]);

  const choose = (option) => {
    if (!option) return;
    onChange(option.value);
    setOpen(false);
    buttonRef.current?.focus({ preventScroll: true });
  };

  const move = (step) => {
    if (filtered.length === 0) return;
    setActiveIndex((current) => {
      const next = (current + step + filtered.length) % filtered.length;
      window.requestAnimationFrame(() => {
        const node = listRef.current?.querySelector(`[data-index="${next}"]`);
        node?.scrollIntoView({ block: 'nearest' });
      });
      return next;
    });
  };

  const onKeyDown = (event) => {
    if (!open) {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp' || event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        setOpen(true);
      }
      return;
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      move(1);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      move(-1);
    } else if (event.key === 'Home') {
      event.preventDefault();
      setActiveIndex(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      setActiveIndex(Math.max(0, filtered.length - 1));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      choose(filtered[activeIndex]);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
      buttonRef.current?.focus({ preventScroll: true });
    } else if (event.key === 'Tab') {
      setOpen(false);
    }
  };

  return (
    <div ref={rootRef} className={`relative ${className}`} onKeyDown={onKeyDown}>
      {label && (
        <label htmlFor={id} className="sr-only">
          {label}
        </label>
      )}
      <button
        ref={buttonRef}
        id={id}
        type="button"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-haspopup="listbox"
        aria-label={label}
        onClick={() => setOpen((current) => !current)}
        className="ui-input flex items-center justify-between gap-2 text-left"
      >
        <span className={`min-w-0 flex-1 truncate ${selected ? 'text-ink' : 'text-ink-place'}`}>
          {selected ? selected.label : 'Choose…'}
        </span>
        <IconChevron
          width={16}
          height={16}
          className={`flex-none text-ink-mute transition-transform duration-150 ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div className="absolute left-0 right-0 top-[calc(100%+4px)] z-50 overflow-hidden rounded-lg border border-ink bg-paper shadow-[0_18px_36px_-22px_var(--color-drawer-shadow)] animate-menu-in">
          {searchable && (
            <div className="border-b border-line p-2">
              <label className="flex h-11 items-center gap-2 rounded-md border border-line-strong bg-paper px-2.5 text-ink-mute focus-within:border-ink">
                <IconSearch width={15} height={15} className="flex-none" />
                <span className="sr-only">Search options</span>
                <input
                  type="text"
                  value={query}
                  onChange={(event) => {
                    setQuery(event.target.value);
                    setActiveIndex(0);
                  }}
                  placeholder="Search…"
                  autoComplete="off"
                  className="min-w-0 flex-1 bg-transparent p-0 text-body text-ink outline-none placeholder:text-ink-place"
                />
              </label>
            </div>
          )}
          <ul
            ref={listRef}
            id={listId}
            role="listbox"
            aria-label={label}
            className="max-h-64 list-none overflow-y-auto overscroll-contain p-1"
          >
            {filtered.length === 0 ? (
              <li className="px-3 py-2.5 text-sm text-ink-mute">No matches</li>
            ) : (
              filtered.map((option, index) => {
                const isSelected = option.value === value;
                const active = index === activeIndex;
                return (
                  <li key={option.value || '__none'}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      data-index={index}
                      data-active={active ? 'true' : 'false'}
                      tabIndex={-1}
                      onPointerEnter={() => setActiveIndex(index)}
                      onClick={() => choose(option)}
                      className={`flex min-h-12 w-full items-center justify-between gap-2 rounded-md px-3 py-2 text-left text-sm font-semibold transition-colors sm:min-h-11 ${
                        active ? 'bg-panel text-ink' : 'text-ink-soft hover:bg-panel hover:text-ink'
                      } ${isSelected ? 'text-ink' : ''}`}
                    >
                      <span className="min-w-0 truncate">{option.label}</span>
                      {isSelected && <IconCheck width={15} height={15} className="flex-none text-basil" />}
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
