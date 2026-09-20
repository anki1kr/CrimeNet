const fs = require('fs');
let c = fs.readFileSync('test/setup.ts', 'utf8');
c = c.replace(/'test response'/g, '\'A test image\'');
fs.writeFileSync('test/setup.ts', c);

