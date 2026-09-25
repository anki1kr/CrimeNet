import fs from 'fs';
import glob from 'glob';

const files = glob.sync('node_modules/better-auth/dist/**/*.js');
for (const file of files) {
  let content = fs.readFileSync(file, 'utf8');
  if (content.includes('unable_to_create_user')) {
    content = content.replace(/throw new \w+\("unable_to_create_user"\)/g, 'console.error("CAUGHT:", e); throw new Error("unable_to_create_user")');
    fs.writeFileSync(file, content);
    console.log('Patched', file);
  }
}
