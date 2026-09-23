import fs from 'fs';
import path from 'path';
import { env } from '../env.js';
import { logger } from '../utils/logger.js';

export type ConfidenceTier = 'HIGH' | 'MEDIUM' | 'LOW' | 'UNCALIBRATED';

interface CalibrationData {
  calibratedAt: string;
  setSize: number;
  engines: Record<string, {
    LOW: number;
    MEDIUM: number;
    HIGH: number;
  }>;
}

let cachedCalibration: CalibrationData | null = null;

export function loadCalibrationData(): CalibrationData | null {
  if (cachedCalibration) return cachedCalibration;

  try {
    const configPath = path.resolve(process.cwd(), 'face-calibration.json');
    if (fs.existsSync(configPath)) {
      const data = fs.readFileSync(configPath, 'utf8');
      cachedCalibration = JSON.parse(data);
      return cachedCalibration;
    }
  } catch (err) {
    logger.warn({ err }, 'Failed to load face calibration data. Using uncalibrated mode.');
  }
  return null;
}

export function getFaceTier(score: number): ConfidenceTier {
  const data = loadCalibrationData();
  if (!data) return 'UNCALIBRATED';

  const engineKey = `${env.FACE_MATCH_ENGINE}:${env.FACE_MATCH_ENGINE_VERSION}`;
  const thresholds = data.engines[engineKey];

  if (!thresholds) return 'UNCALIBRATED';

  if (score >= thresholds.HIGH) return 'HIGH';
  if (score >= thresholds.MEDIUM) return 'MEDIUM';
  if (score >= thresholds.LOW) return 'LOW';
  return 'UNCALIBRATED'; // below LOW is uncalibrated/ignored usually, but we classify it as UNCALIBRATED or None.
}

export function getCalibrationReport() {
  const data = loadCalibrationData();
  if (!data) return null;
  return data;
}
