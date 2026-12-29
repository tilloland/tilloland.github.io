# Portfolio Martina Bonora

Sito portfolio statico (HTML, CSS, JavaScript, nessun server) di Martina Bonora, Art Director & Photographer.

## Struttura

- `docs/` — **il sito pubblicato**: `index.html`, `styles.css`, `app.js`, `data/progetti.js` (generato), `assets/img/` (immagini e video ottimizzati), `favicon.svg`, `.nojekyll`.
- `strumenti/` — gli script che generano dati e immagini: `build_assets.py` (eseguito con `python3 strumenti/build_assets.py`), più i piccoli tool Swift per video/PDF/ottimizzazione.
- `appunti/` — linee guida, inventario dei lavori, testi di lavoro (non vengono pubblicati).
- `lavori/` — **non è nella repository**: gli originali ad alta risoluzione restano sul computer, ignorati da `.gitignore`.

## Aggiornare il sito

1. Modificare i contenuti in `strumenti/build_assets.py` (o i file in `docs/`).
2. Rigenerare dati e immagini ottimizzate:
   ```sh
   python3 strumenti/build_assets.py
   ```
3. Salvare in locale (lo sviluppo è locale, il sito online non cambia):
   ```sh
   git add -A
   git commit -m "descrizione della modifica"
   ```
4. Pubblicare **solo dopo approvazione** (il push è il deploy):
   ```sh
   git push
   ```

Per vederlo in locale prima di pubblicare: `python3 -m http.server 8765 --bind 127.0.0.1 --directory docs` e aprire `http://127.0.0.1:8765/`.

## Pubblicazione

- GitHub Pages, senza Action: **Settings → Pages → Build and deployment → Source: “Deploy from a branch” → branch `main`, cartella `/docs` → Save**.
- GitHub pubblica direttamente il contenuto di `docs/` a ogni push su `main` (nessun workflow da mantenere; `.nojekyll` evita elaborazioni).
- Indirizzo: https://tilloland.github.io/ → dominio personalizzato **https://www.martinabonora.com/** (`docs/CNAME` contiene `www.martinabonora.com`; DNS: record CNAME `www` → `tilloland.github.io`; per far funzionare anche `martinabonora.com` senza www servono i record A dell'apex verso GitHub Pages, vedi `appunti/PUBBLICAZIONE.md`).
- Dettagli operativi (accessi, backup, problemi comuni): [`appunti/PUBBLICAZIONE.md`](appunti/PUBBLICAZIONE.md).
