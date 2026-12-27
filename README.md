# Portfolio Martina Bonora

Sito portfolio statico (HTML, CSS, JavaScript, nessun server) di Martina Bonora, Art Director & Photographer.

## Struttura

- `sito/` — il sito pubblicato: `index.html`, `styles.css`, `app.js`, `data/progetti.js` (generato), `assets/img/` (immagini e video ottimizzati), `favicon.svg`.
- `strumenti/` — gli script che generano dati e immagini: `build_assets.py` (eseguito con `python3 strumenti/build_assets.py`), più i piccoli tool Swift per video/PDF/ottimizzazione.
- `docs/` — linee guida, inventario dei lavori, testi.
- `lavori/` — **non è nella repository** (originali ad alta risoluzione: restano sul computer, ignorati da `.gitignore`).

## Aggiornare il sito

1. Modificare i contenuti in `strumenti/build_assets.py` (o i file in `sito/`).
2. Rigenerare dati e immagini ottimizzate:
   ```sh
   python3 strumenti/build_assets.py
   ```
3. Salvare e pubblicare:
   ```sh
   git add -A
   git commit -m "descrizione della modifica"
   git push
   ```

Ogni push su `main` fa ripartire il workflow `.github/workflows/deploy.yml`, che pubblica la cartella `sito/` su GitHub Pages.

## Pubblicazione

- GitHub Pages: Settings → Pages → Source: **GitHub Actions**.
- Indirizzo: https://tilloland.github.io/tilloland/
