/* kontakt drží server, ať je všude stejný */
const m = document.getElementById('kontakt');
fetch('https://slioaqgsqyizdobjridz.supabase.co/functions/v1/platby').then((r) => r.json()).then((x) => { const c = String(x.provozovatel || '').split(', ').slice(4).join(', '); if (c) m.textContent = c; }).catch(() => {});
