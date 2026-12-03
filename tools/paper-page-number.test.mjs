// v423 — the page number shown to the worker is the paper's, not the image's. From the field (3.12.2026, delivery note
// 407300217891, a narrow slip photographed once): the card said "עמוד 1 מתוך 2", and the owner: "הכוונה שלי שהוא מראה דף 1
// מתוך 2 זה לא מובן לי הרי יש דף אחד". The app had split the one photo into two parts so the small print reads (v414), and
// each part went to the reading as a "page" — so the row's page was "1 of 2". In the field all six rows were in the top part;
// here the slip's rows sit in both parts, so the count along the photo is checked too. The products are invented.
// What is checked:
//  1. The field case, during the receipt: one photo split into two parts is "עמוד 1 מתוך 1", the rows are counted along the
//     whole photo (the card of the field row says "שורת מוצר 3 מתוך 6"), and the photo screen says parts, not pages.
//  2. After the phone closed and reopened (the photos are no longer in memory): the same, from the photo data that was saved.
//  3. Unchanged: two photos are "עמוד 1 מתוך 2" and "עמוד 2 מתוך 2", rows counted on each page alone; with no photo data the
//     numbering stays the images' (as before).
//  4. A photo after a split one is the next page: "עמוד 2 מתוך 2", not "עמוד 3 מתוך 3" — on the card and on the photo screen.
//  5. The paper-gap texts name the part of the photo where the gap was measured: "ההפרש בעמוד 1, בחלק התחתון של הצילום".
//  6. The general photo screen: "עמוד אחד" for one photo split in two (not "2 עמודים"), its parts "חלק 1 מתוך 2", and the photo
//     after them "עמוד 2".
// Run: node --test tools/paper-page-number.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { runtime, fakeCloud } from './receipt-scan-harness.mjs';

const r2 = n => Math.round(n * 100) / 100;
const ean13 = s => s + (10 - [...s].reduce((n, d, i) => n + Number(d) * (i % 2 ? 3 : 1), 0) % 10) % 10;
const json = (c, e) => JSON.parse(c.run('JSON.stringify(' + e + ')'));
const strip = s => String(s || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const PAPER_DATA = { ok: true, scan: { warnings: [], documents: [] } };

const GAMADIM = '7290110576660'; // the field row's barcode — not in the catalog
const DANONE = { id: 'barcode_7290110558314', name: 'דנונה פרו 20 גרםללא סוכר בטעם פיסטוק', barcode: '7290110558314', price: 4.4, hidden: true };
const products = [
  { id: 'milk-bottle', name: 'חלב בבקבוק נטו 1 ליטר', barcode: ean13('729000000101'), price: 7.02 },
  { id: 'banana', name: 'משקה בננה 1 ליטר', barcode: ean13('729000000102'), price: 8.86 },
  { id: 'milky-top', name: 'מילקי טופ מגולגלת', barcode: ean13('729000000104'), price: 3.37 },
  { id: 'hummus', name: 'חומוס 750 חלק', barcode: ean13('729000000105'), price: 8.87 },
  { id: 'guacamole', name: 'אבוקדו גוואקמולי (220 גרם)', barcode: ean13('729000000106'), price: 11.89 },
  DANONE
];
const VALUE_KEYS = ['quantity', 'unitPriceExVat', 'grossLineTotalExVat', 'lineDiscountExVat', 'lineTotalExVat'];
// The field row as the service returned it: three reads of the same full barcode, each with another name (see
// agreed-unknown-barcode.test.mjs). It needs a decision, so it has a card.
function fieldRow(sourcePage) {
  const base = { sourcePage, lineNumber: null, quantity: 12, unitPriceExVat: 3.9, grossLineTotalExVat: 46.8, lineDiscountExVat: null, lineTotalExVat: 46.8 };
  const read = (name, extra = {}) => ({ barcode: GAMADIM, barcodeReadType: 'full', catalogHintId: null, catalogCandidateHintIds: [], description: name, ...base, ...extra });
  const evidence = { barcode: null, barcodeReadType: 'full', catalogHintId: null, catalogCandidateHintIds: [DANONE.id, null], description: 'מעדן פאוץ ונ', ...base };
  return { ...evidence, rowRegion: { x: 75, y: 854, width: 830, height: 30 }, supplierItemCode: null, promotionText: null, confidence: .73,
    barcodeObserved: GAMADIM, barcodeMatchMethod: 'suggested_name_multiple', barcodeSuggested: null, barcodeSuggestedProductId: null, barcodeSuggestedProductName: null,
    barcodeSuggestedCandidates: [{ productId: DANONE.id, barcode: DANONE.barcode }, { productId: null, barcode: GAMADIM }], barcodeResolvedProductId: null, barcodeRetryConflict: false,
    barcodeUnknownProductCandidate: false, barcodeResolutionScope: null,
    modelVerification: { version: 1, status: 'needs_review', selectedRead: 2, strongSelected: true, issues: ['identity'], identity: null, identitySupport: [],
      candidates: [{ productId: DANONE.id, barcode: DANONE.barcode }, { productId: null, barcode: GAMADIM }], fieldSupport: Object.fromEntries(VALUE_KEYS.map(k => [k, [0, 1]])),
      readings: [{ read: 2, identity: null, values: read('מעדן פאוץ ונ') },
        { read: 0, identity: { productId: DANONE.id, barcode: DANONE.barcode }, values: read('מעדן פרו פיסטוק בטעם', { catalogHintId: DANONE.id }) },
        { read: 1, identity: { productId: null, barcode: GAMADIM }, values: read('מעדן פסק זמן') }], evidence } };
}
// A row the catalog matches by its full barcode. No printed line number, like the field slip, so the card counts rows.
function knownRow(id, quantity, sourcePage) {
  const p = products.find(x => x.id === id), total = r2(quantity * p.price);
  return { sourcePage, lineNumber: null, barcode: p.barcode, barcodeObserved: p.barcode, barcodeReadType: 'full', barcodeMatchMethod: 'exact_full',
    description: p.name, quantity, unitPriceExVat: p.price, grossLineTotalExVat: total, lineDiscountExVat: null, lineTotalExVat: total, confidence: .9 };
}
// The slip: 6 rows, 64 units. `pages` is the image of each row (the reading's sourcePage); `images` is how many it saw.
function slip(pages, images) {
  const rows = [knownRow('milk-bottle', 12, pages[0]), knownRow('banana', 6, pages[1]), fieldRow(pages[2]),
    knownRow('milky-top', 20, pages[3]), knownRow('hummus', 6, pages[4]), knownRow('guacamole', 8, pages[5])];
  const subtotal = r2(rows.reduce((n, r) => n + r.lineTotalExVat, 0)), units = rows.reduce((n, r) => n + r.quantity, 0);
  return { noteIndex: 0, invoiceNumber: '407300217891', documentType: 'delivery', printedTitle: 'ת.משלוח', pageCount: images, rows, confidence: .86,
    subtotalExVat: subtotal, vatAmount: r2(subtotal * .18), totalInclVat: r2(subtotal * 1.18), printedUnits: units, printedLines: rows.length, documentDiscountExVat: null, warnings: [] };
}
// The pages of one photo split into `count` parts (aiRenderSplitPages): what the app keeps for each part.
const splitPhoto = (group, count) => Array.from({ length: count }, (_, i) => ({ dataUrl: 'data:image/jpeg;base64,UEFSVA' + i, orientationConfirmed: true, cropped: true,
  autoCropped: true, split: { group, index: i, count }, cropInfo: { v: 414, reason: 'split', part: i + 1, parts: count }, quality: { splitPart: i + 1, splitParts: count } }));
const wholePhoto = n => ({ dataUrl: 'data:image/jpeg;base64,V0hPTEU' + n, orientationConfirmed: true });

async function scanned(pages, paper) {
  const cloud = fakeCloud();
  const c = runtime('yotvata', { cloud, data: { products: structuredClone(products), promos: [], items: [], paper: PAPER_DATA } });
  await cloud.tick();
  const original = c.context.fetch;
  c.context.fetch = async (url, options) => {
    if (!String(url).endsWith('/scan')) return original(url, options);
    const body = JSON.stringify({ ok: true, serviceVersion: 160, model: 'fixture', requestId: 'page-number', scan: { warnings: [], documents: [structuredClone(paper)] } });
    return { ok: true, status: 200, text: async () => body, json: async () => JSON.parse(body) };
  };
  c.run(`todayStr = () => '2026-12-03'; currentView = 'receiving'; mainMode = 'receiving'; receiptDupConfirmed = true;`);
  c.run('aiScanDocuments = [{ noteIndex: 0, amount: null, units: null, lines: null, pages: ' + JSON.stringify(pages) + ' }];');
  await c.run('yotvataStartPaperScan()');
  assert.equal(c.run('receiptPaperScanState'), 'ok', 'the slip was read and balances: ' + JSON.stringify(c.run('receiptPaperScanProblems')));
  return c;
}
function reopened(c) {
  const again = runtime('yotvata', { storage: c.storage, handoff: false, data: { products: structuredClone(products), promos: [], items: [], paper: PAPER_DATA } });
  again.run(`todayStr = () => '2026-12-03'; currentView = 'receiving'; mainMode = 'receiving'; restoreReceiptDraft();`);
  assert.equal(again.run('aiScanFromDraft'), true, 'restored from the saved reading');
  assert.equal(again.run('aiScanDocuments[0].pages.length'), 0, 'the photos are not in memory');
  return again;
}
const positions = c => json(c, '[0, 1, 2, 3, 4, 5].map(i => aiSourceRow(0, i).position)');
const cardOf = (c, rowIndex) => strip(c.run(`(() => { const a = receiptPriceAudit(), row = a.rows.find(x => x.documentIndex === 0 && x.rowIndex === ${rowIndex}); return priceAuditActionCardHtml(row, receiptPaperPromoMap(a)); })()`));
const ORDER = ' לפי סדר הפענוח';

// The field case: rows 1–3 in the top part of the photo, rows 4–6 in the bottom part.
const FIELD_PAGES = [1, 1, 1, 2, 2, 2];
const ONE_PAGE = [
  'עמוד 1 מתוך 1 · שורת מוצר 1 מתוך 6' + ORDER, 'עמוד 1 מתוך 1 · שורת מוצר 2 מתוך 6' + ORDER, 'עמוד 1 מתוך 1 · שורת מוצר 3 מתוך 6' + ORDER,
  'עמוד 1 מתוך 1 · שורת מוצר 4 מתוך 6' + ORDER, 'עמוד 1 מתוך 1 · שורת מוצר 5 מתוך 6' + ORDER + ' — לפני האחרונה', 'עמוד 1 מתוך 1 · שורת מוצר 6 מתוך 6' + ORDER];

test('1. the field case: one photo split into two parts is "עמוד 1 מתוך 1", and the rows are counted along the whole photo', async () => {
  const c = await scanned(splitPhoto('split-field', 2), slip(FIELD_PAGES, 2));
  assert.deepEqual(positions(c), ONE_PAGE);
  // The card the owner saw: the field row's place on the paper, and the photo is the photo's (the part the row is in)
  const card = cardOf(c, 2);
  assert.match(card, /איפה לבדוק\? תעודה מס׳ 407300217891 סכום לפני מע״מ: ₪399\.94 · 64 יחידות בתעודה · תעודה 1 בקליטה עמוד 1 מתוך 1 · שורת מוצר 3 מתוך 6 לפי סדר הפענוח הפענוח קרא:/);
  assert.doesNotMatch(card, /מתוך 2/);
  assert.match(c.run('aiSourceRowHtml(0, 2)'), /alt="צילום תעודה מס׳ 407300217891 — עמוד 1"/);
  assert.equal(c.run('aiBarcodeSuggestionPage({ documentIndex: 0, sourcePage: aiSourceRow(0, 4).page }).page.dataUrl'), 'data:image/jpeg;base64,UEFSVA1', 'row 5 is in the bottom part');
  // What the reading saw is unchanged: two images, each row on its own
  assert.deepEqual(json(c, '[aiScanResponse.scan.documents[0].pageCount, aiScanResponse.scan.documents[0].rows.map(r => r.sourcePage), aiSourceRow(0, 4).page, aiSourceRow(0, 4).pageCount]'),
    [2, FIELD_PAGES, 2, 2]);
  assert.equal(c.run('yotvataPaperCheck(aiScanResponse.scan.documents[0], 2).ok'), true);
  // The photo screen says parts of one photo, not two pages
  assert.match(strip(c.run('yotvataPhotoGateHtml()')), /חלק 1 מתוך 2 ✓ × חלק 2 מתוך 2 ✓/);
  assert.equal(c.run('aiPaperPageCount(0)'), 1);
});

test('2. after the phone closed and reopened, the same numbering comes from the saved photo data', async () => {
  const c = await scanned(splitPhoto('split-field', 2), slip(FIELD_PAGES, 2));
  const again = reopened(c);
  assert.deepEqual(json(again, '[aiScanDocuments[0].restoredPageCount, aiScanResponse.perDocument[0].cropReasons, aiScanResponse.perDocument[0].photoQuality.map(q => q.splitPart + "/" + q.splitParts)]'),
    [2, ['split', 'split'], ['1/2', '2/2']]);
  assert.deepEqual(positions(again), ONE_PAGE);
  assert.match(cardOf(again, 2), /תעודה 1 בקליטה עמוד 1 מתוך 1 · שורת מוצר 3 מתוך 6 לפי סדר הפענוח הפענוח קרא:/);
  assert.equal(again.run('aiPaperPageCount(0)'), 1);
});

test('3. unchanged: two photos are two pages, rows counted on each page alone; with no photo data the images are numbered as before', async () => {
  const two = await scanned([wholePhoto(1), wholePhoto(2)], slip(FIELD_PAGES, 2));
  const TWO_PAGES = [
    'עמוד 1 מתוך 2 · שורת מוצר 1 מתוך 3' + ORDER, 'עמוד 1 מתוך 2 · שורת מוצר 2 מתוך 3' + ORDER + ' — לפני האחרונה', 'עמוד 1 מתוך 2 · שורת מוצר 3 מתוך 3' + ORDER,
    'עמוד 2 מתוך 2 · שורת מוצר 1 מתוך 3' + ORDER, 'עמוד 2 מתוך 2 · שורת מוצר 2 מתוך 3' + ORDER + ' — לפני האחרונה', 'עמוד 2 מתוך 2 · שורת מוצר 3 מתוך 3' + ORDER];
  assert.deepEqual(positions(two), TWO_PAGES);
  assert.deepEqual(positions(reopened(two)), TWO_PAGES);
  assert.match(strip(two.run('yotvataPhotoGateHtml()')), /עמוד 1 ✓ × עמוד 2 ✓/);
  // A draft saved before the photo data was kept: nothing says the images are parts, so they stay pages
  const split = await scanned(splitPhoto('split-old', 2), slip(FIELD_PAGES, 2));
  const draft = JSON.parse(split.storage.get('yt_receipt_draft'));
  for (const meta of draft.aiScan.perDocument) { delete meta.cropReasons; delete meta.photoQuality; }
  split.storage.set('yt_receipt_draft', JSON.stringify(draft));
  assert.deepEqual(positions(reopened(split)), TWO_PAGES);
});

test('4. a photo after a split one is the next page: "עמוד 2 מתוך 2", on the card and on the photo screen', async () => {
  // Photo 1 is long and split in two (images 1–2); photo 2 is whole (image 3). Rows: 1–2 top part, 3–4 bottom part, 5–6 photo 2.
  const c = await scanned([...splitPhoto('split-first', 2), wholePhoto(2)], slip([1, 1, 2, 2, 3, 3], 3));
  assert.deepEqual(positions(c), [
    'עמוד 1 מתוך 2 · שורת מוצר 1 מתוך 4' + ORDER, 'עמוד 1 מתוך 2 · שורת מוצר 2 מתוך 4' + ORDER, 'עמוד 1 מתוך 2 · שורת מוצר 3 מתוך 4' + ORDER + ' — לפני האחרונה',
    'עמוד 1 מתוך 2 · שורת מוצר 4 מתוך 4' + ORDER, 'עמוד 2 מתוך 2 · שורת מוצר 1 מתוך 2' + ORDER, 'עמוד 2 מתוך 2 · שורת מוצר 2 מתוך 2' + ORDER]);
  assert.match(cardOf(c, 2), /עמוד 1 מתוך 2 · שורת מוצר 3 מתוך 4 לפי סדר הפענוח/);
  assert.match(strip(c.run('yotvataPhotoGateHtml()')), /חלק 1 מתוך 2 ✓ × חלק 2 מתוך 2 ✓ × עמוד 2 ✓/);
  assert.equal(c.run('aiPaperPageCount(0)'), 2);
  assert.deepEqual(json(c, '[0, 1, 2].map(i => aiPageLabel(aiScanDocuments[0].pages[i], i, 0))'), ['חלק 1 מתוך 2', 'חלק 2 מתוך 2', 'עמוד 2']);
  // Two split photos one after the other are two pages
  const twice = await scanned([...splitPhoto('split-a', 2), ...splitPhoto('split-b', 2)], slip([1, 1, 2, 3, 4, 4], 4));
  assert.deepEqual(json(twice, '[0, 1, 2, 3, 4, 5].map(i => aiSourceRow(0, i).position.split(" · ")[0])'),
    ['עמוד 1 מתוך 2', 'עמוד 1 מתוך 2', 'עמוד 1 מתוך 2', 'עמוד 2 מתוך 2', 'עמוד 2 מתוך 2', 'עמוד 2 מתוך 2']);
  assert.deepEqual(positions(reopened(twice)).map(p => p.split(' · ')[0]), ['עמוד 1 מתוך 2', 'עמוד 1 מתוך 2', 'עמוד 1 מתוך 2', 'עמוד 2 מתוך 2', 'עמוד 2 מתוך 2', 'עמוד 2 מתוך 2']);
});

test('5. the paper-gap place names the part of the photo, where the gap was measured', async () => {
  const c = await scanned(splitPhoto('split-gap', 2), slip(FIELD_PAGES, 2));
  assert.deepEqual(json(c, '[1, 2].map(p => aiPaperPlaceText(0, p))'), [
    { text: 'עמוד 1, בחלק העליון של הצילום', split: true }, { text: 'עמוד 1, בחלק התחתון של הצילום', split: true }]);
  const three = await scanned(splitPhoto('split-three', 3), slip([1, 1, 2, 2, 3, 3], 3));
  assert.equal(three.run('aiPaperPlaceText(0, 2).text'), 'עמוד 1, בחלק 2 מתוך 3 של הצילום');
  const two = await scanned([wholePhoto(1), wholePhoto(2)], slip(FIELD_PAGES, 2));
  assert.deepEqual(json(two, 'aiPaperPlaceText(0, 2)'), { text: 'עמוד 2', split: false });
  // The banner, as the worker reads it
  const entry = { index: 0, label: '407300217891', gap: { page: 2, gapCents: 1000, subtotal: 39994, rowCents: 38994, unitsGap: 0, rowUnits: 64, units: 64, lines: 6, linesPrinted: true, rows: [] } };
  assert.match(strip(c.run('yotvataPaperGapBannerHtml(' + JSON.stringify([entry]) + ')')), /כנראה מספר באחת השורות נקרא לא נכון\. ההפרש בעמוד 1, בחלק התחתון של הצילום\./);
  assert.match(strip(two.run('yotvataPaperGapBannerHtml(' + JSON.stringify([entry]) + ')')), /כנראה מספר באחת השורות נקרא לא נכון\. ההפרש בעמוד 2\./);
});

test('6. the general photo screen counts paper pages and labels the parts of a photo', () => {
  const screen = pages => {
    const c = runtime('yotvata', { data: { products: [], promos: [], items: [], paper: PAPER_DATA } });
    c.run('aiScanDocuments = [{ noteIndex: 0, amount: 120, units: 10, lines: null, pages: ' + JSON.stringify(pages) + ' }]; aiScanEvaluation = null; aiScanResponse = null;');
    return (strip(c.run('aiInvoiceCaptureHtml(null)')).match(/תעודה 1 סכום צפוי: ₪120\.00 · 10 יחידות (.*?) הוסף עמוד נוסף/) || [])[1];
  };
  assert.equal(screen(splitPhoto('split-screen', 2)), 'עמוד אחד ✓ הכיוון אושר · חלק 1 מתוך 2 · נחתך ✓ הכיוון אושר · חלק 2 מתוך 2 · נחתך');
  assert.equal(screen([...splitPhoto('split-screen', 2), wholePhoto(2)]), '2 עמודים ✓ הכיוון אושר · חלק 1 מתוך 2 · נחתך ✓ הכיוון אושר · חלק 2 מתוך 2 · נחתך ✓ הכיוון אושר · עמוד 2');
  assert.equal(screen([wholePhoto(1), wholePhoto(2)]), '2 עמודים ✓ הכיוון אושר · עמוד 1 ✓ הכיוון אושר · עמוד 2');
  assert.equal(screen([wholePhoto(1)]), 'עמוד אחד ✓ הכיוון אושר · עמוד 1');
});
