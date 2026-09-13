import { fakerEN_IN as faker } from '@faker-js/faker';
import { generateVehiclePlate } from './basics.js';

export function generateFirText(suspectName: string, knownPhone: string): string {
  const reporter = faker.person.fullName();
  const date = faker.date.recent({ days: 10 }).toLocaleDateString('en-IN');
  const location = faker.location.streetAddress();
  const plate = generateVehiclePlate();
  const crimeType = faker.helpers.arrayElement(['robbery', 'extortion', 'assault', 'smuggling']);

  return `
FIRST INFORMATION REPORT (FIR)
Date: ${date}
Location: ${location}
Complainant: ${reporter}

Statement:
The complainant reported a suspected ${crimeType} near the local market. Witnesses observed an individual identifying themselves as ${suspectName}, who was seen arguing loudly. The suspect was heard making a phone call on the number ${knownPhone}. 

Shortly after the incident, the suspect fled in a vehicle bearing the license plate number ${plate}. Preliminary inquiries indicate the suspect may be part of an organized syndicate operating in the district.
  `.trim();
}
