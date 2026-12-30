// Sends a driver application: the details, then one document at a time, then the end.
// After a failure, sending again continues where it stopped.
const API = process.env.NEXT_PUBLIC_DRIVER_API ?? 'https://api.tekeche.com/api/driver-applications';
export const MAX_FILE = 8 * 1024 * 1024;

export const DOCUMENTS = {
  national_id_front: true, // true: required
  national_id_back: false,
  drivers_license: true,
  vehicle_registration: true,
  vehicle_insurance: true,
  vehicle_roadworthiness: true,
  criminal_record: true,
  vehicle_photo: true,
  selfie: false,
} as const;
export type DocumentType = keyof typeof DOCUMENTS;
export type Files = Partial<Record<DocumentType, File>>;
export const DOCUMENT_TYPES = Object.keys(DOCUMENTS) as DocumentType[];

export interface Sending { key: string; id: string; token: string; sent: Partial<Record<DocumentType, string>> }

// code: a message of the page (register.errors). type: the document concerned.
export class SendError extends Error {
  constructor(public code: string, public status = 0, public type?: DocumentType) {
    super(code);
  }
}

export const fileMark = (f: File) => `${f.name}/${f.size}/${f.lastModified}`;

// Phone photos weigh several MB: smaller ones are still readable and leave faster.
async function shrink(file: File): Promise<Blob> {
  if (!file.type.startsWith('image/') || file.size < 700 * 1024) return file;
  try {
    const picture = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const scale = Math.min(1, 2000 / Math.max(picture.width, picture.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(picture.width * scale);
    canvas.height = Math.round(picture.height * scale);
    canvas.getContext('2d')!.drawImage(picture, 0, 0, canvas.width, canvas.height);
    const small = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.8));
    return small && small.size < file.size ? small : file;
  } catch {
    return file;
  }
}

async function call(path: string, init: RequestInit, type?: DocumentType) {
  let res: Response;
  try {
    res = await fetch(API + path, { method: 'POST', ...init });
  } catch {
    throw new SendError('failed', 0, type);
  }
  if (res.ok) return res.json();
  const byStatus: Record<number, string> = { 400: type ? 'badFile' : 'invalid', 404: 'tooOld', 413: 'tooBig', 429: 'tooMany' };
  throw new SendError(byStatus[res.status] ?? 'failed', res.status, type);
}

// `current` is kept by the page between two tries. onStep(n) announces document n.
export async function sendApplication(
  details: object, files: Files, current: { value: Sending | null }, onStep: (n: number, total: number) => void,
) {
  const key = JSON.stringify(details);
  try {
    if (current.value?.key !== key) {
      const { id, token } = await call('', { headers: { 'Content-Type': 'application/json' }, body: key });
      current.value = { key, id, token, sent: {} };
    }
    const { id, token, sent } = current.value;
    const headers = { 'X-Application-Token': token };
    const types = DOCUMENT_TYPES.filter((type) => files[type]);
    for (const [i, type] of types.entries()) {
      const file = files[type]!;
      if (sent[type] === fileMark(file)) continue;
      onStep(i + 1, types.length);
      const body = new FormData();
      body.append('docType', type);
      body.append('document', await shrink(file), 'document');
      await call(`/${id}/documents`, { headers, body }, type);
      sent[type] = fileMark(file);
    }
    await call(`/${id}/submit`, { headers });
    current.value = null;
  } catch (err) {
    if (err instanceof SendError && err.status === 404) current.value = null;
    throw err;
  }
}
