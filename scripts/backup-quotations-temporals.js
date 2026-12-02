#!/usr/bin/env node
/**
 * Copia de seguridad SOLO de cotizaciones y temporales.
 *
 * - Formato NDJSON en EJSON (preserva ObjectId, Date y Decimal128).
 * - Genera manifest.json con conteo y SHA-256 de cada archivo.
 * - No cifra: son documentos de negocio, sin hashes de contraseñas.
 *
 * Uso:
 *   node scripts/backup-quotations-temporals.js
 *   node scripts/backup-quotations-temporals.js --out "C:\ruta\carpeta"
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { MongoClient } = require('mongodb');
const { EJSON } = require('bson');
require('dotenv').config({ path: require('path').resolve(__dirname, '..', '.env') });

const COLLECTIONS = ['quotations', 'temporals'];

function parseArgs(argv) {
  const args = { out: null };
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--out' && argv[i + 1]) args.out = argv[++i];
  }
  return args;
}

function stamp(date) {
  const p = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}_${p(date.getHours())}${p(date.getMinutes())}`;
}

function sha256(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error('Falta MONGODB_URI en .env');
    process.exit(1);
  }
  const args = parseArgs(process.argv.slice(2));
  const now = new Date();
  const outDir = args.out || path.join(
    'C:\\Users\\USUARIO\\Desktop',
    `Copia cotizaciones y temporales ${now.toISOString().slice(0, 10)}`
  );
  fs.mkdirSync(outDir, { recursive: true });

  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 20000 });
  await client.connect();
  const db = client.db();

  const manifest = {
    format: 'spaziovitale-quotations-temporals/1',
    createdAt: now.toISOString(),
    database: db.databaseName,
    collections: {}
  };

  for (const name of COLLECTIONS) {
    const docs = await db.collection(name).find({}).sort({ _id: 1 }).toArray();
    const ndjson = docs.map((doc) => EJSON.stringify(doc, { relaxed: false })).join('\n') + (docs.length ? '\n' : '');
    const file = path.join(outDir, `${name}.ndjson`);
    fs.writeFileSync(file, ndjson, 'utf8');
    manifest.collections[name] = {
      file: `${name}.ndjson`,
      documents: docs.length,
      bytes: Buffer.byteLength(ndjson, 'utf8'),
      sha256: sha256(Buffer.from(ndjson, 'utf8'))
    };
    console.log(`${name}: ${docs.length} documentos -> ${file}`);
  }

  await client.close();

  fs.writeFileSync(path.join(outDir, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');
  fs.writeFileSync(path.join(outDir, 'LEEME.txt'), [
    'COPIA DE SEGURIDAD — Cotizaciones y temporales',
    '',
    `Fecha: ${manifest.createdAt}`,
    `Base:  ${manifest.database}`,
    '',
    ...COLLECTIONS.map((n) => `${n}.ndjson: ${manifest.collections[n].documents} documentos, SHA-256 ${manifest.collections[n].sha256}`),
    '',
    'Formato NDJSON en EJSON (preserva ObjectId, Date y Decimal128).',
    'Contiene datos de clientes: manipular con cuidado y no compartir.',
    '',
    'Restaurar con mongoimport si se requiere:',
    '  mongoimport --uri "<MONGODB_URI>" --collection quotations --file quotations.ndjson --mode=upsert --upsertFields=number',
    '  mongoimport --uri "<MONGODB_URI>" --collection temporals --file temporals.ndjson',
    ''
  ].join('\n'), 'utf8');

  console.log('\nCarpeta:', outDir);
  console.log('Manifiesto y LEEME.txt generados.');
}

main().catch((err) => {
  console.error('ERR', err.message);
  process.exit(1);
});
