'use client';

import React, { Suspense } from 'react';
import DispatchPage from '../dispatch/page';
import { UmaLoader } from '@/components/common/UmaLoader';

export default function DeliveryChallanRoutePage() {
  return (
    <Suspense fallback={<UmaLoader />}>
      <DispatchPage />
    </Suspense>
  );
}
