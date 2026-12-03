'use client';

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useERP } from '@/context/ERPContext';
import { PAGE_REGISTRY, canViewPageHref, getPageGrants, isTrueSuperAdmin } from '@/lib/pageRegistry';
import { moduleIcon, pageIcon } from '@/lib/moduleIcons';
import { cn } from '@/lib/utils';

type Tip = { anchor: HTMLElement; text: string; moduleId?: string };
type Pos = { left: number; top: number; side: 'top' | 'bottom' | 'right'; arrow: number };

const GAP = 10;

/**
 * Themed replacement for the browser's grey `title` tooltips, used by the whole app.
 * On the collapsed sidebar a module icon opens a flyout with all its pages instead.
 */
export function Tooltips() {
  const { currentUser } = useERP();
  const pathname = usePathname();
  const [tip, setTip] = useState<Tip | null>(null);
  const [pos, setPos] = useState<Pos | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const anchor = useRef<HTMLElement | null>(null);
  const openTimer = useRef<number>(0);
  const closeTimer = useRef<number>(0);
  const watcher = useRef<MutationObserver | null>(null);

  const hide = useCallback(() => {
    window.clearTimeout(openTimer.current);
    window.clearTimeout(closeTimer.current);
    watcher.current?.disconnect();
    const el = anchor.current;
    if (el) {
      // give the element its title back, unless the app has set a new one meanwhile
      if (!el.hasAttribute('title') && el.dataset.tip) el.setAttribute('title', el.dataset.tip);
      delete el.dataset.tip;
      if (el.dataset.tipLabel !== undefined) {
        el.removeAttribute('aria-label');
        delete el.dataset.tipLabel;
      }
    }
    anchor.current = null;
    setTip(null);
    setPos(null);
  }, []);

  const show = useCallback(
    (el: HTMLElement) => {
      hide();
      anchor.current = el;
      const moduleId = el.matches('aside.erp-sidebar.is-collapsed a[data-module]') ? el.dataset.module : undefined;
      // take the title away so the browser's own tooltip does not appear on top of ours
      const stash = () => {
        const t = el.getAttribute('title');
        if (t === null) return;
        el.dataset.tip = t;
        el.removeAttribute('title');
        if (!el.hasAttribute('aria-label') && !el.textContent?.trim()) {
          el.setAttribute('aria-label', t);
          el.dataset.tipLabel = '';
        }
      };
      stash();
      watcher.current = new MutationObserver(stash);
      watcher.current.observe(el, { attributes: true, attributeFilter: ['title'] });
      openTimer.current = window.setTimeout(
        () => {
          const text = (el.dataset.tip || '').trim();
          if (el.isConnected && (text || moduleId)) setTip({ anchor: el, text, moduleId });
        },
        moduleId ? 90 : 220
      );
    },
    [hide]
  );

  const scheduleHide = useCallback(() => {
    window.clearTimeout(closeTimer.current);
    // a flyout gets a moment so the pointer can travel into it
    closeTimer.current = window.setTimeout(hide, anchor.current?.dataset.module ? 180 : 40);
  }, [hide]);

  useEffect(() => {
    const find = (n: EventTarget | null) => (n instanceof Element ? n.closest<HTMLElement>('[title], [data-tip], aside.erp-sidebar.is-collapsed a[data-module]') : null);
    const inside = (n: EventTarget | null) => n instanceof Node && (!!anchor.current?.contains(n) || !!box.current?.contains(n));

    const over = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      if (inside(e.target)) {
        window.clearTimeout(closeTimer.current);
        return;
      }
      const el = find(e.target);
      if (el && el.tagName !== 'IFRAME') show(el);
    };
    const out = (e: PointerEvent) => {
      if (anchor.current && inside(e.target) && !inside(e.relatedTarget)) scheduleHide();
    };
    const focus = (e: FocusEvent) => {
      const el = find(e.target);
      if (el && el === e.target && el.matches(':focus-visible')) show(el);
    };
    const blur = (e: FocusEvent) => {
      if (anchor.current === e.target) scheduleHide();
    };
    const down = (e: Event) => {
      if (anchor.current && !box.current?.contains(e.target as Node)) hide();
    };
    const key = (e: KeyboardEvent) => e.key === 'Escape' && hide();
    const scroll = (e: Event) => {
      if (anchor.current && !box.current?.contains(e.target as Node)) hide();
    };

    document.addEventListener('pointerover', over);
    document.addEventListener('pointerout', out);
    document.addEventListener('focusin', focus);
    document.addEventListener('focusout', blur);
    document.addEventListener('pointerdown', down, true);
    document.addEventListener('keydown', key);
    window.addEventListener('scroll', scroll, true);
    window.addEventListener('resize', hide);
    return () => {
      document.removeEventListener('pointerover', over);
      document.removeEventListener('pointerout', out);
      document.removeEventListener('focusin', focus);
      document.removeEventListener('focusout', blur);
      document.removeEventListener('pointerdown', down, true);
      document.removeEventListener('keydown', key);
      window.removeEventListener('scroll', scroll, true);
      window.removeEventListener('resize', hide);
      hide();
    };
  }, [show, hide, scheduleHide]);

  useEffect(() => {
    hide();
  }, [pathname, hide]);

  // place next to the anchor: sidebar items to the right, everything else above (below when there is no room)
  useLayoutEffect(() => {
    if (!tip || !box.current) return;
    const a = tip.anchor.getBoundingClientRect();
    const w = box.current.offsetWidth;
    const h = box.current.offsetHeight;
    const clamp = (v: number, max: number) => Math.max(8, Math.min(v, max - 8));
    if (tip.anchor.closest('aside.erp-sidebar')) {
      const top = clamp(tip.moduleId ? a.top - 6 : a.top + a.height / 2 - h / 2, window.innerHeight - h);
      setPos({ side: 'right', left: a.right + GAP + 4, top, arrow: a.top + a.height / 2 - top });
    } else {
      const above = a.top - h - GAP >= 4;
      const left = clamp(a.left + a.width / 2 - w / 2, window.innerWidth - w);
      setPos({ side: above ? 'top' : 'bottom', left, top: above ? a.top - h - GAP : a.bottom + GAP, arrow: a.left + a.width / 2 - left });
    }
  }, [tip]);

  if (!tip) return null;

  const mod = tip.moduleId ? PAGE_REGISTRY.find((m) => m.id === tip.moduleId) : undefined;
  const strict = !!getPageGrants(currentUser) && !isTrueSuperAdmin(currentUser);
  const pages = mod?.pages.filter((p) => !strict || canViewPageHref(currentUser, p.href)) || [];
  // the most specific page that matches the current address
  const current = pages.filter((p) => pathname === p.href || pathname.startsWith(p.href + '/')).sort((x, y) => y.href.length - x.href.length)[0]?.href;
  const ModIcon = mod ? moduleIcon(mod.id) : null;

  return createPortal(
    <div
      ref={box}
      role={mod ? undefined : 'tooltip'}
      data-side={pos?.side}
      className={cn(mod ? 'erp-flyout' : 'erp-tip', pos && 'is-open')}
      style={{ left: pos?.left ?? 0, top: pos?.top ?? 0, visibility: pos ? 'visible' : 'hidden', ['--arrow' as string]: `${pos?.arrow ?? 0}px` }}
    >
      {mod && ModIcon ? (
        <>
          <Link href={`/modules/${mod.id}`} onClick={hide} className="erp-flyout-head">
            <span className="erp-flyout-icon">
              <ModIcon className="w-4 h-4" />
            </span>
            <span className="min-w-0">
              <span className="block truncate font-semibold">{mod.name}</span>
              <span className="block text-xs opacity-80">{pages.length} pages · view all</span>
            </span>
          </Link>
          <ul className="erp-flyout-list">
            {pages.map((p) => {
              const Icon = pageIcon(p.href, p.label);
              return (
                <li key={p.key}>
                  <Link href={p.href} prefetch={false} onClick={hide} aria-current={p.href === current ? 'page' : undefined} className="erp-flyout-link">
                    <Icon className="w-4 h-4 flex-shrink-0" />
                    <span className="truncate">{p.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </>
      ) : (
        tip.text
      )}
    </div>,
    document.body
  );
}
