/* Zrcadlo s přední kamerou vedle modelu a fotky před a po. Obraz ani fotky telefon neopustí. */
import * as S from './sklad.js';
const $ = (i) => document.getElementById(i);
let proud = null;
export const bezi = () => !!proud;
export async function zapni() {
  if (!navigator.mediaDevices?.getUserMedia) return 'Tenhle prohlížeč mi kameru nepůjčí.';
  try { proud = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 960 }, height: { ideal: 1280 } }, audio: false }); }
  catch (e) { proud = null; return e?.name === 'NotFoundError' ? 'Žádnou kameru tu nevidím.' : window !== top ? 'V náhledu kamera nejde. Bude fungovat, až aplikace poběží na vlastní adrese.' : 'Kameru mi prohlížeč nepustil. Povol ji v nastavení stránky a zkus to znovu.'; }
  const v = $('kamera'); v.srcObject = proud; v.play().catch(() => {}); return '';
}
export function vypni() { proud?.getTracks().forEach((t) => t.stop()); proud = null; $('kamera').srcObject = null; }

/* fotku zmenší a uloží jen v telefonu */
export async function pridej(soubor, kdo) {
  const b = await createImageBitmap(soubor, { imageOrientation: 'from-image' }), k = Math.min(1, 1200 / Math.max(b.width, b.height)), c = document.createElement('canvas'); c.width = Math.round(b.width * k); c.height = Math.round(b.height * k); c.getContext('2d').drawImage(b, 0, 0, c.width, c.height); b.close?.();
  await S.ulozFotku({ id: Date.now(), kdo, den: new Date().toISOString(), obr: c.toDataURL('image/jpeg', .86) });
}
const datum = (d) => new Date(d).toLocaleDateString('cs-CZ', { day: 'numeric', month: 'numeric', year: 'numeric' });
export async function galerie(el, kdo) {
  let F; try { F = (await S.fotky()).filter((f) => f.kdo === kdo).sort((a, b) => a.id - b.id); } catch { el.innerHTML = '<p>Tenhle prohlížeč mi nedovolí fotky uložit. V soukromém okně to nejde.</p>'; return; }
  let a = 0, b = F.length - 1; const popis = '<p>Vyfoť se teď a pak za měsíc. Stejné místo, stejné světlo, obličej v klidu, jinak porovnáváš lampu.</p>';
  const kresli = () => {
    el.innerHTML = `${F.length ? '' : popis}${F.length > 1 ? `<div class="porov"><img src="${F[b].obr}" alt="Fotka z ${datum(F[b].den)}"><img class="pred" src="${F[a].obr}" alt="Fotka z ${datum(F[a].den)}"><b>${datum(F[a].den)}</b><b>${datum(F[b].den)}</b><i></i><input type="range" min="0" max="100" value="50" aria-label="Posun mezi starší a novější fotkou"></div>` : ''}
    ${F.length ? `<ul class="fotky">${F.map((f, i) => `<li><button data-f="${i}" aria-pressed="${F.length > 1 && (i === a || i === b)}"><img src="${f.obr}" alt=""><span>${datum(f.den)}</span></button><button class="kos" data-k="${i}" aria-label="Smazat fotku z ${datum(f.den)}">Smazat</button></li>`).join('')}</ul>` : ''}${F.length > 2 ? '<p class="pozn">Klepni na fotku a porovná se s tou nejnovější.</p>' : ''}
    <div class="dva"><label class="cta foto">Vyfotit se<input type="file" accept="image/*" capture="user"></label><label class="tich foto">Vybrat z galerie<input type="file" accept="image/*"></label></div><p class="chyba" role="alert"></p>`;
    const r = el.querySelector('.porov input'); if (r) { const p = el.querySelector('.porov'), f = () => p.style.setProperty('--x', r.value + '%'); r.oninput = f; f(); }
    el.querySelectorAll('[data-f]').forEach((x) => { x.onclick = () => { const i = +x.dataset.f; if (i === F.length - 1) return; a = i; b = F.length - 1; kresli(); }; });
    el.querySelectorAll('[data-k]').forEach((x) => { x.onclick = async () => { if (x.dataset.jo) { await S.smazFotku(F[+x.dataset.k].id); galerie(el, kdo); } else { x.dataset.jo = 1; x.textContent = 'Opravdu?'; setTimeout(() => { delete x.dataset.jo; x.textContent = 'Smazat'; }, 4000); } }; });
    el.querySelectorAll('input[type=file]').forEach((x) => { x.onchange = async () => { if (!x.files[0]) return; try { await pridej(x.files[0], kdo); galerie(el, kdo); } catch { el.querySelector('.chyba').textContent = 'Tuhle fotku se nepodařilo uložit. Zkus jinou.'; } }; });
  };
  kresli();
}
