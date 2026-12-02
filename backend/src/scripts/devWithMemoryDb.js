// Runs the API without installing MongoDB: starts a private MongoDB server whose
// data is kept in backend/.data. For local development only.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MongoMemoryServer } from 'mongodb-memory-server';

const dbPath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../.data');
fs.mkdirSync(dbPath, { recursive: true });

const mongo = await MongoMemoryServer.create({ instance: { dbPath, storageEngine: 'wiredTiger', port: 27017 } });
process.env.MONGO_URI = mongo.getUri('spiderforms');
console.log('Local MongoDB ready on port 27017.');
await import('../server.js');
