#!/usr/bin/env node
/**
 * Rellena `areaSqm` de los mesones existentes usando el valor con el que se
 * calculó su total guardado: areaSqm = totalBudget / finalPricePerMl.
 *
 * No cambia precios ni totales: el valor reconstruido es el mismo factor que
 * ya se usó al guardar. Sirve para que al editar no aparezca vacío.
 *
 * Uso:
 *   node scripts/backfill-area-sqm.js           (simulación)
 *   node scripts/backfill-area-sqm.js --apply   (escribe)
 */
const mongoose = require('mongoose');
require('dotenv').config({ path: require('path').resolve(__dirname, '..', '.env') });
const Quotation = require('../models/Quotation');

const APPLY = process.argv.includes('--apply');

(async () => {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('Falta MONGODB_URI en .env');
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 20000 });

  const quotes = await Quotation.find({}).select('number areas');
  let mesones = 0;
  let recuperables = 0;
  let sinDato = 0;

  for (const q of quotes) {
    let changed = false;
    for (const area of q.areas || []) {
      for (const furn of area.furniture || []) {
        if (furn.type !== 'meson') continue;
        mesones += 1;
        if ((furn.areaSqm || 0) > 0) continue;

        const md = furn.mesonDetails || {};
        const finalPerMl = (md.finalPricePerMl || 0) > 0
          ? md.finalPricePerMl
          : (md.subtotal || 0) + (md.taxAmount || 0);
        const totalBudget = furn.totalBudget || 0;

        if (finalPerMl > 0 && totalBudget > 0) {
          const areaSqm = Number((totalBudget / finalPerMl).toFixed(4));
          if (areaSqm > 0) {
            furn.areaSqm = areaSqm;
            changed = true;
            recuperables += 1;
            console.log(`No. ${q.number} | ${furn.name}: areaSqm ${areaSqm}`);
          }
        } else {
          sinDato += 1;
          console.log(`No. ${q.number} | ${furn.name}: sin datos para reconstruir`);
        }
      }
    }
    if (changed && APPLY) {
      q.markModified('areas');
      await q.save();
    }
  }

  console.log('\nModo:', APPLY ? 'APLICADO' : 'simulación (--apply para escribir)');
  console.log('Mesones:', mesones, '| recuperados:', recuperables, '| sin dato:', sinDato);
  await mongoose.disconnect();
})().catch((err) => {
  console.error('ERR', err.message);
  process.exit(1);
});
