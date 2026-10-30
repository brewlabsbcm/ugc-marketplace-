'use client';

import { useEffect, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Search } from 'lucide-react';
import { adminSearch, type SearchHit } from '@/app/actions/search';
import styles from './admin.module.css';

const KIND_LABEL: Record<SearchHit['kind'], string> = { brand: 'Brand', brief: 'Brief', creator: 'Creator', lead: 'Lead' };

/**
 * One search box for the whole admin: brands, briefs, creators (name,
 * email, city, handle) and leads. Opens from the sidebar or with ⌘K /
 * Ctrl+K anywhere in admin; arrows and Enter to open a result.
 */
export default function AdminSearch() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [active, setActive] = useState(0);
  const [isPending, startTransition] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);
  const latest = useRef('');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 0);
    else {
      setQuery('');
      setHits([]);
    }
  }, [open]);

  useEffect(() => {
    const q = query.trim();
    latest.current = q;
    if (q.length < 2) {
      setHits([]);
      return;
    }
    const timer = setTimeout(() => {
      startTransition(async () => {
        const result = await adminSearch(q);
        if (latest.current === q) {
          setHits(result);
          setActive(0);
        }
      });
    }, 180);
    return () => clearTimeout(timer);
  }, [query]);

  const go = (hit: SearchHit) => {
    setOpen(false);
    router.push(hit.href);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') setOpen(false);
    if (hits.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((i) => (i + 1) % hits.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => (i - 1 + hits.length) % hits.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      go(hits[active]);
    }
  };

  return (
    <>
      <button type="button" className={styles.searchTrigger} onClick={() => setOpen(true)}>
        <Search size={14} aria-hidden="true" />
        <span>Search</span>
        <kbd>⌘K</kbd>
      </button>

      {open && (
        <div className={styles.searchScrim} onMouseDown={(e) => e.target === e.currentTarget && setOpen(false)}>
          <div className={styles.searchPanel} role="dialog" aria-modal="true" aria-label="Search">
            <div className={styles.pickSearch}>
              <Search size={16} aria-hidden="true" className={styles.pickSearchIcon} />
              <input
                ref={inputRef}
                type="search"
                placeholder="Search brands, briefs, creators, leads"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={onKeyDown}
                aria-label="Search"
                autoComplete="off"
              />
            </div>
            <ul className={styles.searchResults} role="listbox">
              {query.trim().length >= 2 && hits.length === 0 && !isPending && (
                <li className={styles.muted} style={{ padding: '0.8rem' }}>
                  Nothing found for &ldquo;{query.trim()}&rdquo;.
                </li>
              )}
              {hits.map((hit, i) => (
                <li
                  key={`${hit.kind}-${hit.id}`}
                  role="option"
                  aria-selected={i === active}
                  data-active={i === active}
                  className={styles.searchHit}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => go(hit)}
                >
                  <span className={styles.searchKind}>{KIND_LABEL[hit.kind]}</span>
                  <span className={styles.pickWho}>
                    <span className={styles.name}>{hit.title}</span>
                    {hit.detail && <span className={styles.muted}>{hit.detail}</span>}
                  </span>
                </li>
              ))}
            </ul>
            <p className={styles.searchHint}>↑↓ to move · Enter to open · Esc to close</p>
          </div>
        </div>
      )}
    </>
  );
}
