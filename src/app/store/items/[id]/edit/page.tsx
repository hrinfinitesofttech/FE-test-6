'use client';

import React from 'react';
import { useParams } from 'next/navigation';
import { useERP } from '@/context/ERPContext';
import { ItemForm } from '@/components/store/ItemForm';

export default function EditItemMasterPage() {
  const params = useParams();
  const { allItemMasters, isInitialLoading } = useERP() as any;
  const wanted = decodeURIComponent(String(params?.id || '')).trim().toLowerCase();
  const item = (allItemMasters || []).find((i: any) =>
    String(i.id || '').toLowerCase() === wanted || String(i.itemCode || '').toLowerCase() === wanted);

  if (!item) {
    return (
      <div className="p-8 text-center bg-[#F8FAFC] min-h-screen">
        <p className="text-sm font-semibold text-[#64748B]">{isInitialLoading ? 'Loading item…' : 'Item record not found.'}</p>
      </div>
    );
  }
  return <ItemForm item={item} />;
}
