/* eslint-disable */
const { MongoClient } = require('mongodb');
require('dotenv').config({ path: require('path').resolve(__dirname, '..', '.env') });

(async () => {
  const client = new MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 20000 });
  await client.connect();
  const qs = await client.db().collection('quotations').find({}).toArray();
  let shown = 0;
  for (const q of qs) {
    const mesones = [];
    for (const a of q.areas || []) for (const f of a.furniture || []) {
      if (f.type === 'meson' && f.mesonDetails) {
        const ml = f.areaSqm || 1, qty = f.quantity || 1;
        const final = (f.mesonDetails.finalPricePerMl || 0) * ml * qty;
        mesones.push({ name: f.name, ml, qty, final });
      }
    }
    if (!mesones.length) continue;
    shown++;
    if (shown > 6) break;
    const t = q.totals || {};
    const mesonTotal = mesones.reduce((s, m) => s + m.final, 0);
    const discount = (t.discountPercent || 0) / 100;
    const oldMarkup = t.totalCost > 0 ? t.grandTotal / t.totalCost : 1;
    const newMarkup = t.totalCost > 0 ? (t.grandTotal - mesonTotal * (1 - discount)) / t.totalCost : 1;
    console.log(`No. ${q.number}: mesones=${mesones.length} mesonTotal=${mesonTotal.toFixed(0)} totalCost=${(t.totalCost || 0).toFixed(0)} grandTotal=${(t.grandTotal || 0).toFixed(0)}`);
    console.log(`   markup actual=${oldMarkup.toFixed(4)} | markup sin mesones=${newMarkup.toFixed(4)}`);
    for (const m of mesones) console.log(`   - ${m.name}: ${m.ml} ML × ${m.qty} = ${m.final.toFixed(0)}`);
  }
  await client.close();
})().catch((e) => { console.error('ERR', e.message); process.exit(1); });
