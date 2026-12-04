import { cloudinary } from './client';
import { CloudinaryError } from './errorHandling';
import { ICloudinaryInterface } from './interface';
import { CloudinaryDeleteResult, CloudinaryUploadInput, CloudinaryUploadResult } from './types';

function ensureCloudinaryConfigured(): void {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
  const apiKey = process.env.CLOUDINARY_API_KEY?.trim();
  const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim();

  if (!cloudName || !apiKey || !apiSecret) {
    throw new CloudinaryError(
      'Cloudinary credentials are not configured (CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET).'
    );
  }

  cloudinary.config({
    cloud_name: cloudName,
    api_key: apiKey,
    api_secret: apiSecret,
  });
}

export function isCloudinaryConfigured(): boolean {
  return Boolean(
    process.env.CLOUDINARY_CLOUD_NAME?.trim() &&
      process.env.CLOUDINARY_API_KEY?.trim() &&
      process.env.CLOUDINARY_API_SECRET?.trim()
  );
}

export class CloudinaryService implements ICloudinaryInterface {
  getOptimizedUrl(
    publicId: string,
    options: { width?: number; height?: number; crop?: string } = {}
  ): string {
    ensureCloudinaryConfigured();
    return cloudinary.url(publicId, {
      secure: true,
      fetch_format: 'auto',
      quality: 'auto',
      width: options.width,
      height: options.height,
      crop: options.crop ?? (options.width || options.height ? 'limit' : undefined),
    });
  }

  async upload(input: CloudinaryUploadInput): Promise<CloudinaryUploadResult> {
    ensureCloudinaryConfigured();
    try {
      if (typeof input.file === 'string') {
        const result = await cloudinary.uploader.upload(input.file, {
          folder: input.folder,
          public_id: input.publicId,
          overwrite: input.overwrite,
          transformation: [{ fetch_format: 'auto', quality: 'auto' }],
        });

        return {
          publicId: result.public_id,
          assetId: result.asset_id,
          resourceType: result.resource_type,
          secureUrl: result.secure_url,
          bytes: result.bytes,
          format: result.format,
          height: result.height,
          width: result.width,
        };
      }

      return await new Promise((resolve, reject) => {
        const uploadStream = cloudinary.uploader.upload_stream(
          {
            folder: input.folder,
            public_id: input.publicId,
            overwrite: input.overwrite,
            transformation: [{ fetch_format: 'auto', quality: 'auto' }],
          },
          (error, result) => {
            if (error) {
              reject(error);
              return;
            }
            if (!result) {
              reject(new Error('Cloudinary returned no upload result'));
              return;
            }
            resolve({
              publicId: result.public_id,
              assetId: result.asset_id,
              resourceType: result.resource_type,
              secureUrl: result.secure_url,
              bytes: result.bytes,
              format: result.format,
              height: result.height,
              width: result.width,
            });
          }
        );
        uploadStream.end(input.file);
      });
    } catch (error: unknown) {
      throw new CloudinaryError('Failed to upload image to Cloudinary', error);
    }
  }

  async delete(publicId: string, resourceType = 'image'): Promise<CloudinaryDeleteResult> {
    ensureCloudinaryConfigured();
    try {
      const result = await cloudinary.uploader.destroy(publicId, {
        resource_type: resourceType,
        type: 'upload',
        invalidate: true,
      });

      return {
        publicId,
        deleted: result.result === 'ok' || result.result === 'not found',
      };
    } catch (error: unknown) {
      throw new CloudinaryError(`Failed to delete Cloudinary asset ${publicId}`, error);
    }
  }

  async exist(publicId: string): Promise<boolean> {
    ensureCloudinaryConfigured();
    try {
      await cloudinary.api.resource(publicId, {
        resource_type: 'image',
        type: 'upload',
      });
      return true;
    } catch {
      return false;
    }
  }
}

export const cloudinaryService = new CloudinaryService();
