import type { ImportType } from '../../api/import';

export interface FieldChoice {
  key: string;
  label: string;
}

/** The columns the server can read, per file type. */
export const IMPORT_FIELDS: Record<ImportType, FieldChoice[]> = {
  CDR: [
    { key: 'aParty', label: 'Calling number' },
    { key: 'bParty', label: 'Called number' },
    { key: 'callDatetime', label: 'Date and time' },
    { key: 'callDate', label: 'Date only' },
    { key: 'callTime', label: 'Time only' },
    { key: 'duration', label: 'Duration' },
    { key: 'callType', label: 'Call type' },
    { key: 'direction', label: 'Direction' },
    { key: 'firstCellId', label: 'First cell ID' },
    { key: 'lastCellId', label: 'Last cell ID' },
    { key: 'lac', label: 'Location area code' },
    { key: 'imei', label: 'IMEI' },
    { key: 'imsi', label: 'IMSI' },
    { key: 'roamingCircle', label: 'Roaming circle' },
  ],
  BANK_STATEMENT: [
    { key: 'date', label: 'Date' },
    { key: 'withdrawal', label: 'Withdrawal amount' },
    { key: 'deposit', label: 'Deposit amount' },
    { key: 'amount', label: 'Amount (one column)' },
    { key: 'drCr', label: 'Debit or credit flag' },
    { key: 'narration', label: 'Narration' },
    { key: 'referenceNo', label: 'Reference number' },
    { key: 'mode', label: 'Payment mode' },
    { key: 'balance', label: 'Balance' },
    { key: 'counterpartyName', label: 'Other party name' },
    { key: 'counterpartyAccount', label: 'Other party account' },
    { key: 'counterpartyIfsc', label: 'Other party IFSC' },
  ],
};

export const TYPE_LABEL: Record<ImportType, string> = {
  CDR: 'Call records',
  BANK_STATEMENT: 'Bank statement',
};
