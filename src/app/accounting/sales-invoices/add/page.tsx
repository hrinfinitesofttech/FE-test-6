'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { UmaLoader } from '@/components/common/UmaLoader';

export default function AddSalesInvoiceRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/accounting/sales-invoices?new=1');
  }, [router]);

  return <UmaLoader variant="block" />;
}
