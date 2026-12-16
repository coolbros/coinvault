import { QualityAssessment } from '../../components/QualityIndicator';
import { ImageQualityProvider } from './providerInterface';
import { imageProcessor } from '../image/imageProcessor';

export class LocalImageQualityProvider implements ImageQualityProvider {
  async assessQuality(imageUri: string): Promise<QualityAssessment> {
    const issues: string[] = [];
    let blurScore = 0.9;
    let lightingScore = 0.88;
    let framingScore = 0.9;

    try {
      const meta = await imageProcessor.getImageMetadata(imageUri);
      const { width, height, fileSize } = meta;

      if (width > 0 && height > 0) {
        const aspectRatio = width / height;
        if (aspectRatio > 1.6 || aspectRatio < 0.6) {
          framingScore = 0.55;
          issues.push('Extreme aspect ratio: center the coin in a square frame for optimal identification.');
        } else if (aspectRatio > 1.3 || aspectRatio < 0.75) {
          framingScore = 0.75;
          issues.push('Coin framing is slightly wide; ensure the entire coin rim is centered.');
        } else {
          framingScore = 0.95;
        }

        const minDimension = Math.min(width, height);
        if (minDimension < 300) {
          blurScore = 0.4;
          issues.push('Resolution is too low (<300px) to resolve mint marks, dates, or legends.');
        } else if (minDimension < 600) {
          blurScore = 0.68;
          issues.push('Moderate resolution: fine details and mint marks may appear soft.');
        } else {
          blurScore = 0.94;
        }

        if (fileSize > 0) {
          const totalPixels = width * height;
          const bytesPerPixel = fileSize / totalPixels;

          if (bytesPerPixel < 0.04) {
            blurScore = Math.min(blurScore, 0.48);
            issues.push('Heavy compression detected; photograph appears soft or out of focus.');
          } else if (bytesPerPixel < 0.08) {
            blurScore = Math.min(blurScore, 0.74);
          }

          if (fileSize < 25 * 1024) {
            lightingScore = 0.5;
            issues.push('Low file detail: coin may be underexposed or shot in low light.');
          } else {
            lightingScore = 0.9;
          }
        }
      }
    } catch (err) {
      console.warn('[LocalImageQualityProvider] Assessment heuristic fallback:', err);
      blurScore = 0.85;
      lightingScore = 0.85;
      framingScore = 0.85;
    }

    const isAcceptable = blurScore >= 0.55 && framingScore >= 0.5 && lightingScore >= 0.5;

    return {
      blurScore: Math.round(blurScore * 100) / 100,
      lightingScore: Math.round(lightingScore * 100) / 100,
      framingScore: Math.round(framingScore * 100) / 100,
      isAcceptable,
      issues,
    };
  }
}

export const imageQualityService = new LocalImageQualityProvider();
