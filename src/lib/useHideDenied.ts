'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import type { ActionId } from './pageRegistry';

const CREATE_TEXT = /^\+?\s*(add|new|create|record|log|upload|generate)\b/i;
const EDIT_ICON = '.lucide-pencil, .lucide-pen, .lucide-pen-line, .lucide-square-pen';
const DELETE_ICON = '.lucide-trash, .lucide-trash-2';

/**
 * Many screens draw their own buttons. Hide the ones the signed-in user may not use on the open page
 * (Users & Employees → Access), so what is shown matches what can be saved.
 */
export function useHideDenied(perms: Record<ActionId, boolean>) {
  const pathname = usePathname();
  const noCreate = !perms.create && !perms.edit;
  const noEdit = !perms.edit;
  const noDelete = !perms.delete;

  useEffect(() => {
    const denied = (el: HTMLElement) => {
      const text = (el.textContent || '').replace(/\s+/g, ' ').trim();   // textContent: innerText makes the browser lay the page out
      const name = text || el.getAttribute('title') || el.getAttribute('aria-label') || '';
      // a filter chip such as "CREATE" is not an action
      if (noCreate && CREATE_TEXT.test(name) && !/^[A-Z]+$/.test(name)) return true;
      // icon or short-label buttons say what they do in the tooltip ("Create Project Planning")
      if (noCreate && CREATE_TEXT.test(el.getAttribute('title') || '')) return true;
      const tip = el.getAttribute('title') || '';
      if (noEdit && (/^edit\b/i.test(name) || /^edit\b/i.test(tip))) return true;
      if (noDelete && (/^delete\b/i.test(name) || /^delete\b/i.test(tip))) return true;
      // icon only buttons of a table row
      if (text || !el.closest('tbody') || el.closest('form')) return false;
      return (noEdit && !!el.querySelector(EDIT_ICON)) || (noDelete && !!el.querySelector(DELETE_ICON));
    };
    let timer = 0;
    const apply = () => {
      timer = 0;
      // <main> can appear after this effect first runs (login still loading), so look it up each time
      document.querySelectorAll<HTMLElement>('main button, main a').forEach((el) => {
        const hide = denied(el);
        if (hide !== el.hasAttribute('data-pa-hide')) el.toggleAttribute('data-pa-hide', hide);
      });
    };
    apply();
    if (!noCreate && !noEdit && !noDelete) return;
    // changes come in bursts (a list being filled, a clock ticking): check once they settle, not on every one
    const observer = new MutationObserver(() => { if (!timer) timer = window.setTimeout(apply, 120); });
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
    return () => { observer.disconnect(); if (timer) window.clearTimeout(timer); };
  }, [pathname, noCreate, noEdit, noDelete]);
}
