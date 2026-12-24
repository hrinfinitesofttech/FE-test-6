'use client';

import React, { useEffect, useState } from 'react';
import { useERP } from '../../context/ERPContext';
import { toast } from '../../context/ToastContext';
import { isTrueSuperAdmin } from '../../lib/pageRegistry';
import { User, Lock, Mail, Phone, MapPin, Building, Shield, CheckCircle2, AlertCircle, Eye, EyeOff } from 'lucide-react';

const getUserMobile = (u: any) =>
  String(u?.mobile || u?.phone || '').replace(/\D/g, '').slice(0, 10);

export default function ProfilePage() {
  const { currentUser, updateCurrentUserProfile, changePassword } = useERP();
  const currentMobile = getUserMobile(currentUser);
  const currentAddress = currentUser.address || '';
  const [mobile, setMobile] = useState(currentMobile);
  const [address, setAddress] = useState(currentAddress);
  const [savingProfile, setSavingProfile] = useState(false);
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [showNewPass, setShowNewPass] = useState(false);
  const [showConfirmPass, setShowConfirmPass] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');
  const [profileErr, setProfileErr] = useState('');
  const [passMsg, setPassMsg] = useState('');

  useEffect(() => {
    setMobile(currentMobile);
    setAddress(currentAddress);
  }, [currentMobile, currentAddress]);

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavedMsg('');
    setProfileErr('');
    const cleanMobile = mobile.replace(/\D/g, '').slice(0, 10);
    if (cleanMobile && cleanMobile.length !== 10) {
      const msg = 'Mobile number must be exactly 10 digits.';
      setProfileErr(msg);
      toast.error(msg);
      return;
    }
    setSavingProfile(true);
    try {
      await updateCurrentUserProfile({ mobile: cleanMobile, address: address.trim() });
      const msg = 'Profile information saved successfully.';
      setSavedMsg(msg);
      toast.success(msg);
      setTimeout(() => setSavedMsg(''), 4000);
    } catch (err: any) {
      const msg = err?.message || 'Could not save profile changes. Please try again.';
      setProfileErr(msg);
      toast.error(msg);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = (e: React.FormEvent) => {
    e.preventDefault();
    if (newPass !== confirmPass) {
      setPassMsg('Error: Passwords do not match.');
      return;
    }
    if (newPass.length < 6) {
      setPassMsg('Error: Password must be at least 6 characters.');
      return;
    }
    changePassword(newPass);
    setNewPass('');
    setConfirmPass('');
    setPassMsg('Password successfully changed.');
    setTimeout(() => setPassMsg(''), 3000);
  };

  const isSuper = isTrueSuperAdmin(currentUser);
  const roleBadge =
    isSuper && !/admin/i.test(currentUser.roleName || '')
      ? 'SUPER ADMIN'
      : (currentUser.roleName || (isSuper ? 'Super Admin' : 'Staff')).toUpperCase();
  const profileSubtitle = isSuper
    ? currentUser.designation || 'System Administrator'
    : [currentUser.designation, currentUser.departmentName].filter(Boolean).join(' • ');

  return (
    <div className="max-w-4xl mx-auto space-y-6 text-xs pb-10">
      {/* Top Header */}
      <div className="bg-white dark:bg-white border border-slate-200 dark:border-[color:var(--crm-border-default)] rounded-2xl p-6 shadow-sm flex flex-col sm:flex-row items-center sm:items-start gap-5">
        <div className="relative group">
          <div className="w-20 h-20 rounded-2xl bg-gradient-to-tr from-crm-brand-700 to-indigo-700 text-[color:var(--crm-text-primary)] font-black text-2xl flex items-center justify-center shadow-lg shadow-crm-brand-600/30">
            {currentUser.firstName.slice(0, 1)}{currentUser.lastName.slice(0, 1)}
          </div>
        </div>

        <div className="space-y-1 text-center sm:text-left flex-1">
          <div className="flex items-center justify-center sm:justify-start gap-2 flex-wrap">
            <h1 className="text-xl font-bold text-slate-900 dark:text-[color:var(--crm-text-primary)]">
              {currentUser.firstName} {currentUser.lastName}
            </h1>
            <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 font-mono font-bold text-[10px] border border-amber-300">
              {roleBadge}
            </span>
          </div>
          <p className="text-[color:var(--crm-text-secondary)]">{profileSubtitle}</p>
          <div className="flex items-center justify-center sm:justify-start gap-4 text-[color:var(--crm-text-secondary)] text-[11px] pt-1">
            <span>Employee ID: <strong className="font-mono text-slate-700 dark:text-[color:var(--crm-text-secondary)]">{currentUser.id}</strong></span>
            <span>Username: <strong className="font-mono text-slate-700 dark:text-[color:var(--crm-text-secondary)]">{currentUser.username}</strong></span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Profile Details Edit Form */}
        <div className="bg-white dark:bg-white border border-slate-200 dark:border-[color:var(--crm-border-default)] rounded-2xl p-5 shadow-sm space-y-4">
          <h3 className="text-sm font-bold text-slate-900 dark:text-[color:var(--crm-text-primary)] flex items-center gap-2 border-b pb-3 border-slate-100 dark:border-[color:var(--crm-border-default)]">
            <User className="w-4 h-4 text-crm-brand-700" />
            Contact & Residential Details
          </h3>

          {savedMsg && (
            <div className="p-2.5 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg flex items-center gap-2 font-medium">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
              <span>{savedMsg}</span>
            </div>
          )}

          {profileErr && (
            <div className="p-2.5 bg-rose-50 border border-rose-200 text-rose-800 rounded-lg flex items-center gap-2 font-medium">
              <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
              <span>{profileErr}</span>
            </div>
          )}

          <form onSubmit={handleUpdateProfile} className="space-y-3">
            <div>
              <label className="block text-[color:var(--crm-text-secondary)] font-semibold mb-1">Corporate Email (Read Only)</label>
              <input
                type="email"
                value={currentUser.email}
                disabled
                className="w-full px-3 py-2 bg-slate-100 dark:bg-[#F4F6FA]/50 border border-slate-200 dark:border-[color:var(--crm-border-default)] rounded-lg text-[color:var(--crm-text-secondary)] cursor-not-allowed"
              />
            </div>

            <div>
              <label className="block text-slate-700 dark:text-[color:var(--crm-text-secondary)] font-semibold mb-1">Mobile Contact</label>
              <input
                type="tel"
                inputMode="numeric"
                maxLength={10}
                placeholder="Enter 10-digit mobile number"
                value={mobile}
                onChange={(e) => setMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-[color:var(--crm-bg-app)] border border-slate-200 dark:border-[color:var(--crm-border-default)] rounded-lg text-slate-900 dark:text-[color:var(--crm-text-primary)] font-mono"
              />
            </div>

            <div>
              <label className="block text-slate-700 dark:text-[color:var(--crm-text-secondary)] font-semibold mb-1">Residential Address</label>
              <textarea
                rows={3}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                required
                className="w-full px-3 py-2 bg-slate-50 dark:bg-[color:var(--crm-bg-app)] border border-slate-200 dark:border-[color:var(--crm-border-default)] rounded-lg text-slate-900 dark:text-[color:var(--crm-text-primary)]"
              />
            </div>

            <button
              type="submit"
              disabled={savingProfile}
              className="px-4 py-2 bg-crm-brand-700 hover:bg-crm-brand-800 text-white rounded-lg font-bold transition shadow-sm disabled:opacity-50 cursor-pointer"
            >
              {savingProfile ? 'Saving…' : 'Save Profile Changes'}
            </button>
          </form>
        </div>

        {/* Change Password Form */}
        <div className="bg-white dark:bg-white border border-slate-200 dark:border-[color:var(--crm-border-default)] rounded-2xl p-5 shadow-sm space-y-4">
          <h3 className="text-sm font-bold text-slate-900 dark:text-[color:var(--crm-text-primary)] flex items-center gap-2 border-b pb-3 border-slate-100 dark:border-[color:var(--crm-border-default)]">
            <Lock className="w-4 h-4 text-crm-brand-600" />
            Security & Change Password
          </h3>

          {passMsg && (
            <div className={`p-2.5 rounded-lg flex items-center gap-2 ${passMsg.startsWith('Error') ? 'bg-rose-50 text-rose-800' : 'bg-emerald-50 text-emerald-800'}`}>
              <span>{passMsg}</span>
            </div>
          )}

          <form onSubmit={handleChangePassword} className="space-y-3">
            <div>
              <label className="block text-slate-700 dark:text-[color:var(--crm-text-secondary)] font-semibold mb-1">New Password</label>
              <div className="relative">
                <input
                  type={showNewPass ? 'text' : 'password'}
                  value={newPass}
                  onChange={(e) => setNewPass(e.target.value)}
                  placeholder="Min 6 characters"
                  required
                  className="w-full pl-3 pr-10 py-2 bg-slate-50 dark:bg-[color:var(--crm-bg-app)] border border-slate-200 dark:border-[color:var(--crm-border-default)] rounded-lg text-slate-900 dark:text-[color:var(--crm-text-primary)]"
                />
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={() => setShowNewPass(!showNewPass)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[color:var(--crm-text-tertiary)] hover:text-[color:var(--crm-text-primary)] p-1 cursor-pointer transition"
                  title={showNewPass ? 'Hide password' : 'Show password'}
                >
                  {showNewPass ? <EyeOff className="w-4 h-4 text-crm-brand-700" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-slate-700 dark:text-[color:var(--crm-text-secondary)] font-semibold mb-1">Confirm New Password</label>
              <div className="relative">
                <input
                  type={showConfirmPass ? 'text' : 'password'}
                  value={confirmPass}
                  onChange={(e) => setConfirmPass(e.target.value)}
                  placeholder="Re-type new password"
                  required
                  className="w-full pl-3 pr-10 py-2 bg-slate-50 dark:bg-[color:var(--crm-bg-app)] border border-slate-200 dark:border-[color:var(--crm-border-default)] rounded-lg text-slate-900 dark:text-[color:var(--crm-text-primary)]"
                />
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={() => setShowConfirmPass(!showConfirmPass)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[color:var(--crm-text-tertiary)] hover:text-[color:var(--crm-text-primary)] p-1 cursor-pointer transition"
                  title={showConfirmPass ? 'Hide password' : 'Show password'}
                >
                  {showConfirmPass ? <EyeOff className="w-4 h-4 text-crm-brand-700" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="px-4 py-2 bg-[color:var(--crm-bg-app)] dark:bg-[color:var(--crm-bg-app)] hover:bg-white text-[color:var(--crm-text-primary)] rounded-lg font-bold transition shadow-sm border border-[color:var(--crm-border-default)]"
            >
              Update Password
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
