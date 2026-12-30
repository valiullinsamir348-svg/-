import type { PendingAttachment } from '../types/journal';

export const MAX_ATTACHMENT_BYTES = 350_000;
const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
]);

function readAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('Не удалось прочитать файл'));
    reader.readAsDataURL(blob);
  });
}

function loadImage(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Не удалось обработать изображение'));
    img.src = dataUrl;
  });
}

function estimateBase64Bytes(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) return dataUrl.length;
  const base64 = dataUrl.slice(commaIdx + 1);
  return Math.floor((base64.length * 3) / 4);
}

function sanitizeFileName(name: string, fallbackExt: string): string {
  const cleaned = name.trim().replace(/\s+/g, ' ').slice(0, 160);
  if (cleaned) return cleaned;
  return `zayavlenie.${fallbackExt}`;
}

export function formatFileSize(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 КБ';
  if (bytes < 1024) return `${bytes} Б`;
  const kb = Math.round(bytes / 1024);
  if (kb < 1024) return `${kb} КБ`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} МБ`;
}

export async function prepareApplicationAttachment(file: File): Promise<PendingAttachment> {
  const mime = file.type;
  if (!ALLOWED_MIME_TYPES.has(mime)) {
    throw new Error('Поддерживаются только фото (JPG, PNG, WebP) и PDF-файлы.');
  }

  if (mime === 'application/pdf') {
    if (file.size > MAX_ATTACHMENT_BYTES) {
      throw new Error(
        `PDF слишком большой (${formatFileSize(file.size)}). Загрузите PDF до 340 КБ, фото заявления или вставьте ссылку (Google Диск / Яндекс.Диск).`,
      );
    }
    const dataUrl = await readAsDataUrl(file);
    const sizeBytes = Math.min(file.size, MAX_ATTACHMENT_BYTES);
    if (dataUrl.length > 500_000) {
      throw new Error(
        'PDF превышает допустимый размер для хранения в заявке. Вставьте ссылку на файл или прикрепите фото.',
      );
    }
    return {
      fileName: sanitizeFileName(file.name, 'pdf'),
      mimeType: 'application/pdf',
      sizeBytes,
      dataUrl,
    };
  }

  const rawDataUrl = await readAsDataUrl(file);
  if (file.size <= MAX_ATTACHMENT_BYTES && rawDataUrl.length <= 490_000) {
    return {
      fileName: sanitizeFileName(file.name, 'jpg'),
      mimeType: mime as PendingAttachment['mimeType'],
      sizeBytes: Math.max(1, file.size),
      dataUrl: rawDataUrl,
    };
  }

  // Compress phone photos cleanly to JPEG under 350 KB so teachers don't get stuck.
  const img = await loadImage(rawDataUrl);
  const attempts: Array<{ maxDim: number; quality: number }> = [
    { maxDim: 1600, quality: 0.78 },
    { maxDim: 1280, quality: 0.7 },
    { maxDim: 1024, quality: 0.62 },
    { maxDim: 820, quality: 0.55 },
  ];

  for (const { maxDim, quality } of attempts) {
    const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) break;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);
    const compressedUrl = canvas.toDataURL('image/jpeg', quality);
    const estBytes = estimateBase64Bytes(compressedUrl);
    if (estBytes <= MAX_ATTACHMENT_BYTES && compressedUrl.length <= 500_000) {
      const baseName = file.name.replace(/\.[^.]+$/, '') || 'zayavlenie';
      return {
        fileName: sanitizeFileName(`${baseName}.jpg`, 'jpg'),
        mimeType: 'image/jpeg',
        sizeBytes: Math.max(1, estBytes),
        dataUrl: compressedUrl,
      };
    }
  }

  throw new Error(
    'Не удалось сжать изображение до 340 КБ. Попробуйте более чёткое фото меньшего размера или вставьте ссылку на файл.',
  );
}
