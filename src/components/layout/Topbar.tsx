'use client';

import React, { useState, useEffect, useRef } from 'react';
import { ApprovalRow, useApprovals } from '../dashboard/approvals';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useERP } from '../../context/ERPContext';
import {
  Bell,
  UserCheck,
  ShieldCheck,
  ChevronDown,
  Clock,
  History,
  CheckCircle2,
  AlertTriangle,
  Menu,
  Sparkles,
  LogOut,
  User,
  Compass,
  Cpu,
  Layers,
  Volume2,
  VolumeX,
  Volume1,
  ExternalLink,
  Check,
  Package,
  Factory,
  ShoppingBag,
  Truck,
  Receipt,
} from 'lucide-react';
import { formatDateTime } from '../../lib/utils';
import { canOpenNotificationLink, canSeeNotification } from '../../lib/routeAccess';
import { AppearanceMenu } from './AppearanceMenu';
import { ApprovalsMenu } from './ApprovalsMenu';
import { AccountMenu } from './AccountMenu';
import { Breadcrumbs } from './Breadcrumbs';
import { GlobalSearch } from '../search/GlobalSearchModal';
import {
  isSoundEnabled,
  setSoundEnabled,
  isVoiceEnabled,
  setVoiceEnabled,
  testNotificationSound,
} from '../../lib/notificationAudio';

export function Topbar() {
  const router = useRouter();
  const {
    currentUser,
    setCurrentUser,
    availableEmployees,
    openJobModal,
    salesOrders,
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
    sidebarCollapsed,
    setSidebarCollapsed,
    sidebarMobileOpen,
    setSidebarMobileOpen,
    logout,
  } = useERP();

  const [showRoleMenu, setShowRoleMenu] = useState(false);
  const [showNotificationMenu, setShowNotificationMenu] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [soundActive, setSoundActive] = useState(true);
  const [voiceActive, setVoiceActive] = useState(true);

  useEffect(() => {
    setSoundActive(isSoundEnabled());
    setVoiceActive(isVoiceEnabled());
  }, []);

  const toggleSound = () => {
    const next = !soundActive;
    setSoundActive(next);
    setSoundEnabled(next);
  };

  const toggleVoice = () => {
    const next = !voiceActive;
    setVoiceActive(next);
    setVoiceEnabled(next);
  };

  const visibleNotifications = notifications.filter((n) => canSeeNotification(n, currentUser));
  const unreadCount = visibleNotifications.filter((n) => !n.isRead).length;
  const { items: approvals } = useApprovals();

  // A tap / click anywhere outside the panel (or Esc) closes it
  const notifRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!showNotificationMenu) return;
    const onDown = (e: Event) => {
      const target = e.target as Element | null;
      if (target?.closest?.('[data-confirm-modal]')) return;
      if (!notifRef.current?.contains(e.target as Node)) setShowNotificationMenu(false);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setShowNotificationMenu(false); };
    document.addEventListener('pointerdown', onDown, true);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown, true);
      document.removeEventListener('keydown', onKey);
    };
  }, [showNotificationMenu]);

  const handleNotifClick = (notif: any) => {
    markNotificationRead(notif.id);
    setShowNotificationMenu(false);
    if (notif.linkUrl && canOpenNotificationLink(notif.linkUrl, currentUser)) {
      router.push(notif.linkUrl);
    }
  };

  const toggleMenu = () => {
    if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
      setSidebarCollapsed(!sidebarCollapsed);
    } else {
      setSidebarMobileOpen(!sidebarMobileOpen);
    }
  };

  return (
    <header className="erp-appbar glass min-h-[54px] px-2.5 sm:px-3 py-1.5 flex items-center justify-between gap-2 sm:gap-3 flex-wrap lg:flex-nowrap flex-shrink-0 relative z-40 focus-within:z-[70]">
      {/* Left: menu · breadcrumbs (fills desktop left cleanly) · search */}
      <div className="flex items-center gap-2 sm:gap-3 flex-1 min-w-0">
        <button
          onClick={toggleMenu}
          className="lg:hidden w-10 h-10 flex items-center justify-center rounded-xl bg-[color:var(--glass2)] border border-[color:var(--edge)] text-[color:var(--ink)] hover:bg-[color:var(--hover)] transition cursor-pointer flex-shrink-0"
          aria-label="Toggle navigation"
          aria-expanded={!sidebarCollapsed}
        >
          <Menu className="w-5 h-5" />
        </button>
        <div className="hidden lg:flex items-center min-w-0 max-w-[380px] overflow-hidden pr-1">
          <Breadcrumbs />
        </div>
        <GlobalSearch />
      </div>

      {/* Right Controls: + New Lead + Notifications + User Avatar */}
      <div className="flex items-center gap-1.5 sm:gap-3 flex-shrink-0">

        <ApprovalsMenu />
        <AppearanceMenu />

        {/* Notifications Popover */}
        <div className="relative" ref={notifRef}>
          <button
            onClick={() => {
              setShowNotificationMenu(!showNotificationMenu);
              setShowRoleMenu(false);
              setShowUserMenu(false);
            }}
            className="w-10 h-10 flex items-center justify-center rounded-xl text-[color:var(--ink)] bg-[color:var(--glass2)] border border-[color:var(--edge)] hover:bg-[color:var(--hover)] relative transition cursor-pointer"
            title="System Notifications"
          >
            <Bell className="w-4 h-4 text-slate-600" />
            {(unreadCount > 0 || approvals.length > 0) && (
              <span className="absolute top-1.5 right-1.5 w-2.5 h-2.5 bg-rose-600 rounded-full ring-2 ring-white" aria-label="Unread notifications" />
            )}
          </button>

          {showNotificationMenu && (
            <div data-notification-panel className="fixed left-2 right-2 top-14 sm:absolute sm:left-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-[420px] bg-white rounded-2xl shadow-2xl border border-[#DDE1EC] overflow-hidden z-50 text-xs animate-in fade-in duration-150">
              {/* Header */}
              <div className="p-3.5 bg-[color:var(--crm-bg-app)] border-b border-[#DDE1EC] flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Bell className="w-4 h-4 text-crm-brand-700" />
                  <span className="font-bold text-[color:var(--crm-text-primary)]">
                    Notifications {unreadCount > 0 ? `(${unreadCount} new)` : `(${visibleNotifications.length})`}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  {unreadCount > 0 && (
                    <button
                      onClick={markAllNotificationsRead}
                      className="text-[11px] text-crm-brand-700 hover:underline font-bold cursor-pointer"
                    >
                      Mark all read
                    </button>
                  )}
                </div>
              </div>

              {/* Sound & Voice Settings Bar */}
              <div className="px-3.5 py-2 bg-[#EBEEF5] border-b border-[#DDE1EC] flex items-center justify-between gap-2 text-[11px]">
                <div className="flex items-center gap-2 sm:gap-3">
                  {/* Sound Toggle */}
                  <button
                    type="button"
                    onClick={toggleSound}
                    className={`flex items-center gap-1.5 font-bold px-2 py-1 rounded-lg transition cursor-pointer ${
                      soundActive ? 'bg-emerald-100 text-emerald-800 border border-emerald-300' : 'bg-slate-200 text-slate-500'
                    }`}
                    title={soundActive ? 'Sound Chime is ON' : 'Sound Chime is OFF'}
                  >
                    {soundActive ? <Volume2 className="w-3.5 h-3.5 text-emerald-700" /> : <VolumeX className="w-3.5 h-3.5 text-slate-500" />}
                    <span>{soundActive ? 'Chime ON' : 'Chime OFF'}</span>
                  </button>

                  {/* Voice Toggle */}
                  <button
                    type="button"
                    onClick={toggleVoice}
                    className={`flex items-center gap-1.5 font-bold px-2 py-1 rounded-lg transition cursor-pointer ${
                      voiceActive ? 'bg-purple-100 text-purple-800 border border-purple-300' : 'bg-slate-200 text-slate-500'
                    }`}
                    title={voiceActive ? 'Voice Alert is ON' : 'Voice Alert is OFF'}
                  >
                    <Volume1 className="w-3.5 h-3.5 text-purple-700" />
                    <span>{voiceActive ? 'Voice ON' : 'Voice OFF'}</span>
                  </button>
                </div>

                {/* Test Sound Button */}
                <button
                  type="button"
                  onClick={testNotificationSound}
                  className="px-2.5 py-1 bg-white border border-[#BAC2D3] hover:bg-[color:var(--crm-bg-app)] text-slate-700 font-bold rounded-lg text-[10px] transition cursor-pointer flex items-center gap-1.5 shadow-2xs"
                  title="Test Sound & Voice"
                >
                  <Volume2 className="w-3 h-3 text-[color:var(--crm-brand-700)]" />
                  <span>Test</span>
                </button>
              </div>

              {approvals.length > 0 && (
                <div className="border-b border-[#DDE1EC]">
                  <div className="px-3 py-1.5 bg-amber-50 font-bold text-amber-800">Waiting for your approval ({approvals.length})</div>
                  <div className="max-h-52 overflow-y-auto divide-y divide-slate-100">
                    {approvals.map((item) => <ApprovalRow key={item.key} item={item} />)}
                  </div>
                </div>
              )}

              {/* Notification List */}
              <div className="max-h-52 overflow-y-auto divide-y divide-[#DDE1EC]">
                {visibleNotifications.length === 0 ? (
                  <div className="p-8 text-center text-slate-400">
                    <Bell className="w-6 h-6 mx-auto mb-2 text-slate-300" />
                    <p className="font-semibold text-xs">No notifications yet</p>
                  </div>
                ) : (
                  visibleNotifications.slice(0, 6).map((notif) => {
                    const cleanTitle = (notif.title || '')
                      .replace(/^[\s\p{Emoji}\u200d\uFE0F✓✕⚠️🚨🚀📦⚙️🛍️📝📋✅❌♻️🚛📄💰💸🔊]+/gu, '')
                      .trim();
                    const titleLower = (notif.title || '').toLowerCase();
                    const deptLower = (notif.department || '').toLowerCase();

                    let badgeColor = 'bg-crm-brand-50 text-crm-brand-700 border-crm-brand-200/80';
                    let IconComp = Bell;

                    if (deptLower === 'store' || titleLower.includes('material') || titleLower.includes('stock') || titleLower.includes('grn')) {
                      badgeColor = 'bg-emerald-50 text-emerald-700 border-emerald-200/80';
                      IconComp = Package;
                    } else if (deptLower === 'production' || titleLower.includes('production') || titleLower.includes('work order') || titleLower.includes('job')) {
                      badgeColor = 'bg-sky-50 text-sky-700 border-sky-200/80';
                      IconComp = Factory;
                    } else if (deptLower === 'design' || titleLower.includes('design') || titleLower.includes('bom') || titleLower.includes('engineering')) {
                      badgeColor = 'bg-purple-50 text-purple-700 border-purple-200/80';
                      IconComp = Compass;
                    } else if (deptLower === 'purchase' || titleLower.includes('po ') || titleLower.includes('pr ') || titleLower.includes('purchase')) {
                      badgeColor = 'bg-amber-50 text-amber-700 border-amber-200/80';
                      IconComp = ShoppingBag;
                    } else if (deptLower === 'dispatch' || titleLower.includes('dispatch') || titleLower.includes('challan')) {
                      badgeColor = 'bg-indigo-50 text-indigo-700 border-indigo-200/80';
                      IconComp = Truck;
                    } else if (deptLower === 'accounts' || titleLower.includes('invoice') || titleLower.includes('payment') || titleLower.includes('receipt')) {
                      badgeColor = 'bg-teal-50 text-teal-700 border-teal-200/80';
                      IconComp = Receipt;
                    } else if (notif.type === 'alert' || notif.type === 'warning') {
                      badgeColor = 'bg-rose-50 text-rose-700 border-rose-200/80';
                      IconComp = AlertTriangle;
                    } else if (notif.type === 'success') {
                      badgeColor = 'bg-emerald-50 text-emerald-700 border-emerald-200/80';
                      IconComp = CheckCircle2;
                    }

                    return (
                      <div
                        key={notif.id}
                        onClick={() => handleNotifClick(notif)}
                        className={`p-3.5 hover:bg-[color:var(--crm-bg-app)] cursor-pointer transition flex items-start gap-3 ${
                          !notif.isRead ? 'bg-[#FCF5ED]' : 'bg-white'
                        }`}
                      >
                        <div className={`w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 border shadow-2xs ${badgeColor}`}>
                          <IconComp className="w-4 h-4" />
                        </div>
                        <div className="space-y-0.5 flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <span className={`font-bold truncate text-xs ${!notif.isRead ? 'text-[color:var(--crm-text-primary)]' : 'text-slate-700'}`}>
                              {cleanTitle || notif.title}
                            </span>
                            {!notif.isRead && (
                              <span className="w-2 h-2 rounded-full bg-crm-brand-700 flex-shrink-0" />
                            )}
                          </div>
                          <div className="text-slate-600 text-[11px] leading-relaxed line-clamp-2">
                            {notif.message}
                          </div>
                          <div className="text-[10px] text-slate-400 font-mono pt-0.5">
                            {formatDateTime(notif.timestamp)}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Footer: View All Link */}
              <div className="p-2.5 bg-[color:var(--crm-bg-app)] border-t border-[#DDE1EC] text-center">
                <Link
                  href="/notifications"
                  onClick={() => setShowNotificationMenu(false)}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-crm-brand-700 hover:text-crm-brand-800 transition"
                >
                  <span>View All Notifications ({visibleNotifications.length})</span>
                  <ExternalLink className="w-3 h-3" />
                </Link>
              </div>
            </div>
          )}
        </div>

        <AccountMenu />
      </div>
    </header>
  );
}
