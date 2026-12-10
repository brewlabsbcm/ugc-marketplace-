'use client';

import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { HamburgerMenuIcon, ExitIcon } from '@radix-ui/react-icons';
import { TooltipProvider } from '@/components/ui/tooltip';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { Badge } from '@/components/ui/badge';
import { ThemeToggle } from '@/components/panel/ThemeToggle';
import { CommandMenu, type CommandLink } from '@/components/panel/CommandMenu';
import Wordmark from '@/components/home/Wordmark';
import { cn } from '@/lib/utils';

export interface NavItem {
  label: string;
  href: string;
  /** Kept so older layouts compile. Icons are not drawn: text carries the nav. */
  icon?: string;
  /** A count of things that need the signed-in person, hidden at 0. */
  badge?: number;
  under?: string[];
  within?: string[];
  except?: string[];
  children?: { label: string; href: string; badge?: number }[];
}
export interface NavGroup {
  label: string;
  items: NavItem[];
}
export type NavEntry = NavItem | NavGroup;
const isGroup = (e: NavEntry): e is NavGroup => 'items' in e;

function isActive(item: NavItem, pathname: string): boolean {
  if (pathname === item.href) return true;
  if (item.except?.some((p) => pathname.includes(p))) return false;
  return Boolean(
    item.under?.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)) ||
      item.within?.some((p) => pathname.includes(p))
  );
}

function isChildActive(child: { href: string }, siblings: { href: string }[], pathname: string, params: URLSearchParams): boolean {
  const [path, query = ''] = child.href.split('?');
  if (pathname !== path) return false;
  const wanted = new URLSearchParams(query);
  if ([...wanted.keys()].length > 0) return [...wanted.entries()].every(([k, v]) => params.get(k) === v);
  return !siblings.some((s) => s !== child && s.href.split('?')[0] === path && s.href.includes('?') && isChildActive(s, [], pathname, params));
}

function flattenLinks(entries: NavEntry[]): CommandLink[] {
  const out: CommandLink[] = [];
  for (const e of entries) {
    const items = isGroup(e) ? e.items : [e];
    for (const it of items) {
      out.push({ label: it.label, href: it.href });
      for (const c of it.children ?? []) out.push({ label: `${it.label}: ${c.label}`, href: c.href });
    }
  }
  return out;
}

function initialsOf(name: string) {
  return (
    name
      .replace(/[^\p{L}\s]/gu, ' ')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase())
      .join('') || '?'
  );
}

/**
 * The frame of the Admin, Creator and Brand panels, drawn once per panel
 * layout. Sidebar from 961px; below that a top bar and a slide-in menu.
 * Admin also gets the command menu (Ctrl or Cmd + K).
 */
export default function PanelShell({
  portalLabel,
  navItems,
  tabs,
  sessionName,
  sessionEmail,
  sessionRole,
  onLogout,
  navExtra,
  commandMenu = false,
  children,
}: {
  portalLabel: string;
  navItems: NavEntry[];
  tabs?: NavItem[];
  sessionName: string;
  sessionEmail?: string;
  sessionRole?: string;
  onLogout: () => Promise<void>;
  glass?: boolean;
  navExtra?: ReactNode;
  commandMenu?: boolean;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const search = useSearchParams();
  const [open, setOpen] = useState(false);

  // Dialogs, sheets and menus render in <body>, outside this frame. Marking
  // <body> as a panel while one is shown lets them read the panel tokens.
  useEffect(() => {
    document.body.setAttribute('data-panel', '');
    return () => document.body.removeAttribute('data-panel');
  }, []);

  const home = (tabs?.[0] ?? (navItems.find((e) => !isGroup(e)) as NavItem | undefined))?.href ?? '/';
  const logo = (
    <Link href={home} onClick={() => setOpen(false)} aria-label={`blackcoffee network, ${portalLabel} home`} className="block rounded-sm">
      <Wordmark />
    </Link>
  );

  const nav = (
    <nav aria-label={`${portalLabel} navigation`} className="flex flex-col gap-0.5 px-2">
      {navItems.map((entry) => {
        const items = isGroup(entry) ? entry.items : [entry];
        return (
          <div key={isGroup(entry) ? entry.label : entry.href} className="flex flex-col gap-0.5">
            {isGroup(entry) && <p className="px-3 pt-4 pb-1 text-xs font-medium text-muted-foreground">{entry.label}</p>}
            {items.map((item) => {
              const active = isActive(item, pathname);
              return (
                <div key={item.href}>
                  <Link
                    href={item.href}
                    onClick={() => setOpen(false)}
                    aria-current={active && !item.children ? 'page' : undefined}
                    className={cn(
                      'flex min-h-9 items-center justify-between rounded-md px-3 text-sm transition-colors',
                      active ? 'bg-secondary font-medium text-foreground' : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
                    )}
                  >
                    <span>{item.label}</span>
                    {Boolean(item.badge) && (
                      <Badge className="bg-primary text-primary-foreground" aria-label={`${item.badge} need you`}>
                        {item.badge}
                      </Badge>
                    )}
                  </Link>
                  {item.children && active && (
                    <ul className="mt-0.5 mb-1 ml-3 flex flex-col gap-0.5 border-l pl-2" aria-label={`${item.label} pages`}>
                      {item.children.map((child) => {
                        const current = isChildActive(child, item.children!, pathname, search);
                        return (
                          <li key={child.href}>
                            <Link
                              href={child.href}
                              onClick={() => setOpen(false)}
                              aria-current={current ? 'page' : undefined}
                              className={cn(
                                'flex min-h-8 items-center justify-between rounded-md px-2 text-[13px] transition-colors',
                                current ? 'font-medium text-foreground' : 'text-muted-foreground hover:text-foreground'
                              )}
                            >
                              {child.label}
                              {Boolean(child.badge) && <span className="text-xs">{child.badge}</span>}
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>
        );
      })}
    </nav>
  );

  const who = (
    <div className="flex items-center gap-3 border-t p-3">
      <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-medium">
        {initialsOf(sessionName)}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{sessionName}</p>
        {(sessionRole || sessionEmail) && <p className="truncate text-xs text-muted-foreground">{sessionRole ?? sessionEmail}</p>}
      </div>
      <form action={onLogout}>
        <Button type="submit" variant="ghost" size="icon" aria-label="Log out">
          <ExitIcon className="size-4" />
        </Button>
      </form>
    </div>
  );

  return (
    <TooltipProvider delayDuration={200}>
      <div data-panel className="min-h-dvh lg:grid lg:grid-cols-[var(--side-w)_1fr]">
        <a
          href="#portal-main"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-primary-foreground"
        >
          Skip to content
        </a>

        <aside className="sticky top-0 hidden h-dvh flex-col border-r bg-card lg:flex">
          <div className="flex h-[var(--top-h)] shrink-0 flex-col items-start justify-center gap-1 px-5">
            {logo}
            <span className="text-xs text-muted-foreground">{portalLabel}</span>
          </div>
          {navExtra && <div className="px-2 pb-2">{navExtra}</div>}
          <div className="flex-1 overflow-y-auto pb-4">{nav}</div>
          {who}
        </aside>

        <div className="flex min-w-0 flex-col">
          <header className="sticky top-0 z-30 flex h-[var(--top-h)] items-center gap-2 border-b bg-background/90 px-4 backdrop-blur lg:px-6">
            <Sheet open={open} onOpenChange={setOpen}>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Open menu">
                  <HamburgerMenuIcon className="size-4" />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="flex w-[var(--side-w)] flex-col gap-0 p-0">
                <SheetHeader className="h-[var(--top-h)] shrink-0 items-start justify-center gap-1 px-5 py-0">
                  <SheetTitle className="sr-only">Menu</SheetTitle>
                  {logo}
                  <span className="text-xs text-muted-foreground">{portalLabel}</span>
                </SheetHeader>
                {navExtra && <div className="px-2 pb-2">{navExtra}</div>}
                <div className="flex-1 overflow-y-auto pb-4">{nav}</div>
                {who}
              </SheetContent>
            </Sheet>
            <div className="shrink-0 [--lp-logo-h:11px] lg:hidden">{logo}</div>
            <div className="ml-auto flex items-center gap-1">
              {commandMenu && <CommandMenu links={flattenLinks(navItems)} />}
              <ThemeToggle />
            </div>
          </header>
          <main id="portal-main" tabIndex={-1} className={cn('panel-enter mx-auto w-full max-w-[var(--content-max)] flex-1 px-4 py-6 outline-none lg:px-8', tabs && 'pb-24 lg:pb-6')}>
            {children}
          </main>
          {/* On a phone, creators and brands keep their sections one tap away, with the counts of what needs them. */}
          {tabs && (
            <nav aria-label={`${portalLabel} sections`} className="fixed inset-x-0 bottom-0 z-30 flex border-t bg-card pb-[env(safe-area-inset-bottom)] lg:hidden">
              {tabs.map((item) => {
                const active = isActive(item, pathname);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? 'page' : undefined}
                    className={cn('relative flex min-h-14 min-w-0 flex-1 items-center justify-center px-0.5 text-center text-[11px] leading-tight', active ? 'font-semibold text-foreground' : 'text-muted-foreground')}
                  >
                    {active && <span aria-hidden className="absolute inset-x-3 top-0 h-0.5 rounded-full bg-primary" />}
                    <span className="truncate">{item.label}</span>
                    {Boolean(item.badge) && (
                      <span className="absolute top-1.5 right-1/2 translate-x-6 rounded-full bg-primary px-1.5 text-[10px] font-semibold text-primary-foreground" aria-label={`${item.badge} need you`}>
                        {item.badge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>
          )}
        </div>
      </div>
    </TooltipProvider>
  );
}
