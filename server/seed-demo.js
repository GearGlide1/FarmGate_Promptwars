import 'dotenv/config';
import { build } from 'esbuild';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

const project = process.env.FIREBASE_PROJECT_ID || 'farmgate-81a7b';
const instance = process.env.FIREBASE_DATABASE_INSTANCE || 'farmgate-81a7b-default-rtdb';
const path = process.env.FIREBASE_DATABASE_ROOT || '/demo/farmgate-v1';
const force = process.argv.includes('--force');
const cli = resolve('node_modules/firebase-tools/lib/bin/firebase.js');

if (!path.split('/').filter(Boolean).length) {
  throw new Error('FIREBASE_DATABASE_ROOT must identify a non-root demo data path.');
}

function firebase(args) {
  const result = spawnSync(process.execPath, [cli, ...args, '--project', project, '--instance', instance], {
    encoding: 'utf8',
    stdio: ['inherit', 'pipe', 'inherit'],
  });
  if (result.status !== 0) throw new Error(`Firebase CLI failed (${result.status})`);
  return result.stdout.trim();
}

const existing = firebase(['database:get', path]).split(/\r?\n/).at(-1);
if (existing !== 'null' && !force) {
  throw new Error(`${path} already exists. Inspect it first; use --force only to replace this demo subtree.`);
}

const bundle = await build({
  entryPoints: [resolve('src/services/mock/seedData.ts')],
  bundle: true,
  platform: 'node',
  format: 'esm',
  write: false,
});
const { createInitialSeedState } = await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString('base64')}`);
const state = createInitialSeedState();
const users = Object.fromEntries(Object.entries(state.users).map(([id, { phone, ...user }]) => [id, { ...user, demoOnly: true }]));
const data = {
  meta: { schemaVersion: state.schemaVersion, businessDate: state.businessDate, sampleData: true, source: 'src/services/mock/seedData.ts' },
  users,
  hubs: { [state.hub.id]: state.hub },
  vehicles: Object.fromEntries(state.vehicles.map(vehicle => [vehicle.id, vehicle])),
  market: {
    listings: state.listings,
    requirements: state.requirements,
    deals: state.deals,
    quotes: state.quotes,
    orders: state.orders,
    dispatches: state.dispatches,
  },
};

const directory = await mkdtemp(join(tmpdir(), 'farmgate-seed-'));
try {
  const file = join(directory, 'seed.json');
  await writeFile(file, JSON.stringify(data), 'utf8');
  firebase(['database:set', path, file, '--force']);
  console.log(`Seeded ${path}: ${Object.keys(users).length} users, ${Object.keys(state.listings).length} listings, ${Object.keys(state.requirements).length} requirements, ${Object.keys(state.deals).length} deals, ${Object.keys(state.orders).length} orders.`);
} finally {
  await rm(directory, { recursive: true, force: true });
}
