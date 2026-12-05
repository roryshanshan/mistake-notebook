import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import sharp, { type Metadata } from 'sharp';

const ALLOWED_FORMATS = new Set(['jpeg', 'png', 'webp', 'gif', 'heif', 'avif', 'tiff', 'bmp']);

export class InvalidImageError extends Error {}

/**
 * 校验上传内容确实是图片（按文件内容而非扩展名判断），
 * 按 EXIF 方向摆正、缩放到长边 maxEdge、去除 EXIF/GPS 等元数据，统一存为 JPEG。
 */
export async function processUpload(
  buffer: Buffer,
  opts: { uploadsDir: string; maxEdge: number }
): Promise<{ filename: string; fullPath: string; mimeType: string }> {
  let meta: Metadata;
  try {
    meta = await sharp(buffer, { failOn: 'error' }).metadata();
  } catch {
    throw new InvalidImageError('上传的文件不是有效图片，请重新拍照或选择 JPG/PNG 图片');
  }
  if (!meta.format || !ALLOWED_FORMATS.has(meta.format)) {
    throw new InvalidImageError(`不支持的图片格式：${meta.format ?? '未知'}`);
  }
  if ((meta.width ?? 0) * (meta.height ?? 0) > 80_000_000) {
    throw new InvalidImageError('图片分辨率过大，请裁剪后再上传');
  }

  const out = await sharp(buffer, { failOn: 'error' })
    .rotate()
    .resize({ width: opts.maxEdge, height: opts.maxEdge, fit: 'inside', withoutEnlargement: true })
    .flatten({ background: '#ffffff' })
    .jpeg({ quality: 85, mozjpeg: true })
    .toBuffer();

  fs.mkdirSync(opts.uploadsDir, { recursive: true });
  const filename = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}.jpg`;
  const fullPath = path.join(opts.uploadsDir, filename);
  await fs.promises.writeFile(fullPath, out);
  return { filename, fullPath, mimeType: 'image/jpeg' };
}

export function uploadPathFromUrl(imageUrl: string | null | undefined, uploadsDir: string): string | null {
  if (!imageUrl || !imageUrl.startsWith('/uploads/')) return null;
  return path.join(uploadsDir, path.basename(imageUrl));
}

/** 读取已保存的上传图片为 data URL（上传时已统一转为 JPEG）；文件不存在返回 null */
export async function readImageAsDataUrl(filePath: string | null): Promise<string | null> {
  if (!filePath) return null;
  try {
    const buf = await fs.promises.readFile(filePath);
    return `data:image/jpeg;base64,${buf.toString('base64')}`;
  } catch {
    return null;
  }
}
