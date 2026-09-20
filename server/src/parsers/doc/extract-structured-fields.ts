export type CanonicalFieldName = 
  | 'fullName'
  | 'phoneNumber'
  | 'email'
  | 'dateOfBirth'
  | 'address'
  | 'imei'
  | 'imsi'
  | 'vehicleType'
  | 'vehicleRegistrationNumber'
  | 'vehicleIdentificationNumber'
  | 'firNumber'
  | 'systemUserId';

export const FIELD_LABEL_MAP: Record<string, CanonicalFieldName> = {
  // English
  'full name': 'fullName',
  'phone number': 'phoneNumber',
  'email address': 'email',
  'date of birth': 'dateOfBirth',
  'residential address': 'address',
  'mobile phone imei': 'imei',
  'mobile imsi': 'imsi',
  'vehicle type': 'vehicleType',
  'vehicle registration no.': 'vehicleRegistrationNumber',
  'vehicle identification no.': 'vehicleIdentificationNumber',
  'fir no.': 'firNumber',
  'system user id': 'systemUserId',

  // Hindi
  'पूरा नाम': 'fullName',
  'फ़ोन नंबर': 'phoneNumber',
  'ईमेल पता': 'email',
  'जन्म तिथि': 'dateOfBirth',
  'आवासीय पता': 'address',
  'मोबाइल फोन imei': 'imei',
  'मोबाइल imsi': 'imsi',
  'वाहन का प्रकार': 'vehicleType',
  'वाहन पंजीकरण संख्या': 'vehicleRegistrationNumber',
  'वाहन पहचान संख्या': 'vehicleIdentificationNumber',
  'एफआईआर नंबर': 'firNumber',
  'सिस्टम यूजर आईडी': 'systemUserId',

  // Gujarati
  'પૂરું નામ': 'fullName',
  'ફોન નંબર': 'phoneNumber',
  'ઈમેલ સરનામું': 'email',
  'જન્મ તારીખ': 'dateOfBirth',
  'રહેણાંક સરનામું': 'address',
  'મોબાઈલ ફોન imei': 'imei',
  'મોબાઈલ imsi': 'imsi',
  'વાહનનો પ્રકાર': 'vehicleType',
  'વાહન નોંધણી નંબર': 'vehicleRegistrationNumber',
  'વાહન ઓળખ નંબર': 'vehicleIdentificationNumber',
  'fir નંબર': 'firNumber',
  'સિસ્ટમ વપરાશકર્તા id': 'systemUserId',

  // Marathi
  'पूर्ण नाव': 'fullName',
  'फोन नंबर': 'phoneNumber',
  'ईमेल पत्ता': 'email',
  'जन्म तारीख': 'dateOfBirth',
  'निवासी पत्ता': 'address',
  'मोबाईल फोन imei': 'imei',
  'मोबाईल imsi': 'imsi',
  'वाहनाचा प्रकार': 'vehicleType',
  'वाहन नोंदणी क्रमांक': 'vehicleRegistrationNumber',
  'वाहन ओळख क्रमांक': 'vehicleIdentificationNumber',
  'fir क्रमांक': 'firNumber',
  'सिस्टम युजर आयडी': 'systemUserId'
};

export interface StructuredDocumentExtraction {
  recognizedFields: Partial<Record<CanonicalFieldName, string>>;
  unrecognizedFields: Record<string, string>;
  narrativeText: string;
}

export function extractStructuredFields(rawText: string): StructuredDocumentExtraction {
  const recognizedFields: Partial<Record<CanonicalFieldName, string>> = {};
  const unrecognizedFields: Record<string, string> = {};
  const narrativeLines: string[] = [];

  const lines = rawText.split('\n');

  for (const line of lines) {
    // Look for "<label text> : <value>" or "<label text>: <value>"
    // But to avoid catching "He said: ...", we can be a bit more selective.
    const match = line.match(/^([^:]+?)\s*:\s*(.+)$/);
    if (match) {
      const leftSide = match[1]?.trim() || '';
      const rightSide = match[2]?.trim() || '';

      const wordCount = leftSide.split(/\s+/).length;

      if (wordCount <= 8 && rightSide.length > 0) {
        const normalizedLabel = leftSide.toLowerCase();
        const mappedField = FIELD_LABEL_MAP[normalizedLabel];

        if (mappedField) {
          recognizedFields[mappedField] = rightSide;
          continue;
        } else {
          // To prevent "He said" from being swallowed, let's only treat it as an unrecognized
          // field if it has a space before the colon (like the forms do) or is very short.
          // The prompt says "pattern <label text> : <value>"
          if (line.includes(' : ') || wordCount <= 4) {
            unrecognizedFields[leftSide] = rightSide;
            // Depending on strictness, we might skip pushing to narrative.
            if (line.includes(' : ')) {
              continue;
            }
          }
        }
      }
    }
    
    // If not a valid structured field, it belongs to the narrative.
    narrativeLines.push(line);
  }

  // Fallback: If NO recognizable fields were found, treat the entire document as unstructured
  // and pass everything to narrative (as per requirement: "If the label:value extractor finds NO 
  // recognizable field:value lines at all... fall back to running the ENTIRE document through NER").
  if (Object.keys(recognizedFields).length === 0) {
    return {
      recognizedFields: {},
      unrecognizedFields: {},
      narrativeText: rawText.trim()
    };
  }

  return {
    recognizedFields,
    unrecognizedFields,
    narrativeText: narrativeLines.join('\n').trim()
  };
}
