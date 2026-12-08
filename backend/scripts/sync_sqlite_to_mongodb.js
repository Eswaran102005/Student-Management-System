require('dotenv').config({ path: 'backend/.env' });
require('dotenv').config({ path: '.env' });
const fs = require('fs');
const { MongoClient } = require('mongodb');

const uri = process.env.DATABASE_URL;
if (!uri) {
  throw new Error('DATABASE_URL environment variable is required');
}

const booleanFields = new Set([
  'isSystem', 'isActive', 'canView', 'canCreate', 'canEdit',
  'canDelete', 'canExport', 'canApprove', 'twoFactorEnabled', 'isRead'
]);

const dateFields = new Set([
  'createdAt', 'updatedAt', 'startDate', 'endDate', 'date',
  'expiresAt', 'timestamp', 'appliedDate', 'fromDate', 'toDate',
  'lastRunAt', 'deletedAt', 'approvedAt'
]);

async function run() {
  console.log('Connecting to MongoDB Atlas...');
  const client = new MongoClient(uri);
  await client.connect();
  const db = client.db('eduattend');
  console.log('Connected to Atlas "eduattend" database.');

  const dump = JSON.parse(fs.readFileSync('/tmp/sqlite_dump.json', 'utf8'));

  let totalDocs = 0;
  for (const [table, rows] of Object.entries(dump)) {
    const col = db.collection(table);
    await col.deleteMany({});

    if (!rows || rows.length === 0) {
      console.log(`- ${table}: 0 records`);
      continue;
    }

    const docs = rows.map((r) => {
      const doc = { ...r };
      doc._id = r.id;

      for (const key of Object.keys(doc)) {
        if (booleanFields.has(key) && doc[key] !== null) {
          doc[key] = Boolean(doc[key]);
        } else if (dateFields.has(key) && doc[key] !== null) {
          // If integer timestamp (milliseconds) or ISO string
          if (typeof doc[key] === 'number') {
            doc[key] = new Date(doc[key]);
          } else if (typeof doc[key] === 'string') {
            doc[key] = new Date(doc[key]);
          }
        }
      }
      return doc;
    });

    await col.insertMany(docs);
    console.log(`✓ ${table}: inserted ${docs.length} records`);
    totalDocs += docs.length;
  }

  console.log(`\n🎉 Successfully migrated ${totalDocs} records across ${Object.keys(dump).length} collections to MongoDB Atlas!`);
  await client.close();
}

run().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});

