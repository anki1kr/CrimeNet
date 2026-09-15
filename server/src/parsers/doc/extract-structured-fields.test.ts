import { describe, it, expect } from 'bun:test';
import { extractStructuredFields } from './extract-structured-fields.js';

describe('Structured Field Extractor', () => {
  it('correctly extracts structured fields and separates narrative text', () => {
    const rawText = `First Information Report
FIR No. : FIR-12345
Date and Time Reported : 2026-09-10 10:00:00
Full Name : Mrs Conchita Delgado
Phone Number : +16519730442
Vehicle Registration No. : OY67AZX
Random Unrecognized Label : some value
Incident Description:
This is the narrative text. It spans multiple lines.
He said: "I am innocent!"
`;

    const result = extractStructuredFields(rawText);
    
    expect(result.recognizedFields.firNumber).toBe('FIR-12345');
    expect(result.recognizedFields.fullName).toBe('Mrs Conchita Delgado');
    expect(result.recognizedFields.phoneNumber).toBe('+16519730442');
    expect(result.recognizedFields.vehicleRegistrationNumber).toBe('OY67AZX');
    
    expect(result.unrecognizedFields['Random Unrecognized Label']).toBe('some value');
    
    expect(result.narrativeText).toContain('First Information Report');
    expect(result.narrativeText).toContain('This is the narrative text. It spans multiple lines.');
    expect(result.narrativeText).toContain('He said: "I am innocent!"');
    
    // Ensure extracted fields are removed from narrative
    expect(result.narrativeText).not.toContain('Mrs Conchita Delgado');
  });

  it('handles purely unstructured documents without breaking', () => {
    const rawText = `This is a witness statement.
I saw the suspect run away.
Time: 10:00 PM.
Wait, time might be an unrecognized field if it is short, but let's test it.`;

    const result = extractStructuredFields(rawText);
    
    expect(Object.keys(result.recognizedFields).length).toBe(0);
    expect(Object.keys(result.unrecognizedFields).length).toBe(0);
    expect(result.narrativeText).toContain('This is a witness statement.');
    expect(result.narrativeText).toContain('Time: 10:00 PM.');
    expect(result.narrativeText).toContain('I saw the suspect run away.');
  });

  it('correctly extracts Hindi labels', () => {
    const rawText = `पूरा नाम : मेहूल
फ़ोन नंबर : 9999999999
कुछ और : वैल्यू`;

    const result = extractStructuredFields(rawText);
    
    expect(result.recognizedFields.fullName).toBe('मेहूल');
    expect(result.recognizedFields.phoneNumber).toBe('9999999999');
    expect(result.unrecognizedFields['कुछ और']).toBe('वैल्यू');
  });
});
