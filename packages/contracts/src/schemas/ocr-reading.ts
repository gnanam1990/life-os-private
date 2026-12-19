import { z } from 'zod';

const RegionDef = z.strictObject({
  "page": z.number().int().min(1),
  "x": z.number().min(0),
  "y": z.number().min(0),
  "w": z.number().min(0),
  "h": z.number().min(0),
});

const OcrfieldDef = z.strictObject({
  "text": z.string().min(1),
  "region": RegionDef,
  "confidence": z.number().min(0),
  "perChar": z.array(z.number().min(0)),
});

export const OcrReadingSchema = z.strictObject({
  "fields": z.strictObject({
    "brand": OcrfieldDef.optional(),
    "modelNumber": OcrfieldDef.optional(),
    "purchaseDate": OcrfieldDef.optional(),
    "amountPaid": OcrfieldDef.optional(),
}),
});

export type OcrReading = z.infer<typeof OcrReadingSchema>;
