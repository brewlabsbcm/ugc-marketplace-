'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { MagnifyingGlassIcon } from '@radix-ui/react-icons';
import { Button } from '@/components/ui/button';
import { CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { adminSearch, type SearchHit } from '@/app/actions/search';

export interface CommandLink {
  label: string;
  href: string;
}

const KIND_LABEL: Record<SearchHit['kind'], string> = { brand: 'Brand', brief: 'Brief', creator: 'Creator', lead: 'Enquiry' };

/**
 * Admin's one search, opened with Ctrl or Cmd + K: type a brand, brief,
 * creator or enquiry to go to it, or the name of a page.
 */
export function CommandMenu({ links }: { links: CommandLink[] }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [searching, setSearching] = useState(false);
  const latest = useRef('');
  const router = useRouter();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'k' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (!open) setQuery('');
  }, [open]);

  useEffect(() => {
    const q = query.trim();
    latest.current = q;
    if (q.length < 2) {
      setHits([]);
      setSearching(false);
      return;
    }
    setSearching(true);
    const timer = setTimeout(async () => {
      const found = await adminSearch(q).catch(() => [] as SearchHit[]);
      if (latest.current === q) {
        setHits(found);
        setSearching(false);
      }
    }, 180);
    return () => clearTimeout(timer);
  }, [query]);

  const go = (href: string) => {
    setOpen(false);
    router.push(href);
  };
  const q = query.trim().toLowerCase();
  const pages = q ? links.filter((l) => l.label.toLowerCase().includes(q)) : links;

  return (
    <>
      <Button type="button" variant="outline" size="sm" onClick={() => setOpen(true)} aria-label="Search" className="gap-2 text-muted-foreground">
        <MagnifyingGlassIcon className="size-3.5" />
        <span className="hidden sm:inline">Search</span>
        <kbd className="hidden rounded border px-1 text-[11px] sm:inline">Ctrl K</kbd>
      </Button>
      {/* We filter here: record matches come from the server, not from cmdk's own matching. */}
      <CommandDialog open={open} onOpenChange={setOpen} title="Search" description="Find a brand, brief, creator, enquiry or page" shouldFilter={false}>
        <CommandInput placeholder="Brand, brief, creator, enquiry or page" value={query} onValueChange={setQuery} />
        <CommandList>
          <CommandEmpty>{searching ? 'Searching' : 'Nothing found.'}</CommandEmpty>
          {hits.length > 0 && (
            <CommandGroup heading="Records">
              {hits.map((h) => (
                <CommandItem key={`${h.kind}-${h.id}`} value={`${h.kind}-${h.id}`} onSelect={() => go(h.href)}>
                  <span className="w-16 shrink-0 text-xs text-muted-foreground">{KIND_LABEL[h.kind]}</span>
                  <span className="min-w-0 truncate">
                    {h.title}
                    {h.detail && <span className="text-muted-foreground"> · {h.detail}</span>}
                  </span>
                </CommandItem>
              ))}
            </CommandGroup>
          )}
          {pages.length > 0 && (
            <CommandGroup heading="Pages">
              {pages.map((l) => (
                <CommandItem key={l.href + l.label} value={l.href + l.label} onSelect={() => go(l.href)}>
                  {l.label}
                </CommandItem>
              ))}
            </CommandGroup>
          )}
        </CommandList>
      </CommandDialog>
    </>
  );
}
