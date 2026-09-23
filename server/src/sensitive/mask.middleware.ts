import type { Request, Response, NextFunction } from 'express';

export function sensitiveMaskMiddleware(req: Request, res: Response, next: NextFunction) {
  const originalJson = res.json;

  res.json = function (body: any) {
    const session = (req as any).session || {};
    const unmaskedPersonIds: string[] = session.unmaskedPersonIds || [];
    
    const mask = (obj: any): any => {
      if (Array.isArray(obj)) {
        return obj.map(mask);
      }
      if (obj !== null && typeof obj === 'object') {
        const out: any = {};
        let shouldMask = false;
        
        const isMinor = obj.isMinor === true || obj.properties?.isMinor === true;
        const sensitivity = obj.sensitivity || obj.properties?.sensitivity;

        if (
          isMinor ||
          sensitivity === 'VICTIM_SEXUAL_OFFENCE' ||
          sensitivity === 'CHILD_IN_CONFLICT' ||
          sensitivity === 'CHILD_VICTIM_WITNESS'
        ) {
          const id = obj.id || obj.personId;
          if (!id || !unmaskedPersonIds.includes(id)) {
            shouldMask = true;
          }
        }

        for (const [key, val] of Object.entries(obj)) {
          if (shouldMask && ['firstName', 'lastName', 'name', 'phone', 'email', 'nationalId', 'label', 'counterpartyRaw', 'accountNumber'].includes(key)) {
            out[key] = '[REDACTED]';
          } else {
            out[key] = mask(val);
          }
        }
        return out;
      }
      return obj;
    };

    const maskedBody = mask(body);
    return originalJson.call(this, maskedBody);
  };

  next();
}
