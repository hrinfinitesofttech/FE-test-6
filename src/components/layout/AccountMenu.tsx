'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { HelpCircle, LogOut, Settings, User } from 'lucide-react';
import { useERP } from '@/context/ERPContext';
import { isTrueSuperAdmin } from '@/lib/pageRegistry';
import { isRouteAllowed } from '@/lib/routeAccess';

/** Avatar dropdown: My profile · Company settings (if allowed) · Help · Sign out. Keys: ↑ ↓ move, Esc closes and returns focus to the trigger. */
export function AccountMenu() {
  const { currentUser, logout } = useERP();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const itemRefs = useRef<(HTMLElement | null)[]>([]);
  const menuItems = [
    { href: '/profile', label: 'My profile', Icon: User },
    { href: '/settings/company', label: 'Company settings', Icon: Settings },
    { href: '/notifications', label: 'Help and support', Icon: HelpCircle },
  ].filter((item) => isRouteAllowed(item.href, currentUser));
  itemRefs.current = [];

  const fullName =
    currentUser?.name || `${currentUser?.firstName || ''} ${currentUser?.lastName || ''}`.trim() || currentUser?.username || 'User';
  // under the name: Super Admin for true super admins, otherwise the department (role only when no department is set)
  const role = isTrueSuperAdmin(currentUser)
    ? 'Super Admin'
    : (currentUser as any)?.departmentName || (currentUser as any)?.department || currentUser?.roleName || currentUser?.role || '';
  const initials = ((currentUser?.firstName?.[0] || currentUser?.username?.[0] || 'U') + (currentUser?.lastName?.[0] || '')).toUpperCase();

  useEffect(() => {
    if (!open) return;
    itemRefs.current[0]?.focus();
    const onDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [open]);

  const close = (returnFocus = true) => {
    setOpen(false);
    if (returnFocus) triggerRef.current?.focus();
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    const items = itemRefs.current.filter(Boolean) as HTMLElement[];
    const idx = items.indexOf(document.activeElement as HTMLElement);
    if (e.key === 'Escape') {
      e.preventDefault();
      close();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      items[(idx + 1) % items.length]?.focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      items[(idx - 1 + items.length) % items.length]?.focus();
    }
  };

  const itemCls =
    'flex items-center gap-3 w-full min-h-[44px] px-3 rounded-[10px] text-[14px] text-[color:var(--ink)] hover:bg-[color:var(--hover)] focus:bg-[color:var(--hover)] transition-colors cursor-pointer text-left';

  return (
    <div ref={wrapRef} className="relative" onKeyDown={onKeyDown}>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="flex items-center gap-2 min-h-[40px] pl-1 pr-2 rounded-xl hover:bg-[color:var(--hover)] transition-colors cursor-pointer"
      >
        <span
          suppressHydrationWarning
          className="w-[34px] h-[34px] rounded-full bg-[color:var(--acc)] text-white font-bold text-[12px] flex items-center justify-center"
        >
          {initials}
        </span>
        <span className="text-left hidden md:block leading-tight">
          <span suppressHydrationWarning className="block text-[13px] font-bold text-[color:var(--ink)]">{fullName}</span>
          <span suppressHydrationWarning className="block text-xs text-[color:var(--muted)]">{role}</span>
        </span>
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Account"
          className="glass !bg-white dark:!bg-[#1b2334] absolute right-0 top-full mt-3 w-[270px] max-w-[calc(100vw-24px)] !rounded-[18px] p-2 z-[60]"
          style={{ background: 'var(--glass2)' }}
        >
          <div className="flex items-center gap-3 px-3 py-3">
            <span className="w-[38px] h-[38px] rounded-full bg-[color:var(--acc)] text-white font-bold text-[13px] flex items-center justify-center flex-shrink-0">
              {initials}
            </span>
            <div className="min-w-0">
              <div className="text-[14px] font-bold text-[color:var(--ink)] truncate">{fullName}</div>
              <div className="text-xs text-[color:var(--muted)] truncate">{role}</div>
            </div>
          </div>
          <div role="separator" className="h-px bg-[color:var(--line)] my-1.5" />
          {menuItems.map(({ href, label, Icon }, i) => (
            <Link
              key={href}
              href={href}
              role="menuitem"
              ref={(el) => {
                itemRefs.current[i] = el;
              }}
              onClick={() => close(false)}
              className={itemCls}
            >
              <Icon className="w-5 h-5 text-[color:var(--muted)]" aria-hidden />
              <span>{label}</span>
            </Link>
          ))}
          <div role="separator" className="h-px bg-[color:var(--line)] my-1.5" />
          <Link
            href="/login"
            role="menuitem"
            ref={(el) => {
              itemRefs.current[menuItems.length] = el;
            }}
            onClick={() => {
              logout();
              close(false);
            }}
            className={itemCls + ' font-semibold'}
            style={{ color: 'var(--signout)' }}
          >
            <LogOut className="w-5 h-5" aria-hidden />
            <span>Sign out</span>
          </Link>
        </div>
      )}
    </div>
  );
}
