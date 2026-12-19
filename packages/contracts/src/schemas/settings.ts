import { z } from 'zod';

export const SettingsSchema = z.strictObject({
  "OPENAI_BASE_URL": z.string().min(1).optional(),
  "OPENAI_MODEL": z.string().min(1).optional(),
  "LOCAL_MODEL_BASE_URL": z.string().min(1).optional(),
  "LOCAL_MODEL_NAME": z.string().min(1).optional(),
  "MONID_MAX_COST": z.number().min(0).optional(),
  "APP_MARKET": z.string().regex(/^[A-Z]{2}$/).optional(),
  "APP_CURRENCY": z.string().regex(/^[A-Z]{3}$/).optional(),
  "MIRROR_MIN_COMPARABLE": z.number().int().min(1).optional(),
  "TIGHT_MARGIN_MINOR": z.number().int().min(0).optional(),
  "SERVICE_AUTOSTART": z.boolean().optional(),
  "OCR_WORKER_URL": z.string().min(1).optional(),
  "DATA_DIR": z.string().min(1).optional(),
  "SERVICE_PORT": z.number().int().min(1).optional(),
  "ALLOWED_ORIGINS": z.array(z.string().min(1)).optional(),
});

export type Settings = z.infer<typeof SettingsSchema>;
