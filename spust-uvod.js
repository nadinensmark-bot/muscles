/* Úvodní animace Šklebárny: jednou na zařízení, jen když se appka otevírá od začátku. */
import { uvod } from './uvod.js';
const ZNAK = [{ w: 2, h: 2, r: '50%', x: -2.1, y: -1.8, rot: 0, od: [-13, -4, -200] }, { w: 2.6, h: .95, r: '.5em', x: 2.1, y: -1.8, rot: -8, od: [13, -6, 220] }, { w: 6.6, h: 3.3, r: '.5em .5em 3.3em 3.3em', x: 0, y: 1.6, rot: 0, od: [0, 13, 160] }];
const tvar = (i) => `background-image:url(obr/n-joga.webp);background-size:400% 400%;background-position:${(i % 4) / 3 * 100}% ${Math.floor(i / 4) / 3 * 100}%`;
export const spust = () => uvod({ znak: ZNAK, veta: 'Dneska chci', slova: ['povolit čelist', 'probudit oči', 'uvolnit krk', 'udělat ksicht'], karty: [2, 12, 5, 14, 0, 10, 6, 4, 13, 3, 11, 1].map(tvar), velke: '157 lekcí ve 3D', snimky: { src: 'obr/n-joga.webp', sl: 4, r: 4, poradi: [3, 12, 10, 4, 2, 14, 5], fps: 2.6, pomer: '1/1' }, druha: 'Hlava ti to předvede, ty se jen šklebíš.', jmeno: 'Šklebárna', pod: 'Udělej ksicht. Tentokrát schválně.', cta: 'Jdu na to' });
let videl = true; try { videl = !!localStorage.getItem('sklebarna-uvod'); if (!videl) localStorage.setItem('sklebarna-uvod', '1'); } catch { /* bez paměti úvod nepouštíme pořád dokola */ }
if (window.__uvod || (!videl && (!location.hash || location.hash === '#/oblicej'))) spust();
