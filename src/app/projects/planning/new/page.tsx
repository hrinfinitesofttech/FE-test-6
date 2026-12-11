'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { UmaLoader } from '@/components/common/UmaLoader';

export default function NewProjectPlanningPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/projects/planning?mode=create');
  }, [router]);

  return (
    <UmaLoader variant="block" />
  );
}
