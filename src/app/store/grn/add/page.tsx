'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { UmaLoader } from '@/components/common/UmaLoader';

export default function AddGRNRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/store/grn?new=1');
  }, [router]);

  return <UmaLoader variant="block" />;
}
