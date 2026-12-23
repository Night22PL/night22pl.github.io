/* Gemeinsame Logik der AP1-Lernseiten. Jede Seite ruft AP1.start({...}) mit ihren Aufgaben auf.
   Aufgabentypen: frei (offene Frage mit Selbstbewertung), rechnen (Zufallszahlen), wahl, zuordnung, reihenfolge. */
const AP1 = (() => {
    const SEITEN = [
        ['plan', 'Prüfungsradar und Lernplan'],
        ['sicherheit', 'IT-Sicherheit und Datenschutz'],
        ['wirtschaft', 'Beschaffung und Wirtschaft'],
        ['netzwerk', 'Netzwerk'],
        ['arbeitsplatz', 'Arbeitsplatz, Software und Kommunikation'],
        ['ki', 'KI im Detail'],
        ['projekt', 'Projektmanagement'],
        ['hardware', 'Hardware und Energie'],
        ['programmierung', 'Programmieren und UML'],
        ['rechnen', 'IT-Rechnen'],
        ['datenbanken', 'Datenbanken und ERM'],
        ['simulation', 'Prüfungssimulation']
    ];
    /* Termin der schriftlichen AP1, Frühjahr 2027. Hier ändern, falls du später schreibst. */
    const TERMIN = '2027-02-24';

    const mem = {};
    const speicher = {
        get(k, d) { try { const v = localStorage.getItem('ap1:' + k); if (v !== null) return JSON.parse(v); } catch (e) { } return k in mem ? mem[k] : d; },
        set(k, v) { mem[k] = v; try { localStorage.setItem('ap1:' + k, JSON.stringify(v)); } catch (e) { } }
    };
    const $ = (s, r = document) => r.querySelector(s);
    const $$ = (s, r = document) => [...r.querySelectorAll(s)];
    function el(tag, attr = {}, ...kinder) {
        const e = document.createElement(tag);
        for (const [k, v] of Object.entries(attr)) {
            if (k === 'html') e.innerHTML = v;
            else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
            else if (v !== null && v !== undefined && v !== false) e.setAttribute(k, v === true ? '' : v);
        }
        e.append(...kinder.filter(x => x !== null && x !== undefined));
        return e;
    }
    /* Zahlen */
    const fmt = (n, d = 2) => n.toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d });
    const eur = n => fmt(n, 2) + ' EUR';
    const r2 = n => Math.round((n + Number.EPSILON * Math.sign(n)) * 100 + 1e-7) / 100;
    const auf = n => Math.ceil(n - 1e-9);
    function zahl(s) {
        s = String(s).trim().replace(/[\s€%]|EUR/g, '');
        if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
        else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
        return s === '' ? NaN : Number(s);
    }
    const Z = {
        int: (a, b, s = 1) => a + s * Math.floor(Math.random() * (Math.floor((b - a) / s) + 1)),
        aus: a => a[Math.floor(Math.random() * a.length)],
        misch(a) { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
    };

    /* Punktestand */
    let seite = '', aufgaben = {}, stand = {};
    function punkte(id, n) {
        const p = aufgaben[id].p;
        n = Math.max(0, Math.min(p, Math.round(n * 2) / 2));
        stand[id] = aufgaben[id].type === 'frei' ? n : Math.max(stand[id] || 0, n);
        speicher.set('stand:' + seite, stand);
        zeichne(id);
    }
    const kurz = n => String(n).replace('.', ',');
    function zeichne(id) {
        const r = $(`[data-ex="${id}"] > .punkte`);
        if (r) r.innerHTML = id in stand ? `${kurz(stand[id])}/${aufgaben[id].p}<small>Punkte</small>` : `<small>${aufgaben[id].p} Punkte</small>`;
        const ges = Object.values(aufgaben).reduce((s, a) => s + a.p, 0);
        const hat = Object.keys(aufgaben).reduce((s, k) => s + (stand[k] || 0), 0);
        speicher.set('summe:' + seite, [hat, ges]);
        const st = $('.stand'); if (st) st.textContent = `${kurz(hat)} / ${ges} P.`;
    }
    function rahmen(box, a, titel) {
        box.classList.add('auf');
        box.replaceChildren(el('div', { class: 'punkte' }));
        const k = el('div', { class: 'kasten' });
        k.append(el('div', { class: 'kopfz' }, el('b', { html: a.titel || titel }), a.kam ? el('span', {}, 'So ähnlich: ' + a.kam) : null));
        if (a.q && a.type !== 'rechnen') k.append(el('div', { html: a.q }));
        box.append(k);
        return k;
    }
    const knopf = (t, f, leer) => el('button', { class: 'kn' + (leer ? ' leer' : ''), type: 'button', onclick: f }, t);

    /* ---------- Aufgabentypen ---------- */
    const typ = {
        frei(box, id, a) {
            const k = rahmen(box, a, 'Offene Aufgabe');
            const ta = el('textarea', { 'aria-label': 'Deine Antwort', placeholder: 'Schreib deine Antwort in Stichpunkten, wie in der Prüfung.' });
            ta.value = speicher.get('text:' + seite + id, '');
            ta.addEventListener('input', () => speicher.set('text:' + seite + id, ta.value));
            const l = el('div', { class: 'loes', hidden: true });
            l.append(el('h4', {}, 'Lösung: Hak ab, was du sinngemäß hattest'));
            const ul = el('ul', { class: 'krit' });
            const boxen = a.k.map(([t, p]) => {
                const c = el('input', { type: 'checkbox', onchange: () => punkte(id, boxen.reduce((s, [b, q]) => s + (b.checked ? q : 0), 0)) });
                ul.append(el('li', {}, el('label', {}, c, el('span', { html: t }), el('em', {}, '+' + kurz(p)))));
                return [c, p];
            });
            l.append(ul);
            const sum = a.k.reduce((s, x) => s + x[1], 0);
            if (sum > a.p) l.append(el('p', { class: 'kam' }, `Mehr als ${a.p} Punkte gibt es nicht. Du brauchst also nicht alles davon.`));
            if (a.l) l.append(el('div', { html: a.l }));
            const b = knopf('Lösung zeigen', () => { l.hidden = !l.hidden; b.textContent = l.hidden ? 'Lösung zeigen' : 'Lösung verbergen'; });
            k.append(ta, el('div', { class: 'knoepfe' }, b), l);
        },
        rechnen(box, id, a) {
            const k = rahmen(box, a, 'Rechenaufgabe');
            const in_ = el('div'); k.append(in_);
            const neu = () => {
                const g = a.gen(Z);
                const f = felder(g.f);
                const weg = el('div', { class: 'loes', hidden: true }, el('h4', {}, 'Rechenweg'), el('ol', { class: 'weg', html: g.w.map(x => `<li>${x}</li>`).join('') }));
                in_.replaceChildren(el('div', { html: g.q }), f.el, el('div', { class: 'knoepfe' },
                    knopf('Prüfen', () => punkte(id, a.p * f.pruefe() / g.f.length)),
                    knopf('Rechenweg zeigen', () => { weg.hidden = !weg.hidden; }, true),
                    knopf('Neue Zahlen', neu, true)), weg);
            };
            neu();
        },
        wahl(box, id, a) {
            const k = rahmen(box, a, 'Kurz geprüft');
            let ok = 0, n = 0;
            a.f.forEach(f => {
                const d = el('div', { class: 'fr' }, el('p', { html: f.q }));
                const ops = f.fest ? f.o.map((_, i) => i) : Z.misch(f.o.map((_, i) => i));
                const bs = ops.map(i => el('button', {
                    class: 'op', type: 'button', html: f.o[i], onclick: e => {
                        bs.forEach((b, j) => { b.disabled = true; if (ops[j] === f.a) b.classList.add('richtig'); });
                        if (i === f.a) ok++; else e.currentTarget.classList.add('falsch');
                        d.append(el('div', { class: 'warum', html: f.e }));
                        if (++n === a.f.length) { punkte(id, a.p * ok / n); k.append(el('div', { class: 'knoepfe' }, el('span', {}, `${ok} von ${n} richtig.`), knopf('Nochmal', () => typ.wahl(box, id, a) || zeichne(id), true))); }
                    }
                }));
                d.append(...bs); k.append(d);
            });
        },
        zuordnung(box, id, a) {
            const k = rahmen(box, a, 'Zuordnen');
            const z = a.fest ? a.z : Z.misch(a.z);
            const reihen = z.map(([t, r, w]) => {
                const s = el('select', { 'aria-label': 'Zuordnung' }, el('option', { value: '' }, 'wählen'), ...a.o.map(o => el('option', { value: o }, o)));
                const d = el('div', { class: 'zu' }, el('div', { html: t }), s);
                k.append(d); return { d, s, r, w };
            });
            k.append(el('div', { class: 'knoepfe' }, knopf('Prüfen', () => {
                let ok = 0;
                reihen.forEach(x => {
                    const r = x.s.value === x.r; if (r) ok++;
                    x.s.className = r ? 'richtig' : 'falsch';
                    $('.warum', x.d)?.remove();
                    if (!r || x.w) x.d.append(el('div', { class: 'warum', html: (r ? '' : `<b>${x.r}.</b> `) + (x.w || '') }));
                });
                punkte(id, a.p * ok / reihen.length);
            }), knopf('Zurücksetzen', () => { typ.zuordnung(box, id, a); zeichne(id); }, true)));
        },
        reihenfolge(box, id, a) {
            const k = rahmen(box, a, 'Reihenfolge');
            const wahl = [];
            const ul = el('ol', { class: 'reihe' });
            const m = Z.misch(a.s.map((t, i) => [t, i]));
            const bs = m.map(([t, i]) => {
                const nr = el('i');
                const b = el('button', {
                    class: 'op', type: 'button', onclick: () => {
                        const j = wahl.indexOf(i); if (j >= 0) wahl.splice(j, 1); else wahl.push(i);
                        bs.forEach(x => { const p = wahl.indexOf(x.i); x.nr.textContent = p < 0 ? '' : p + 1; x.b.classList.remove('richtig', 'falsch'); });
                    }
                }, nr, el('span', { html: t }));
                ul.append(el('li', {}, b)); return { b, nr, i };
            });
            const info = el('span', { 'aria-live': 'polite' });
            k.append(ul, el('div', { class: 'knoepfe' }, knopf('Prüfen', () => {
                if (wahl.length < a.s.length) { info.textContent = 'Tipp erst alle Schritte der Reihe nach an.'; return; }
                let ok = 0; bs.forEach(x => { const r = wahl[x.i] === x.i; if (r) ok++; x.b.classList.add(r ? 'richtig' : 'falsch'); });
                info.innerHTML = ok === a.s.length ? 'Alles richtig.' : 'Richtig wäre: ' + a.s.map((t, i) => `${i + 1}. ${t}`).join(', ');
                punkte(id, a.p * ok / a.s.length);
            }), info));
        }
    };
    /* Eingabefelder für Zahlen (v) oder Text (s) */
    function felder(liste) {
        const box = el('div', { class: 'felder' });
        const z = liste.map(f => {
            const i = el('input', { type: 'text', inputmode: f.s ? 'text' : 'decimal', autocomplete: 'off', 'aria-label': f.l });
            const d = el('div', { class: 'fz' + (f.s !== undefined ? ' text' : '') }, el('label', { html: f.l }), i, f.s !== undefined ? null : el('span', {}, f.e || ''));
            box.append(d); return { f, i, d };
        });
        return {
            el: box, z, pruefe() {
                let ok = 0;
                z.forEach(({ f, i, d }) => {
                    const r = stimmt(f, i.value);
                    if (r) ok++;
                    i.classList.toggle('richtig', r); i.classList.toggle('falsch', !r);
                    $('.soll', d)?.remove();
                    if (!r) d.append(el('div', { class: 'soll' }, 'Richtig: ' + soll(f)));
                });
                return ok;
            }
        };
    }
    const soll = f => f.s !== undefined ? f.s : fmt(f.v, f.d ?? 2) + (f.e ? ' ' + f.e : '');
    const norm = s => String(s).toLowerCase().replace(/\s+/g, '');
    function stimmt(f, w) {
        if (f.s !== undefined) return [f.s, ...(f.alt || [])].some(x => norm(x) === norm(w));
        const n = zahl(w); return Math.abs(n - f.v) <= (f.tol ?? 0.5 * 10 ** -(f.d ?? 2)) + 1e-9;
    }

    /* ---------- Seitenaufbau ---------- */
    function leiste(titel, links) {
        const nav = el('nav', { 'aria-label': 'Abschnitte' }, ...links.map(([i, t]) => el('a', { href: '#' + i }, t)));
        const b = el('header', { class: 'leiste' }, el('a', { class: 'heim', href: '../index.html' }, 'AP1'), nav, el('span', { class: 'stand', title: 'Deine Punkte auf dieser Seite' }),
            el('button', { class: 'modus', type: 'button', onclick: () => modus(true) }, 'Hell/Dunkel'));
        document.body.prepend(b);
        const as = $$('a', nav);
        const io = new IntersectionObserver(es => es.forEach(e => {
            if (!e.isIntersecting) return;
            as.forEach(a => { const da = a.hash === '#' + e.target.id; a.classList.toggle('da', da); if (da) nav.scrollLeft = a.offsetLeft - nav.offsetLeft - 60; });
        }), { rootMargin: '-15% 0px -75% 0px' });
        links.forEach(([i]) => io.observe(document.getElementById(i)));
    }
    function modus(wechsel) {
        const r = document.documentElement;
        let m = speicher.get('modus', null);
        if (wechsel) { const dunkel = r.hasAttribute('data-dunkel') || (!r.hasAttribute('data-hell') && matchMedia('(prefers-color-scheme: dark)').matches); m = dunkel ? 'hell' : 'dunkel'; speicher.set('modus', m); }
        r.toggleAttribute('data-hell', m === 'hell'); r.toggleAttribute('data-dunkel', m === 'dunkel');
    }
    function start({ id, ex = {} }) {
        seite = id; aufgaben = ex; stand = speicher.get('stand:' + id, {});
        modus(false);
        const b = $('.bogen');
        b.prepend(el('div', { class: 'randwort' }, 'Korrekturrand'));
        leiste(document.title, $$('section[data-nav]').map(s => [s.id, s.dataset.nav]));
        $$('[data-ex]').forEach(x => { const a = ex[x.dataset.ex]; if (!a) { console.error('Aufgabe fehlt', x.dataset.ex); return; } typ[a.type](x, x.dataset.ex, a); zeichne(x.dataset.ex); });
        const i = SEITEN.findIndex(s => s[0] === id), v = SEITEN[i - 1], n = SEITEN[i + 1];
        b.append(el('div', { class: 'weiter' },
            el('a', { class: 'kn leer', href: v ? v[0] + '.html' : '../index.html' }, 'Zurück: ' + (v ? v[1] : 'Übersicht')),
            el('a', { class: 'kn', href: n ? n[0] + '.html' : '../index.html' }, 'Weiter: ' + (n ? n[1] : 'Übersicht'))));
        document.body.append(el('p', { class: 'fuss' }, 'Inoffizielles, mit KI erstelltes Lernmaterial. Alle Aufgaben sind selbst geschrieben, keine Originalaufgaben der IHK. Gleiche Wichtiges mit Unterricht und Fachbuch ab.'));
    }
    return { SEITEN, TERMIN, speicher, $, $$, el, fmt, eur, r2, auf, zahl, Z, felder, soll, stimmt, knopf, start, kurz, leiste, modus };
})();
