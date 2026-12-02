// Verrou par mot de passe d'Aménagement de Van tant qu'il n'est pas en vente (demande de Quentin du 02/12/2026) :
// la démo /demo/angelique-van, l'application /templates/amenagement-van/* (dont donnees.js, qui contient la méthode
// d'Angélique Benoit) et les captures qui la montrent /assets/templates-amenagement-van-*. La page produit
// /catalogue/amenagement-van/ est publique (captures neutres dans /assets/apercu/).
// Déclaré dans netlify.toml ([[edge_functions]]). Vrai verrou côté serveur : sans cookie valide, aucun octet du contenu
// n'est servi, seulement la page de saisie.
//
// - Mot de passe : jamais en clair dans le dépôt. Variable Netlify VERROU_VAN_MOT_DE_PASSE si elle existe, sinon
//   empreinte SHA-256 salée ci-dessous.
// - Code administrateur de Quentin (ADM-…) accepté dans le même champ : recalculé avec TEMPLATES_SECRET comme dans
//   netlify/lib/templates-acces.mjs (codeAdmin).
// - Cookie HttpOnly, Secure, SameSite=Lax, 30 jours, signé HMAC-SHA256 avec TEMPLATES_SECRET, un par chemin protégé.
// - Réponses protégées en « Cache-Control: private, no-store » ; comparaisons à temps constant.
// Sans TEMPLATES_SECRET lisible ici, le verrou reste fermé (page « indisponible »), il ne s'ouvre jamais par défaut.

const SEL = 'd186c639303c0d01b82ab484085eef9c';
const EMPREINTE = '6be2be3fcccb0aa49f18eb44b8986e81ec7f6ab566d3c6793a7f68e47aceb4cf';
const COOKIE = 'qme_verrou_van';
const DUREE = 30 * 24 * 3600; // secondes
const CHEMINS = ['/demo/angelique-van', '/templates/amenagement-van', '/assets'];
const DESTINATION = '/demo/angelique-van';
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

const enc = new TextEncoder();
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
async function sha256(texte) { return hex(await crypto.subtle.digest('SHA-256', enc.encode(texte))); }
async function hmac(secret, texte) {
  const cle = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', cle, enc.encode(texte)));
}
function egal(a, b) {
  const x = enc.encode(String(a)), y = enc.encode(String(b));
  let d = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) d |= (x[i % (x.length || 1)] || 0) ^ (y[i % (y.length || 1)] || 0);
  return d === 0;
}
function base32(octets) {
  let bits = 0, valeur = 0, sortie = '';
  for (const o of octets) {
    valeur = (valeur << 8) | o; bits += 8;
    while (bits >= 5) { sortie += ALPHABET[(valeur >>> (bits - 5)) & 31]; bits -= 5; }
  }
  if (bits > 0) sortie += ALPHABET[(valeur << (5 - bits)) & 31];
  return sortie;
}
const normaliser = (s) => String(s || '').toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
async function estCodeAdmin(secret, saisie) {
  const s = base32((await hmac(secret, 'admin:interets')).subarray(0, 10));
  return egal(normaliser(saisie), normaliser(`ADM${s.slice(0, 16)}`));
}
async function motDePasseValide(saisie) {
  const clair = globalThis.Netlify?.env.get('VERROU_VAN_MOT_DE_PASSE');
  if (clair) return egal(saisie, clair);
  return egal(await sha256(`qme-verrou-van:${SEL}:${saisie}`), EMPREINTE);
}
const signature = async (secret, exp) => base32(await hmac(secret, `verrou-van:${exp}`));
async function cookieValide(secret, request) {
  const brut = (request.headers.get('cookie') || '').split(/;\s*/).find((c) => c.startsWith(`${COOKIE}=`));
  if (!brut) return false;
  const [exp, sig] = brut.slice(COOKIE.length + 1).split('.');
  if (!/^\d{10}$/.test(exp || '') || Number(exp) < Date.now() / 1000) return false;
  return egal(sig || '', await signature(secret, exp));
}
// Destination après saisie : un chemin protégé de ce site, sinon la démo.
function destination(v) {
  const s = String(v || '');
  if (!s.startsWith('/') || s.startsWith('//') || s.includes('\\')) return DESTINATION;
  return CHEMINS.slice(0, 2).some((c) => s === c || s.startsWith(`${c}/`) || s.startsWith(`${c}?`)) ? s : DESTINATION;
}
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function page(statut, { suivant = DESTINATION, erreur = '', indisponible = false } = {}) {
  const corps = indisponible
    ? '<p>Cette page est momentanément indisponible. Réessayez un peu plus tard.</p>'
    : `<form method="post" action="${esc(suivant)}" novalidate>
        <input type="hidden" name="verrou" value="1"><input type="hidden" name="suivant" value="${esc(suivant)}">
        <label>Mot de passe<input type="password" name="mot_de_passe" autocomplete="current-password" required autofocus></label>
        ${erreur ? `<p class="erreur" role="alert">${esc(erreur)}</p>` : ''}
        <button type="submit">Accéder à la démo</button>
      </form>`;
  const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Aménagement de Van · accès réservé · QME</title><meta name="robots" content="noindex, nofollow"><meta name="theme-color" content="#FBF7F1">
<link rel="stylesheet" href="/assets/fonts/outfit.css?v=20261113"><link rel="icon" type="image/svg+xml" href="/assets/qme-symbole.svg?v=20261026">
<style>*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;background:#FBF7F1;color:#24221F;font:400 16px/1.5 Outfit,system-ui,sans-serif;padding:16px}
main{width:100%;max-width:440px;background:#fff;border:1px solid #E4DCCE;border-radius:4px;padding:28px 24px;position:relative;overflow:hidden}
main::after{content:"";position:absolute;right:-28px;top:-28px;width:72px;height:72px;border-radius:50%;background:#DCA94A;opacity:.5}
.marque{display:flex;align-items:center;gap:10px;font-weight:800;font-size:22px;letter-spacing:-.02em}.q{color:#24221F}.m{color:#3F6A94}.e{color:#DCA94A}
.surtitre{margin:24px 0 4px;font-size:12px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:#514C44}
h1{margin:0 0 10px;font-size:30px;line-height:1.05;letter-spacing:-.025em}p{margin:0 0 16px;color:#514C44}
form{display:grid;gap:14px}label{display:grid;gap:6px;font-weight:600;font-size:14px}
input[type=password]{font:inherit;font-size:17px;min-height:48px;padding:0 12px;border:1px solid #E4DCCE;border-radius:4px;background:#FBF7F1}
input:focus-visible,button:focus-visible{outline:3px solid #3F6A94;outline-offset:2px}
button{font:inherit;font-weight:700;min-height:48px;border:0;border-radius:4px;background:#24221F;color:#FBF7F1;cursor:pointer}button:hover{background:#B85E48}
.erreur{margin:0;color:#B85E48;font-weight:600;font-size:14px}.pied{margin:18px 0 0;font-size:13px}.pied a{color:#24221F}</style></head>
<body><main><div class="marque"><svg viewBox="0 0 80 80" width="30" height="30" aria-hidden="true"><path d="M40,0 A40,40 0 0 1 80,40 V80 H40 A40,40 0 0 1 0,40 A40,40 0 0 1 40,0 Z" fill="#24221F"/><rect x="40" y="40" width="40" height="40" fill="#D9302A"/><circle cx="40" cy="40" r="15" fill="#F0EDE6"/></svg><span><span class="q">Q</span><span class="m">M</span><span class="e">E</span></span></div>
<p class="surtitre">Bientôt en vente</p><h1>Aménagement de Van</h1>
<p>Cette démo est réservée pour le moment. Saisissez le mot de passe qui vous a été communiqué.</p>
${corps}
<p class="pied"><a href="/templates/">Voir les templates en vente</a></p></main></body></html>`;
  return new Response(html, { status: statut, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'private, no-store', 'x-robots-tag': 'noindex, nofollow' } });
}

export default async (request, context) => {
  const url = new URL(request.url);
  const secret = globalThis.Netlify?.env.get('TEMPLATES_SECRET');
  if (!secret || secret.length < 32) return page(503, { indisponible: true });

  if (await cookieValide(secret, request)) {
    const res = await context.next();
    const h = new Headers(res.headers);
    h.set('cache-control', 'private, no-store');
    return new Response(res.body, { status: res.status, statusText: res.statusText, headers: h });
  }

  const ici = url.pathname + url.search;
  if (request.method === 'POST') {
    let f = null;
    try { f = await request.formData(); } catch { /* corps illisible */ }
    if (f && f.get('verrou') === '1') {
      const saisie = String(f.get('mot_de_passe') || '').trim().slice(0, 200);
      const suivant = destination(f.get('suivant') || ici);
      const ok = saisie && (await motDePasseValide(saisie) || (/^ADM/i.test(normaliser(saisie)) && await estCodeAdmin(secret, saisie)));
      if (!ok) {
        await new Promise((r) => setTimeout(r, 700)); // freine les essais en série
        return page(401, { suivant, erreur: 'Mot de passe incorrect.' });
      }
      const exp = String(Math.floor(Date.now() / 1000) + DUREE);
      const valeur = `${exp}.${await signature(secret, exp)}`;
      const h = new Headers({ location: suivant, 'cache-control': 'private, no-store' });
      for (const p of CHEMINS) h.append('set-cookie', `${COOKIE}=${valeur}; Path=${p}; Max-Age=${DUREE}; HttpOnly; Secure; SameSite=Lax`);
      return new Response(null, { status: 303, headers: h });
    }
  }
  // Les fichiers (scripts, images, données) ne renvoient jamais leur contenu : page de saisie, statut 401.
  return page(401, { suivant: destination(ici) });
};
