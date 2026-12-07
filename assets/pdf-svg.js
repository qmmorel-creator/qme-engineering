// QME · export PDF de pages SVG, entièrement dans le navigateur (repris du moteur d'export de l'Organigramme,
// templates/organigramme/app.js, 01/12/2026). Chaque page SVG (police Outfit intégrée) est rendue sur un canevas
// à 300 dpi (220 en A3), puis assemblée en PDF (images RVB compressées sans perte) : rien n'est envoyé à un serveur.
// Usage : await QME_PDF.creer([svg, …], { format: 'A4' | 'A3', portrait: false, pied: 'texte du pied de page' }) → Blob.
(() => {
  'use strict';
  let policeSvg = null;
  async function stylePolice() {
    if (policeSvg !== null) return policeSvg;
    try {
      const buf = new Uint8Array(await (await fetch('/assets/fonts/outfit-latin.woff2')).arrayBuffer());
      let bin = ''; for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
      policeSvg = `@font-face{font-family:'Outfit';font-weight:400 800;src:url(data:font/woff2;base64,${btoa(bin)}) format('woff2')}`;
    } catch { policeSvg = ''; }
    return policeSvg;
  }
  const deflate = async (u8) => new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());

  // Dessine un SVG dans une page de W × H px (zone utile sous `haut`, au-dessus de `bas`), pied de page compris.
  function rasteriser(svg, W, H, marge, haut, bas, pied, dpi) {
    const vb = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(svg);
    const iw = Number(vb[1]), ih = Number(vb[2]);
    const zw = W - 2 * marge, zh = H - haut - bas, k = Math.min(zw / iw, zh / ih);
    const source = svg.replace(/ width="[\d.]+" height="[\d.]+"/, ` width="${Math.round(iw * k)}" height="${Math.round(ih * k)}"`);
    return new Promise((ok, ko) => {
      const img = new Image();
      const url = URL.createObjectURL(new Blob([source], { type: 'image/svg+xml;charset=utf-8' }));
      img.onload = async () => {
        const c = document.createElement('canvas'); c.width = W; c.height = H;
        const x = c.getContext('2d');
        x.fillStyle = '#fff'; x.fillRect(0, 0, W, H);
        x.drawImage(img, marge + (zw - iw * k) / 2, haut, iw * k, ih * k);
        const taille = Math.round((dpi * 8) / 72);
        try { await document.fonts.load(`400 ${taille}px Outfit`); } catch { /* police système */ }
        x.fillStyle = '#6E685F'; x.font = `400 ${taille}px Outfit, Arial, sans-serif`;
        x.fillText(pied, marge, H - bas * 0.38);
        x.strokeStyle = '#E4DCCE'; x.lineWidth = Math.max(1, dpi / 150); x.beginPath(); x.moveTo(marge, H - bas * 0.78); x.lineTo(W - marge, H - bas * 0.78); x.stroke();
        URL.revokeObjectURL(url); ok(c);
      };
      img.onerror = () => { URL.revokeObjectURL(url); ko(new Error('svg')); };
      img.src = url;
    });
  }

  async function construirePdf(toiles, [wmm, hmm]) {
    const enc = new TextEncoder();
    const parts = [], offsets = [];
    let taille = 0;
    const ecrire = (v) => { const b = typeof v === 'string' ? enc.encode(v) : v; parts.push(b); taille += b.length; };
    const objet = (num, corps) => { offsets[num] = taille; ecrire(`${num} 0 obj\n`); corps(); ecrire('\nendobj\n'); };
    const wpt = ((wmm * 72) / 25.4).toFixed(2), hpt = ((hmm * 72) / 25.4).toFixed(2), n = toiles.length;
    ecrire('%PDF-1.4\n'); ecrire(new Uint8Array([37, 226, 227, 207, 211, 10]));
    objet(1, () => ecrire('<< /Type /Catalog /Pages 2 0 R >>'));
    objet(2, () => ecrire(`<< /Type /Pages /Count ${n} /Kids [${toiles.map((_, i) => `${3 + 3 * i} 0 R`).join(' ')}] >>`));
    for (let i = 0; i < n; i++) {
      const c = toiles[i], d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      const rvb = new Uint8Array(c.width * c.height * 3);
      for (let j = 0, k = 0; j < d.length; j += 4) { rvb[k++] = d[j]; rvb[k++] = d[j + 1]; rvb[k++] = d[j + 2]; }
      const z = await deflate(rvb);
      const flux = `q ${wpt} 0 0 ${hpt} 0 0 cm /Im${i} Do Q`;
      objet(3 + 3 * i, () => ecrire(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${wpt} ${hpt}] /Resources << /XObject << /Im${i} ${5 + 3 * i} 0 R >> >> /Contents ${4 + 3 * i} 0 R >>`));
      objet(4 + 3 * i, () => ecrire(`<< /Length ${flux.length} >>\nstream\n${flux}\nendstream`));
      objet(5 + 3 * i, () => { ecrire(`<< /Type /XObject /Subtype /Image /Width ${c.width} /Height ${c.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode /Length ${z.length} >>\nstream\n`); ecrire(z); ecrire('\nendstream'); });
      c.width = c.height = 1;
    }
    const total = 3 + 3 * n, debutXref = taille;
    let t = `xref\n0 ${total}\n0000000000 65535 f \n`;
    for (let k = 1; k < total; k++) t += `${String(offsets[k]).padStart(10, '0')} 00000 n \n`;
    ecrire(`${t}trailer\n<< /Size ${total} /Root 1 0 R >>\nstartxref\n${debutXref}\n%%EOF\n`);
    return new Blob(parts, { type: 'application/pdf' });
  }

  async function creer(pages, { format = 'A4', portrait = false, pied = '' } = {}) {
    if (typeof CompressionStream !== 'function') throw new Error('compression');
    const paysage = format === 'A3' ? [420, 297] : [297, 210];
    const page = portrait ? [paysage[1], paysage[0]] : paysage;
    const dpi = format === 'A3' ? 220 : 300;
    const px = (mm) => Math.round((mm / 25.4) * dpi);
    const police = await stylePolice();
    const toiles = [];
    for (let i = 0; i < pages.length; i++) {
      const svg = pages[i].replace(/^<svg([^>]*)>/, `<svg$1><style>${police}</style>`);
      toiles.push(await rasteriser(svg, px(page[0]), px(page[1]), px(10), px(10), px(14), `${pied}${pages.length > 1 ? ` · page ${i + 1} / ${pages.length}` : ''}`, dpi));
    }
    return construirePdf(toiles, page);
  }
  // Surface utile d'une page en millimètres (marges et pied déduits), pour choisir une mise en page.
  const surface = (format = 'A4', portrait = false) => { const p = format === 'A3' ? [420, 297] : [297, 210]; const q = portrait ? [p[1], p[0]] : p; return [q[0] - 20, q[1] - 26]; };
  window.QME_PDF = { creer, surface };
})();
