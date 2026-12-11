'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { UmaLoader } from '@/components/common/UmaLoader';

export default function AccountingIndexPage() {
  const router = useRouter();

  useEffect(() => {
    router?.replace('/accounting/dashboard');
  }, [router]);

  return (
    <div className="flex items-center justify-center min-h-[60vh]">
      <div className="flex items-center gap-3 text-[color:var(--crm-text-secondary)]">
        <UmaLoader variant="block" />
      </div>
    </div>
  );
}
