# Šklebárna

3D trenažér face jógy, masáží, gua sha a tejpování v prohlížeči. 157 lekcí, 9 zdarma, zbytek na předplatné.

- **Plány:** Základ, Plus (obsahuje i Základ) a nástavba Svaly pro masáže za jednorázovou platbu. Co kam patří, určuje `PLANY` v `metody.js` a sloupec `lekce.plan` v databázi.
- **Zámek je v databázi, ne v prohlížeči.** Placené lekce leží jen v Supabase a pravidla (RLS) je vydají jen tomu, kdo má platný plán. V tomhle repozitáři smí být jen obsah zdarma (`katalog.js`) a texty o účincích a kontraindikacích (`metody.js`). Soubor `obsah.js` sem nikdy nedávat.
- **Platby:** `supabase/functions/platby`. Přístup se odemyká podle toho, co řekne Stripe, nikdy podle prohlížeče. Ceny jsou jen tam.
- **Stránka je statická.** Hostuje se na Cloudflare Pages, GitHub Pages se pro placené služby používat nesmí.

## Spuštění prodeje

Tajemství se zadávají v Supabase: Edge Functions, Secrets. Do repozitáře ani do chatu nepatří. Dokud chybí jediné povinné, nic se neprodává.

| Název | Co to je |
| --- | --- |
| `STRIPE_SECRET_KEY` | tajný klíč ze Stripe, nejdřív testovací (`sk_test_`) |
| `STRIPE_WEBHOOK_SECRET` | podpisový klíč webhooku (`whsec_`) |
| `RESEND_API_KEY` | klíč k odesílání e-mailů |
| `MAIL_OD` | odesílatel, třeba `Šklebárna <ahoj@domena.cz>` |
| `MAIL_KOMU` | kontakt pro zákazníky, ukazuje se veřejně a chodí sem odstoupení |
| `WEB` | adresa webu, třeba `https://domena.cz` |
| `TELEFON` | nepovinné, ukazuje se veřejně u provozovatele |

Webhook ve Stripe míří na `https://slioaqgsqyizdobjridz.supabase.co/functions/v1/platby` a posílá: `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.paid`, `invoice.payment_failed`, `charge.refunded`, `charge.dispute.created`. Produkty a ceny si server ve Stripe založí sám.

Všechny tři funkce (`platby`, `registrace`, `smazat-ucet`) se nasazují s `verify_jwt = false`, přihlášení ověřují samy.

## Soubory

- `scena.js` kreslí hlavu a ruce, `postava.js` celé tělo, `pasy.js` tejpy a svaly na povrchu modelu.
- `vlasy3d.js` a `vlasy.js` jsou vlasy, stejné pro hlavu i tělo.
- `prehravac.js` řídí lekce, `trenink.js` zkoušení svalů, `data.js` účet a ukládání.
- `pohyby.js` má pohyb ke každému svalu, `mapa.js` hledání svalu klepnutím, `rutina.js` skládá rutinu podle místa a času.
- `zrcadlo.js` pouští přední kameru a porovnává fotky, `sklad.js` je ukládá jen v zařízení. Nic z toho neodchází na server.
- `nakup.js` objednávka, předplatné a odstoupení, `programy.js` programy na víc týdnů, `uvod.js` úvodní animace, `podminky.html` obchodní podmínky a osobní údaje.
- `sw.js` uloží aplikaci do zařízení, aby fungovala bez internetu. Po každé změně souborů pustit `python3 nastroje/sw.py`, jinak lidem zůstane stará verze.
- `_headers` jsou bezpečnostní hlavičky pro Cloudflare. Při změně `importmap` v `index.html` se musí přepočítat otisk.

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
