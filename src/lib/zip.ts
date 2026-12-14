/**
 * Reads the files out of a .zip in the browser (no library: the browser's own DecompressionStream).
 * Handles the usual zips made by Windows, CAD programs and 7-Zip: stored or deflated entries, in folders or not.
 */

const SIG_END = 0x06054b50;
const SIG_ENTRY = 0x02014b50;

async function inflate(raw: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([raw as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate-raw' as CompressionFormat));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export const isZip = (file: File) => /\.zip$/i.test(file.name) || file.type === 'application/zip' || file.type === 'application/x-zip-compressed';

/** Every file in the zip, with its path inside the zip as `path` and the bare file name as the File name. */
export async function readZip(zip: Blob): Promise<{ path: string; file: File }[]> {
  const buf = new Uint8Array(await zip.arrayBuffer());
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);

  let end = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
    if (dv.getUint32(i, true) === SIG_END) { end = i; break; }
  }
  if (end < 0) throw new Error('This file is not a zip, or it is damaged.');
  const count = dv.getUint16(end + 10, true);
  let p = dv.getUint32(end + 16, true);
  if (p === 0xffffffff) throw new Error('This zip is too large (over 4 GB). Make smaller zips.');

  const utf8 = new TextDecoder('utf-8');
  const out: { path: string; file: File }[] = [];
  for (let n = 0; n < count; n++) {
    if (dv.getUint32(p, true) !== SIG_ENTRY) throw new Error('This zip is damaged.');
    const flags = dv.getUint16(p + 8, true);
    const method = dv.getUint16(p + 10, true);
    const packed = dv.getUint32(p + 20, true);
    const nameLen = dv.getUint16(p + 28, true);
    const extraLen = dv.getUint16(p + 30, true);
    const commentLen = dv.getUint16(p + 32, true);
    const local = dv.getUint32(p + 42, true);
    const path = utf8.decode(buf.subarray(p + 46, p + 46 + nameLen)).replace(/\\/g, '/');
    p += 46 + nameLen + extraLen + commentLen;

    if (path.endsWith('/')) continue;                                   // a folder
    if (flags & 1) throw new Error('This zip has a password. Make it again without a password.');
    if (packed === 0xffffffff) throw new Error(`${path} is too large (over 4 GB).`);
    const start = local + 30 + dv.getUint16(local + 26, true) + dv.getUint16(local + 28, true);
    const raw = buf.subarray(start, start + packed);
    let data: Uint8Array;
    if (method === 0) data = raw;
    else if (method === 8) data = await inflate(raw);
    else throw new Error(`${path} is packed in a way this page cannot open. Make the zip with Windows "Send to → Compressed (zipped) folder".`);
    const name = path.split('/').pop() || path;
    out.push({ path, file: new File([data as BlobPart], name) });
  }
  return out;
}
