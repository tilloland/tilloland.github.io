# Piano di lavoro — Sito portfolio

Ultimo aggiornamento: 2026-12-24

## Obiettivo

Un sito portfolio personale che presenti i progetti della designer in modo chiaro, curato e fedele al suo gusto.
Prima versione **funzionante in locale**; la pubblicazione online è un passo successivo, solo se e quando la designer lo vorrà.

## Come lavoriamo

- Ogni fase produce qualcosa di concreto da guardare e approvare prima di passare alla successiva.
- Le scelte di gusto le fa la designer; noi portiamo opzioni motivate, non decisioni imposte.
- Tutto ciò che viene deciso finisce in `docs/LINEE-GUIDA.md` e `agents.md`.

---

## Fase 0 — Raccolta: gusti, materiali, obiettivo (IN CORSO)

**Cosa facciamo**
- Questionario sui gusti: cosa piace, cosa non piace, riferimenti, stile.
- La designer carica i lavori in `lavori/` (una sottocartella per progetto).
- Chiariamo obiettivo del sito, pubblico, lingua, azione attesa dal visitatore.

**Output**
- `docs/LINEE-GUIDA.md` compilato (almeno sezioni 1–3).
- Elenco dei progetti disponibili in `lavori/`.
- Inventario dei materiali: per ogni progetto quali immagini, testi e info ci sono e cosa manca.

**Domande aperte**
- Che tipo di designer è e quali progetti vuole mostrare?
- Che atmosfera deve avere il sito?
- A chi parla il sito (clienti, agenzie, recruiter, colleghi)?
- In che lingua?
- Che cosa deve fare il visitatore (contattarla, guardare i lavori, scaricare il CV)?

---

## Fase 1 — Struttura e contenuti

**Cosa facciamo**
- Scegliamo quali progetti mostrare e in che ordine (meglio pochi e forti che tanti e confusi).
- Definiamo le pagine: Home, Progetti, pagina Progetto, Info, Contatti (da validare).
- Definiamo la scheda tipo di un progetto: titolo, anno, ruolo, cliente, descrizione breve, immagini, eventuale link.
- Scriviamo i testi in bozza (tono di voce definito nelle linee guida).

**Output**
- Mappa del sito.
- Testi bozza per Home e Info (+ eventuale CV).
- Schede progetto complete o con `[DA COMPLETARE]` evidenziati.

**Scelte già emerse dalla raccolta**
- Sito semplice, **facciata unica** con i progetti.
- Al clic su un progetto, questo **si ingrandisce** e mostra specifiche, testo di spiegazione, altre immagini/parti del progetto, crediti.
- Ambiti: **art direction** e **fotografia** (distinzione visiva da definire).
- **6 progetti** per partire.
- Direzione visiva: **essenziale, dinamico, intuitivo**; sfondo bianco, testo nero, **Helvetica**.
- Pubblico: **addetti del settore**; obiettivi: lavoro, clienti, farsi notare, vetrina personale.
- Lingua: proposta **inglese** (titoli in italiano), in attesa di conferma.

**Da decidere**
- Come si apre il progetto: pagina dedicata o overlay?
- Come distinguere art direction e fotografia: due elenchi che scorrono o colore delle scritte diverso?
- Quanto testo per progetto?
- Filtri per categoria (se sì, quali)?

---

## Fase 2 — Direzione visiva

**Cosa facciamo**
- In base ai gusti raccolti, prepariamo 2–3 direzioni visive: moodboard + mini-prototipo della home.
- La designer sceglie (o mixa) la direzione preferita.
- Definiamo palette, tipografia, griglia, spaziature, movimento, stile delle immagini.

**Output**
- Direzione visiva approvata.
- `docs/LINEE-GUIDA.md` aggiornato con le scelte definitive.

---

## Fase 3 — Sviluppo del sito in locale

**Cosa facciamo**
- Scegliamo la tecnologia più adatta (ipotesi: sito statico semplice oppure framework leggero tipo Astro — da decidere in base a esigenze e manutenibilità).
- Costruiamo le pagine con un componente progetto riutilizzabile.
- Responsive: mobile, tablet, desktop.
- Accessibilità (contrasto, tastiera, focus, alt text, movimento ridotto).
- Performance: immagini ottimizzate, caricamento veloce.
- Anteprima in locale con un comando semplice da avviare.

**Output**
- Sito navigabile in locale da browser.

**Da decidere**
- Tecnologia e nome del progetto.
- Se e come integrare un form di contatto (senza servizi a pagamento per ora: es. mailto o form statico).

---

## Fase 4 — Revisione e rifinitura

**Cosa facciamo**
- Revisione insieme alla designer: contenuti, dettagli visivi, mobile.
- SEO di base: titoli, descrizioni, anteprime social, favicon, pagina 404.
- Micro-animazioni leggere (solo se coerenti con la direzione scelta).
- Test su più dimensioni di schermo e browser.

**Output**
- Sito locale pronto e approvato.

---

## Fase 5 — Pubblicazione (dopo, se la designer vorrà)

- Scelta dominio e hosting (es. Netlify, Vercel, GitHub Pages).
- Deploy e verifica online.
- Eventuale collegamento a un dominio personale e a strumenti di analytics rispettosi della privacy.

---

## Checklist di avanzamento

- [x] Questionario gusti completato (resta da chiarire "cosa non deve sembrare")
- [x] Lavori caricati in `lavori/` (6 progetti, inventario in `docs/INVENTARIO-LAVORI.md`)
- [x] `docs/LINEE-GUIDA.md` compilato (identità, obiettivo, gusti, direzione visiva)
- [x] Testi, contatti e bio ricevuti dal PDF (`docs/contenuti/testi-e-contatti.md`)
- [x] Direzione visiva e struttura approvate (bianco/nero + Helvetica; facciata unica; progetto che si apre)
- [ ] Crediti, ruoli e selezione definitiva delle immagini / video
- [x] Struttura pagine approvata (facciata a due colonne + vista progetto + info)
- [x] Testi bozza approvati (testi della designer dal PDF)
- [x] Direzione visiva scelta
- [x] Tecnologia scelta (sito statico HTML/CSS/JS senza dipendenze)
- [x] Sito locale sviluppato — prima versione in revisione
- [ ] Revisione completata — in corso: applicato il feedback su facciata (vetrina numerata) e dimensioni/Info; da rivedere il layout delle pagine progetto (INRI, Pupa)
- [ ] (Opzionale) Pubblicazione online

## Cosa serve dalla designer (riepilogo pratico)

1. Risposte al questionario sui gusti (anche parziali; "non so" va benissimo).
2. I lavori in `lavori/`: per ogni progetto una cartella con immagini (le migliori, alta risoluzione), eventuali testi e una riga su cosa sia.
3. 2–3 link a siti che ama e 1–2 che non sopporta (se le vengono in mente).
4. Logo, identità visiva o foto personale, se esistono e se vuole usarli.
