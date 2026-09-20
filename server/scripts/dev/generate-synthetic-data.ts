import { execSync } from 'child_process';
import path from 'path';

function runScript(scriptName: string) {
  console.log(`\n\n======================================================`);
  console.log(`Running: ${scriptName}`);
  console.log(`======================================================\n`);
  
  const scriptPath = path.join(__dirname, scriptName);
  // Using bun to run the ts file
  execSync(`bun run ${scriptPath}`, { stdio: 'inherit' });
}

async function main() {
  console.log('Orchestrating full CrimeNet synthetic data generation...');
  
  // 1. Ensure DB is in a clean-ish state or that upserts work. 
  // For hackathon safety, we just run the scripts which use upserts and robust creations.
  
  // 2. Seed Users & Stations
  runScript('seed-invited-users.ts');
  
  // 3. Seed Graph & Narratives (Entity Resolution, Graph Pipeline)
  runScript('seed-graph.ts');
  
  console.log('\n✅ Synthetic data pipeline completed successfully.');
  console.log('You can now log in using the seeded test accounts to explore the data in the graph visualizer and case dashboards.');
}

main().catch((err) => {
  console.error('Synthetic data generation failed:', err);
  process.exit(1);
});
