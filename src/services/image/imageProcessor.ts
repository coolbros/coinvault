import * as ImageManipulator from 'expo-image-manipulator';
import * as FileSystem from 'expo-file-system/legacy';
import { imageStorage } from '../storage/imageStorage';

export interface ProcessedCoinImages {
  originalPath: string;
  inferencePath: string;
  thumbnailPath: string;
  width: number;
  height: number;
}

export const imageProcessor = {
  /**
   * Resizes an image for AI model inference (max 1024px dimension, 80% JPEG quality).
   */
  async prepareForInference(sourceUri: string): Promise<string> {
    if (!sourceUri) return '';
    try {
      const manipulated = await ImageManipulator.manipulateAsync(
        sourceUri,
        [{ resize: { width: 1024 } }],
        {
          compress: 0.8,
          format: ImageManipulator.SaveFormat.JPEG,
        }
      );
      return manipulated.uri;
    } catch (err) {
      console.warn('[imageProcessor] Inference downscaling failed, using original source:', err);
      return sourceUri;
    }
  },

  /**
   * Generates a 300px thumbnail optimized for inventory lists and grid rendering.
   */
  async generateThumbnail(sourceUri: string): Promise<string> {
    if (!sourceUri) return '';
    try {
      const manipulated = await ImageManipulator.manipulateAsync(
        sourceUri,
        [{ resize: { width: 300 } }],
        {
          compress: 0.75,
          format: ImageManipulator.SaveFormat.JPEG,
        }
      );
      return manipulated.uri;
    } catch (err) {
      console.warn('[imageProcessor] Thumbnail generation failed, using original source:', err);
      return sourceUri;
    }
  },

  /**
   * Inspects image dimensions and byte size across native and web URIs.
   */
  async getImageMetadata(sourceUri: string): Promise<{ width: number; height: number; fileSize: number }> {
    let width = 1000;
    let height = 1000;
    let fileSize = 0;

    try {
      if (sourceUri.startsWith('data:')) {
        const commaIdx = sourceUri.indexOf(',');
        if (commaIdx >= 0) {
          const b64 = sourceUri.slice(commaIdx + 1);
          fileSize = Math.floor((b64.length * 3) / 4);
        }
      } else if (sourceUri.startsWith('file://') || sourceUri.startsWith('/')) {
        const fileInfo = await FileSystem.getInfoAsync(sourceUri);
        if (fileInfo.exists && typeof fileInfo.size === 'number') {
          fileSize = fileInfo.size;
        }
      }

      const probed = await ImageManipulator.manipulateAsync(sourceUri, [], {
        compress: 0.9,
        format: ImageManipulator.SaveFormat.JPEG,
      });
      if (probed.width && probed.height) {
        width = probed.width;
        height = probed.height;
      }
    } catch (err) {
      console.warn('[imageProcessor] Could not inspect image metadata:', err);
    }

    return { width, height, fileSize };
  },

  /**
   * Preserves original coin photo while generating and persisting
   * both compressed inference copy and thumbnail.
   */
  async processAndPersist(
    sourceUri: string,
    side: 'obverse' | 'reverse' | 'detail' = 'obverse'
  ): Promise<ProcessedCoinImages> {
    const inferenceTemp = await this.prepareForInference(sourceUri);
    const thumbTemp = await this.generateThumbnail(sourceUri);
    const meta = await this.getImageMetadata(sourceUri);

    // On environments without persistent documentDirectory (e.g., Web), prefer compact data URI
    // over ephemeral blob URLs if manipulation produced a data URI.
    if (!FileSystem.documentDirectory) {
      const stableUri = inferenceTemp.startsWith('data:') ? inferenceTemp : sourceUri;
      return {
        originalPath: stableUri,
        inferencePath: inferenceTemp || stableUri,
        thumbnailPath: thumbTemp || stableUri,
        width: meta.width,
        height: meta.height,
      };
    }

    const originalPath = await imageStorage.persistImage(sourceUri, side);
    const thumbnailPath = await imageStorage.persistImage(thumbTemp || sourceUri, 'thumb');
    const inferencePath = await imageStorage.persistImage(inferenceTemp || sourceUri, side);

    return {
      originalPath,
      inferencePath,
      thumbnailPath,
      width: meta.width,
      height: meta.height,
    };
  },
};
