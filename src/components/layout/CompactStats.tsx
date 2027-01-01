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

type Plan = { card: HTMLElement; value: Element; body: Element; side: boolean };

/** Works out how a box is laid out (reads only). */
function plan(card: HTMLElement): Plan | null {
  if (card.hasAttribute('data-stat')) return null;
  if (card.querySelector(NOT_A_STAT) || (card.textContent || '').trim().length > 140) return null;
  const value = findValue(card);
  if (!value) return null;

  // Layout A: [ text block | icon ] side by side. Layout B: label row, number, note stacked.
  const kids = Array.from(card.children);
  const style = getComputedStyle(card);
  const side =
    style.display === 'flex' && style.flexDirection === 'row' && kids.length === 2 && kids[0].contains(value) && kids[0] !== value && kids[0].children.length >= 2;
  return { card, value, body: side ? kids[0] : card, side };
}

/** Tags a box (writes only). */
function tag({ card, value, body, side }: Plan) {
  card.setAttribute('data-stat', side ? 'side' : 'stack');
  value.setAttribute('data-stat-value', '');
  body.setAttribute('data-stat-body', '');
  flatten(body, value);
}

function scan(root: Element) {
  // every box is read first and tagged after: a style read right after a write made the browser lay the page
  // out again for each box (half a second on the dashboards)
  const plans: Plan[] = [];
  root.querySelectorAll<HTMLElement>('[class*="grid-cols"]').forEach((grid) => {
    const cards = Array.from(grid.children)
      .map((c) => (c.children.length === 1 && !findValueSelf(c) ? c.firstElementChild : c) as HTMLElement | null)
      .filter((c): c is HTMLElement => !!c && !c.classList.contains('erp-card'));
    // a stat row = at least two sibling boxes that each carry a big number
    const stats = cards.filter((c) => /rounded/.test(cls(c)) && !c.querySelector(NOT_A_STAT) && findValue(c));
    if (stats.length >= 2) stats.forEach((c) => { const p = plan(c); if (p) plans.push(p); });
  });
  plans.forEach(tag);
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
  root.querySelectorAll('[data-chiprow], select, input[type="text"], input[type="search"], input[type="date"], [data-date-input], [data-custom-select]').forEach((el) => {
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

/** A row of a few buttons / filters (made slim and right-aligned) — never a form or a block with a table. */
function isActionRow(el: Element) {
  return !el.querySelector('table, form, textarea, .erp-card, .erp-listframe, label') && el.querySelectorAll('input, select').length <= 2;
}

function trimIntros(root: Element) {
  const path = window.location.pathname;
  if (/\d/.test(path) || path === '/profile') return; // record pages: their heading is real data
  // A block hidden while the page was still loading may since have received its table / buttons: show it again.
  root.querySelectorAll<HTMLElement>('[data-page-intro]').forEach((el) => {
    if (el.querySelector(CONTROLS + ', table, .erp-card, .recharts-wrapper, .erp-listframe')) el.removeAttribute('data-page-intro');
  });
  // a block taken for a button row that has since received a form: give it its normal layout back
  root.querySelectorAll<HTMLElement>('[data-page-actions]').forEach((el) => {
    if (!isActionRow(el)) el.removeAttribute('data-page-actions');
  });
  root.querySelectorAll<HTMLElement>('h1, h2').forEach((h) => {
    if (h.closest('.erp-listframe, .fixed, form, table, [data-stat], [data-page-intro]') || h.classList.contains('sr-only')) return;
    // the biggest block around the heading that holds only text
    let block: HTMLElement = h;
    while (block.parentElement && block.parentElement !== root) {
      const up: HTMLElement = block.parentElement;
      if (up.querySelector(CONTROLS + ', table, .erp-card, .recharts-wrapper, .erp-listframe') || (up.textContent || '').trim().length > 420) break;
      // never the page itself, nor a block with a spinner (its content is still loading and will come in later)
      if (up.parentElement?.classList.contains('animate-page-enter') || up.classList.contains('animate-page-enter')
          || up.querySelector('.animate-spin, [role="status"]')) break;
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
    if (!holder || holder === root || holder.parentElement?.classList.contains('animate-page-enter')) return;
    const visible = Array.from(holder.children).filter((c) => !c.hasAttribute('data-page-intro'));
    if (visible.length === 0) holder.setAttribute('data-page-intro', '');
    else if (visible.every((c) => c.matches(CONTROLS) || c.querySelector(CONTROLS)) && isActionRow(holder)) holder.setAttribute('data-page-actions', '');
  });
}

/**
 * Rule: in an Actions column every button is an icon. Text is moved into the tooltip; buttons that had
 * no icon get one chosen from their wording. Only data- attributes / title are added.
 */
const ACTION_ICONS: [RegExp, string][] = [
  [/delete|remove|trash/i, 'delete'],
  [/reject|cancel|decline/i, 'reject'],
  [/approve|verify|accept|complete|confirm|mark|done|release/i, 'check'],
  [/edit|update|modify|adjust|revise/i, 'edit'],
  [/save/i, 'save'],
  [/print|slip/i, 'print'],
  [/download|export|excel|csv|pdf/i, 'download'],
  [/add|create|new|plan|generate|raise|\+/i, 'add'],
  [/send|issue|dispatch|share|submit|receive|pay|convert/i, 'send'],
  [/history|trace|log|revs/i, 'history'],
  [/view|detail|show/i, 'view'],
];

function iconActions(root: Element) {
  root.querySelectorAll('table').forEach((table) => {
    if (table.hasAttribute('data-keep-labels')) return;
    const heads = Array.from(table.querySelectorAll('thead tr:last-child > th'));
    const cols = heads.map((th, i) => (/action/i.test(th.textContent || '') ? i : -1)).filter((i) => i >= 0);
    if (!cols.length) return;
    cols.forEach((i) => heads[i].setAttribute('data-actions', ''));
    table.querySelectorAll('tbody > tr').forEach((tr) => {
      cols.forEach((i) => {
        const cell = tr.children[i];
        if (!cell || cell.hasAttribute('colspan')) return;
        cell.setAttribute('data-actions', '');
        cell.querySelectorAll<HTMLElement>('button, a').forEach((el) => {
          if (!el.hasAttribute('data-act')) {
            const hint = `${el.getAttribute('title') || el.getAttribute('data-tip') || ''} ${el.textContent || ''} ${el.querySelector('svg')?.getAttribute('class') || ''}`;
            el.setAttribute('data-act', /delete|trash|remove/i.test(hint) ? 'delete' : /edit|pencil|pen-/i.test(hint) ? 'edit' : 'other');
          }
          if (el.hasAttribute('data-icon-only') || el.hasAttribute('data-act-icon')) return;
          const text = (el.textContent || '').replace(/\s+/g, ' ').trim();
          if (!text) return; // already an icon
          const name = el.getAttribute('title') || text;
          el.setAttribute('title', name);
          if (!el.getAttribute('aria-label')) el.setAttribute('aria-label', name);
          if (el.querySelector(':scope > svg')) el.setAttribute('data-icon-only', '');
          else el.setAttribute('data-act-icon', (ACTION_ICONS.find(([re]) => re.test(text)) || [null, 'open'])[1] as string);
        });
      });
    });
  });
}

/**
 * Long text in any table cell is cut with "..." and the full text is shown as a tooltip.
 * Only the text holders are tagged; status, buttons and form fields are left alone.
 */
const NO_CLIP = '[data-actions], button, a[data-act], input, select, textarea, .erp-status, .erp-status *';

function clipText(root: Element) {
  // Reads and writes are done in separate passes: a size read right after a write makes the browser lay the
  // whole page out again, and doing that once per table cell froze big lists for seconds.
  const marked: HTMLElement[] = [];
  const own: HTMLElement[] = [];                                   // text the page already cuts itself
  const newTags: [HTMLElement, string][] = [];
  root.querySelectorAll<HTMLElement>('table tbody td:not([colspan]):not([data-actions])').forEach((td) => {
    const holders = td.childElementCount === 0 ? [td] : Array.from(td.querySelectorAll<HTMLElement>('*')).filter((e) => e.childElementCount === 0 && !(e instanceof SVGElement));
    holders.forEach((el) => {
      if ((el.textContent || '').trim().length < 12 || el.closest(NO_CLIP)) return;   // cheap test first
      if (/(^|\s)(truncate|line-clamp-\d)/.test(cls(el))) { if (!el.title) own.push(el); return; }
      // remember how the element was laid out: a second line (block) must stay on its own line
      if (!el.hasAttribute('data-clip')) newTags.push([el, el === td ? 'cell' : getComputedStyle(el).display === 'inline' ? 'inline' : 'block']);
      marked.push(el);
    });
  });
  newTags.forEach(([el, how]) => el.setAttribute('data-clip', how));
  const ownCut = own.filter((el) => el.scrollWidth > el.clientWidth + 1);
  const cuts = marked.map((el) => el.scrollWidth > el.clientWidth + 1);
  ownCut.forEach((el) => { el.title = (el.textContent || '').trim(); });
  marked.forEach((el, i) => {
    const cut = cuts[i];
    if (cut && (!el.title || el.hasAttribute('data-clip-title'))) {
      el.title = (el.textContent || '').trim();
      el.setAttribute('data-clip-title', '');
    } else if (!cut && el.hasAttribute('data-clip-title')) {
      el.removeAttribute('title');
      el.removeAttribute('data-clip-title');
    }
  });
}

export function CompactStats({ target }: { target: string }) {
  // Set up once: the observer follows every change of the page. (Without a dependency list this ran again,
  // with a full scan of the page, each time anything in the app changed.)
  useEffect(() => {
    const root = document.querySelector(target);
    if (!root) return;
    let timer = 0;
    let frame = 0;
    const work = () => {
      timer = 0;
      frame = requestAnimationFrame(() => {
        frame = 0;
        scan(root);
        tidyFilters(root);
        trimIntros(root);
        iconActions(root);
        clipText(root);
      });
    };
    // a burst of changes (a list being filled, typing in a search box) is handled once, when it settles
    const run = () => {
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(work, 150);
    };
    work();
    const mo = new MutationObserver(run);
    mo.observe(root, { childList: true, subtree: true });
    return () => {
      if (timer) window.clearTimeout(timer);
      if (frame) cancelAnimationFrame(frame);
      mo.disconnect();
    };
  }, [target]);
  return null;
}
