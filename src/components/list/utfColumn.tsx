'use client';

import React, { useCallback, useMemo } from 'react';
import { useERP } from '@/context/ERPContext';
import { isProjectNumber } from '@/lib/docNumber';
import type { ListColumn } from './ListFrame';

const PROJECT_IN_TEXT = /\b(?:UTF|PRJ)-\d{2,4}-\d+\b/i;

/**
 * The UTF no. (project number) of any record: its own project number when it has one, else the project
 * found from its job number / project id, else a UTF number written in its text.
 */
export function useProjectNo() {
  const { projectJobs } = useERP();
  const byRef = useMemo(() => {
    const map = new Map<string, string>();
    (projectJobs || []).forEach((p: any) => {
      const no = p?.projectNumber || p?.id;
      if (!no) return;
      [p.id, p.projectNumber, p.jobNumber, p.salesOrderNumber, p.customerPoNumber].forEach((k) => {
        if (k) map.set(String(k).trim().toLowerCase(), no);
      });
    });
    return map;
  }, [projectJobs]);

  return useCallback(
    (...refs: unknown[]): string => {
      for (const r of refs) {
        const v = String(r ?? '').trim();
        if (!v) continue;
        const known = byRef.get(v.toLowerCase());
        if (known) return known;
        if (isProjectNumber(v)) return v;
      }
      for (const r of refs) {
        const m = String(r ?? '').match(PROJECT_IN_TEXT);
        if (m) return byRef.get(m[0].toLowerCase()) || m[0];
      }
      return '';
    },
    [byRef]
  );
}

/** The usual references a record carries to its project. */
export const projectRefs = (r: any): unknown[] => [
  r?.projectNumber, r?.project_number, r?.projectNo, r?.projectId, r?.project_id, r?.project,
  r?.jobNumber, r?.job_number, r?.jobId, r?.job_id, r?.jobNo, r?.salesOrderNumber, r?.customerPoNumber,
  r?.projectName, r?.project_name, r?.remarks, r?.notes,
];

export const UtfNo = ({ value }: { value: string }) =>
  value ? <span className="font-mono font-semibold text-crm-brand-700 whitespace-nowrap">{value}</span> : <span className="text-slate-400">—</span>;

/** "UTF no." as the first column of a list. */
export function utfColumn<T>(projectNo: (row: T) => string): ListColumn<T> {
  return {
    key: 'utfNo',
    header: 'UTF no.',
    exportValue: (r) => projectNo(r),
    render: (r) => <UtfNo value={projectNo(r)} />,
  };
}
