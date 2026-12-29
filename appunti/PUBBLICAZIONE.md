# Pubblicazione del sito (GitHub Pages)

Aggiornato il 2026-12-27.

## Dati essenziali

| | |
|---|---|
| Repository GitHub (pubblica) | `tilloland/tilloland.github.io` — https://github.com/tilloland/tilloland.github.io |
| Remote locale | `origin` = `git@github.com:tilloland/tilloland.github.io.git` (SSH) |
| Branch pubblicato | `main` |
| Cartella pubblicata | **`docs/`** (tutto il sito: `index.html`, `styles.css`, `app.js`, `data/`, `assets/`, `favicon.svg`, `.nojekyll`) |
| Indirizzo del sito | **https://tilloland.github.io/** → dominio personalizzato **https://www.martinabonora.com/** (dal 29/12: dominio `martinabonora.com` acquistato da Martina, record DNS **CNAME `www` → `tilloland.github.io`**; `docs/CNAME` contiene `www.martinabonora.com`) |
| Come pubblica GitHub | Settings → Pages → Build and deployment → Source: **Deploy from a branch** → branch `main`, cartella **`/docs`** → Save. **Nessuna Action / workflow.** |

## Cosa c'è nella repository

```
Progetto predefinito/
├── docs/            ← IL SITO PUBBLICATO (ex "sito/"): è l'unica cartella che va online
├── strumenti/       ← script di build (build_assets.py, tool Swift); strumenti/bin/ è ignorato
├── appunti/         ← appunti di lavoro (ex "docs/": LINEE-GUIDA, INVENTARIO, testi…): NON pubblicati
├── lavori/          ← originali ad alta risoluzione (~2,7 GB): IGNORATI da git, restano solo sul computer
├── agents.md        ← istruzioni e decisioni di lavoro (nella repo)
├── README.md        ← presentazione e comandi (nella repo)
└── .gitignore       ← esclude lavori/, .DS_Store, strumenti/bin/, docs/assets/img-tmp/
```

- Su GitHub sono pubblici: `docs/`, `strumenti/`, `appunti/`, `agents.md`, `README.md`, `.gitignore` (~250 MB in tutto, file più grande 15,8 MB).
- **Non** sono su GitHub: `lavori/` (originali, con file oltre i 100 MB che GitHub rifiuterebbe) e i file di build temporanei.
- Sul sito online finiscono **solo** i file di `docs/`: `appunti/`, `strumenti/`, README e `lavori/` danno 404.
- **Backup della vecchia cronologia** (con dentro anche `lavori/` e tutti i commit del 24–27/12): branch **solo locale** `archive/originali-e-lavori` (non è mai stato inviato a GitHub). Gli originali restano in `lavori/` sul computer: conviene comunque tenerne una copia su un disco esterno/cloud.

## Come si aggiorna il sito (flusso di lavoro)

Tutti gli aggiornamenti passano dall'agente. **Lo sviluppo avviene in locale; la pubblicazione (`git push`) è il deploy e si esegue solo dopo approvazione di Martina** (27/12: "lo sviluppo avviene in locale, la pubblicazione (push) è una deploy action e si esegue dopo approvazione").

1. Modifiche ai testi/contenuti: `strumenti/build_assets.py` (o direttamente i file in `docs/` per ritocchi CSS/JS/HTML).
2. Rigenerare dati e immagini ottimizzate:
   ```sh
   python3 strumenti/build_assets.py
   ```
   (scrive in `docs/assets/img/` e `docs/data/progetti.js`; richiede macOS con `swiftc` la prima volta per compilare i tool in `strumenti/bin/`, ignorata da git).
3. Controllo in locale (facoltativo ma consigliato): `python3 -m http.server 8765 --bind 127.0.0.1 --directory docs` → `http://127.0.0.1:8765/`.
4. Aggiornare la documentazione (`appunti/LINEE-GUIDA.md`, `agents.md`).
5. Commit **in locale**:
   ```sh
   git add -A
   git commit -m "descrizione della modifica"
   ```
   Fin qui il sito online NON cambia: lo sviluppo è tutto in locale. Si dice a Martina che la modifica è pronta e si aspetta la sua approvazione.
6. **Dopo l'approvazione di Martina** (pubblicazione = deploy):
   ```sh
   git push
   ```
   GitHub pubblica `docs/` su https://tilloland.github.io/ in circa 1 minuto (Actions → “pages build and deployment”); poi si verifica che il sito online risponda con la versione nuova.

Note pratiche:
- In `docs/index.html` i file `styles.css`, `app.js` e `data/progetti.js` hanno un numero di versione (`?v=175`, `?v=76`, `?v=99`): va alzato a ogni modifica per evitare che i browser mostrino la versione vecchia in cache.
- I percorsi interni al sito sono relativi (`assets/img/...`, `data/...`), quindi funzionano anche nella sottocartella `/tilloland/`.

## Promemoria di pubblicazione (durante lo sviluppo)

- **Nessun promemoria automatico a tempo** (l'automazione settimanale creata il 27/12 è stata rimossa su richiesta di Martina: "rimuovi promemoria temporaneo. ricordamelo durante lo sviluppo").
- **Regola per l'agente:** lo sviluppo è in locale (commit locali); dopo ogni modifica si ricorda a Martina che è pronta da pubblicare e si aspetta la sua approvazione; **solo dopo l'approvazione** si fa `git push` (deploy) e si verifica il sito online. Mai push automatici senza approvazione.

## Dominio personalizzato (dal 29/12)

- **DNS** (pannello del registrar di martinabonora.com): record **CNAME `www` → `tilloland.github.io`** (già creato da Martina, verificato con `dig`: `www.martinabonora.com` → `tilloland.github.io`).
- **File `docs/CNAME`** con dentro `www.martinabonora.com` (nella repo; GitHub lo legge dalla cartella pubblicata `/docs`).
- **GitHub → Settings → Pages → Custom domain**: scrivere `www.martinabonora.com` → **Save** (se non viene letto da solo dal file CNAME), attendere il check DNS (verde) → attivare **Enforce HTTPS** (il certificato Let's Encrypt di GitHub può richiedere qualche minuto dopo il check).
- **Apex `martinabonora.com` (senza www)**: al 29/12 non ha record DNS → non risponde. Per farlo funzionare, nel DNS del dominio aggiungere i 4 record **A** di GitHub Pages per `@`: `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153` (e opzionalmente gli AAAA `2606:50c0:8000::153`, `2606:50c0:8001::153`, `2606:50c0:8002::153`, `2606:50c0:8003::153`), oppure un redirect/forwarding `@` → `https://www.martinabonora.com`. Con il custom domain impostato su `www.martinabonora.com`, GitHub reindirizza l'apex verso `www`.
- Dopo l'attivazione del dominio, il vecchio indirizzo `https://tilloland.github.io/` reindirizza a `https://www.martinabonora.com/`.
- I percorsi interni del sito sono relativi (`assets/...`, `data/...`): funzionano sul dominio personalizzato senza modifiche.

## Accesso e configurazione GitHub

- Account GitHub: **tilloland**. La repository `tilloland/tilloland.github.io` è **pubblica** (necessario per GitHub Pages con account gratuito).
- Autenticazione da questo Mac: chiave SSH `~/.ssh/id_ed25519` (aggiunta su GitHub → Settings → SSH keys). Nessun token o password nel progetto.
- Commit locali con identità `Martina Bonora <tilloland@users.noreply.github.com>` (email noreply, per non esporre la gmail personale nella cronologia).

## Se qualcosa non va

- **Il sito mostra una pagina tipo “Portfolio Martina Bonora | tilloland” o 404**: in Settings → Pages il Source è probabilmente “GitHub Actions” o la cartella è `/ (root)`. Rimettere: Source = **Deploy from a branch**, branch `main`, folder **`/docs`**, Save.
- **Vecchi `sito/` nei documenti**: fino al 27/12 la cartella del sito si chiamava `sito/` e gli appunti stavano in `docs/`; oggi `sito/` = `docs/` e `docs/` (appunti) = `appunti/`. Nei registri storici i nomi vecchi restano.
- **Pagina aggiornata ma non si vede subito**: attendere 1–2 minuti (controllare “pages build and deployment” in Actions) e ricaricare senza cache.

## Eventuali passi successivi

- **Indirizzo più corto** `https://tilloland.github.io/`: rinominare la repo in `tilloland.github.io` (Settings → General → Repository name) — Pages resta su branch `main` / `docs`.
- **Dominio personalizzato** (es. `martinabonora.com`): Settings → Pages → Custom domain + DNS del dominio; poi spuntare “Enforce HTTPS”.
- **Form contatti / analytics**: non presenti; solo se richiesti in futuro.
