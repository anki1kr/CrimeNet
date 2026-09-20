const fs = require('fs');
let c = fs.readFileSync('src/services/face-processing.service.test.ts', 'utf8');
c = c.replace(/personId: '([^']+)'/g, 'person: { id: \'\' }');
fs.writeFileSync('src/services/face-processing.service.test.ts', c);

