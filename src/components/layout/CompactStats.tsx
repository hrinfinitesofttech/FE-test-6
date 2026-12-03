'use client';

import { useEffect } from 'react';

/**
 * Pages across the ERP draw their own "number boxes" (label / big number / note) with very different markup.
 * This finds those boxes inside <main> and tags them, so one set of CSS rules (COMPACT STAT BOXES in
 * globals.css) turns every one of them into a small two-line box. It only adds data- attributes.
 */
const BIG = /(^|\s)(?:[a-z]+:)?text-(lg|xl|2xl|3xl|4xl|\[(1[7-9]|2\d|3\d)px\])(\s|$)/;
const NOT_A_STAT = 'input, select, textarea, table, ul, ol, form, h2, .recharts-wrapper, .recharts-responsive-container';

const cls = (el: Element) => el.getAttribute('class') || '';

function findValue(card: Element): Element | null {
  const all = Array.from(card.querySelectorAll('*'));
  return all.find((e) => BIG.test(cls(e)) && /font-(semibold|bold|extrabold|black)/.test(cls(e)) && (e.textContent || '').trim().length <= 22) || null;
}

/** Wrappers around the number are dissolved (display: contents) so label, number and note can share lines. */
function flatten(box: Element, value: Element) {
  Array.from(box.children).forEach((child) => {
    if (child !== value && child.contains(value) && child.children.length >= 2) {
      child.setAttribute('data-stat-flat', '');
      flatten(child, value);
    }
  });
}

function tag(card: HTMLElement) {
  if (card.hasAttribute('data-stat')) return;
  if (card.querySelector(NOT_A_STAT) || (card.textContent || '').trim().length > 140) return;
  const value = findValue(card);
  if (!value) return;

  // Layout A: [ text block | icon ] side by side. Layout B: label row, number, note stacked.
  const kids = Array.from(card.children);
  const style = getComputedStyle(card);
  const sideBySide =
    style.display === 'flex' && style.flexDirection === 'row' && kids.length === 2 && kids[0].contains(value) && kids[0] !== value && kids[0].children.length >= 2;

  card.setAttribute('data-stat', sideBySide ? 'side' : 'stack');
  value.setAttribute('data-stat-value', '');
  const body = sideBySide ? kids[0] : card;
  body.setAttribute('data-stat-body', '');
  flatten(body, value);
}

function scan(root: Element) {
  root.querySelectorAll<HTMLElement>('[class*="grid-cols"]').forEach((grid) => {
    const cards = Array.from(grid.children)
      .map((c) => (c.children.length === 1 && !findValueSelf(c) ? c.firstElementChild : c) as HTMLElement | null)
      .filter((c): c is HTMLElement => !!c && !c.classList.contains('erp-card'));
    // a stat row = at least two sibling boxes that each carry a big number
    const stats = cards.filter((c) => /rounded/.test(cls(c)) && !c.querySelector(NOT_A_STAT) && findValue(c));
    if (stats.length >= 2) stats.forEach(tag);
  });
}

const findValueSelf = (el: Element) => /rounded/.test(cls(el));

/**
 * Filter areas: rows of filter chips / tabs become ONE line (scrolls sideways when long),
 * and the card around filters gets slim padding. Again only data- attributes are added.
 */
const SKIP = 'table, form, .fixed, .erp-listframe > .erp-panel:first-child, aside, header';

function tidyFilters(root: Element) {
  root.querySelectorAll<HTMLElement>('div, nav').forEach((row) => {
    if (row.hasAttribute('data-chiprow') || row.children.length < 4 || row.closest(SKIP)) return;
    const kids = Array.from(row.children);
    const chips = kids.filter((k) => (k.tagName === 'BUTTON' || k.tagName === 'A') && (k.textContent || '').trim().length > 0 && (k.textContent || '').trim().length <= 48);
    if (chips.length < 4 || chips.length < kids.length - 1) return;
    const st = getComputedStyle(row);
    if (st.display !== 'flex' || st.flexDirection !== 'row') return;
    row.setAttribute('data-chiprow', '');
  });
  root.querySelectorAll('[data-chiprow], select, input[type="text"], input[type="search"], input[type="date"], [data-custom-select]').forEach((el) => {
    if (el.closest(SKIP)) return;
    const card = el.closest<HTMLElement>('[class*="rounded"][class*="border"]:not(input):not(select):not(button):not([data-custom-select])');
    if (!card || card === root || !root.contains(card) || card.hasAttribute('data-filterbar') || card.classList.contains('glass')) return;
    if (card.querySelector('table, textarea, h2, h3, input[type="file"]') || card.querySelectorAll('input').length > 4) return;
    card.setAttribute('data-filterbar', '');
  });
}

/**
 * Page intros ("MODULE 3.1 / big title / long description") only repeat what the app bar breadcrumb says.
 * The text is hidden; any buttons, tabs or filters beside it stay, in a slim right-aligned row.
 */
const CONTROLS = 'button, a[href], input, select, textarea';

function trimIntros(root: Element) {
  const path = window.location.pathname;
  if (/\d/.test(path) || path === '/profile') return; // record pages: their heading is real data
  root.querySelectorAll<HTMLElement>('h1, h2').forEach((h) => {
    if (h.closest('.erp-listframe, .fixed, form, table, [data-stat], [data-page-intro]') || h.classList.contains('sr-only')) return;
    // the biggest block around the heading that holds only text
    let block: HTMLElement = h;
    while (block.parentElement && block.parentElement !== root) {
      const up: HTMLElement = block.parentElement;
      if (up.querySelector(CONTROLS + ', table, .erp-card, .recharts-wrapper, .erp-listframe') || (up.textContent || '').trim().length > 420) break;
      block = up;
    }
    const around = block === h ? h.parentElement : block;
    if (!around) return;
    const badge = /MODULE\s*\d/i.test(around.textContent || '');
    const longText = Array.from(around.querySelectorAll('p')).some((x) => (x.textContent || '').trim().length > 45);
    if (!badge && !(h.tagName === 'H1' && longText)) return;

    if (block === h) {
      // the heading sits right next to controls: hide just the heading, badge and description
      Array.from(around.children).forEach((c) => {
        if (!c.matches(CONTROLS) && !c.querySelector(CONTROLS)) c.setAttribute('data-page-intro', '');
      });
      block = around as HTMLElement;
    } else {
      block.setAttribute('data-page-intro', '');
    }

    const holder = block.hasAttribute('data-page-intro') ? block.parentElement : block;
    if (!holder || holder === root) return;
    const visible = Array.from(holder.children).filter((c) => !c.hasAttribute('data-page-intro'));
    if (visible.length === 0) holder.setAttribute('data-page-intro', '');
    else if (visible.every((c) => c.matches(CONTROLS) || c.querySelector(CONTROLS)) && !holder.querySelector('table')) holder.setAttribute('data-page-actions', '');
  });
}

export function CompactStats({ target }: { target: string }) {
  useEffect(() => {
    const root = document.querySelector(target);
    if (!root) return;
    let frame = 0;
    const run = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        scan(root);
        tidyFilters(root);
        trimIntros(root);
      });
    };
    run();
    const mo = new MutationObserver(run);
    mo.observe(root, { childList: true, subtree: true });
    return () => {
      cancelAnimationFrame(frame);
      mo.disconnect();
    };
  });
  return null;
}
