import { Injectable, BadRequestException } from '@nestjs/common';
import { join, extname } from 'path';
import { existsSync, mkdirSync, unlinkSync } from 'fs';
import { writeFile } from 'fs/promises';
import { v4 as uuidv4 } from 'uuid';
// eslint-disable-next-line @typescript-eslint/no-require-imports
import sharp = require('sharp');

const UPLOAD_DIR = join(process.cwd(), 'uploads');
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
const ALLOWED_TYPES = [
  'image/jpeg', 'image/jpg', 'image/png', 'image/webp',
  'image/heic', 'image/heif', 'image/avif', 'image/gif', 'image/tiff',
];

@Injectable()
export class UploadsService {
  constructor() {
    if (!existsSync(UPLOAD_DIR)) mkdirSync(UPLOAD_DIR, { recursive: true });
    ['assets', 'logos'].forEach((dir) => {
      const path = join(UPLOAD_DIR, dir);
      if (!existsSync(path)) mkdirSync(path, { recursive: true });
    });
  }

  async saveAssetPhoto(buffer: Buffer, mimetype: string): Promise<{ url: string; filename: string }> {
    if (!ALLOWED_TYPES.includes(mimetype)) {
      throw new BadRequestException('Invalid file type. Only JPEG, PNG, WEBP allowed');
    }
    if (buffer.length > MAX_FILE_SIZE) {
      throw new BadRequestException('File too large. Max 10MB');
    }

    const filename = `${uuidv4()}.webp`;
    const filepath = join(UPLOAD_DIR, 'assets', filename);

    await sharp(buffer)
      .resize(1200, 1200, { fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 85 })
      .toFile(filepath);

    return { url: `/uploads/assets/${filename}`, filename };
  }

  async saveLogo(buffer: Buffer, mimetype: string): Promise<string> {
    if (!ALLOWED_TYPES.includes(mimetype)) {
      throw new BadRequestException('Invalid file type');
    }

    const filename = `${uuidv4()}.webp`;
    const filepath = join(UPLOAD_DIR, 'logos', filename);

    await sharp(buffer)
      .resize(400, 400, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .webp({ quality: 90 })
      .toFile(filepath);

    return `/uploads/logos/${filename}`;
  }

  async saveBackground(buffer: Buffer, mimetype: string): Promise<string> {
    if (!ALLOWED_TYPES.includes(mimetype)) {
      throw new BadRequestException('Invalid file type');
    }

    const filename = `${uuidv4()}.webp`;
    const filepath = join(UPLOAD_DIR, 'logos', filename);

    // Preserve full resolution (max 2560px on longest side), no cropping
    await sharp(buffer)
      .resize(2560, 2560, { fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 88 })
      .toFile(filepath);

    return `/uploads/logos/${filename}`;
  }

  deleteFile(url: string) {
    try {
      const filepath = join(process.cwd(), url);
      if (existsSync(filepath)) unlinkSync(filepath);
    } catch {
      // ignore
    }
  }
}
