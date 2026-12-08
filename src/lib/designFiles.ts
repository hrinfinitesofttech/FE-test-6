import { API_BASE_URL, request } from './apiClient';

/** Store a design file on the server (kept compressed there). Returns the link that gives the original file back. */
export async function uploadDesignFile(content: Blob, name: string, designJobId: string): Promise<string> {
  const body = new FormData();
  body.append('file', content, name);
  body.append('design_job_id', designJobId);
  const saved: any = await request('/design-files/', { method: 'POST', body });
  return `${API_BASE_URL.replace(/\/api\/?$/, '')}${saved.path}`;
}
