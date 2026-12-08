'use client';

import React from 'react';
import { useParams } from 'next/navigation';
import JobDetail from '../../../../../components/nesting/cutting/JobDetail';

export default function CuttingJobPage() {
  return <JobDetail id={String(useParams()?.id || '')} />;
}
