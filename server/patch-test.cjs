const fs = require('fs');
let c = fs.readFileSync('src/services/face-processing.service.test.ts', 'utf8');

c = c.replace(/dbCases\.push\(\{[^]*?\}\);/g, (match) => {
  if (match.includes('hint99')) {
    return \dbCases.push({
        id: 'case_1',
        firNumber: 'hint99',
        policeStationId: 'station_1',
        personLinks: [{ person: { id: 'person_hinted' } }]
      });\;
  }
  if (match.includes('1a2b3c4d')) {
    return \dbCases.push({
        id: 'case_1',
        firNumber: '1a2b3c4d',
        policeStationId: 'station_1',
        personLinks: [{ person: { id: 'person_123' } }]
      });\;
  }
  return match;
});

fs.writeFileSync('src/services/face-processing.service.test.ts', c);

