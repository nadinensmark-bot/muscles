# Face jóga a tejpování

3D trenažér v prohlížeči se sekcemi Obličej a Tejpování. Svaly pro masáže jsou samostatná nástavba: v liště se ukážou až po odemčení, členství je neobsahuje (tabulka `nastavby` v Supabase).

- Stránka je statická, běží na GitHub Pages.
- Účty, členství, pokrok a obsah pro členy jsou v Supabase. V tomhle repozitáři je jen obsah zdarma (`katalog.js`) a texty o účincích a kontraindikacích (`metody.js`).
- `scena.js` kreslí hlavu a ruce, `postava.js` celé tělo, `pasy.js` tejpy a svaly na povrchu modelu.
- `vlasy3d.js` a `vlasy.js` jsou vlasy, stejné pro hlavu i tělo.
- `prehravac.js` řídí lekce, `trenink.js` zkoušení svalů, `data.js` účet a ukládání.
- `pohyby.js` má pohyb ke každému svalu, `mapa.js` hledání svalu klepnutím, `rutina.js` skládá rutinu podle místa a času.
- `zrcadlo.js` pouští přední kameru a porovnává fotky, `sklad.js` je ukládá jen v zařízení. Nic z toho neodchází na server.
- `sw.js` uloží aplikaci do zařízení, aby fungovala bez internetu. Po každé změně souborů se musí změnit jeho verze, jinak lidem zůstane stará aplikace.

Spuštění na počítači: `python3 -m http.server` ve složce repozitáře a otevřít http://localhost:8000.

## Vzhled postavy

Pleť, vlasy a oblečení jsou z obrázků vymyšlené osoby, které vytvořila umělá inteligence (Canva).

## Licence cizích částí

- 3D hlava: ICT-FaceKit, USC Institute for Creative Technologies, licence MIT
- Tělo a ruce: MakeHuman / MPFB, CC0
- three.js, licence MIT
- supabase-js, licence MIT
- Písma Bricolage Grotesque a Figtree, SIL Open Font License

Plná znění licencí jsou v souboru `LICENCE-cizi.txt`.
