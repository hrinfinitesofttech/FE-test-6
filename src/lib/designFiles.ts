import { API_BASE_URL, request } from './apiClient';

/** Store a design file on the server (kept compressed there). Returns the link that gives the original file back. */
export async function uploadDesignFile(content: Blob, name: string, designJobId: string): Promise<string> {
  const body = new FormData();
  body.append('file', content, name);
  body.append('design_job_id', designJobId);
  const saved: any = await request('/design-files/', { method: 'POST', body });
  return `${API_BASE_URL.replace(/\/api\/?$/, '')}${saved.path}`;
}

/** How many drawings go up at the same time: far quicker than one by one, and still gentle on the server. */
export const UPLOADS_AT_ONCE = 5;

/** Runs the tasks given to it at most `max` at a time. After stop(), tasks not yet started are dropped (they fail). */
export function limited(max: number) {
  let active = 0, stopped = false;
  const queue: (() => void)[] = [];
  const next = () => { if (active < max && queue.length) { active++; queue.shift()!(); } };
  const run = <T,>(task: () => Promise<T>) => new Promise<T>((resolve, reject) => {
    queue.push(() => {
      (stopped ? Promise.reject(new Error('Stopped')) : task())
        .then(resolve, (e) => { stopped = true; reject(e); })
        .finally(() => { active--; next(); });
    });
    next();
  });
  return Object.assign(run, { stop: () => { stopped = true; } });
}
