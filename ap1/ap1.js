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
    /* Adresse der Firebase Realtime Database für den Abgleich zwischen Geräten. Leer = Abgleich aus. */
    const ABGLEICH_URL = 'https://ap1-lernen-default-rtdb.europe-west1.firebasedatabase.app';

    const mem = {};
    const speicher = {
        get(k, d) { try { const v = localStorage.getItem('ap1:' + k); if (v !== null) return JSON.parse(v); } catch (e) { } return k in mem ? mem[k] : d; },
        set(k, v) { mem[k] = v; try { localStorage.setItem('ap1:' + k, JSON.stringify(v)); } catch (e) { } abgleich.spaeter(k); },
        weg(k) { delete mem[k]; try { localStorage.removeItem('ap1:' + k); } catch (e) { } },
        /* gesamten Lernfortschritt löschen, Einstellungen bleiben */
        leeren() {
            const k = new Set(Object.keys(mem));
            try { Object.keys(localStorage).forEach(x => x.startsWith('ap1:') && k.add(x.slice(4))); } catch (e) { }
            k.forEach(x => /^(stand:|summe:|text:|sim|plan$)/.test(x) && speicher.weg(x));
        }
    };
    /* Abgleich zwischen Geräten über einen Lerncode, ohne Konto. Jeder Wert liegt einzeln in der Datenbank.
       "basis" ist der Stand beim letzten Abgleich: So ist zu erkennen, welches Gerät etwas geändert hat. */
    const abgleich = (() => {
        const RAUS = ['code', 'basis', 'modus', 'nachricht'], ZEICHEN = 'abcdefghjkmnpqrstuvwxyz23456789';
        const url = c => `${abgleich.url.replace(/\/+$/, '')}/stand/${c}.json`;
        let uhr = null, laeuft = null, intern = false;
        /* Speicher in einzelne Werte zerlegen und zurück */
        function flach() {
            const o = {};
            for (let i = 0; i < localStorage.length; i++) {
                const k = localStorage.key(i);
                if (!k.startsWith('ap1:') || RAUS.includes(k.slice(4))) continue;
                const n = k.slice(4), v = speicher.get(n);
                if (n.startsWith('summe:')) o['ges:' + n.slice(6)] = v[1];
                else if (n === 'plan' || n.startsWith('stand:')) for (const [x, y] of Object.entries(v)) o[n + '|' + x] = y;
                else if (typeof v === 'number' || (typeof v === 'string' && v.length < 9000)) o[n] = v;
            }
            return o;
        }
        function zurueck(m, l) {
            const obj = {}, ges = {};
            for (const k in l) {
                if (k.includes('|')) obj[k.split('|')[0]] ??= {}; /* auch leeren, wenn alles gelöscht wurde */
                else if (k.startsWith('text:') && m[k] === undefined) speicher.weg(k);
            }
            for (const [k, v] of Object.entries(m)) {
                if (v === undefined) continue;
                const [n, x] = k.split('|');
                if (x !== undefined) (obj[n] ??= {})[x] = v;
                else if (k.startsWith('ges:')) ges[k.slice(4)] = v;
                else if (/^(text:|sim)/.test(k)) speicher.set(k, v);
            }
            for (const [n, v] of Object.entries(obj)) speicher.set(n, v);
            for (const [s, g] of Object.entries(ges)) speicher.set('summe:' + s, [Object.values(obj['stand:' + s] || {}).reduce((a, b) => a + b, 0), g]);
        }
        /* l = hier, r = online, b = beim letzten Abgleich. undefined heißt gelöscht oder noch nie da. */
        function einer(l, r, b) {
            if (l === r) return l;
            if (l === b) return r;
            if (r === b) return l;
            if (l === undefined || r === undefined) return l ?? r;
            if (typeof l === 'number') return Math.max(l, r);
            if (typeof l === 'boolean') return l || r;
            return String(l).length >= String(r).length ? l : r;
        }
        async function hol(c, o) {
            const a = await fetch(url(c), { cache: 'no-store', ...o });
            if (!a.ok) throw new Error('Antwort ' + a.status);
            return a.json();
        }
        const schick = (c, d, o) => hol(c, { method: 'PATCH', body: JSON.stringify(d), ...o });
        async function lauf() {
            const c = abgleich.code; if (!c) return;
            const r = await hol(c);
            if (c !== abgleich.code) return;
            if (!r?.seit) { /* auf einem anderen Gerät gelöscht: Reste entfernen und nicht neu hochladen */
                if (r) await hol(c, { method: 'DELETE' });
                abgleich.trennen(); speicher.set('nachricht', 'Die Online-Daten zu deinem Lerncode wurden gelöscht. Dein Fortschritt auf diesem Gerät ist noch da.'); return;
            }
            const l = flach(), b = speicher.get('basis', {}), m = {}, neu = {}; let hier = false;
            for (const k of new Set([...Object.keys(l), ...Object.keys(r)])) {
                if (k === 'seit') { m[k] = r[k]; continue; }
                m[k] = einer(l[k], r[k], b[k]);
                if (m[k] !== r[k]) neu[k] = m[k] ?? null; /* null löscht den Wert online */
                if (m[k] !== l[k]) hier = true;
            }
            if (hier) { intern = true; try { zurueck(m, l); } finally { intern = false; } }
            if (Object.keys(neu).length) await schick(c, neu);
            if (c === abgleich.code) speicher.set('basis', m);
            abgleich.fehler = ''; abgleich.zuletzt = new Date();
            if (hier) { intern = true; try { uebernimm(); } finally { intern = false; } }
        }
        /* Offene Seite auf den neuen Stand bringen */
        function uebernimm() {
            if (seite) {
                stand = speicher.get('stand:' + seite, {});
                Object.keys(aufgaben).forEach(k => {
                    zeichne(k);
                    const t = $(`[data-ex="${k}"] textarea`);
                    if (t && t !== document.activeElement) t.value = speicher.get('text:' + seite + k, '');
                });
            }
        }
        const melde = () => window.dispatchEvent(new Event('ap1:abgleich'));
        return {
            url: ABGLEICH_URL, fehler: '', zuletzt: null,
            get code() { return speicher.get('code', null); },
            jetzt() {
                clearTimeout(uhr); uhr = null;
                if (!abgleich.url || !abgleich.code) return Promise.resolve();
                return laeuft ??= lauf().catch(() => { abgleich.fehler = 'Gerade keine Verbindung. Dein Fortschritt ist auf diesem Gerät gespeichert und wird später abgeglichen.'; }).finally(() => { laeuft = null; melde(); });
            },
            spaeter(k) { if (!RAUS.includes(k) && !intern && abgleich.url && abgleich.code) { clearTimeout(uhr); uhr = setTimeout(abgleich.jetzt, 2000); } },
            /* Beim Verlassen der Seite nur schnell die eigenen Änderungen abschicken */
            schluss() {
                if (!uhr || !abgleich.code) return;
                clearTimeout(uhr); uhr = null;
                const l = flach(), b = speicher.get('basis', {}), n = {};
                for (const k in l) if (l[k] !== b[k]) n[k] = l[k];
                for (const k in b) if (!(k in l) && k !== 'seit') n[k] = null;
                if (Object.keys(n).length) schick(abgleich.code, n, { keepalive: true }).catch(() => { });
            },
            async neu() {
                let c;
                do c = [...crypto.getRandomValues(new Uint32Array(6))].map(x => ZEICHEN[x % ZEICHEN.length]).join(''); while (await hol(c)); /* schon vergeben? dann neu */
                await schick(c, { seit: Date.now() });
                speicher.weg('basis'); speicher.weg('nachricht'); speicher.set('code', c);
                await abgleich.jetzt();
            },
            async verbinden(text) {
                const c = String(text).toLowerCase().replace(/[^a-z0-9]/g, '');
                if (c.length !== 6) throw new Error('Ein Lerncode hat 6 Zeichen.');
                if (!(await hol(c))?.seit) throw new Error('Zu diesem Code ist nichts gespeichert. Prüf ihn auf Tippfehler.');
                speicher.weg('basis'); speicher.weg('nachricht'); speicher.set('code', c);
                await abgleich.jetzt();
            },
            trennen() { clearTimeout(uhr); uhr = null; speicher.weg('code'); speicher.weg('basis'); melde(); },
            async loeschen() { await hol(abgleich.code, { method: 'DELETE' }); abgleich.trennen(); },
            schoen: c => c.match(/.{3}/g).join('-')
        };
    })();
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
        const p = aufgaben[id].p, r = $(`[data-ex="${id}"] .punkte`);
        if (r) {
            r.innerHTML = id in stand ? `<b>${kurz(stand[id])}</b> von ${p} P.` : `${p} P.`;
            r.closest('.auf').classList.toggle('voll', stand[id] >= p);
        }
        const ges = Object.values(aufgaben).reduce((s, a) => s + a.p, 0);
        const hat = Object.keys(aufgaben).reduce((s, k) => s + (stand[k] || 0), 0);
        speicher.set('summe:' + seite, [hat, ges]);
        const st = $('.stand'); if (st) st.textContent = `${kurz(hat)} von ${ges} P.`;
        $$('.inhalt a').forEach(a => {
            const ids = $$('[data-ex]', document.getElementById(a.hash.slice(1))).map(x => x.dataset.ex);
            if (!ids.length) return;
            const n = ids.filter(k => k in stand).length;
            $('span', a).textContent = `${n}/${ids.length}`;
            a.classList.toggle('fertig', n === ids.length);
        });
    }
    /* Eine Aufgabe ist eine Zeile, die sich auf Klick öffnet */
    function rahmen(box, a, titel) {
        box.classList.add('auf', 'ueb');
        const k = el('div', { class: 'kasten' });
        const z = el('button', { class: 'zeile', type: 'button' },
            el('span', { class: 'tt', html: a.titel || titel }),
            a.kam ? el('span', { class: 'kd' }, 'So ähnlich: ' + a.kam) : null,
            el('span', { class: 'punkte' }));
        const zeig = auf => { box.classList.toggle('offen', auf); k.hidden = !auf; z.setAttribute('aria-expanded', auf); };
        z.addEventListener('click', () => zeig(k.hidden));
        box.replaceChildren(z, k);
        zeig(box.classList.contains('offen'));
        if (a.q && a.type !== 'rechnen') k.append(el('div', { html: a.q }));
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
                const n = g.w.length, ol = el('ol', { class: 'weg' }), weg = el('div', { class: 'loes', hidden: true }, el('h4', {}, 'Rechenweg'), ol);
                const m = el('p', { class: 'meldung', 'aria-live': 'polite' }), text = () => { if (i >= n && !fertig) { fertig = true; f.pruefe(); } s.textContent = i < n ? (i ? `Nächster Schritt (${i} von ${n})` : 'Ersten Schritt zeigen') : 'Rechenweg schließen'; alle.hidden = !i || i >= n; weg.hidden = !i; };
                let i = 0, fertig = false;
                const s = knopf('', () => { if (i < n) ol.append(el('li', { class: 'neu', html: g.w[i++] })); else { i = 0; ol.replaceChildren(); } text(); }, true);
                const alle = knopf('Alle Schritte', () => { while (i < n) ol.append(el('li', { html: g.w[i++] })); text(); }, true);
                in_.replaceChildren(el('div', { html: g.q }), f.el, el('div', { class: 'knoepfe' },
                    knopf('Prüfen', () => {
                        const ok = f.pruefe(!fertig), v = g.f.length;
                        if (!fertig) punkte(id, a.p * ok / v);
                        m.textContent = ok === v ? 'Alles richtig.' : fertig ? 'Die Lösung ist schon aufgedeckt. Mit neuen Zahlen sammelst du Punkte.' : `${ok} von ${v} richtig. Rechne die übrigen noch einmal oder lass dir den Rechenweg Schritt für Schritt zeigen.`;
                    }), s, alle, knopf('Neue Zahlen', neu, true)), m, weg);
                text();
            };
            neu();
        },
        wahl(box, id, a) {
            const k = rahmen(box, a, `Kurz geprüft: ${a.f.length} Fragen`);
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
            /* Prüfen wertet nur aus, was gewählt ist: Dort stehen dann Lösung und Erklärung, und die Zeile ist fest.
               Leere Zeilen bleiben offen und verraten nichts. */
            const n = reihen.length, m = el('p', { class: 'meldung', 'aria-live': 'polite' });
            const werte = x => {
                const r = x.s.value === x.r;
                x.fertig = true; x.s.disabled = true; x.s.className = r ? 'richtig' : 'falsch';
                if (!r || x.w) x.d.append(el('div', { class: 'warum', html: (r ? '' : `<b>${x.r}.</b> `) + (x.w || '') }));
                return r;
            };
            let ok = 0;
            const offen = () => reihen.filter(x => !x.fertig);
            const melde = () => {
                const o = offen().length;
                pruefen.hidden = loesung.hidden = !o;
                m.textContent = ok === n ? 'Alles richtig.' : `${ok} von ${n} richtig${o ? `, ${o} noch offen.` : '. Mit „Zurücksetzen“ kannst du es noch einmal versuchen.'}`;
            };
            const pruefen = knopf('Prüfen', () => {
                const neu = offen().filter(x => x.s.value);
                if (!neu.length) { m.textContent = ok || offen().length < n ? 'Wähl bei den offenen Zeilen noch etwas aus.' : 'Wähl erst etwas aus.'; return; }
                neu.forEach(x => { if (werte(x)) ok++; });
                punkte(id, a.p * ok / n);
                melde();
            });
            const loesung = knopf('Lösung zeigen', () => { offen().forEach(x => { x.s.value = ''; werte(x); }); melde(); }, true);
            k.append(el('div', { class: 'knoepfe' }, pruefen, loesung, knopf('Zurücksetzen', () => { typ.zuordnung(box, id, a); zeichne(id); }, true)), m);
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
            /* still: nur richtig oder falsch markieren, ohne die Lösung zu verraten */
            el: box, z, pruefe(still) {
                let ok = 0;
                z.forEach(({ f, i, d }) => {
                    const r = stimmt(f, i.value);
                    if (r) ok++;
                    i.classList.toggle('richtig', r); i.classList.toggle('falsch', !r && !(still && !i.value.trim()));
                    $('.soll', d)?.remove();
                    if (!r && !still) d.append(el('div', { class: 'soll' }, 'Richtig: ' + soll(f)));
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
        const nav = links.length ? el('nav', { class: 'inhalt', id: 'inhalt', 'aria-label': 'Abschnitte' }, ...links.map(([i, t]) => el('a', { href: '#' + i }, el('b', {}, t), el('span')))) : null;
        const zu = () => { document.body.classList.remove('menue'); $('.oeffner')?.setAttribute('aria-expanded', false); };
        document.body.prepend(el('header', { class: 'leiste' }, el('a', { class: 'heim', href: '../index.html' }, 'AP1'),
            el('span', { class: 'seite' }, titel.split(' | ')[0]),
            nav ? el('button', { class: 'oeffner', type: 'button', 'aria-controls': 'inhalt', 'aria-expanded': 'false', onclick: e => e.currentTarget.setAttribute('aria-expanded', document.body.classList.toggle('menue')) }, 'Abschnitte') : null,
            el('span', { class: 'stand', title: 'Deine Punkte auf dieser Seite' }),
            el('button', { class: 'modus', type: 'button', onclick: () => modus(true) }, 'Hell/Dunkel')));
        const b = $('.bogen'), w = el('div', { class: 'seitenraster' + (nav ? '' : ' ohne') });
        b.before(w); if (nav) w.append(nav); w.append(b);
        if (!nav) return;
        const as = $$('a', nav);
        as.forEach(a => a.addEventListener('click', zu));
        document.addEventListener('keydown', e => { if (e.key === 'Escape') zu(); });
        const io = new IntersectionObserver(es => es.forEach(e => {
            if (e.isIntersecting) as.forEach(a => { const da = a.hash === '#' + e.target.id; a.classList.toggle('da', da); if (da) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
        }), { rootMargin: '-15% 0px -75% 0px' });
        links.forEach(([i]) => io.observe(document.getElementById(i)));
    }
    function modus(wechsel) {
        const r = document.documentElement;
        let m = speicher.get('modus', null);
        if (wechsel) { const dunkel = r.hasAttribute('data-dunkel') || (!r.hasAttribute('data-hell') && matchMedia('(prefers-color-scheme: dark)').matches); m = dunkel ? 'hell' : 'dunkel'; speicher.set('modus', m); }
        r.toggleAttribute('data-hell', m === 'hell'); r.toggleAttribute('data-dunkel', m === 'dunkel');
    }
    /* Überschrift vor jeder Gruppe von Aufgaben und Schalter für die Übungsansicht */
    function gruppen() {
        let da = false;
        $$('[data-ex]').forEach(x => {
            if (x.previousElementSibling?.hasAttribute('data-ex')) return;
            let n = 0, p = 0;
            for (let y = x; y?.hasAttribute('data-ex'); y = y.nextElementSibling) { n++; p += aufgaben[y.dataset.ex].p; }
            x.before(el('p', { class: 'ueben' }, el('b', {}, 'Jetzt üben'), ` ${n} ${n === 1 ? 'Aufgabe' : 'Aufgaben'}, ${kurz(p)} Punkte`)); da = true;
        });
        const nav = $('.inhalt');
        if (da && nav) nav.append(el('button', { class: 'nur', type: 'button', 'aria-pressed': 'false', onclick: e => {
            const an = document.body.classList.toggle('nuraufgaben'); e.currentTarget.setAttribute('aria-pressed', an);
            e.currentTarget.textContent = an ? 'Erklärungen wieder zeigen' : 'Nur Aufgaben zeigen'; scrollTo(0, 0);
        } }, 'Nur Aufgaben zeigen'));
    }
    function start({ id, ex = {} }) {
        seite = id; aufgaben = ex; stand = speicher.get('stand:' + id, {});
        modus(false);
        const b = $('.bogen');
        leiste(document.title, $$('section[data-nav]').map(s => [s.id, s.dataset.nav]));
        $$('[data-ex]').forEach(x => { const a = ex[x.dataset.ex]; if (!a) { console.error('Aufgabe fehlt', x.dataset.ex); return; } typ[a.type](x, x.dataset.ex, a); });
        gruppen();
        Object.keys(ex).forEach(zeichne);
        const i = SEITEN.findIndex(s => s[0] === id), v = SEITEN[i - 1], n = SEITEN[i + 1];
        b.append(el('div', { class: 'weiter' },
            el('a', { class: 'kn leer', href: v ? v[0] + '.html' : '../index.html' }, 'Zurück: ' + (v ? v[1] : 'Übersicht')),
            el('a', { class: 'kn', href: n ? n[0] + '.html' : '../index.html' }, 'Weiter: ' + (n ? n[1] : 'Übersicht'))));
        if (location.hash) requestAnimationFrame(() => document.getElementById(location.hash.slice(1))?.scrollIntoView());
        document.body.append(el('p', { class: 'fuss' }, 'Inoffizielles, mit KI erstelltes Lernmaterial. Alle Aufgaben sind selbst geschrieben, keine Originalaufgaben der IHK. Gleiche Wichtiges mit Unterricht und Fachbuch ab.'));
    }
    if (abgleich.url) {
        abgleich.jetzt();
        document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' ? abgleich.schluss() : abgleich.jetzt());
        addEventListener('pagehide', abgleich.schluss);
        addEventListener('online', abgleich.jetzt);
    }
    return { SEITEN, TERMIN, abgleich, speicher, $, $$, el, fmt, eur, r2, auf, zahl, Z, felder, soll, stimmt, knopf, start, kurz, leiste, modus };
})();
