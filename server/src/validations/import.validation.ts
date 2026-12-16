/** Request bodies of `POST /api/evidence/:id/import/preview` and `/commit`. */
import { z } from 'zod';

const logicalField = z.enum([
  'aParty', 'bParty', 'callDate', 'callTime', 'callDatetime', 'duration', 'callType',
  'firstCellId', 'lastCellId', 'lac', 'imei', 'imsi', 'roamingCircle', 'direction',
  'date', 'narration', 'referenceNo', 'withdrawal', 'deposit', 'amount', 'balance', 'drCr', 'mode',
  'counterpartyName', 'counterpartyAccount', 'counterpartyIfsc',
]);

const mapping = z.partialRecord(logicalField, z.string().max(100));
const importableType = z.enum(['CDR', 'BANK_STATEMENT']);

export const importPreviewBodySchema = z.object({
  mapping: mapping.optional(),
  profile: z
    .object({
      id: z.string(),
      name: z.string(),
      fileType: importableType,
      headerMap: z.record(z.string(), logicalField),
      dateFormat: z.string().max(40),
      fingerprint: z.array(z.string()).max(100),
    })
    .optional(),
  sourceType: importableType.optional(),
});

export const importCommitBodySchema = z.object({
  mapping: mapping.optional(),
  profileId: z.string().max(100).optional(),
  sourceType: importableType.optional(),
  holderAccountId: z.string().min(1).max(100).optional(),
  holderAccount: z
    .object({
      accountNumber: z.string().trim().regex(/^[A-Za-z0-9]{4,34}$/, 'Account number: 4 to 34 letters or digits'),
      ifsc: z.string().trim().toUpperCase().regex(/^[A-Z]{4}0[A-Z0-9]{6}$/, 'Not a valid IFSC'),
      bankName: z.string().trim().min(1).max(100),
      holderName: z.string().trim().min(1).max(200).optional(),
    })
    .optional(),
});
