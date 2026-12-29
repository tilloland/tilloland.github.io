/* Martina Bonora — portfolio
   Sito statico senza dipendenze. Dati in data/progetti.js (generato da strumenti/build_assets.py). */
(function () {
  'use strict';

  var DATA = window.PORTFOLIO;
  if (!DATA) return;

  var bySlug = new Map(DATA.projects.map(function (p) { return [p.slug, p]; }));
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  // 29/12: "ogni tanto la pagina fa così, in alcuni posti su alcuni elementi" (riquadro nero
  // di focus attorno a "← All projects"/"← Close" o ad altre cose): gli stili :focus-visible
  // nel CSS valgono solo quando si naviga da tastiera (`html.using-keyboard`). Dopo un
  // tocco/clic, o quando il focus viene spostato via script (apertura da link #hash, ritorno
  // alla card in home), alcuni browser mostrano lo stesso l'anello di focus: così non
  // succede più. Il primo tasto premuto (Tab, frecce, Invio…) riaccende gli anelli.
  (function () {
    var root = document.documentElement;
    function fromKeyboard() { root.classList.add('using-keyboard'); }
    function fromPointer() { root.classList.remove('using-keyboard'); }
    window.addEventListener('keydown', fromKeyboard, true);
    window.addEventListener('pointerdown', fromPointer, true);
    window.addEventListener('touchstart', fromPointer, true);
    window.addEventListener('mousedown', fromPointer, true);
  })();

  var overlay = document.getElementById('overlay');
  var overlayScroll = document.getElementById('overlay-scroll');
  var overlayContent = document.getElementById('overlay-content');
  var overlayClose = overlay.querySelector('[data-close]');
  var overlayCloseLabel = overlay.querySelector('[data-close-label]');
  // 29/12: in alto a destra nella pagina progetto c'è il tasto "Info" (prima "Next project →")
  var overlayInfo = overlay.querySelector('.overlay-next');

  var current = null; // { type: 'project', slug } | { type: 'info' } | null

  function esc(value) {
    return String(value).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  function catLabel(key) {
    var found = DATA.categories.filter(function (c) { return c.key === key; })[0];
    return found ? found.label : key;
  }

  function isExternal(href) {
    return /^https?:\/\//i.test(href);
  }

  /* ------------------------------------------------------------------ */
  /* Facciata                                                            */
  /* ------------------------------------------------------------------ */

  // Una voce della "vetrina": immagine centrata con tanto respiro, sotto titolo e anno
  // sulla stessa riga, uno accanto all'altro, in peso normale.
  function projectCell(p, i) {
    return (
      '<article class="cell" data-slug="' + esc(p.slug) + '" style="--i:' + i + '">' +
        '<button class="cell-link" type="button" data-open-project="' + esc(p.slug) + '" aria-haspopup="dialog" ' +
          'aria-label="Open project: ' + esc(p.title) + ', ' + esc(p.year) + '">' +
          '<span class="cell-media' + (p.cover.shape === 'cutout' ? ' cell-media--cutout' : '') + (p.cover.size ? ' cell-media--' + p.cover.size : '') + '">' +
            // tutte le copertine sono caricate subito: la vetrina deve apparire completa
            '<img src="' + esc(p.cover.src) + '" width="' + p.cover.w + '" height="' + p.cover.h + '" alt="' + esc(p.cover.alt) + '" ' +
              'decoding="async"' + (i === 0 ? ' fetchpriority="high"' : '') + '>' +
          '</span>' +
          '<span class="cell-caption">' +
            '<span class="cell-num" aria-hidden="true">' + esc(p.index) + '</span>' +
            '<span class="cell-meta">' +
              '<span class="cell-title">' + esc(p.home_title || p.title) + '</span>' +
              '<span class="cell-year">' + esc(p.year) + '</span>' +
            '</span>' +
          '</span>' +
        '</button>' +
      '</article>'
    );
  }

  // Barra finale del sito (© e contatti): uguale in home e in fondo a ogni pagina progetto.
  function footerHTML() {
    var links = DATA.contacts.map(function (c) {
      return '<a href="' + esc(c.href) + '"' + (isExternal(c.href) ? ' target="_blank" rel="noopener"' : '') + '>' + esc(c.label) + '</a>';
    }).join('');
    return (
      '<footer class="site-footer">' +
        '<div class="site-footer-inner">' +
          '<p class="footer-name">© 2026 Martina Bonora</p>' +
          '<nav class="footer-links" aria-label="Contact links">' + links + '</nav>' +
        '</div>' +
      '</footer>'
    );
  }

  function renderFacade() {
    var work = document.getElementById('work');
    // Ordine del PDF: i tre progetti di art direction, poi i tre di fotografia.
    work.innerHTML = '<div class="showcase">' + DATA.projects.map(projectCell).join('') + '</div>';

    var footerSlot = document.getElementById('site-footer');
    if (footerSlot) footerSlot.innerHTML = footerHTML();
  }

  /* ------------------------------------------------------------------ */
  /* Layout delle immagini dentro un progetto                            */
  /* ------------------------------------------------------------------ */

  function kindOf(m) {
    if (m.type !== 'image') return 'other';
    var r = m.w / m.h;
    if (r >= 2.6) return 'panorama';
    if (r >= 1.12) return 'landscape';
    if (r <= 0.85) return 'portrait';
    return 'square';
  }

  // Ogni riga è una griglia a 12 colonne; "spans" indica quante colonne occupa ogni immagine.
  function layoutRows(media) {
    var rows = [];
    var n = media.length;
    var i = 0;

    while (i < n) {
      var a = media[i];
      var ka = kindOf(a);
      var kb = i + 1 < n ? kindOf(media[i + 1]) : null;
      var kc = i + 2 < n ? kindOf(media[i + 2]) : null;

      if (ka === 'other') {
        rows.push({ kind: 'other', items: [a], spans: [12] });
        i += 1;
        continue;
      }

      if (ka === 'portrait' || ka === 'square') {
        var j = i + 1;
        while (j < n && kindOf(media[j]) === ka) j += 1;
        var runLen = j - i;
        if (runLen >= 2) {
          var take = Math.min(3, runLen);
          rows.push({
            kind: ka,
            items: media.slice(i, i + take),
            spans: take === 3 ? [4, 4, 4] : [6, 6],
          });
          i += take;
          continue;
        }
        // ritratto singolo seguito da un orizzontale: 4 + 8
        if (ka === 'portrait' && kb === 'landscape') {
          rows.push({ kind: 'mixed', items: [a, media[i + 1]], spans: [4, 8] });
          i += 2;
          continue;
        }
        rows.push({ kind: ka, items: [a], spans: [4] });
        i += 1;
        continue;
      }

      if (ka === 'landscape') {
        if (kb === 'landscape') {
          rows.push({ kind: 'landscape', items: [a, media[i + 1]], spans: [6, 6] });
          i += 2;
          continue;
        }
        // orizzontale + ritratto singolo: 8 + 4
        if (kb === 'portrait' && kc !== 'portrait') {
          rows.push({ kind: 'mixed', items: [a, media[i + 1]], spans: [8, 4] });
          i += 2;
          continue;
        }
        rows.push({ kind: 'landscape', items: [a], spans: [8] });
        i += 1;
        continue;
      }

      // panorama
      rows.push({ kind: 'panorama', items: [a], spans: [12] });
      i += 1;
    }
    return rows;
  }

  function renderRow(row) {
    var items = row.items.map(function (m, idx) {
      if (m.type !== 'image') return '';
      return (
        '<figure class="media-item" style="--span:' + row.spans[idx] + '">' +
          '<img src="' + esc(m.src) + '" width="' + m.w + '" height="' + m.h + '" alt="' + esc(m.alt) + '" loading="lazy" decoding="async">' +
        '</figure>'
      );
    }).join('');
    return '<div class="media-row media-row--' + row.kind + '">' + items + '</div>';
  }

  function renderSection(section) {
    var count = section.groups.reduce(function (n, g) { return n + g.media.length; }, 0);
    var head = section.title
      ? '<header class="section-head">' +
          '<h3 class="section-title">' + esc(section.title) + '</h3>' +
          '<span class="section-count" aria-hidden="true">' + String(count).padStart(2, '0') + '</span>' +
        '</header>'
      : '';
    var groups = section.groups.map(function (g) {
      var label = g.label ? '<h4 class="group-label">' + esc(g.label) + '</h4>' : '';
      var rows = layoutRows(g.media).map(renderRow).join('');
      return '<div class="group">' + label + '<div class="group-media">' + rows + '</div></div>';
    }).join('');
    return (
      '<section class="project-section' + (section.title ? '' : ' project-section--plain') + '" aria-label="' + esc(section.title || 'Images') + '">' +
        head + groups +
      '</section>'
    );
  }

  /* ------------------------------------------------------------------ */
  /* Singolo in evidenza (dato "feature" del progetto, es. pupa.mp3 →    */
  /* "pu pa"): cover quadrata con il CD infilato dietro; al passaggio    */
  /* del cursore (o con il focus da tastiera) il CD rotola fuori e fa    */
  /* un giro di 360°, mostrandosi per intero.                            */
  /* ------------------------------------------------------------------ */

  function renderFeature(f) {
    if (!f || !f.cover || !f.disc) return '';
    var title = f.title || '';
    return (
      '<section class="project-section project-section--single" aria-label="' + esc(title || 'Single') + '">' +
        '<header class="section-head">' +
          '<h3 class="section-title">' + esc(title) + '</h3>' +
          (f.count ? '<span class="section-count" aria-hidden="true">' + esc(f.count) + '</span>' : '') +
        '</header>' +
        '<div class="single" data-single tabindex="0" role="group" aria-label="' + esc(title || 'Single') + ': cover and CD. Hover to roll out the CD">' +
          // 29/12: spezzone della canzone al passaggio del cursore sul CD (es. pupa.mp3 → Pu Pa)
          (f.audio ? '<audio class="single-audio" preload="none" src="' + esc(f.audio.src) + '" data-audio-duration="' + (f.audio.duration || 10) + '"></audio>' : '') +
          '<div class="single-pair">' +
            '<figure class="single-cover">' +
              '<img src="' + esc(f.cover.src) + '" width="' + f.cover.w + '" height="' + f.cover.h + '" alt="' + esc(f.cover.alt) + '" decoding="async">' +
            '</figure>' +
            '<figure class="single-disc">' +
              '<img src="' + esc(f.disc.src) + '" width="' + f.disc.w + '" height="' + f.disc.h + '" alt="' + esc(f.disc.alt) + '" decoding="async">' +
            '</figure>' +
          '</div>' +
        '</div>' +
      '</section>'
    );
  }

  /* ------------------------------------------------------------------ */
  /* Pagina a blocchi (dato "blocks", es. Eva Bloo / INRI): sezioni     */
  /* numerate in stile pupa.mp3 — numero e titolo sopra la riga nera,   */
  /* testo, poi il contenuto: schede con disco (singles), videoclip     */
  /* YouTube, video in loop, visori a scorrimento, polaroid impilate,   */
  /* copertina, griglia, crediti.                                       */
  /* ------------------------------------------------------------------ */

  function blockHead(b) {
    if (!b.title && !b.num) return '';
    return (
      '<header class="section-head">' +
        '<h3 class="section-title">' +
          (b.num ? '<span class="inri-num">' + esc(b.num) + '</span> ' : '') + esc(b.title || '') +
        '</h3>' +
      '</header>'
    );
  }

  // Pila di polaroid (prima sezione "Behind the Scenes", da 29/12 dentro 03 Dio Noodo):
  // all'inizio se ne vede 1, ogni clic ne aggiunge una sopra ruotata di poco, contatore sotto.
  function polaroidsHTML(images, label) {
    return (
      '<div class="inri-polaroids" data-polaroids tabindex="0" role="button" aria-label="' + esc((label || 'Polaroids') + ': click to add the next one on top') + '">' +
        '<div class="inri-polaroid-pile">' +
          images.map(function (im, i) {
            return (
              '<figure class="inri-polaroid' + (i === 0 ? ' is-shown' : '') + '" data-polaroid>' +
                '<img src="' + esc(im.src) + '" width="' + im.w + '" height="' + im.h + '" alt="' + esc(im.alt) + '" loading="lazy" decoding="async">' +
              '</figure>'
            );
          }).join('') +
        '</div>' +
        // 28/12: "togli la scritta sotto le polaroid 'click to...'" → resta solo il contatore
        '<div class="viewer-meta inri-polaroid-meta">' +
          '<p class="viewer-count" data-polaroid-count aria-live="polite">01 / ' + pad2(images.length) + '</p>' +
        '</div>' +
      '</div>'
    );
  }

  function renderBlocks(blocks) {
    if (!blocks || !blocks.length) return '';
    return blocks.map(function (b) {
      if (!b) return '';
      // citazione in corsivo centrata come quella di pupa.mp3 prima dei CD (blocco "quote")
      if (b.kind === 'quote') {
        return b.text ? '<p class="project-desc project-text project-desc--italic">' + esc(b.text) + '</p>' : '';
      }
      var inner = '';
      if (b.kind === 'singles' && b.items) {
        inner = '<div class="inri-singles">' + b.items.map(function (it) {
          var disc = it.disc
            ? '<figure class="single-disc"><img src="' + esc(it.disc.src) + '" width="' + it.disc.w + '" height="' + it.disc.h + '" alt="' + esc(it.disc.alt) + '" decoding="async"></figure>'
            : '<figure class="single-disc single-disc--blue" role="img" aria-label="Blue CD"><span class="cd"><span class="cd-shine"></span><span class="cd-hub"></span></span></figure>';
          return (
            '<section class="inri-single" aria-label="' + esc(it.title) + '">' +
              '<header class="section-head">' +
                '<h3 class="section-title">' + esc(it.title) + '</h3>' +
                '<span class="section-count" aria-hidden="true">' + esc(it.n) + '</span>' +
              '</header>' +
              '<div class="single" data-single tabindex="0" role="group" aria-label="' + esc(it.title + ': cover and CD. Hover to roll out the CD') + '">' +
                // 29/12: spezzone della canzone al passaggio del cursore sul CD (anteprima
                // Spotify di 30s, se ne ascoltano i primi ~10s con dissolvenza)
                (it.audio ? '<audio class="single-audio" preload="none" src="' + esc(it.audio.src) + '" data-audio-duration="' + (it.audio.duration || 10) + '"></audio>' : '') +
                '<div class="single-pair">' +
                  '<figure class="single-cover"><img src="' + esc(it.cover.src) + '" width="' + it.cover.w + '" height="' + it.cover.h + '" alt="' + esc(it.cover.alt) + '" decoding="async"></figure>' +
                  disc +
                '</div>' +
              '</div>' +
              // 29/12: "togli simbolino" → niente altoparlante accanto al nome della carta
              (it.card ? '<p class="inri-card-name">' + esc(it.card) + '</p>' : '') +
            '</section>'
          );
        }).join('') + '</div>' +
          // crediti sotto le cover dei tre singoli, una volta sola sotto tutto il blocco
          (b.caption ? '<p class="video-caption inri-credits-caption">' + esc(b.caption) + '</p>' : '');
      } else if (b.kind === 'clip') {
        var yt = b.youtube;
        inner =
          (yt && yt.id
            ? '<figure class="inri-clip">' +
                '<iframe src="https://www.youtube-nocookie.com/embed/' + esc(yt.id) + '" title="' + esc(yt.title || b.title || 'Video') + '" loading="lazy" allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>' +
                (yt.caption ? '<figcaption class="video-caption">' + esc(yt.caption) + '</figcaption>' : '') +
              '</figure>'
            : '') +
          (b.gallery && b.gallery.images && b.gallery.images.length ? viewerHTML(b.gallery.images, false, (b.title || 'Images')) : '') +
          // polaroid dentro la sezione (es. 03 Dio Noodo): sotto il video e i suoi crediti
          (b.polaroids && b.polaroids.images && b.polaroids.images.length ? polaroidsHTML(b.polaroids.images, 'Polaroids') : '');
      } else if (b.kind === 'loops') {
        inner =
          (b.loops && b.loops.length
            ? // 29/12: slider su mobile come il carosello Video di pupa.mp3 → i 3 video stanno
              // dentro .inri-loops-track (su desktop resta la griglia di 3 colonne)
              '<div class="inri-loops" data-loops data-index="0" tabindex="0" role="group" aria-label="' + esc((b.title || 'Video') + ': swipe left or right to move between the videos') + '">' +
                '<div class="inri-loops-track" data-loops-track>' +
                  b.loops.map(function (v, vi) {
                    return (
                      '<figure class="inri-loop' + (vi === 0 ? ' is-active' : '') + '">' +
                        '<video muted loop playsinline autoplay preload="metadata" poster="' + esc(v.poster) + '" width="' + v.w + '" height="' + v.h + '" aria-label="' + esc(v.alt || 'Video') + '" tabindex="-1" disablepictureinpicture>' +
                          '<source src="' + esc(v.src) + '" type="video/mp4">' +
                        '</video>' +
                      '</figure>'
                    );
                  }).join('') +
                '</div>' +
              '</div>' +
              // didascalia sotto i video (es. Art Attack: "Visuals, directed and edited by Icymira")
              (b.caption ? '<p class="video-caption inri-loops-caption">' + esc(b.caption) + '</p>' : '')
            : '') +
          (b.gallery && b.gallery.images && b.gallery.images.length ? viewerHTML(b.gallery.images, false, (b.title || 'Images')) : '');
      } else if (b.kind === 'polaroids' && b.images && b.images.length) {
        inner = polaroidsHTML(b.images, 'Polaroids');
      } else if (b.kind === 'gallery') {
        if (b.images && b.images.length) {
          // 29/12: "rimescola l'ordine delle immagini di promo, mantenendo la prima che ti ho
          // detto": se il blocco ha "shuffle", la prima foto resta al suo posto (01.jpg) e le
          // altre si mescolano a ogni apertura della pagina (Fisher-Yates sugli indici 1..n-1)
          var gImgs = b.images.slice();
          if (b.shuffle && gImgs.length > 2) {
            for (var si = gImgs.length - 1; si > 1; si--) {
              var sj = 1 + Math.floor(Math.random() * si);
              var tmp = gImgs[si]; gImgs[si] = gImgs[sj]; gImgs[sj] = tmp;
            }
          }
          inner = viewerHTML(gImgs, false, (b.title || 'Images'));
        } else {
          inner = '<div class="inri-placeholder inri-placeholder--wide" role="img" aria-label="' + esc((b.placeholder || 'Images') + ' — coming soon') + '"><span>' + esc(b.placeholder || 'Images') + '</span></div>';
        }
      } else if (b.kind === 'cover' && b.image) {
        inner =
          '<figure class="inri-epcover">' +
            '<img src="' + esc(b.image.src) + '" width="' + b.image.w + '" height="' + b.image.h + '" alt="' + esc(b.image.alt) + '" loading="lazy" decoding="async">' +
            // crediti sotto la copertina dell'EP, a filo sinistro della copertina
            (b.caption ? '<figcaption class="video-caption inri-credits-caption">' + esc(b.caption) + '</figcaption>' : '') +
          '</figure>';
      } else if (b.kind === 'grid' && b.items) {
        // celle della griglia (es. Venice): immagine, video (autoplay muto in loop, come i
        // video di Art Attack; il primo visual disponibile è "INRI") o segnaposto col nome
        var gridHasVideo = b.items.some(function (it) { return it.video; });
        inner = '<div class="inri-grid"' + (gridHasVideo ? ' data-loops' : '') + '>' + b.items.map(function (it) {
          var media;
          if (it.video) {
            media =
              '<video muted loop playsinline autoplay preload="metadata" poster="' + esc(it.video.poster) + '" width="' + it.video.w + '" height="' + it.video.h + '" aria-label="' + esc(it.video.alt || it.name) + '" tabindex="-1" disablepictureinpicture>' +
                '<source src="' + esc(it.video.src) + '" type="video/mp4">' +
              '</video>';
          } else if (it.image) {
            media = '<img src="' + esc(it.image.src) + '" width="' + it.image.w + '" height="' + it.image.h + '" alt="' + esc(it.image.alt) + '" loading="lazy" decoding="async">';
          } else {
            media = '<div class="inri-placeholder inri-placeholder--cell" role="img" aria-label="' + esc(it.name + ' — coming soon') + '"></div>';
          }
          return (
            '<figure class="inri-grid-item' + (it.video ? ' inri-grid-item--video' : '') + '">' +
              media +
              '<figcaption class="inri-grid-name">' + esc(it.name) + '</figcaption>' +
            '</figure>'
          );
        }).join('') + '</div>' +
          // crediti della sezione Visuals (29/12: "Directed & edited by: Ufficio Pupa")
          (b.caption ? '<p class="video-caption inri-credits-caption">' + esc(b.caption) + '</p>' : '');
      } else if (b.kind === 'credits' && b.credits) {
        inner = '<dl class="inri-credits">' + b.credits.map(function (c) {
          return '<div class="inri-credit"><dt>' + esc(c.role) + '</dt><dd>' + esc(c.name) + '</dd></div>';
        }).join('') + '</dl>';
      }
      if (!inner) return '';
      return (
        '<section class="project-section project-section--inri' + (b.text ? ' inri-has-text' : '') + '" aria-label="' + esc(b.title || (b.kind === 'singles' ? 'Singles' : 'Section')) + '">' +
          blockHead(b) +
          (b.text ? '<p class="inri-text">' + esc(b.text) + '</p>' : '') +
          inner +
        '</section>'
      );
    }).join('');
  }

  // Polaroid impilate (blocco "polaroids", es. INRI → 05 Behind the Scenes): all'inizio si vede
  // la prima; ogni clic ne aggiunge un'altra sopra (leggermente ruotata), fino all'ultima; poi
  // si ricomincia. Tasti Invio/Spazio con il focus; contatore "01 / 13".
  function initPolaroids(el) {
    var figs = Array.prototype.slice.call(el.querySelectorAll('[data-polaroid]'));
    var count = el.querySelector('[data-polaroid-count]');
    var n = figs.length;
    if (!n) return null;
    var ndx = 1;  // quante ne sono mostrate (1..n)
    figs.forEach(function (f, i) {
      var rot = (((i * 37) % 7) - 3) * 0.8;   // da -2,4° a +2,4°
      var dx = (((i * 53) % 5) - 2) * 0.9;    // da -1,8% a +1,8%
      var dy = (((i * 29) % 5) - 2) * 0.6;
      f.style.transform = 'translate(' + dx + '%, ' + dy + '%) rotate(' + rot + 'deg)';
    });
    function paint() {
      figs.forEach(function (f, i) {
        f.classList.toggle('is-shown', i < ndx);
        f.style.zIndex = String(i + 1);
      });
      if (count) count.textContent = pad2(ndx) + ' / ' + pad2(n);
    }
    function next() {
      ndx = ndx >= n ? 1 : ndx + 1;
      paint();
    }
    function onClick() { next(); }
    function onKey(e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); next(); }
    }
    paint();
    el.addEventListener('click', onClick);
    el.addEventListener('keydown', onKey);
    return function cleanup() {
      el.removeEventListener('click', onClick);
      el.removeEventListener('keydown', onKey);
    };
  }

  /* ------------------------------------------------------------------ */
  /* Sezione di solo testo con titolo (dato "notes", es. Eva Bloo /     */
  /* INRI → "Concept + Aesthetic" prima delle cover dei singoli):        */
  /* intestazione come le altre sezioni (riga sopra, titolo) e sotto i   */
  /* paragrafi nello stesso stile dei testi di spiegazione (tondo,       */
  /* 16–19px, max 640px, a sinistra).                                    */
  /* ------------------------------------------------------------------ */

  function renderNotes(notes) {
    if (!notes || !notes.length) return '';
    return notes.map(function (n) {
      if (!n || !n.title || !n.paragraphs || !n.paragraphs.length) return '';
      return (
        '<section class="project-section project-section--note" aria-label="' + esc(n.title) + '">' +
          '<header class="section-head">' +
            '<h3 class="section-title">' + esc(n.title) + '</h3>' +
          '</header>' +
          '<div class="note-text">' +
            n.paragraphs.map(function (par) { return '<p>' + esc(par) + '</p>'; }).join('') +
          '</div>' +
        '</section>'
      );
    }).join('');
  }

  /* ------------------------------------------------------------------ */
  /* Sezioni per canzone (dato "songs", es. Eva Bloo / INRI → Corri     */
  /* cavalla, Art Attack, Dio Noodo): una sezione per canzone, con il   */
  /* titolo sopra la riga e, sotto, il nome della carta in grassetto,    */
  /* il breve testo, la cover (240px) e gli eventuali video visual in    */
  /* fila (in Art Attack i 3 della cartella "Video Visual"; 27/12:      */
  /* "Togliamo la sezione singoli e dedichiamone una per ogni canzone … */
  /* Inseriamo i tre video visual che ci sono nella cartella").          */
  /* ------------------------------------------------------------------ */

  function renderSongs(songs) {
    if (!songs || !songs.length) return '';
    return songs.map(function (sg) {
      if (!sg || !sg.title || !sg.cover) return '';
      var yt = sg.youtube && sg.youtube.id
        ? '<div class="song-videos song-videos--one">' +
            '<figure class="song-video song-video--embed">' +
              '<iframe src="https://www.youtube-nocookie.com/embed/' + esc(sg.youtube.id) + '" title="' + esc(sg.youtube.title || sg.title) + '" loading="lazy" allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>' +
            '</figure>' +
          '</div>'
        : '';
      var vids = sg.videos && sg.videos.length
        ? '<div class="song-videos' + (sg.videos.length === 1 ? ' song-videos--one' : '') + '">' +
            sg.videos.map(function (v) {
              return (
                '<figure class="song-video">' +
                  '<video class="video" controls playsinline preload="metadata" poster="' + esc(v.poster) + '" width="' + v.w + '" height="' + v.h + '" aria-label="' + esc(v.alt || 'Video') + '">' +
                    '<source src="' + esc(v.src) + '" type="video/mp4">' +
                  '</video>' +
                '</figure>'
              );
            }).join('') +
          '</div>'
        : '';
      return (
        '<section class="project-section project-section--song" aria-label="' + esc(sg.title) + '">' +
          '<header class="section-head">' +
            '<h3 class="section-title">' + esc(sg.title) + '</h3>' +
          '</header>' +
          '<div class="song-info">' +
            (sg.card ? '<p class="song-card">' + esc(sg.card) + '</p>' : '') +
            (sg.text ? '<p class="song-text">' + esc(sg.text) + '</p>' : '') +
          '</div>' +
          '<figure class="song-cover">' +
            '<img src="' + esc(sg.cover.src) + '" width="' + sg.cover.w + '" height="' + sg.cover.h + '" alt="' + esc(sg.cover.alt) + '" loading="lazy" decoding="async">' +
          '</figure>' +
          yt +
          vids +
        '</section>'
      );
    }).join('');
  }

  /* ------------------------------------------------------------------ */
  /* Visore immagini (gallery: "slideshow"): una foto alla volta,        */
  /* clic a destra = successiva, clic a sinistra = precedente.           */
  /* ------------------------------------------------------------------ */

  var viewerCleanups = [];

  // Tutte le immagini del progetto: prima la copertina, poi il resto.
  function projectSlides(p) {
    // Nei progetti "sticker" (Meraviglioso Podcast: adesivo/logo) e "booklet" (Amore Genetliaco:
    // la foto sta da sola sopra, sotto c'è il libretto da sfogliare) la copertina sta fuori
    // dal visore: le diapositive (o le pagine del libretto) sono solo quelle della galleria.
    var slides = (p.gallery === 'sticker' || p.gallery === 'booklet')
      ? []
      : [{ type: 'image', src: p.cover.src, w: p.cover.w, h: p.cover.h, alt: p.cover.alt }];
    p.sections.forEach(function (section) {
      section.groups.forEach(function (group) {
        group.media.forEach(function (item) { if (item.type === 'image') slides.push(item); });
      });
    });
    return slides;
  }

  function pad2(n) { return String(n).padStart(2, '0'); }

  /* ------------------------------------------------------------------ */
  /* Sezione Video (dato "videos" del progetto, es. pupa.mp3 → "Video"  */
  /* dopo i CD): carosello orizzontale a due elementi. Il video        */
  /* centrale è grande, a piena opacità e con i controlli nativi;      */
  /* l'altro sta di fianco (a destra all'inizio, poi a sinistra), più  */
  /* piccolo, al 40% di opacità e visibile solo in parte. Un clic sul  */
  /* video laterale lo porta al centro in 0,6s senza avviarlo          */
  /* (26/12: "Trasformali in un carosello orizzontale a due elementi…")*/
  /* ------------------------------------------------------------------ */

  // "text" (facoltativo) è il testo di spiegazione della sezione (es. pupa.mp3: "Two singles
  // translated into moving images…"): sta dentro la sezione, sotto la riga del titolo
  // (26/12: "invertiamo gli ordini: sopra la riga il titolo e sotto il testo").
  function renderVideos(v, text) {
    if (!v || !v.items || !v.items.length) return '';
    text = text || '';
    var items = v.items.map(function (m, i) {
      var active = i === 0;
      var label = m.caption || m.alt || 'Video';
      return (
        '<figure class="video-item' + (active ? ' is-active' : '') + '" data-video-item data-caption="' + esc(m.caption || '') + '">' +
          // i controlli nativi solo sul video centrale (all'inizio il primo)
          '<video class="video" ' + (active ? 'controls ' : '') + 'playsinline preload="metadata" poster="' + esc(m.poster) + '" width="' + m.w + '" height="' + m.h + '" aria-label="' + esc(m.alt || 'Video') + '">' +
            '<source src="' + esc(m.src) + '" type="video/mp4">' +
          '</video>' +
          // velo trasparente cliccabile (solo sul video laterale, così non parte la riproduzione)
          '<button class="video-pick" type="button" data-video-pick aria-label="' + esc('Show in the centre: ' + label) + '"></button>' +
        '</figure>'
      );
    }).join('');
    var first = v.items[0];
    return (
      '<section class="project-section project-section--videos' + (text ? ' project-section--has-text' : '') + '" aria-label="' + esc(v.title || 'Video') + '">' +
        '<header class="section-head">' +
          '<h3 class="section-title">' + esc(v.title || 'Video') + '</h3>' +
          '<span class="section-count" aria-hidden="true">' + pad2(v.items.length) + '</span>' +
        '</header>' +
        (text ? '<p class="project-desc project-text--plain">' + esc(text) + '</p>' : '') +
        '<div class="video-carousel" data-videos data-index="0" tabindex="0" role="group" aria-roledescription="carousel" aria-label="' + esc(v.title || 'Video') + ': click the video at the side, use the left and right arrow keys, or swipe, to bring it to the centre">' +
          '<div class="video-track" data-video-track>' + items + '</div>' +
          '<p class="video-caption" data-video-caption aria-live="polite">' + esc(first.caption || '') + '</p>' +
        '</div>' +
      '</section>'
    );
  }

  // Visore: una foto alla volta, in dissolvenza (parte riutilizzabile: il visore + il contatore
  // sotto; usato dalle sezioni showcase di pupa.mp3, dai progetti "slideshow" e dai blocchi di INRI).
  function viewerHTML(slides, coverInViewer, label) {
    var figures = slides.map(function (m, i) {
      // diapositiva video (es. Pupa x Luigi Pensa: il video è la prima cosa che si vede):
      // si comporta come una gif — muto, in loop, senza controlli (non si può fermare), parte
      // da solo quando la diapositiva è attiva; stesso formato delle foto (3:4)
      if (m.type === 'video') {
        return (
          '<figure class="viewer-slide viewer-slide--video' + (i === 0 ? ' is-active' : '') + '" data-slide' + (i === 0 ? '' : ' aria-hidden="true"') + '>' +
            '<video class="viewer-video" muted loop playsinline preload="auto" poster="' + esc(m.poster) + '" width="' + m.w + '" height="' + m.h + '" aria-label="' + esc(m.alt || 'Video') + '" tabindex="-1" disablepictureinpicture>' +
              '<source' + (i === 0 ? ' src="' + esc(m.src) + '"' : ' data-src="' + esc(m.src) + '"') + ' type="video/mp4">' +
            '</video>' +
          '</figure>'
        );
      }
      // La prima immagine si carica subito; le altre vengono caricate man mano
      // da initViewer (quelle vicine alla diapositiva attiva e poi tutte in sottofondo):
      // con gli archivi da 80 foto si evita di scaricare tutto in un colpo.
      return (
        '<figure class="viewer-slide' + (i === 0 ? ' is-active' : '') + '" data-slide' + (i === 0 && coverInViewer ? ' data-cover-slide' : '') + (m.caption ? ' data-caption="' + esc(m.caption) + '"' : '') + (i === 0 ? '' : ' aria-hidden="true"') + '>' +
          '<img' + (i === 0 ? ' src="' + esc(m.src) + '"' : ' data-src="' + esc(m.src) + '"') + ' width="' + m.w + '" height="' + m.h + '" alt="' + esc(m.alt) + '" decoding="async"' + (i === 0 ? ' fetchpriority="high"' : '') + '>' +
        '</figure>'
      );
    }).join('');
    return (
      '<div class="viewer" data-viewer tabindex="0" role="group" aria-label="' + esc(label || 'Images') + ': click the right or left side of the picture, or use the left and right arrow keys">' +
        '<div class="viewer-stage">' + figures + '</div>' +
        '<button class="viewer-zone viewer-zone--prev" type="button" data-viewer-prev aria-label="Previous image"><span aria-hidden="true">←</span></button>' +
        '<button class="viewer-zone viewer-zone--next" type="button" data-viewer-next aria-label="Next image"><span aria-hidden="true">→</span></button>' +
      '</div>' +
      // Sotto il visore: contatore a sinistra, didascalia (se l'immagine ha un nome di persona) a destra
      '<div class="viewer-meta">' +
        '<p class="viewer-count" data-viewer-count aria-live="polite">' + pad2(1) + ' / ' + pad2(slides.length) + '</p>' +
        '<p class="viewer-caption' + (slides[0].caption ? '' : ' is-empty') + '" data-viewer-caption>' + esc(slides[0].caption || '') + '</p>' +
      '</div>'
    );
  }

  // Visore con intestazione di sezione (showcase di pupa.mp3, progetti "slideshow").
  // "text" (facoltativo) è il testo di spiegazione della sezione (es. pupa.mp3:
  // "Designed to be worn at home…"): sta dentro la sezione, sotto la riga del titolo.
  function renderViewerSection(slides, coverInViewer, label, title, text) {
    text = text || '';
    return (
      '<section class="project-section project-section--viewer' + (title ? ' project-section--titled' : '') + (text ? ' project-section--has-text' : '') + '" aria-label="' + esc(label || 'Images') + '">' +
        (title
          ? '<header class="section-head">' +
              '<h3 class="section-title">' + esc(title) + '</h3>' +
              '<span class="section-count" aria-hidden="true">' + pad2(slides.length) + '</span>' +
            '</header>'
          : '') +
        (text ? '<p class="project-desc project-text--plain">' + esc(text) + '</p>' : '') +
        viewerHTML(slides, coverInViewer, label) +
      '</section>'
    );
  }

  function renderSlideshow(p) {
    return renderViewerSection(projectSlides(p), p.gallery === 'slideshow', 'Images');
  }

  // Testo di spiegazione prima di un blocco (dato "texts", es. pupa.mp3 → prima dei CD e
  // prima dei Video). Con style "italic": grande, peso medio, centrato, corsivo (.project-text).
  // Senza style: come la descrizione a inizio pagina (tondo, 16–19px, peso 400, max 640px, a
  // sinistra: .project-text--plain).
  // "where" indica il blocco davanti a cui va: "features" (CD), "videos", "showcases", "sections".
  function textEntry(p, where) {
    return (p.texts || []).filter(function (t) { return t && t.before === where; })[0] || null;
  }

  function textBefore(p, where) {
    var found = textEntry(p, where);
    if (!found || !found.text) return '';
    // style "italic" o "center": testo grande centrato in cima al corpo (.project-text);
    // "center" lo rende tondo e con righe corte (29/12: es. il secondo testo di pupa.mp3)
    var cls = (found.style === 'italic' || found.style === 'center')
      ? 'project-desc project-text project-desc--italic' + (found.style === 'center' ? ' project-text--center' : '')
      : 'project-desc project-text--plain';
    return '<p class="' + cls + '">' + esc(found.text) + '</p>';
  }

  // Testo di spiegazione senza style "italic" (stile descrizione a inizio pagina, es. prima
  // dei Video in pupa.mp3): lo restituisce come testo semplice, da passare alla sezione che
  // lo mostra sotto la riga del titolo; '' se non c'è.
  function plainText(p, where) {
    var found = textEntry(p, where);
    return (found && found.text && found.style !== 'italic') ? found.text : '';
  }

  // Sezioni con intestazione + visore (dato "showcases", es. pupa.mp3 → "Merchandising" e
  // "Pupa x Giuseppe Zanotti" dopo i Video): lo stesso visore in dissolvenza di M:A,M,M,A
  // (una foto alla volta, clic a destra/sinistra, frecce al passaggio del cursore, tasti ← →
  // swipe, contatore 01 / N).
  function renderShowcase(sc) {
    if (!sc || !sc.media || !sc.media.length) return '';
    // eventuale testo di spiegazione della sezione (es. "Designed to be worn at home…"):
    // come la descrizione a inizio pagina (tondo, grassetto), sotto la riga del titolo
    return renderViewerSection(sc.media, false, sc.title || 'Images', sc.title || null, sc.text || '');
  }

  // Carosello iniziale del progetto (dato "carousel"): la striscia lunga con le foto affiancate
  // (es. pupa.mp3 → "Pupe pose": 11 foto 4:5 da 1082×1350 = 11902×1350). Il riquadro è 4:5 e
  // mostra una foto alla volta; la striscia scorre da sola da destra a sinistra di una foto ogni
  // 2,6s (26/12: "vorrei fosse leggermente più veloce", prima 3,2s), in loop continuo (grazie a
  // una seconda copia identica della striscia). Clic, frecce, tasti e swipe per muoversi a mano.
  // Nessuna didascalia, contatore 01 / N.
  var CAROUSEL_AUTOPLAY_MS = 2600;
  var CAROUSEL_SLIDE_MS = 900;   // durata della transizione CSS di .viewer-track
  function renderCarousel(car) {
    if (!car || !car.strip) return '';
    var n = car.count || 1;
    var s = car.strip;
    return (
      '<section class="project-section project-section--viewer project-section--carousel" aria-label="' + esc(car.label || 'Images') + '">' +
        '<div class="viewer viewer--strip" data-carousel data-count="' + n + '" data-autoplay="' + CAROUSEL_AUTOPLAY_MS + '" tabindex="0" role="group" aria-label="' + esc(car.label || 'Images') + ': click the right or left side of the picture, or use the left and right arrow keys">' +
          '<div class="viewer-stage">' +
            '<div class="viewer-track" data-track>' +
              '<img class="viewer-strip-img" src="' + esc(s.src) + '" width="' + s.w + '" height="' + s.h + '" alt="' + esc(s.alt || '') + '" decoding="async" fetchpriority="high" draggable="false">' +
              '<img class="viewer-strip-img" src="' + esc(s.src) + '" width="' + s.w + '" height="' + s.h + '" alt="" aria-hidden="true" decoding="async" draggable="false">' +
            '</div>' +
          '</div>' +
          '<button class="viewer-zone viewer-zone--prev" type="button" data-viewer-prev aria-label="Previous image"><span aria-hidden="true">←</span></button>' +
          '<button class="viewer-zone viewer-zone--next" type="button" data-viewer-next aria-label="Next image"><span aria-hidden="true">→</span></button>' +
        '</div>' +
      '</section>'
    );
  }

  // Libretto ("gallery": "booklet", es. Amore Genetliaco): libro aperto a doppia pagina.
  // Le pagine della galleria sono riunite in fogli (fronte = pagina dispari, retro = pari):
  // girando un foglio attorno al dorso (rotateY) si scopre lo spread successivo.
  // Chiuso si vede la copertina (pag. 1) da sola a destra; alla fine la quarta (pag. 44) a sinistra.
  function bookLabel(state, n) {
    var left = state > 0 ? 2 * state : 0;
    var right = 2 * state + 1 <= n ? 2 * state + 1 : 0;
    if (left && right) return pad2(left) + '–' + pad2(right) + ' / ' + pad2(n);
    return pad2(left || right) + ' / ' + pad2(n);
  }

  function renderBook(p) {
    // pagine: il libretto del progetto (p.book: gallery "booklet" o sezione "book") oppure,
    // per i progetti "booklet", tutte le immagini di galleria
    var pages = (p.book && p.book.length) ? p.book : projectSlides(p);
    var n = pages.length;
    var leaves = Math.ceil(n / 2);
    // rapporto dello spread (due pagine affiancate), es. A5 → 1.4095, Ricettario (481×609) → 1.5796
    var spread = (n && pages[0].h) ? (2 * pages[0].w / pages[0].h) : 1.4095;
    // libri con pagine quasi bianche (dato "white"): ombra leggera sotto i fogli in vista
    var hasWhite = pages.some(function (m) { return !!m.white; });
    function partImgs(m, pageNo) {
      // subito copertina e primo spread (pagine 1–3); le altre man mano in initBook
      var eager = pageNo <= 3;
      var attr = eager ? 'src="' + esc(m.src) + '"' : 'data-src="' + esc(m.src) + '"';
      return '<img ' + attr + ' data-page="' + pageNo + '" alt="" decoding="async"' + (pageNo === 1 ? ' fetchpriority="high"' : '') + '>';
    }
    // ogni faccia del foglio è divisa in due metà: parte interna (vicino alla piega) e parte
    // esterna (la metà libera, che si piega durante lo sfoglio)
    function face(cls, m, pageNo) {
      var imgs = partImgs(m, pageNo);
      return '<div class="book-face ' + cls + (m.white ? ' is-white' : '') + '" role="img" aria-label="' + esc(m.alt) + '">' +
          '<div class="book-part book-part--inner">' + imgs + '</div>' +
          '<div class="book-part book-part--outer">' + imgs + '</div>' +
        '</div>';
    }
    var html = '';
    for (var k = 1; k <= leaves; k++) {
      var front = pages[2 * k - 2];
      var back = pages[2 * k - 1];
      html +=
        '<div class="book-leaf" data-leaf="' + k + '" style="z-index:' + (leaves + 1 - k) + '">' +
          face('book-face--front', front, 2 * k - 1) +
          (back ? face('book-face--back', back, 2 * k) : '') +
        '</div>';
    }
    return (
      '<section class="project-section project-section--book" aria-label="Fanzine">' +
        '<div class="book is-shut' + (hasWhite ? ' book--paper' : '') + '" data-book data-pages="' + n + '" data-leaves="' + leaves + '" style="--book-spread:' + spread.toFixed(4) + '" tabindex="0" role="group" aria-label="Libretto: click the cover or the right page to turn forward, the left page to turn back">' +
          '<div class="book-pages">' + html +
            // 29/12: "nel progetto del ricettario aggiungi un simbolino, qualcosa che faccia
            // capire che quello è un libro e che si può sfogliare": badge in alto a destra
            // (libro aperto con freccia che gira la pagina), non cliccabile (i clic passano
            // alle zone del libro)
            (p.bookHint
              ? '<span class="book-hint" role="img" aria-label="Open the book and flip through the pages" title="Open the book and flip through the pages"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M11.5 6.7C9.6 5.5 7.2 5.2 4.5 5.5v11.3c2.7-.3 5.1 0 7 1.2 1.9-1.2 4.3-1.5 7-1.2V5.5c-2.7-.3-5.1 0-7 1.2z"/><path d="M11.5 6.7V18"/><path d="M14.6 3.3c2.3.1 4.3 1 5.7 2.6"/><path d="M20.4 3.7l.1 2.4-2.4.1"/></svg></span>'
              : '') +
          '</div>' +
          '<button class="viewer-zone viewer-zone--prev" type="button" data-book-prev aria-label="Previous pages"><span aria-hidden="true">←</span></button>' +
          '<button class="viewer-zone viewer-zone--next" type="button" data-book-next aria-label="Next pages"><span aria-hidden="true">→</span></button>' +
          // alla fine (quarta di copertina a sinistra) nello spazio libero a destra compare il tasto per ricominciare
          '<button class="text-btn book-restart" type="button" data-book-restart>↺ Read again</button>' +
        '</div>' +
        '<div class="viewer-meta">' +
          '<p class="viewer-count" data-book-count aria-live="polite">' + bookLabel(0, n) + '</p>' +
        '</div>' +
      '</section>'
    );
  }

  // Progetti con una sola opera (gallery: "single"): immagini extra mostrate sotto la copertina,
  // alla stessa larghezza ridotta (es. Simbiosi: la foto dell'opera in mostra).
  function renderExtras(p) {
    var items = [];
    p.sections.forEach(function (section) {
      section.groups.forEach(function (group) {
        group.media.forEach(function (item) { if (item.type === 'image') items.push(item); });
      });
    });
    if (!items.length) return '';
    return '<div class="project-extras">' + items.map(function (m) {
      return (
        '<figure class="project-extra">' +
          '<img src="' + esc(m.src) + '" width="' + m.w + '" height="' + m.h + '" alt="' + esc(m.alt) + '" loading="lazy" decoding="async">' +
        '</figure>'
      );
    }).join('') + '</div>';
  }

  function teardownViewers() {
    viewerCleanups.forEach(function (fn) { try { fn(); } catch (e) { /* ignora */ } });
    viewerCleanups = [];
    // i video della sezione "Video" si fermano quando si cambia progetto o si chiude la pagina
    Array.prototype.forEach.call(overlayContent.querySelectorAll('video'), function (v) {
      try { v.pause(); } catch (e) { /* ignora */ }
    });
  }

  function setupViewers() {
    teardownViewers();
    Array.prototype.forEach.call(overlayContent.querySelectorAll('[data-viewer]'), function (viewer) {
      var cleanup = initViewer(viewer);
      if (cleanup) viewerCleanups.push(cleanup);
    });
    Array.prototype.forEach.call(overlayContent.querySelectorAll('[data-carousel]'), function (carousel) {
      var cleanup = initCarousel(carousel);
      if (cleanup) viewerCleanups.push(cleanup);
    });
    Array.prototype.forEach.call(overlayContent.querySelectorAll('[data-videos]'), function (videos) {
      var cleanup = initVideos(videos);
      if (cleanup) viewerCleanups.push(cleanup);
    });
    Array.prototype.forEach.call(overlayContent.querySelectorAll('[data-book]'), function (book) {
      var cleanup = initBook(book);
      if (cleanup) viewerCleanups.push(cleanup);
    });
    // video in loop dei blocchi (es. INRI → 03 Art Attack): muti, partono da soli (come gif)
    Array.prototype.forEach.call(overlayContent.querySelectorAll('[data-loops] video'), function (v) {
      try {
        v.muted = true;
        var pr = v.play();
        if (pr && pr.catch) pr.catch(function () { /* autoplay bloccato: resta il poster */ });
      } catch (e) { /* ignora */ }
    });
    // polaroid impilate (es. INRI → 05 Behind the Scenes)
    Array.prototype.forEach.call(overlayContent.querySelectorAll('[data-polaroids]'), function (pol) {
      var cleanupP = initPolaroids(pol);
      if (cleanupP) viewerCleanups.push(cleanupP);
    });
    // spezzone della canzone al passaggio del cursore sul CD (es. Eva Bloo / INRI)
    var cleanupS = initSinglesAudio(overlayContent);
    if (cleanupS) viewerCleanups.push(cleanupS);
    // slider dei video in loop su mobile (es. INRI → 02 Art Attack), come i video di pupa.mp3
    Array.prototype.forEach.call(overlayContent.querySelectorAll('.inri-loops[data-loops]'), function (loops) {
      var cleanupL = initLoopsSlider(loops);
      if (cleanupL) viewerCleanups.push(cleanupL);
    });
  }

  // Video in loop a slider orizzontale su mobile (es. INRI → Art Attack), stessa logica e
  // stesso effetto del carosello Video di pupa.mp3: il video attivo è al centro (piena
  // opacità, scala 1), i laterali sono più piccoli (scala 0,84) e al 40% di opacità; si
  // scorre con il dito (swipe sinistra = successivo, destra = precedente) o toccando un
  // video laterale. Su desktop (≥900px) i video restano la griglia di 3 colonne: i gestori
  // non fanno nulla.
  function initLoopsSlider(loops) {
    var track = loops.querySelector('[data-loops-track]');
    var items = track ? Array.prototype.slice.call(track.querySelectorAll('.inri-loop')) : [];
    var n = items.length;
    if (!track || n < 2) return null;
    var mq = window.matchMedia('(max-width: 899px)');
    var index = 0;
    var touchX = 0;
    var touchY = 0;
    var suppressClickUntil = 0;

    function go(target) {
      target = Math.max(0, Math.min(n - 1, target));
      if (target === index) return;
      index = target;
      items.forEach(function (item, i) { item.classList.toggle('is-active', i === index); });
      loops.setAttribute('data-index', String(index));
    }
    function onTouchStart(e) {
      if (!mq.matches) return;
      if (e.touches && e.touches.length === 1) {
        touchX = e.touches[0].clientX;
        touchY = e.touches[0].clientY;
      }
    }
    function onTouchEnd(e) {
      if (!mq.matches || !e.changedTouches || !e.changedTouches.length) return;
      var dx = e.changedTouches[0].clientX - touchX;
      var dy = e.changedTouches[0].clientY - touchY;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.3) {
        suppressClickUntil = Date.now() + 400;
        if (dx < 0) go(index + 1); else go(index - 1);
      }
    }
    function onClick(e) {
      if (!mq.matches || Date.now() < suppressClickUntil) return;
      var item = e.target && e.target.closest ? e.target.closest('.inri-loop') : null;
      var i = items.indexOf(item);
      if (i >= 0 && i !== index) go(i);
    }
    function onKey(e) {
      if (!mq.matches) return;
      if (e.key === 'ArrowLeft') { e.preventDefault(); go(index - 1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); go(index + 1); }
    }

    items.forEach(function (item, i) { item.classList.toggle('is-active', i === 0); });
    loops.setAttribute('data-index', '0');
    loops.addEventListener('touchstart', onTouchStart, { passive: true });
    loops.addEventListener('touchend', onTouchEnd, { passive: true });
    loops.addEventListener('click', onClick);
    loops.addEventListener('keydown', onKey);
    return function cleanup() {
      loops.removeEventListener('touchstart', onTouchStart);
      loops.removeEventListener('touchend', onTouchEnd);
      loops.removeEventListener('click', onClick);
      loops.removeEventListener('keydown', onKey);
    };
  }

  // Audio delle schede dei singoli (es. Eva Bloo / INRI): al passaggio del cursore sul CD parte
  // un breve spezzone (10s, con dissolvenza in apertura e chiusura) della canzone; quando il
  // cursore esce si ferma. Un solo brano alla volta. Solo su dispositivi con hover (mouse):
  // su touch nessun suono. Se il browser blocca l'autoplay (prima interazione sulla pagina)
  // il primo passaggio resta muto e i successivi funzionano.
  function initSinglesAudio(root) {
    if (!window.matchMedia || !window.matchMedia('(hover: hover)').matches) return null;
    var cards = Array.prototype.slice.call(root.querySelectorAll('.single'));
    var active = null;   // { card, audio, duration, timer, leaving }
    var MAX_VOL = 0.55, FADE_IN = 0.35, FADE_OUT = 1.2, LEAVE_MS = 180;
    function clearActive(pauseAudio) {
      if (!active) return;
      clearTimeout(active.timer);
      if (active.audio) {
        try { active.audio.pause(); active.audio.currentTime = 0; active.audio.volume = 0; } catch (e) {}
      }
      active = null;
    }
    function stop(immediate) {
      if (!active) return;
      if (immediate) { clearActive(true); return; }
      var a = active;
      active = null;
      clearTimeout(a.timer);
      var steps = 6, i = 0, startVol = a.audio.volume;
      a.timer = setInterval(function () {
        i++;
        a.audio.volume = Math.max(0, startVol * (1 - i / steps));
        if (i >= steps) {
          clearInterval(a.timer);
          try { a.audio.pause(); a.audio.currentTime = 0; } catch (e) {}
        }
      }, LEAVE_MS / steps);
    }
    function play(card) {
      var audio = card.querySelector('.single-audio');
      if (!audio) return;
      if (active && active.card === card) return;
      stop(true);
      var duration = parseFloat(audio.getAttribute('data-audio-duration')) || 10;
      audio.volume = 0;
      try { audio.currentTime = 0; } catch (e) {}
      var p = audio.play();
      if (p && p.catch) p.catch(function () { clearActive(false); });
      var st = { card: card, audio: audio, duration: duration, timer: 0 };
      active = st;
      var t0 = performance.now();
      function tick(now) {
        if (active !== st) return;
        var t = audio.currentTime || 0;
        var elapsed = (now - t0) / 1000;
        // dissolvenza in apertura (primi 0,35s), volume pieno, dissolvenza in chiusura
        // (ultimi 1,2s); lo spezzone si ferma a "duration" secondi
        var v = MAX_VOL;
        if (elapsed < FADE_IN) v = MAX_VOL * (elapsed / FADE_IN);
        else if (t > duration - FADE_OUT) v = MAX_VOL * Math.max(0, (duration - t) / FADE_OUT);
        audio.volume = Math.max(0, Math.min(1, v));
        if (t >= duration) { clearActive(true); return; }
        st.timer = requestAnimationFrame(tick);
      }
      st.timer = requestAnimationFrame(tick);
    }
    var handlers = [];
    cards.forEach(function (card) {
      if (!card.querySelector('.single-audio')) return;
      var onEnter = function () { play(card); };
      var onLeave = function () { if (active && active.card === card) stop(false); };
      card.addEventListener('mouseenter', onEnter);
      card.addEventListener('mouseleave', onLeave);
      handlers.push([card, onEnter, onLeave]);
    });
    if (!handlers.length) return null;
    return function cleanup() {
      stop(true);
      handlers.forEach(function (h) {
        h[0].removeEventListener('mouseenter', h[1]);
        h[0].removeEventListener('mouseleave', h[2]);
      });
    };
  }

  // Libretto: sfoglio a doppia pagina. state = numero di fogli girati (0 = copertina chiusa,
  // totale = quarta di copertina). Un clic a destra gira il foglio successivo, a sinistra lo
  // riapre; si può cliccare anche durante lo sfoglio (il foglio inverte da dove si trova).
  var BOOK_FLIP_MS = 980;  // apertura/chiusura circa 1 s (transizioni CSS .book-pages, foglio 1, .is-reclosing)
  function initBook(book) {
    var leaves = Array.prototype.slice.call(book.querySelectorAll('.book-leaf'));
    var totalLeaves = leaves.length;
    var n = parseInt(book.getAttribute('data-pages'), 10) || 0;
    var prev = book.querySelector('[data-book-prev]');
    var next = book.querySelector('[data-book-next]');
    var restart = book.querySelector('[data-book-restart]');
    var section = book.closest ? book.closest('.project-section--book') : null;
    var count = section ? section.querySelector('[data-book-count]') : null;
    var state = 0;
    var moving = {};      // fogli in movimento: numero foglio → direzione (1 avanti, -1 indietro)
    var closing = false;  // chiusura "Da capo" a cascata (i fogli tornano indietro uno dopo l'altro)
    var flipTimer = 0;
    var preloadTimer = 0;
    var recloseTimers = [];
    var suppressClickUntil = 0;

    function ensure(pageNo) {
      Array.prototype.forEach.call(book.querySelectorAll('img[data-page="' + pageNo + '"]'), function (img) {
        if (!img.getAttribute('src')) img.src = img.getAttribute('data-src');
      });
    }
    function ensureAround(s) {
      [2 * s - 1, 2 * s, 2 * s + 1, 2 * s + 2, 2 * s + 3].forEach(function (q) {
        if (q >= 1 && q <= n) ensure(q);
      });
    }
    // impilamento: a destra il primo foglio non girato sta sopra; a sinistra l'ultimo girato;
    // i fogli in movimento passano davanti a tutti (l'ultimo girato in cima)
    function zFor(k) {
      if (moving[k]) return totalLeaves + 10 + k;
      return k <= state ? k : totalLeaves + 1 - k;
    }
    function paint() {
      // fogli in vista (in cima alla pila): hanno l'ombra leggera sotto; copertina chiusa,
      // spread aperto (foglio di sinistra e di destra), quarta di copertina, fogli in movimento
      var topK = {};
      if (!closing) {
        if (state > 0) topK[state] = true;
        if (state < totalLeaves) topK[state + 1] = true;
        for (var mk in moving) if (Object.prototype.hasOwnProperty.call(moving, mk)) topK[mk] = true;
      }
      leaves.forEach(function (leaf, i) {
        var k = i + 1;
        var dir = moving[k];
        leaf.classList.toggle('is-flipped', k <= state);
        if (closing) return;  // in chiusura a cascata classi, ombre e z-index li gestisce reclose()
        leaf.classList.toggle('is-turning', !!dir);
        leaf.classList.toggle('is-forward', !!dir && dir > 0);
        leaf.classList.toggle('is-back', !!dir && dir < 0);
        leaf.classList.toggle('is-top', !!topK[k]);
        leaf.style.zIndex = zFor(k);
      });
      book.classList.toggle('is-shut', state === 0);
      book.classList.toggle('is-reclosing', closing);
      book.classList.toggle('is-at-end', state >= totalLeaves && !closing);
      if (count) count.textContent = bookLabel(state, n);
      if (prev) prev.disabled = state <= 0;
      if (next) next.disabled = state >= totalLeaves;
    }
    function turnTo(target) {
      if (closing) return;
      target = Math.max(0, Math.min(totalLeaves, target));
      if (target === state) return;
      var from = state;
      state = target;
      var dir = target > from ? 1 : -1;
      // fogli tra lo stato di partenza e quello di arrivo: girano (o tornano indietro);
      // si possono aggiungere subito altri clic: ogni foglio riparte da dove si trova
      var a = Math.min(from, target) + 1;
      var b = Math.max(from, target);
      for (var k = a; k <= b; k++) moving[k] = dir;
      ensureAround(state);
      paint();
      window.clearTimeout(flipTimer);
      flipTimer = window.setTimeout(function () { moving = {}; paint(); }, BOOK_FLIP_MS + 30);
    }
    // "Da capo": chiusura rapida (1s). Non si sfogliano tutte le pagine: ne passano solo 12
    // quasi sovrapposte, in un unico ribaltamento veloce (senza curvature né ombre accentuate),
    // poi la copertina si chiude mentre il blocco torna al centro. Le altre pagine della pila
    // spariscono sotto lo stack senza animazione.
    var RECLOSE_TOTAL_MS = 1000;
    var RECLOSE_PAGES = 12;       // fogli mostrati (oltre alla copertina)
    var RECLOSE_PAGE_MS = 300;    // durata di ogni foglio mostrato
    var RECLOSE_COVER_MS = 380;   // durata della copertina (l'ultima)
    function reclose() {
      if (closing || state !== totalLeaves) return;
      closing = true;
      state = 0;
      moving = {};
      ensureAround(0);
      var N = totalLeaves;
      var coverStart = RECLOSE_TOTAL_MS - RECLOSE_COVER_MS;   // 620ms
      var pages = Math.min(RECLOSE_PAGES, Math.max(0, N - 2));
      var lastStart = coverStart - 150;                       // l'ultimo foglio passa 150ms prima della copertina
      var stagger = pages > 1 ? lastStart / (pages - 1) : 0;
      var order = [];                                         // fogli mostrati, dall'ultimo verso la copertina
      for (var i = 0; i < pages; i++) order.push({ k: N - i, start: i * stagger, dur: RECLOSE_PAGE_MS });
      order.push({ k: 1, start: coverStart, dur: RECLOSE_COVER_MS });
      var shownSet = {};
      order.forEach(function (o) { shownSet[o.k] = true; });
      var lastShownK = pages > 0 ? N - pages + 1 : N;
      var shiftDur = 340;                                     // ritorno al centro, insieme alla copertina
      book.style.setProperty('--reclose-shift-delay', (RECLOSE_TOTAL_MS - shiftDur) + 'ms');
      var flying = {};    // fogli mostrati in volo
      var landed = {};    // fogli mostrati già posati a destra
      var nextWaiting = N; // prossimo foglio mostrato ancora fermo sullo stack di sinistra
      var landedTop = 0;  // ultimo foglio mostrato posato (in cima allo stack di destra)
      function refresh() {
        leaves.forEach(function (leaf, idx) {
          var k = idx + 1;
          leaf.classList.toggle('is-top', (k === nextWaiting && k !== 0) || k === landedTop || !!flying[k]);
          if (flying[k]) leaf.style.zIndex = 300 + k;
          else if (landed[k]) leaf.style.zIndex = N + 1 - k;
          else if (shownSet[k]) leaf.style.zIndex = 100 + k;
          else leaf.style.zIndex = 0;  // pagine saltate: nascoste sotto lo stack di destra
        });
      }
      // le pagine non mostrate spariscono subito sotto lo stack di destra, senza animazione
      function snapSkipped() {
        leaves.forEach(function (leaf, idx) {
          var k = idx + 1;
          if (shownSet[k]) return;
          leaf.classList.add('is-snap');
          leaf.classList.remove('is-flipped', 'is-turning', 'is-back', 'is-top');
          leaf.style.zIndex = 0;
        });
      }
      order.forEach(function (o, idx) {
        var leaf = leaves[o.k - 1];
        leaf.style.setProperty('--d', Math.round(o.start) + 'ms');
        leaf.style.setProperty('--dur', o.dur + 'ms');
        leaf.classList.add('is-turning', 'is-back');
        leaf.style.zIndex = 100 + o.k;
        // decollo: il foglio va davanti a tutti
        recloseTimers.push(window.setTimeout(function () {
          flying[o.k] = true;
          nextWaiting = idx + 1 < order.length ? order[idx + 1].k : 0;
          if (o.k === lastShownK) snapSkipped();
          refresh();
        }, o.start));
        // atterraggio a destra: resta in cima allo stack di destra finché non arriva il foglio dopo
        recloseTimers.push(window.setTimeout(function () {
          delete flying[o.k];
          landed[o.k] = true;
          landedTop = o.k;
          leaf.classList.remove('is-turning', 'is-back');
          refresh();
        }, o.start + o.dur));
      });
      window.clearTimeout(flipTimer);
      paint();   // toglie is-flipped a tutti (partono con il loro ritardo), is-shut, is-reclosing, contatore 01
      refresh();
      recloseTimers.push(window.setTimeout(function () {
        closing = false;
        recloseTimers = [];
        leaves.forEach(function (leaf) {
          leaf.style.removeProperty('--d');
          leaf.style.removeProperty('--dur');
          leaf.classList.remove('is-turning', 'is-back', 'is-snap', 'is-top');
        });
        book.style.removeProperty('--reclose-shift-delay');
        paint();
      }, RECLOSE_TOTAL_MS + 30));
    }
    function go(delta) { turnTo(state + delta); }
    function onPrev(e) {
      if (e) e.preventDefault();
      if (Date.now() < suppressClickUntil) return;
      go(-1);
    }
    function onNext(e) {
      if (e) e.preventDefault();
      if (Date.now() < suppressClickUntil) return;
      go(1);
    }
    function onRestart(e) {
      if (e) e.preventDefault();
      reclose();
    }
    function onKey(e) {
      if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
    }
    var touchX = 0, touchY = 0;
    function onTouchStart(e) {
      if (e.touches && e.touches.length === 1) { touchX = e.touches[0].clientX; touchY = e.touches[0].clientY; }
    }
    function onTouchEnd(e) {
      if (!e.changedTouches || !e.changedTouches.length) return;
      var dx = e.changedTouches[0].clientX - touchX;
      var dy = e.changedTouches[0].clientY - touchY;
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.3) {
        suppressClickUntil = Date.now() + 400;
        go(dx < 0 ? 1 : -1);
      }
    }

    if (prev) prev.addEventListener('click', onPrev);
    if (next) next.addEventListener('click', onNext);
    if (restart) restart.addEventListener('click', onRestart);
    book.addEventListener('keydown', onKey);
    book.addEventListener('touchstart', onTouchStart, { passive: true });
    book.addEventListener('touchend', onTouchEnd, { passive: true });

    paint();
    ensureAround(0);

    // dopo l'apertura carica in sottofondo le altre pagine, due alla volta
    function preloadRest() {
      var ptr = 4;
      (function step() {
        if (ptr > n) return;
        for (var q = 0; q < 2 && ptr <= n; q += 1, ptr += 1) ensure(ptr);
        preloadTimer = window.setTimeout(step, 140);
      })();
    }
    preloadTimer = window.setTimeout(preloadRest, 500);

    return function cleanup() {
      window.clearTimeout(flipTimer);
      window.clearTimeout(preloadTimer);
      recloseTimers.forEach(function (id) { window.clearTimeout(id); });
      recloseTimers = [];
      if (prev) prev.removeEventListener('click', onPrev);
      if (next) next.removeEventListener('click', onNext);
      if (restart) restart.removeEventListener('click', onRestart);
      book.removeEventListener('keydown', onKey);
      book.removeEventListener('touchstart', onTouchStart);
      book.removeEventListener('touchend', onTouchEnd);
    };
  }

  function initViewer(viewer) {
    var slides = Array.prototype.slice.call(viewer.querySelectorAll('[data-slide]'));
    var prev = viewer.querySelector('[data-viewer-prev]');
    var next = viewer.querySelector('[data-viewer-next]');
    var section = viewer.closest ? viewer.closest('.project-section') : null;
    var count = section ? section.querySelector('[data-viewer-count]') : null;
    var caption = section ? section.querySelector('[data-viewer-caption]') : null;
    var meta = section ? section.querySelector('.viewer-meta') : null;
    var captionTimer = 0;
    var index = 0;
    var suppressClickUntil = 0;

    // Diapositive con formati diversi (es. orizzontali 3:2 + verticali 2:3, o proporzioni
    // differenti): su mobile contatore e didascalia non devono seguire il bordo della foto
    // attiva (--meta-y cambierebbe l'altezza della sezione e sposterebbe il footer). Il CSS
    // (≤720px) stabilizza la meta solo con questa classe; se il formato è lo stesso per tutte
    // le diapositive (o i video, sempre 3:4 nel visore) resta tutto com'è. Desktop invariato.
    (function () {
      if (!meta) return;
      var firstRatio = 0;
      var mixedFormats = false;
      slides.forEach(function (slide) {
        var ratio = 0;
        if (slide.classList.contains('viewer-slide--video')) {
          ratio = 75; // i video nel visore riempiono un riquadro 3:4 (object-fit: cover)
        } else {
          var im = slide.querySelector('img');
          var w = im ? parseFloat(im.getAttribute('width')) : 0;
          var h = im ? parseFloat(im.getAttribute('height')) : 0;
          if (w && h) ratio = Math.round((w / h) * 100);
        }
        if (!ratio) return;
        if (!firstRatio) firstRatio = ratio;
        else if (ratio !== firstRatio) mixedFormats = true;
      });
      meta.classList.toggle('viewer-meta--stable', mixedFormats);
    })();

    // Contatore e didascalia stanno sotto l'immagine: il contatore allineato al bordo
    // sinistro della foto attiva, la meta 10px sotto il bordo inferiore della foto (26/12:
    // "i numerini delle immagini che scorrono mettili sotto l'immagine a sinistra"). La foto
    // è centrata nel visore: lo scostamento si calcola in px e si passa al CSS con
    // --count-x e --meta-y (se la foto non riempie il riquadro, es. orizzontale su mobile).
    function alignMeta() {
      if (!meta) return;
      var slide = slides[index];
      var media = slide ? slide.querySelector('img, video') : null;
      if (!media) return;
      var vr = viewer.getBoundingClientRect();
      var mr = media.getBoundingClientRect();
      if (!mr.width || !mr.height) return;
      meta.style.setProperty('--count-x', Math.max(0, Math.round(mr.left - vr.left)) + 'px');
      meta.style.setProperty('--meta-y', Math.max(0, Math.round(vr.bottom - mr.bottom)) + 'px');
    }

    // Carica l'immagine (o il video) di una diapositiva, se non è ancora stato caricato.
    function ensure(k) {
      var n = slides.length;
      var slide = slides[((k % n) + n) % n];
      if (!slide) return;
      var img = slide.querySelector('img');
      if (img && !img.getAttribute('src')) img.src = img.getAttribute('data-src');
      var vsrc = slide.querySelector('video source');
      if (vsrc && !vsrc.getAttribute('src')) {
        vsrc.src = vsrc.getAttribute('data-src');
        var vid = slide.querySelector('video');
        if (vid) vid.load();
      }
    }

    function show(i) {
      var n = slides.length;
      index = ((i % n) + n) % n;
      slides.forEach(function (slide, k) {
        var active = k === index;
        slide.classList.toggle('is-active', active);
        if (active) {
          slide.removeAttribute('aria-hidden');
        } else {
          slide.setAttribute('aria-hidden', 'true');
          // se la diapositiva che esce è un video, si mette in pausa (niente audio di sottofondo)
          var vid = slide.querySelector('video');
          if (vid && !vid.paused) { try { vid.pause(); } catch (e) { /* ignora */ } }
        }
      });
      if (count) count.textContent = pad2(index + 1) + ' / ' + pad2(n);
      alignMeta();
      // didascalia: testo dell'immagine attiva (vuoto se il file non ha un nome di persona),
      // cambiato in dissolvenza come le immagini
      if (caption) {
        var nextCaption = slides[index].getAttribute('data-caption') || '';
        if (caption.textContent !== nextCaption) {
          window.clearTimeout(captionTimer);
          caption.classList.add('is-fading');
          captionTimer = window.setTimeout(function () {
            caption.textContent = nextCaption;
            caption.classList.toggle('is-empty', !nextCaption);
            caption.classList.remove('is-fading');
          }, 180);
        }
      }
      // carica subito l'immagine attiva e quelle immediatamente vicine
      ensure(index);
      ensure(index + 1);
      ensure(index - 1);
      // se la diapositiva attiva è un video, parte da solo (muto, in loop, senza controlli:
      // come una gif); le altre diapositive con video sono state messe in pausa sopra
      var activeVid = slides[index] ? slides[index].querySelector('video') : null;
      if (activeVid) {
        try { activeVid.currentTime = 0; } catch (e) { /* ignora */ }
        var playPromise = activeVid.play();
        if (playPromise && playPromise.catch) playPromise.catch(function () { /* autoplay bloccato: resta il poster */ });
      }
    }

    function go(delta) { show(index + delta); }

    function onPrev(e) {
      if (Date.now() < suppressClickUntil) return;
      if (e) e.preventDefault();
      go(-1);
    }
    function onNext(e) {
      if (Date.now() < suppressClickUntil) return;
      if (e) e.preventDefault();
      go(1);
    }
    function onKey(e) {
      if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
    }

    // swipe orizzontale su touch
    var touchX = 0;
    var touchY = 0;
    function onTouchStart(e) {
      if (e.touches && e.touches.length === 1) {
        touchX = e.touches[0].clientX;
        touchY = e.touches[0].clientY;
      }
    }
    function onTouchEnd(e) {
      if (!e.changedTouches || !e.changedTouches.length) return;
      var dx = e.changedTouches[0].clientX - touchX;
      var dy = e.changedTouches[0].clientY - touchY;
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.3) {
        suppressClickUntil = Date.now() + 400;
        go(dx < 0 ? 1 : -1);
      }
    }

    if (prev) prev.addEventListener('click', onPrev);
    if (next) next.addEventListener('click', onNext);
    viewer.addEventListener('keydown', onKey);
    viewer.addEventListener('touchstart', onTouchStart, { passive: true });
    viewer.addEventListener('touchend', onTouchEnd, { passive: true });
    window.addEventListener('resize', alignMeta);
    // quando un'immagine finisce di caricare si ricalcola l'allineamento del contatore
    var slideImgs = [];
    slides.forEach(function (slide) {
      var im = slide.querySelector('img');
      if (im) { im.addEventListener('load', alignMeta); slideImgs.push(im); }
    });

    show(0);

    // Dopo l'apertura carica in sottofondo anche le altre immagini, un paio alla volta.
    var preloadTimer = 0;
    function preloadRest() {
      var pending = [];
      slides.forEach(function (slide, k) { if (k) pending.push(k); });
      var ptr = 0;
      (function step() {
        if (ptr >= pending.length) return;
        for (var q = 0; q < 2 && ptr < pending.length; q += 1, ptr += 1) ensure(pending[ptr]);
        preloadTimer = window.setTimeout(step, 140);
      })();
    }
    preloadTimer = window.setTimeout(preloadRest, 500);

    return function cleanup() {
      window.clearTimeout(preloadTimer);
      window.clearTimeout(captionTimer);
      if (prev) prev.removeEventListener('click', onPrev);
      if (next) next.removeEventListener('click', onNext);
      viewer.removeEventListener('keydown', onKey);
      viewer.removeEventListener('touchstart', onTouchStart);
      viewer.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('resize', alignMeta);
      slideImgs.forEach(function (im) { im.removeEventListener('load', alignMeta); });
    };
  }

  // Carosello a striscia (dato "carousel", es. pupa.mp3 → "Pupe pose"): il riquadro 4:5 mostra
  // una foto alla volta; la striscia (due copie identiche in fila) scorre di una foto per volta.
  // Avanti = la striscia scorre a sinistra (la foto successiva entra da destra); indietro il
  // contrario. Arrivati in fondo si passa alla copia successiva e si riparte in silenzio
  // dall'inizio: il giro è continuo. Autoplay ogni 3,2s (rispetta "movimento ridotto").
  function initCarousel(viewer) {
    var track = viewer.querySelector('[data-track]');
    var prev = viewer.querySelector('[data-viewer-prev]');
    var next = viewer.querySelector('[data-viewer-next]');
    var section = viewer.closest ? viewer.closest('.project-section--viewer') : null;
    var count = section ? section.querySelector('[data-viewer-count]') : null;
    var n = parseInt(viewer.getAttribute('data-count'), 10) || 1;
    var autoplayMs = parseInt(viewer.getAttribute('data-autoplay'), 10) || 0;
    var index = 0;            // foto attiva (0..n-1)
    var autoplayTimer = 0;
    var snapTimer = 0;
    var suppressClickUntil = 0;
    var touchX = 0;
    var touchY = 0;

    function width() { return viewer.clientWidth; }
    function updateCount() {
      if (count) count.textContent = pad2(index + 1) + ' / ' + pad2(n);
    }
    function setX(x) {
      track.style.transform = 'translateX(' + (-x) + 'px)';
    }
    // posiziona senza animazione (per l'istantaneo "salto" alla copia successiva)
    function jumpTo(x) {
      track.classList.add('is-snap');
      setX(x);
      void track.offsetWidth;
      track.classList.remove('is-snap');
    }

    function scheduleAutoplay() {
      if (!autoplayMs) return;
      window.clearTimeout(autoplayTimer);
      if (reduceMotion.matches) return;
      autoplayTimer = window.setTimeout(function () {
        if (reduceMotion.matches) return;
        go(1);
      }, autoplayMs);
    }

    function goTo(target, dir) {
      var w = width();
      // se era in corso il salto di fine giro, lo si conclude subito
      if (snapTimer) { window.clearTimeout(snapTimer); snapTimer = 0; jumpTo(0); }
      target = ((target % n) + n) % n;
      var wrapFwd = dir > 0 && index === n - 1 && target === 0;
      var wrapBack = dir < 0 && index === 0 && target === n - 1;
      index = target;
      updateCount();
      if (w) {
        if (wrapFwd) {
          // scorre fino alla seconda copia della striscia (stessa foto 01) e poi torna all'inizio
          track.classList.remove('is-snap');
          setX(n * w);
          snapTimer = window.setTimeout(function () { snapTimer = 0; jumpTo(0); }, CAROUSEL_SLIDE_MS + 30);
        } else if (wrapBack) {
          // si porta in silenzio sulla seconda copia (stessa foto 01) e scorre indietro alla 11
          jumpTo(n * w);
          setX((n - 1) * w);
        } else {
          track.classList.remove('is-snap');
          setX(index * w);
        }
      }
      scheduleAutoplay();
    }

    function go(delta) { goTo(index + delta, delta); }

    function onPrev(e) {
      if (Date.now() < suppressClickUntil) return;
      if (e) e.preventDefault();
      go(-1);
    }
    function onNext(e) {
      if (Date.now() < suppressClickUntil) return;
      if (e) e.preventDefault();
      go(1);
    }
    function onKey(e) {
      if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
    }
    function onTouchStart(e) {
      if (e.touches && e.touches.length === 1) {
        touchX = e.touches[0].clientX;
        touchY = e.touches[0].clientY;
      }
    }
    function onTouchEnd(e) {
      if (!e.changedTouches || !e.changedTouches.length) return;
      var dx = e.changedTouches[0].clientX - touchX;
      var dy = e.changedTouches[0].clientY - touchY;
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.3) {
        suppressClickUntil = Date.now() + 400;
        go(dx < 0 ? 1 : -1);
      }
    }
    function onResize() {
      if (snapTimer) { window.clearTimeout(snapTimer); snapTimer = 0; }
      jumpTo(index * width());
    }

    if (prev) prev.addEventListener('click', onPrev);
    if (next) next.addEventListener('click', onNext);
    viewer.addEventListener('keydown', onKey);
    viewer.addEventListener('touchstart', onTouchStart, { passive: true });
    viewer.addEventListener('touchend', onTouchEnd, { passive: true });
    window.addEventListener('resize', onResize);

    jumpTo(0);
    updateCount();
    scheduleAutoplay();

    return function cleanup() {
      window.clearTimeout(autoplayTimer);
      window.clearTimeout(snapTimer);
      if (prev) prev.removeEventListener('click', onPrev);
      if (next) next.removeEventListener('click', onNext);
      viewer.removeEventListener('keydown', onKey);
      viewer.removeEventListener('touchstart', onTouchStart);
      viewer.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('resize', onResize);
    };
  }

  // Carosello Video (dato "videos", es. pupa.mp3 → sezione "Video"): due video in fila
  // orizzontale. Il centrale è attivo (piena opacità, scala 1, controlli nativi); il laterale
  // è al 40% di opacità, rimpicciolito (scala 0,84) e tagliato dal bordo del carosello.
  // Clic sul video laterale (o frecce ← →, o swipe su mobile): il laterale scorre al centro in
  // 0,6s (ease-in-out, tutto in CSS con --video-i) e l'altro passa dall'altra parte; il video
  // che esce dal centro va in pausa e perde i controlli, quello che arriva al centro non parte
  // da solo. La didascalia sotto mostra quella del video centrale.
  function initVideos(carousel) {
    var items = Array.prototype.slice.call(carousel.querySelectorAll('[data-video-item]'));
    var caption = carousel.querySelector('[data-video-caption]');
    var n = items.length;
    if (n < 2) return null;
    var index = 0;
    var suppressClickUntil = 0;
    var touchX = 0;
    var touchY = 0;

    function go(target) {
      target = ((target % n) + n) % n;
      if (target === index) return;
      index = target;
      items.forEach(function (item, i) {
        var on = i === index;
        var vid = item.querySelector('video');
        item.classList.toggle('is-active', on);
        if (vid) {
          if (on) {
            vid.setAttribute('controls', '');
          } else {
            // il video che esce dal centro si ferma e non ha più i controlli
            try { vid.pause(); } catch (e) { /* ignora */ }
            vid.removeAttribute('controls');
          }
        }
      });
      carousel.setAttribute('data-index', String(index));
      if (caption) caption.textContent = items[index].getAttribute('data-caption') || '';
    }

    function next() { if (index < n - 1) go(index + 1); }
    function prev() { if (index > 0) go(index - 1); }

    function onClick(e) {
      if (Date.now() < suppressClickUntil) { e.preventDefault(); return; }
      var btn = e.target && e.target.closest ? e.target.closest('[data-video-pick]') : null;
      if (!btn) return;
      var item = btn.closest('[data-video-item]');
      var i = items.indexOf(item);
      if (i >= 0) { e.preventDefault(); go(i); }
    }
    function onKey(e) {
      if (e.key === 'ArrowLeft') { e.preventDefault(); prev(); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); next(); }
    }
    function onTouchStart(e) {
      if (e.touches && e.touches.length === 1) {
        touchX = e.touches[0].clientX;
        touchY = e.touches[0].clientY;
      }
    }
    function onTouchEnd(e) {
      if (!e.changedTouches || !e.changedTouches.length) return;
      var dx = e.changedTouches[0].clientX - touchX;
      var dy = e.changedTouches[0].clientY - touchY;
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.3) {
        suppressClickUntil = Date.now() + 400;
        if (dx < 0) next(); else prev();
      }
    }

    carousel.addEventListener('click', onClick);
    carousel.addEventListener('keydown', onKey);
    carousel.addEventListener('touchstart', onTouchStart, { passive: true });
    carousel.addEventListener('touchend', onTouchEnd, { passive: true });

    return function cleanup() {
      carousel.removeEventListener('click', onClick);
      carousel.removeEventListener('keydown', onKey);
      carousel.removeEventListener('touchstart', onTouchStart);
      carousel.removeEventListener('touchend', onTouchEnd);
    };
  }

  // Immagine di copertina del progetto aperto (per la transizione di apertura/chiusura)
  function findCoverImg() {
    var img = overlayContent.querySelector('[data-cover-slide] img');
    if (img) return img;
    return overlayContent.querySelector('.project-hero img');
  }

  /* ------------------------------------------------------------------ */
  /* Contenuti dell'overlay                                              */
  /* ------------------------------------------------------------------ */

  function renderProject(p) {
    var discipline = p.discipline || catLabel(p.category);
    teardownViewers();

    var metaRows = [
      { label: 'Year', value: p.year },
      { label: 'Discipline', value: discipline },
    ].concat(p.details || []).map(function (row) {
      return '<div class="meta-row"><dt>' + esc(row.label) + '</dt><dd>' + esc(row.value) + '</dd></div>';
    }).join('');

    var credits = (p.credits && p.credits.length)
      ? '<div class="project-credits">' +
          '<h3 class="section-title">Credits</h3>' +
          '<dl class="credits-list">' + p.credits.map(function (c) {
            return '<div class="credit-row"><dt>' + esc(c.label) + '</dt><dd>' + esc(c.value) + '</dd></div>';
          }).join('') + '</dl>' +
        '</div>'
      : '';

    // 29/12: "aggiungi qualche a capo al testo di descrizione, per evitare l'effetto blocco":
    // le righe vuote (\n\n) nel testo della descrizione diventano paragrafi separati (es.
    // pupa.mp3, manifesto in 4 paragrafi); gli altri progetti restano con un unico paragrafo
    var descClass = 'project-desc' + (p.descriptionStyle ? ' project-desc--' + esc(p.descriptionStyle) : '');
    // se il progetto non ha descrizione (29/12: es. Archivio 01) non si crea nessun <p>
    var descHTML = p.description
      ? String(p.description).split(/\n{2,}/).map(function (par) {
          return '<p class="' + descClass + '">' + esc(par) + '</p>';
        }).join('')
      : '';
    // crediti sotto la descrizione iniziale (29/12: es. pupa.mp3 → stile dei crediti: 13px
    // grigio, una voce per riga, a filo sinistro della descrizione). Su mobile (≤720px) i
    // crediti vanno in fondo al progetto ("vorrei che venissero spostati alla fine del
    // progetto, diventando l'ultimo contenuto visualizzato"): due nodi con lo stesso testo,
    // il CSS mostra quello iniziale da desktop e quello finale da telefono.
    var introCreditsHTML = p.introCredits
      ? '<p class="project-intro-credits project-intro-credits--top">' + esc(p.introCredits) + '</p>'
      : '';
    var introCreditsEndHTML = p.introCredits
      ? '<p class="project-intro-credits project-intro-credits--end">' + esc(p.introCredits) + '</p>'
      : '';

    var headHTML =
      '<header class="project-head">' +
        '<h1 class="project-title" id="overlay-title">' + esc(p.title) + '</h1>' +
        (p.subtitle ? '<p class="project-subtitle">' + esc(p.subtitle) + '</p>' : '') +
        '<dl class="project-meta">' + metaRows + '</dl>' +
        // "sticker" (es. Meraviglioso Podcast): l'adesivo/logo PNG sta dentro l'intestazione,
        // posizionato accanto al titolo (in parte sopra la fine del titolo e l'inizio del testo).
        (p.gallery === 'sticker'
          ? '<figure class="project-sticker" data-cover-slide>' +
              '<img src="' + esc(p.cover.src) + '" width="' + p.cover.w + '" height="' + p.cover.h + '" alt="' + esc(p.cover.alt) + '" decoding="async" fetchpriority="high">' +
            '</figure>'
          : '') +
      '</header>';

    overlayContent.innerHTML =
      // data-slug: aggancio stabile per ritocchi CSS di un singolo progetto (es. il Ricettario)
      '<article class="project' + (p.gallery === 'sticker' ? ' project--sticker' : '') + '" data-slug="' + esc(p.slug) + '">' +
        // Nei progetti con carosello (es. pupa.mp3 → "Pupe pose") titolo, dati e descrizione
        // stanno in una colonna a sinistra e il carosello in una colonna a destra, allineato in
        // alto con il titolo (26/12: "lo scorrimento di styling ultimo mettilo di fianco al testo
        // di descrizione", "vorrei che fosse più in questo riquadro" → carosello più in alto e
        // più a destra, nella metà destra della pagina); sotto i 1200px tornano in colonna.
        (p.carousel
          ? '<div class="project-top">' +
              '<div class="project-top-text">' + headHTML + descHTML + introCreditsHTML + '</div>' +
              renderCarousel(p.carousel) +
            '</div>'
          : (p.topImage
            ? // foto in cima, di fianco a titolo e descrizione, nello stesso posto e della stessa
              // grandezza del carosello "Pupe pose" di pupa.mp3 (es. Eva Bloo / INRI)
              '<div class="project-top">' +
                '<div class="project-top-text">' + headHTML + descHTML + introCreditsHTML + '</div>' +
                '<figure class="project-top-image">' +
                  '<img src="' + esc(p.topImage.src) + '" width="' + p.topImage.w + '" height="' + p.topImage.h + '" alt="' + esc(p.topImage.alt) + '" decoding="async" fetchpriority="high">' +
                '</figure>' +
              '</div>'
            : headHTML + descHTML + introCreditsHTML)) +
        // Come si presenta la copertina negli altri casi:
        // - "slideshow": nessuna figura separata, la copertina è la prima diapositiva del visore
        // - "sticker": l'adesivo è dentro l'intestazione (sopra)
        // - "booklet": nessuna immagine sopra, c'è solo il libretto da sfogliare (la copertina è la pagina 1)
        // - "no_hero" (es. pupa.mp3): nessuna foto iniziale nella pagina (l'icona resta in home)
        // - "single": immagine unica ridotta;  - "grid": copertina grande + galleria sotto
        (p.gallery === 'slideshow' || p.gallery === 'sticker' || p.gallery === 'booklet' || p.no_hero
          ? ''
          : '<figure class="project-hero' + (p.gallery === 'single' ? ' project-hero--single' : '') + '">' +
              '<img src="' + esc(p.cover.src) + '" width="' + p.cover.w + '" height="' + p.cover.h + '" alt="' + esc(p.cover.alt) + '" decoding="async" fetchpriority="high">' +
            '</figure>') +
        (p.gallery === 'single'
          ? renderExtras(p)
          : '<div class="project-body">' + (p.gallery === 'booklet' ? renderBook(p) : ((p.gallery === 'slideshow' || p.gallery === 'sticker') ? renderSlideshow(p) : (renderBlocks(p.blocks) + renderNotes(p.notes) + renderSongs(p.songs) + textBefore(p, 'features') + ((p.features && p.features.length) ? '<div class="project-features">' + p.features.map(renderFeature).join('') + '</div>' : '') + renderVideos(p.videos, plainText(p, 'videos')) + (p.showcases || []).map(renderShowcase).join('') + p.sections.map(renderSection).join('') + (p.book && p.book.length ? renderBook(p) : '')))) + '</div>') +
        introCreditsEndHTML +
        (credits ? '<footer class="project-foot">' + credits + '</footer>' : '') +
      '</article>' +
      footerHTML();

    overlay.dataset.mode = 'project';
    overlayInfo.hidden = false;
    if (overlayCloseLabel) overlayCloseLabel.textContent = 'All projects';
    setupViewers();
  }

  function renderInfo() {
    teardownViewers();
    var contacts = DATA.contacts.map(function (c) {
      return (
        '<li class="contact-row">' +
          '<span class="contact-label">' + esc(c.label) + '</span>' +
          '<a class="contact-link" href="' + esc(c.href) + '"' + (isExternal(c.href) ? ' target="_blank" rel="noopener"' : '') + '>' + esc(c.value) + '</a>' +
        '</li>'
      );
    }).join('');

    overlayContent.innerHTML =
      '<article class="info">' +
        '<header class="info-head">' +
          '<h1 class="info-title" id="overlay-title">' + esc(DATA.designer.name) + '</h1>' +
          '<p class="info-role">Art Director &amp; Photographer — ' + esc(DATA.designer.place) + '</p>' +
        '</header>' +
        '<div class="info-grid">' +
          '<section class="info-about" aria-label="About">' +
            '<p class="info-text">' + esc(DATA.about) + '</p>' +
          '</section>' +
          '<section class="info-contact" aria-label="Contact">' +
            '<ul class="contact-list">' + contacts + '</ul>' +
          '</section>' +
        '</div>' +
      '</article>';

    overlay.dataset.mode = 'info';
    overlayInfo.hidden = true;
    if (overlayCloseLabel) overlayCloseLabel.textContent = 'Close';
  }

  /* ------------------------------------------------------------------ */
  /* Apertura, chiusura, cronologia                                      */
  /* ------------------------------------------------------------------ */

  function overlayFromHash() {
    var raw = location.hash.replace(/^#/, '');
    var key = raw;
    try { key = decodeURIComponent(raw); } catch (e) { /* ignora */ }
    // 29/12: "al posto di info metti about": la pagina ora si chiama #about (il vecchio
    // #info continua a funzionare, per i link già condivisi)
    if (key === 'about' || key === 'info') return { type: 'info' };
    if (bySlug.has(key)) return { type: 'project', slug: key };
    return null;
  }

  function hashFor(target) {
    return '#' + (target.type === 'info' ? 'about' : target.slug);
  }

  function sameOverlay(a, b) {
    return !!a && !!b && a.type === b.type && a.slug === b.slug;
  }

  function clearTransitionNames() {
    document.querySelectorAll('.cell-link img').forEach(function (img) { img.style.viewTransitionName = ''; });
    overlayContent.querySelectorAll('img').forEach(function (img) { img.style.viewTransitionName = ''; });
  }

  function openOverlay(target, opts) {
    opts = opts || {};
    if (sameOverlay(current, target) && overlay.open) return;

    if (opts.push) {
      history.pushState({ facade: true }, '', hashFor(target));
    } else if (opts.replace) {
      history.replaceState({ facade: false }, '', hashFor(target));
    }

    if (target.type === 'info') renderInfo(); else renderProject(bySlug.get(target.slug));
    current = target;

    var from = opts.animateFrom || null;

    function show() {
      if (!overlay.open) overlay.showModal();
      document.documentElement.classList.add('is-locked');
      overlayScroll.scrollTop = 0;
      clearTransitionNames();
      overlayClose.focus({ preventScroll: true });
    }

    if (from && document.startViewTransition && !reduceMotion.matches) {
      // L'immagine cliccata "si ingrandisce" fino a diventare l'immagine di copertina del progetto.
      from.style.viewTransitionName = 'hero';
      var vt = document.startViewTransition(function () {
        show();
        var hero = findCoverImg();
        if (hero) hero.style.viewTransitionName = 'hero';
      });
      vt.finished.finally(function () { clearTransitionNames(); });
    } else if (from && !reduceMotion.matches) {
      // Fallback: l'overlay si espande dal riquadro dell'immagine cliccata.
      var r = from.getBoundingClientRect();
      show();
      overlay.animate([
        { clipPath: 'inset(' + Math.max(0, r.top) + 'px ' + Math.max(0, window.innerWidth - r.right) + 'px ' + Math.max(0, window.innerHeight - r.bottom) + 'px ' + Math.max(0, r.left) + 'px)' },
        { clipPath: 'inset(0px 0px 0px 0px)' },
      ], { duration: 560, easing: 'cubic-bezier(0.77, 0, 0.175, 1)' });
    } else {
      show();
    }

    overlayClose.focus({ preventScroll: true });
  }

  function cleanupOverlay() {
    teardownViewers();
    document.documentElement.classList.remove('is-locked');
    clearTransitionNames();
    overlayContent.innerHTML = '';
    overlayInfo.hidden = true;
    delete overlay.dataset.mode;
    current = null;
  }

  function finishClose() {
    if (overlay.open) overlay.close();
    cleanupOverlay();
  }

  function hideOverlay() {
    if (!overlay.open) { finishClose(); return; }
    var target = current;
    var opener = target && target.type === 'project'
      ? document.querySelector('.cell-link[data-open-project="' + target.slug + '"]')
      : null;

    if (opener) opener.focus({ preventScroll: true });

    if (target && target.type === 'project' && document.startViewTransition && !reduceMotion.matches) {
      var hero = findCoverImg();
      var thumb = opener ? opener.querySelector('img') : null;
      // Se nel visore è attiva un'immagine diversa dalla copertina, niente morph: si chiude in dissolvenza.
      var coverSlide = overlayContent.querySelector('[data-cover-slide]');
      // solo per il visore: se è attiva un'immagine diversa dalla copertina, chiusura in dissolvenza.
      // (La copertina "sticker" è fuori dal visore: va sempre bene per il morph.)
      if (coverSlide && coverSlide.hasAttribute('data-slide') && !coverSlide.classList.contains('is-active')) hero = null;
      if (hero && thumb) {
        hero.style.viewTransitionName = 'hero';
        var vt = document.startViewTransition(function () {
          hero.style.viewTransitionName = '';
          finishClose();
          // nome assegnato dopo la pulizia: serve per il ritorno verso la card
          thumb.style.viewTransitionName = 'hero';
        });
        vt.finished.finally(function () { thumb.style.viewTransitionName = ''; clearTransitionNames(); });
        return;
      }
    }

    if (!reduceMotion.matches) {
      var anim = overlay.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, easing: 'ease-out', fill: 'forwards' });
      // timeout invece di anim.finished: la chiusura è puntuale anche se la scheda è in background
      window.setTimeout(function () {
        try { anim.cancel(); } catch (e) { /* ignora */ }
        finishClose();
      }, 220);
    } else {
      finishClose();
    }
  }

  function requestClose() {
    if (history.state && history.state.facade === true) {
      history.back(); // popstate chiude l'overlay
    } else {
      history.replaceState(null, '', location.pathname + location.search);
      hideOverlay();
    }
  }

  /* ------------------------------------------------------------------ */
  /* Eventi                                                              */
  /* ------------------------------------------------------------------ */

  document.addEventListener('click', function (e) {
    var el;

    if ((el = e.target.closest('[data-open-project]'))) {
      // il libretto (booklet) e i progetti senza foto iniziale (no_hero, es. pupa.mp3) non hanno
      // un'immagine di copertina nella pagina: si aprono senza morph
      var openP = bySlug.get(el.dataset.openProject);
      openOverlay(
        { type: 'project', slug: el.dataset.openProject },
        { push: true, animateFrom: (openP && (openP.gallery === 'booklet' || openP.no_hero)) ? null : el.querySelector('img') }
      );
      return;
    }

    if (e.target.closest('[data-open-info]')) {
      openOverlay({ type: 'info' }, { push: true });
      return;
    }

    if (e.target.closest('[data-close]')) {
      requestClose();
      return;
    }

    if ((el = e.target.closest('[data-top]'))) {
      e.preventDefault();
      window.scrollTo({ top: 0, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
      if (location.hash) history.replaceState(null, '', location.pathname + location.search);
    }
  });

  overlay.addEventListener('cancel', function (e) {
    e.preventDefault();
    requestClose();
  });

  // Se il dialog si chiude senza passare da finishClose (es. Esc nativo in alcuni browser),
  // ripuliamo comunque lo stato della pagina.
  overlay.addEventListener('close', function () {
    cleanupOverlay();
  });

  window.addEventListener('popstate', function () {
    var target = overlayFromHash();
    if (!target) {
      if (overlay.open) hideOverlay();
      else cleanupOverlay();
      return;
    }
    if (!sameOverlay(current, target)) {
      openOverlay(target, {});
    }
  });

  window.addEventListener('hashchange', function () {
    // copre eventuali link diretti a #slug o #info mentre la pagina è aperta
    if (history.state && (history.state.facade === true || history.state.facade === false)) return;
    var target = overlayFromHash();
    if (target && !sameOverlay(current, target)) openOverlay(target, {});
  });

  /* ------------------------------------------------------------------ */
  /* Avvio                                                               */
  /* ------------------------------------------------------------------ */

  renderFacade();

  var initial = overlayFromHash();
  if (initial) openOverlay(initial, {});
})();
