'use strict';
const fs = require('node:fs');
const { PDFDocument, StandardFonts, rgb } = require('pdf-lib');

// Keep page selection and pairing tests independent of the author's manuscript.
// MONTAGE optionally runs the same checks against the real 125-page source.
module.exports = async function bookFixture() {
  if (process.env.MONTAGE) return new Uint8Array(fs.readFileSync(process.env.MONTAGE));
  const book = await PDFDocument.create();
  const font = await book.embedFont(StandardFonts.Helvetica);
  for (let n = 1; n <= 125; n++) {
    const page = book.addPage([568, 804]);
    page.drawText('Composition ' + n, { x: 48, y: 663, size: 36, font });
    page.drawText('Study of the relationship between text, form and space.', { x: 48, y: 580, size: 13, font });
    page.drawRectangle({ x: 48 + n, y: 298, width: 170, height: 190, color: rgb(.84, .12, .065) });
    page.drawText(String(n), { x: 48, y: 38, size: 12, font });
  }
  return book.save();
};
