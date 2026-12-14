'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { UmaLoader } from '@/components/common/UmaLoader';

/** Old address: the designs are now under Cutting Work, project by project. */
export default function NestingDesignsRedirect() {
  const router = useRouter();
  useEffect(() => {
    const design = new URLSearchParams(window.location.search).get('design');
    router.replace(design ? `/nesting/cutting?design=${encodeURIComponent(design)}` : '/nesting/cutting');
  }, [router]);
  return <UmaLoader variant="block" />;
}
