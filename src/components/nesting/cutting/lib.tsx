'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { api, request } from '../../../lib/apiClient';
import { toast } from '../../../context/ToastContext';
import { errText } from '../common';

export const BASE = '/nesting/cutting';
export const today = () => new Date().toLocaleDateString('en-CA');
export const kg = (n: any) => `${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })} kg`;
export const money = (n: any) => `₹${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
export const dmy = (v?: string) => (v ? String(v).slice(0, 10).split('-').reverse().join('-') : '-');
export const when = (v?: string) => (v ? new Date(v).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '-');
export const MATERIALS = ['MS', 'SS', 'Aluminium', 'GI', 'Copper', 'Brass', 'Other'];
export const THICKNESS = ['1', '1.5', '2', '3', '4', '5', '6', '8', '10', '12', '16', '20', '25'];

export const STATUS: Record<string, [string, string]> = {
  draft: ['Not submitted', 'bg-slate-100 text-slate-700'],
  pending: ['Waiting approval', 'bg-amber-100 text-amber-800'],
  revision: ['Revision asked', 'bg-orange-100 text-orange-800'],
  rejected: ['Rejected', 'bg-rose-100 text-rose-800'],
  approved: ['Approved', 'bg-sky-100 text-sky-800'],
  cutting: ['Cutting', 'bg-indigo-100 text-indigo-800'],
  hold: ['On hold', 'bg-orange-100 text-orange-800'],
  cut: ['Cutting completed', 'bg-teal-100 text-teal-800'],
  closed: ['Closed', 'bg-emerald-100 text-emerald-800'],
  cancelled: ['Cancelled', 'bg-slate-200 text-slate-600'],
};
export const Chip = ({ value }: { value: string }) => (
  <span className={`px-2 py-0.5 rounded-md font-bold whitespace-nowrap ${STATUS[value]?.[1] || 'bg-slate-100'}`}>{STATUS[value]?.[0] || value}</span>
);

/** Always the latest data from the server (never the browser cache). */
export const fetchFresh = <T = any,>(path: string) => request<T>(`${BASE}/${path}`, {}, true);

export function useLoad<T = any>(path: string) {
  const [data, setData] = useState<T | null>(null);
  const [problem, setProblem] = useState('');
  const load = useCallback(async () => {
    try {
      setData(await fetchFresh<T>(path));
      setProblem('');
    } catch (e: any) {
      setProblem(errText(e, 'Could not load the data'));
    }
  }, [path]);
  useEffect(() => { load(); }, [load]);
  return { data, problem, load };
}

export const send = (path: string, body: any = {}) => api.post(`${BASE}/${path}`, body);

/** A one-click action: post, say what happened, reload. */
export async function act(path: string, body: any, done: string, reload: () => void) {
  try {
    await send(path, body);
    toast.success(done);
    reload();
  } catch (e: any) {
    toast.error(errText(e));
  }
}

export function readFile(file: File): Promise<{ fileName: string; fileData: string }> {
  return new Promise((resolve, reject) => {
    if (file.size > 1.5 * 1024 * 1024) return reject(new Error('Attach a file smaller than 1.5 MB.'));
    const reader = new FileReader();
    reader.onload = () => resolve({ fileName: file.name, fileData: String(reader.result) });
    reader.onerror = () => reject(new Error('Could not read the file.'));
    reader.readAsDataURL(file);
  });
}

export async function downloadStored(id: number) {
  try {
    const file: any = await fetchFresh(`files/${id}/`);
    const a = document.createElement('a');
    a.href = file.data;
    a.download = file.name;
    a.click();
  } catch (e: any) {
    toast.error(errText(e, 'Could not download the file'));
  }
}
