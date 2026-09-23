const { Client } = require('pg');
const client = new Client({ connectionString: 'postgres://postgres:dummy@localhost:5432/crimenet' });
client.connect().then(() => client.query('ALTER TABLE police_station RENAME COLUMN dutyofficercontact TO "dutyOfficerContact";'))
  .then(() => { console.log('renamed'); process.exit(0); })
  .catch(e => { console.error(e); process.exit(1); });
