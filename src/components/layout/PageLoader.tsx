'use client';

import React from 'react';
import { UmaLoader } from '@/components/common/UmaLoader';

/** Shown while the page's primary data loads for the first time. */
export function PageLoader() {
  return <UmaLoader message="Loading data…" />;
}
