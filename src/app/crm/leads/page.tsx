'use client';

import React, { Suspense } from 'react';
import { CRMMasterHub } from '../../../components/crm/CRMMasterHub';
import { UmaLoader } from '@/components/common/UmaLoader';

export default function LeadsListPage() {
  return (
    <Suspense fallback={<UmaLoader />}>
      <CRMMasterHub defaultTab="leads" />
    </Suspense>
  );
}
