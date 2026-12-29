#!/usr/bin/env python3
"""
Genera le copie ottimizzate delle immagini e i dati del sito.

- Legge i materiali originali da lavori/ (SENZA modificarli).
- Crea le immagini per il web in docs/assets/img/<slug>/
- Scrive docs/data/progetti.js con testi, contatti e struttura dei progetti.

Uso: python3 strumenti/build_assets.py
"""

import hashlib
import json
import random
import re
import shutil
import subprocess
import sys
import unicodedata
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "lavori"
OUT = ROOT / "docs" / "assets" / "img"
DATA = ROOT / "docs" / "data" / "progetti.js"
BIN = ROOT / "strumenti" / "bin" / "ottimizza"
VIDEO_BIN = ROOT / "strumenti" / "bin" / "video-web"
POLAROID_BIN = ROOT / "strumenti" / "bin" / "polaroid-cutout"
POLAROID_MAX = 1400
AUDIO_BIN = ROOT / "strumenti" / "bin" / "audio-clip"
VIDEO_MAX_W = 1920
VIDEO_MAX_H = 1080
VIDEO_AUDIO_KBPS = 128

IMG_EXT = {".jpg", ".jpeg", ".png", ".tif", ".tiff", ".gif"}
COVER_MAX = 1800
COVER_QUALITY = 82
GALLERY_MAX = 1800
GALLERY_QUALITY = 80
PANORAMA_MAX = 2400
PANORAMA_RATIO = 3.0

ABOUT = (
    "Raised in Trentino and based in Milan since 2022. Studied Art Direction at IED Milano, "
    "with further photography training at Central Saint Martins in London and IED. Currently "
    "working with the creative group Ufficio Pupa, and always looking for new inspiration."
)

CONTACTS = [
    {"label": "Email", "value": "martina.bonora@gmail.com", "href": "mailto:martina.bonora@gmail.com"},
    {"label": "Instagram", "value": "@martiinabonora", "href": "https://www.instagram.com/martiinabonora/"},
    {"label": "LinkedIn", "value": "linkedin.com/in/bonoramartina", "href": "https://www.linkedin.com/in/bonoramartina"},
]

CATEGORIES = [
    {"key": "art-direction", "label": "Art direction"},
    {"key": "photography", "label": "Photography"},
]

# Ordine = ordine della facciata (ordine del PDF).
# "tone" = posizione della card nella colonna: full | right | left
PROJECTS = [
    {
        "slug": "eva-bloo-inri",
        "title": "INRI",  # titolo cambiato dalla designer il 25/12 (prima "Eva Bloo, INRI")
        "category": "art-direction",
        "discipline": "Art Direction, Photography",  # etichetta mostrata sotto il titolo ("Discipline")
        "year": "2026",
        "tone": "full",
        "folder": "INRI, Eva Bloo",
        "cover": "02.JPG",  # nuova copertina scelta dalla designer il 25/12: artwork blu INRI (quadrato 1600×1600)
        "cover_size": "sm",  # in home l'icona quadrata è un po' più piccola (86% dell'area, ~102px invece di 118)
        "cover_alt": "Blue INRI cover artwork: a symmetrical sculpted totem with two faces, hands, feet, ears and eyes, framed by a border of small symbols",
        # descrizione aggiornata il 27/12 (testo fornito dalla designer: "il testo della
        # descrizione cambia in …")
        "description": (
            # 29/12: "il testo iniziale del progetto di inri cambia in: A collaboration born from
            # a friendship with Eva Bloo ..."
            "A collaboration born from a friendship with Eva Bloo and our shared work within the creative group Pupa Office. "
            "Together we developed the art direction for INRI, her debut EP, from concept to visuals."
        ),
        # Pagina ridisegnata il 28/12 (testo corretto dell'utente: "Rifai la pagina del progetto
        # INRI (Eva Bloo)… Il riferimento è la pagina pupa.mp3: stessi font, margini, titoli di
        # sezione numerati, riga nera, schede con disco, video e didascalie"). La pagina è una
        # sequenza di blocchi (renderBlocks in app.js): citazione in corsivo (ex THE SINGLES, 28/12),
        # schede con disco, 01 CORRI CAVALLA, 02 ART ATTACK, 03 DIO NOODO, 04 BEHIND THE SCENES,
        # INRI, PROMO, VENICE, CREDITS (numeri aggiornati il 28/12: "numero di fianco alla sezione
        # di corri cavalla: 01, art attack: 02, dio noodo: 03"; poi "togli il numero da behind the
        # scenes, inri, promo, venice e credits" → il numero resta solo su 01/02/03; le sezioni
        # successive sono senza numero). Niente hero in cima (copertina EP nella sezione INRI).
        # File mancanti → segnaposto: dischi dei 3 singoli, foto promo, 5 visual di Venice.
        "no_hero": True,
        # 28/12: "all'inizio della sezione metti questa immagine (001619490018.jpg), posiziona
        # l'immagine nello stesso posto della stessa grandezza di queste" (il carosello "Pupe
        # pose" di pupa.mp3, di fianco a titolo e descrizione) → immagine in cima, riquadro 4:5
        # a destra del testo (renderProject: .project-top > .project-top-image).
        # 29/12: "come immagine all'inizio della pagina metti questa: 001619490014.jpg"
        # (prima 001619490018.jpg) — stesso riquadro 4:5 in cima, a destra del testo
        "top_image": {
            "src": "04_Dio Noodo/Shooting/001619490014.jpg",
            "alt": "Eva Bloo in a white T-shirt and jeans walking along a stone ledge by the sea, under a pale cloudy sky",
        },
        "blocks": [
            # 28/12: "togliamo la sezione the singles e quel testo lo inseriamo nella pagina come
            # questo per pupa.mp3" → via intestazione e testo semplice: il testo (tra « … ») è il
            # blocco citazione in corsivo centrato come quello di pupa.mp3 prima dei CD, e sotto
            # restano le tre schede con disco.
            {"kind": "quote", "id": "singles-quote",
             # 29/12: "nella frase all'inizio della pagina togli le virgolette e l'italic" →
             # via le virgolette caporali « … » dal testo (l'italic è tolto via CSS)
             # 29/12: "il secondo testo della sezione cambia in: Six words define ... each single,
             # as well as the EP itself, has been associated with a specific card."
             "text": "Six words define the world of the record (nudity, performance, passion, masks, androgyny, religion). Rooted in Italian popular culture, the project reads its masks and characters through the briscola, a traditional card game: each single, as well as the EP itself, has been associated with a specific card."},
            {"kind": "singles", "id": "singles",
             # 29/12: "aggiungi i crediti sotto le cover dei tre singoli (una volta sola, sotto
             # tutto il blocco) e sotto la copertina dell'EP, nello stesso stile dei crediti
             # dei video"
             "caption": "Graphics: Nic Paranoia\nArt direction: Ufficio Pupa",
             "items": [
                 # 29/12: "dai cd di eva blu togli l'audio che parte quando arrivi con il
                 # cursore sopra ai cd, il resto lascialo indentico" → niente più anteprima
                 # Spotify su questi tre CD (via il campo "spotify"; l'audio dei CD di pupa.mp3
                 # resta invariato)
                 {"id": "corri-cavalla", "title": "Corri Cavalla", "card": "Knight of Cups", "cover": "Cover/Corri cavalla.png",
                  "cover_alt": "Cover of the single Corri Cavalla: blue artwork with a mirrored jester in a red and blue costume, a white horse and a goblet, framed by a border of small symbols"},
                 {"id": "art-attack", "title": "Art Attack", "card": "Coins", "cover": "Cover/Art attack.png",
                  "cover_alt": "Cover of the single Art Attack: blue artwork with four golden coins bearing four faces (a smiling one, a drooling one, a tongue-out one and a serious one), framed by a border of small symbols"},
                 {"id": "dio-noodo", "title": "Dio Noodo", "card": "King of Swords", "cover": "Cover/Dio noodo.png",
                  "cover_alt": "Cover of the single Dio Noodo: blue artwork with a mirrored long-haired figure wearing a crown and a laurel wreath crossed by two swords, framed by a border of small symbols"},
             ]},
            {"kind": "clip", "id": "corri-cavalla", "num": "01", "title": "Corri Cavalla",
             # 29/12: "Il testo della sezione di corri cavalla cambia in: A blend of passion,
             # excess and ignorance. Girls from the future and from the past face one another…"
             "text": "A blend of passion, excess and ignorance. Girls from the future and from the past face one another, their aesthetics clashing until the conflict dissolves into shared play.",
             # 27/12: "per corri cavalla inserisci il video di questo link: https://youtu.be/Uyc3dqAYiao…"
             # 28/12: "sotto il video di Corri cavalla metti come in dio noodo ma "Corri Cavalla"
            # Music Video, directed by Icymira"
            "youtube": {"id": "Uyc3dqAYiao", "title": "Eva Bloo - CORRI CAVALLA",
                        # 29/12: "nella pagina INRI cambia solo i crediti ... mettili sotto ogni
                        # video, al posto di quelli che ci sono, nello stile delle didascalie di
                        # pupa.mp3: testo piccolo e grigio, una voce per riga, allineato al bordo
                        # sinistro del video. Copia nomi e ruoli esattamente."
                        "caption": "Directed & edited by: Mario Tedesco\n"
                                   "Creative direction: Ufficio Pupa\n"
                                   "DOP: Whoslazza\n"
                                   "Set photography: Martina Bonora\n"
                                   "Set design & styling: Ufficio Pupa\n"
                                   "Starring: Eva Bellò, Cecilia Bounous, Nice Benelli, Chiara Borri, Sara Bellò, Anna Marrocchesi Marzi"}},
             # 29/12: "togli dalla sezione corricavalla, art attack, dio noodo le immagino" →
             # via il visore delle foto di scena (02_Corri Cavalla/Shooting)
            {"kind": "loops", "id": "art-attack", "num": "02", "title": "Art Attack",
             "text": "Performance as compulsion. The track speaks of the permanent dissatisfaction of a hyperconnected life and of the failed effort to appear as one wishes to be seen. Three visuals for social media translate it into games, abundance and the fear of missing out. Built as seamless loops, they offer no way out.",
             # 29/12: crediti sotto i video di Art Attack (una volta sola, sotto tutti e tre)
             "caption": "Directed & edited by: Mario Tedesco\n"
                        "Creative direction: Ufficio Pupa\n"
                        "Set design & styling: Ufficio Pupa",
             "loops": [
                 {"src": "03_Art Attack/Video Visual/evabloo - artattack_snippet_def2.mov", "bitrate": 3000, "poster_time": 1.0,
                  "alt": "Art Attack — loop video: a retro game screen with a health bar and the words Art Attack — Play Again over a girl standing on a bed in a pink room"},
                 {"src": "03_Art Attack/Video Visual/evabloo - artattack_snippet2_def2.mov", "bitrate": 3000, "poster_time": 1.0,
                  "alt": "Art Attack — loop video: a hand picking rice, peas and carrots from a bowl, like a cooking video game"},
                 {"src": "03_Art Attack/Video Visual/evabloo - artattack_teaser_def.mov", "bitrate": 3000, "poster_time": 1.0,
                  "alt": "Art Attack — loop video teaser: a pink-tinted close-up of a leg and a screen in the dark"},
             ]},
             # 29/12: via il visore delle foto di scena (03_Art Attack/Shooting)
            {"kind": "clip", "id": "dio-noodo", "num": "03", "title": "Dio Noodo",
             "text": "Nudity as total exposure. Born from a road accident and described by Eva Bloo as her manifesto, the song draws a parallel with the Passion of Christ: a love that wins by losing, needs no embellishment and is not afraid to look ridiculous. The music video was shot entirely on 35mm film.",
             # 27/12: "per dio noodo inserisci il video di questo link: https://youtu.be/DXnO9eKufzo…"
             "youtube": {"id": "DXnO9eKufzo", "title": "Eva Bloo - DIO NOODO",
                         # 29/12: crediti sotto il video di Dio Noodo
                         "caption": "Directed by: Simone Peluso\n"
                                    "DOP: Alessandro Ressia\n"
                                    "Production: borotalco.tv\n"
                                    "Styling & set photography: Ufficio Pupa\n"
                                    "MUA: Sara Salvestrel\n"
                                    "Color: Alberto Bandini\n"
                                    "Graphics: Marina De Iuliis\n"
                                    "Starring: Eva Bellò, Isabel Favaretto, Irene Fedrigo, Letizia Salvati"},
             # 29/12: via il visore delle foto di scena (04_Dio Noodo/Shooting)
             # 29/12: "elimina questa sezione [Behind the Scenes], le polaroid verranno poste
             # nella sezione di dio noodo" → la pila delle polaroid (senza più il titolo e il
             # testo della vecchia sezione) passa dentro la sezione 03 Dio Noodo; sempre via
             # Polaroid2.jpg (restano 12)
             "polaroids": {"id": "behind-the-scenes", "dirs": ["04_Dio Noodo/Polaroid"],
                           "exclude": ["04_Dio Noodo/Polaroid/Polaroid2.jpg"]}},
            {"kind": "cover", "id": "inri", "title": "INRI",
             # 29/12: "Il testo della sezione inri cambia in: The EP cover represents the Ace of
             # Clubs, depicted as a wooden cross that holds relics and the faces of the artist,
             # emerging from the material like Michelangelo’s Prisoners."
             "text": "The EP cover represents the Ace of Clubs, depicted as a wooden cross that holds relics and the faces of the artist, emerging from the material like Michelangelo’s Prisoners.",
             "image": "02.JPG",
             "alt": "Cover of the INRI EP: a blue cross-shaped sculpture holding relics and the faces of the artist, framed by a border of small symbols",
             "caption": "Graphics: Nic Paranoia\nArt direction: Ufficio Pupa"},
            {"kind": "gallery", "id": "promo", "title": "Promo",
             # 29/12: "il testo della sezione promo cambia in: The EP was written during her
             # university years. For the announcement of its release, Eva returns to the place
             # where the songs were conceived."
             "text": "The EP was written during her university years. For the announcement of its release, Eva returns to the place where the songs were conceived.",
             # 28/12: "le foto da inserire in promo sono lo shooting della cartella inri" →
             # 05_INRI/Shooting (6 foto), visore a scorrimento al click (prima era un segnaposto)
             # 29/12: "la prima immagine della parte promo è 001621680010" → 29/12: "la copertina
             # dello shooting inri è nominata nella cartella con 01.jpg": ora in
             # 05_INRI/Shooting c'è 01.jpg (la copertina) → va per prima, poi le altre in
             # ordine naturale (007, 010, 022, 024, 025, 026): 7 foto in tutto
             # 29/12: "rimescola l'ordine delle immagini di promo, mantenendo la prima che ti
             # ho detto": a ogni apertura della pagina le altre foto si mescolano (la prima
             # resta 01.jpg)
             # 29/12: "togli l'immagine: 001621680010" → esclusa (restano 6 foto: 01, 007,
             # 022, 024, 025, 026)
             "dirs": ["05_INRI/Shooting"], "first": "01.jpg", "shuffle": True,
             "exclude": ["05_INRI/Shooting/001621680010.jpg"]},
            # 29/12: "al posto di venice, l'ultima sezione la chiamiamo visuals" → titolo "Visuals"
            # 29/12: "aggiungi i crediti per i visula: Directed & edited by: Ufficio Pupa"
            {"kind": "grid", "id": "venice", "title": "Visuals",
             "caption": "Directed & edited by: Ufficio Pupa",
             # 29/12: "Il testo della sezione visuals cambia in: Each remaining track is paired
             # with a short visual content for social media, set in Venice, a city dear to the artist."
             "text": "Each remaining track is paired with a short visual content for social media, set in Venice, a city dear to the artist.",
             # 29/12: "nella cartella inri vedi la cartella visual, il file all'interno è il
             # video visual di inri da inserire nella sezione venice" → il video va nella cella
             # INRI (05_INRI/Video Visual/inri copia.mov); gli altri 4 restano segnaposto
             # 29/12: "il visual x geppetto" → "togli video geppetto": Geppetto torna
             # segnaposto (il file resta in lavori/INRI, Eva Bloo/05_INRI/Video Visual/)
             "items": ["Geppetto", "Mezza Grezza", "Pietà", "Adieu",
                       {"name": "INRI",
                        # 29/12: "senza audio e in loop, non bisogna cliccarci sopra" → niente
                        # traccia audio nel MP4 (no_audio), il video parte da solo e va in loop
                        "video": {"src": "05_INRI/Video Visual/inri copia.mov", "bitrate": 2500, "poster_time": 1.0,
                                  "no_audio": True,
                                  "alt": "INRI — visual: a blue-tinted film with hands reaching towards the sky and Eva Bloo looking up"}}]},
        ],
        "sections": [],
    },
    {
        "slug": "pupa",
        "title": "pupa.mp3",
        "category": "art-direction",
        "discipline": "Art Direction, Photography",  # etichetta mostrata sotto il titolo ("Discipline")
        "year": "2024 – present",
        "tone": "right",
        "folder": "Pupa",
        "cover": "02.png",  # nuova copertina scelta dalla designer il 25/12: custodia CD con trasparenza
        "cover_shape": "cutout",  # PNG con alpha: resta PNG e in home l'ombra segue la sagoma (drop-shadow)
        "cover_alt": "CD jewel case cover showing two young women with long blonde hair, one wearing black glasses, with red lettering over their faces",
        "no_hero": True,  # 26/12: niente foto iniziale (mockup del CD) nella pagina; resta solo l'icona in home
        # Descrizione (26/12, testo fornito dalla designer: "la descrizione del progetto pupa
        # cambia in: ..."); 29/12: "rendi il testo di descrizione di pupa.mp3 italic" →
        # description_style "italic" (classe .project-desc--italic: corsivo, stesso layout)
        # 29/12: "nel progetto pupa.mp3, inverti il testo di descrizione iniziale con il testo
        # in virgolettato che viene successivamente" → in cima (descrizione) va il testo del
        # manifesto con le virgolette caporali; prima dei CD va la vecchia descrizione
        "description_style": "italic",
        "description": (
            # 29/12: "aggiungi qualche a capo al testo di descrizione, per evitare l'effetto
            # blocco" → 4 paragrafi separati da una riga vuota (\n\n): in pagina diventano
            # altrettanti <p class="project-desc">
            # 29/12: "il testo di descrizione cambialo con: « Walking down viale Corsica, I saw
            # my oldest friends ... I'm the one losing it. »"
            "« Walking down viale Corsica, I saw my oldest friends, normally so different, suddenly identical. The end of identity. I thought I was tripping. \"Pupa, pupa, pupa,\" they were screaming.\n\n"
            "Twin secretaries, pressed from hair to shirt, sprawled on the pavement photographing each other, playing acid, nasty gabber without touching the keys. I wondered what sins they were atoning for with those poses. No, they told me: they just weren't interested in being the same person every day, or in glory. Slip into a uniform too often and you can't get out, but that day they chose it.\n\n"
            "I tackled them into a bar. \"We are a band but we don't exist.\" No gigs, no tracks: \"you saw nothing today.\"\n\n"
            "Over a skinny bitch they whispered that consistency doesn't matter much: the pupa is born, gets wasted and disappears. And if I think I know them, I'm the one losing it. »"
        ),
        # 29/12: "aggiungi i crediti sotto la descrizione iniziale di pupa.mp3: Art direction:
        # Martina Bonora, Cecilia Bounous, Eva Bellò / Sound design: Eva Bellò / Styling:
        # Cecilia Bounous / Photography: Martina Bonora"
        "intro_credits": (
            "Art direction: Martina Bonora, Cecilia Bounous, Eva Bellò\n"
            "Sound design: Eva Bellò\n"
            "Styling: Cecilia Bounous\n"
            "Photography: Martina Bonora"
        ),
        # Testi di spiegazione prima delle sezioni (stesso stile della descrizione del progetto:
        # .project-desc; in corsivo se "style": "italic"). Il primo va prima dei CD (la griglia
        # dei singoli): è il testo del manifesto in inglese, in un unico paragrafo senza a capi
        # (26/12: "non amo il fatto che il testo risulti così lungo a causa degli a capi") (26/12: "Prima delle
        # diverse sezioni (cd, video, merch, ecc), vorrei inserire dei testi di spiegazione.
        # Il primo lo andiamo ad inserire prima dei cd. … Il testo (questo nello specifico va in
        # italic)"). Altri testi (video, merch, …) si aggiungono qui con "before": "videos",
        # "showcases", "sections".
        "texts": [
            # 29/12: qui (prima dei CD) ora c'è la vecchia descrizione iniziale; 29/12: "togli
            # italic e rendi righe meno lunghe con degli a capi (vedi esempio con progetto di
            # eva bloo e il testo che è circa nella stessa posizione)" → style "center":
            # tondo, centrato, righe corte (max 960px, come la citazione di Eva Bloo / INRI)
            {"before": "features", "style": "center", "text": (
                "Born at university and later turned into a real project, Pupa is a collective alter-ego: a fictional "
                "band with no releases, no official appearances and no songs. A mask, a uniform to put on and take off. "
                "Everything is self-produced, from brand identity to musical style, from styling to photography, "
                "through the overlapping personalities of its members."
            )},
            # testo prima della sezione Video (26/12): "Two singles translated into moving images: …"
            # "Scrivilo come hai scritto la descrizione a inizio pagina" → senza "style": stesso
            # stile della descrizione del progetto (tondo, 16–19px, peso 400, max 640px, a sinistra)
            {"before": "videos", "text": "Two singles translated into moving images: the music video for “Baby Looney Tunes” and the promo for “Renzo Piano”."},
        ],
        # I singoli (le prime sezioni della pagina, prima delle sezioni griglia): ognuno è una
        # composizione cover quadrata + CD infilato dietro; al passaggio del cursore il CD
        # rotola fuori e fa un giro di 360°, mostrandosi per intero (stessa animazione di "pu pa").
        # Immagini: cover JPG quadrata + CD PNG con trasparenza attorno al disco.
        # (26/12: tolta la striscia lunga delle ragazze che scorreva sotto "pu pa"; i video
        # MP4 delle cartelle non vengono usati per ora.)
        "features": [
            {
                "id": "pu-pa",
                "type": "pupa-single",
                "title": "Pu Pa",
                "count": "01",
                "folder": "03_pu pa",
                "cover": "sangue2 copia.jpg",  # copertina quadrata del singolo (3444×3444)
                "disc": "PU PA CD copia.png",  # CD, PNG 4000×4000 con trasparenza attorno al disco
                "cover_alt": "Cover of the single pu pa: two young women with long blonde hair, one wearing black glasses, with the words pu and pa written in red on their lips",
                "disc_alt": "CD of the single pu pa: a white disc printed with a circular scale, the words pu and pa in red and the centre hole",
                # 29/12: "fai la stessa cosa per i cd di pupa.mp3, ora ti mando dei video con
                # audio e quando l'utente passa sul cursore sui cd parte questo audio (non
                # guardare la parte di video). il primo è per la canzone pu pa" → dal video
                # pupa.mov si estrae solo l'audio (primi 10s) in single-pu-pa-audio.m4a
                "audio": {"src": "pupa.mov", "start": 0, "duration": 10},
            },
            {
                "id": "baby-looney-tunes",
                "type": "pupa-single",
                "title": "Baby Looney Tunes",
                "count": "02",
                "folder": "04_Baby Looney Tunes",
                "cover": "pupa babylt ultima gialla copia.jpg",  # copertina (4000×4000)
                "disc": "cd pupa giallo copia.png",  # CD giallo, PNG 4000×4000 con trasparenza
                "cover_alt": "Cover of the single Baby Looney Tunes: two young women in fur coats on a cracked concrete rooftop, one holding a stereo above her head and the other with a football at her feet, with the words Baby Looney Tunes and 002 in yellow",
                "disc_alt": "CD of the single Baby Looney Tunes: a yellow disc printed with a photograph of a woman in a fur coat sitting on steps in front of a concrete building, with the words Baby Looney Tunes and 002 in black",
                # 29/12: "per baby looney tunes, prendi l'audio da 15 secondi in poi" (video
                # Baby videoclip IG.mp4 in 04_Baby Looney Tunes) → audio 15–25s
                "audio": {"src": "Baby videoclip IG copia.mp4", "start": 15, "duration": 10},
            },
            {
                "id": "renzo-piano",
                "type": "pupa-single",
                "title": "Renzo Piano",
                "count": "03",
                "folder": "05_Renzo Piano",
                "cover": "renzo piano cover.jpg",  # copertina (1410×1440)
                "disc": "CD RP copia.png",  # CD azzurro, PNG 4000×4000 con trasparenza
                "cover_alt": "Cover of the single Renzo Piano: two young women in black skirts leaning against a large metal ventilation unit on a rooftop, with the words renzo piano in blue and black",
                "disc_alt": "CD of the single Renzo Piano: a blue disc printed with a photograph of a skyscraper, with the words renzo piano in black",
                # 29/12: "renzo piano (da 50 seocondi)" → dall'allegato BABYLOONEYTUNES.wav
                # (157s, copiato in lavori/Pupa/05_Renzo Piano/renzo-piano.wav) si prendono
                # i secondi 50–60
                "audio": {"src": "renzo-piano.wav", "start": 50, "duration": 10},
            },
            {
                "id": "colpetti",
                "type": "pupa-single",
                "title": "Colpetti",
                "count": "04",
                "folder": "05_Colpetti",
                "cover": "colpi copia.jpg",  # copertina (1410×1440)
                "disc": "CD CS copia.png",  # CD, PNG 4000×4000 con trasparenza
                "cover_alt": "Cover of the single Colpetti: two young women sitting on a black leather bench against a pale wall, one holding a keyboard and the other a laptop, with the words pupa and colpetti in white",
                "disc_alt": "CD of the single Colpetti: a disc printed with a black-and-white collage of the two women with a keyboard and a laptop, graffiti writing and blue lettering around the edge",
            },
        ],
        # Carosello iniziale ("Pupe pose", 11 foto 4:5): la striscia lunga con le 11 foto
        # affiancate (1082×1350 l'una → 11902×1350), lo stesso file del post Instagram di
        # pupa.mp3 (26/12: "se ti è più utile usa il file styling ultimo giusto copy2"). Il
        # visore mostra una foto alla volta (riquadro 4:5) e la striscia scorre da sola da
        # destra a sinistra di una foto ogni 3,2s, in loop continuo. Sta subito dopo la
        # descrizione, prima dei singoli. (Le 11 foto singole in "pupe pose/" non servono più.)
        "carousel": {
            "label": "Pupe pose",
            "strip": "03_pu pa/styling ultimo giusto copy2 copia.jpg",  # 11902×1350 = 11 × 1082×1350
            "count": 11,
            "alt": "The two young women of pupa.mp3 in different outfits and poses on a white background",
        },
        # Sezione "Video" (dopo i CD): i due video 16:9 con audio, uno sopra l'altro, con una
        # piccola didascalia sotto ciascuno ("caption"); ottimizzati in MP4 H.264 1080p (il
        # primo dal 4K, il secondo dal 1080p) con poster e controlli nativi. I file stanno
        # nelle cartelle dei singoli.
        "videos": {
            "title": "Video",
            "items": [
                {
                    "id": "baby-looney-tunes",
                    "src": "04_Baby Looney Tunes/Baby videoclip IG copia.mp4",  # 3840×2160, 50 fps, 34,8s, 319 MB
                    "bitrate": 3800,
                    # fotogramma di copertina (poster): 0:02, le due ragazze che camminano nel
                    # corridoio di cemento (26/12: "vorrei che questi due fossero i frame di
                    # copertina dei video")
                    "poster_time": 2.0,
                    "caption": '"Baby Looney Tunes" Music Video',
                    "alt": "Baby Looney Tunes — music video: the two girls of pupa playing football on a concrete rooftop and walking through a colonnade",
                },
                {
                    "id": "renzo-piano",
                    "src": "05_Renzo Piano/pupe alla riscossa copia.mp4",  # 1920×1080, 30 fps, 23,2s, 40 MB
                    "bitrate": 3200,
                    # fotogramma di copertina (poster): 0:16, le gambe sotto le scrivanie
                    # dell'ufficio (26/12: "vorrei che questi due fossero i frame di copertina
                    # dei video")
                    "poster_time": 16.0,
                    "caption": '"Renzo Piano" Video Promo',
                    "alt": "Renzo Piano — music video: the two girls of pupa working at laptops in an office",
                },
            ],
        },
        # Sezioni con intestazione + visore a scorrimento come M:A,M,M,A (una foto alla volta,
        # clic destra/sinistra, frecce, tasti ← →, swipe, contatore 01 / N), dopo i Video:
        # - "Merchandising": i JPG di 08_Merch (senza la GIF "BARBIE GIF.gif"), con "01.jpg" per primo
        # - "Pupa x Giuseppe Zanotti": i JPG di 07_Pupa x Giuseppe Zanotti, con "01.jpg" per primo
        "showcases": [
            {"id": "merch", "title": "Merchandising", "dirs": ["08_Merch"], "jpg_only": True,
             "text": "Designed to be worn at home, the merchandising extends the secretaries’ uniform into everyday life. It includes a T-shirt with a printed shirt and tie, a second one featuring a Barbie with a nosebleed, and socks with graphic lettering."},
            {"id": "zanotti", "title": "Pupa x Giuseppe Zanotti", "dirs": ["07_Pupa x Giuseppe Zanotti"], "jpg_only": True,
             "text": "Invited by Outpump, Pupa performed at Giuseppe Zanotti’s event for the launch of the Ghost shoes, held at Vacuum in Milan on 30 October 2025."},
            # terza showcase: prima il video (verticale 464×832, 9,2s), poi le due foto JPG.
            # Il video è senza tela/bordi (464×832, come l'originale), muto (no_audio); nel sito
            # parte da solo in loop senza controlli (come una gif: 26/12 "vorrei che il video
            # avesse lo stesso formato delle immagini dopo che partisse da solo, e che non ci sia
            # la possibilità di farlo fermare (un po' come se fosse una gif). togli anche
            # l'audio") e nel visore occupa lo stesso riquadro 3:4 delle foto che seguono,
            # riempiendolo (object-fit: cover: 26/12 "vorrei che il video fosse alto e largo come
            # le immagini che seguono (senza bordi bianchi ecc)").
            {"id": "luigi-pensa", "title": "Pupa x Luigi Pensa", "dirs": ["06_Pupa x Luigi Pensa"], "jpg_only": True,
             "video": {"src": "06_Pupa x Luigi Pensa/45005e22-24c3-41f3-bb4b-a0bd5809e471.MP4", "bitrate": 1800, "poster_time": 1.0,
                       "no_audio": True,
                       "alt": "Pupa x Luigi Pensa — video: hands turning a white book with the pink word pupa on the cover and a blue illustration"},
             # testi di spiegazione prima di ogni showcase (26/12), stesso stile della descrizione
             # a inizio pagina (tondo) e stessa spaziatura del testo prima dei Video
             "text": "Unreadbl Editions is a series of books that do not exist, made of solid marble by artist and friend Luigi Pensa. He asked Pupa to design a graphic to be printed on the slab: a fictional book meets a fictional band."},
        ],
        # Le sezioni griglia "Pu Pa", "Baby Looney Tunes", "Renzo Piano" non ci sono più:
        # i singoli sono le "features" qui sopra. Anche "Identity" (26/12: "togli la sezione
        # identity e togli quelle due immagini") non è più mostrata: i due file in
        # "02_Identity" restano in lavori/ ma non vengono usati nel sito. "Merch",
        # "Pupa x Giuseppe Zanotti" e "Pupa x Luigi Pensa" non sono più sezioni griglia:
        # sono le "showcases" qui sopra.
        "sections": [],
    },
    {
        "slug": "mamma",
        "title": "M:A,M,M,A di Marcello Pipitone",
        "home_title": "M:A,M,M,A",  # titolo mostrato solo in home (senza "di Marcello Pipitone")
        "category": "photography",
        "discipline": "Event Photography",  # etichetta mostrata sotto il titolo ("Discipline")
        "year": "2025",
        "gallery": "slideshow",  # una foto alla volta sotto la copertina: clic a destra = successiva, a sinistra = precedente
        "uniform_cover": "3:2",  # solo la copertina viene portata a 3:2 (ritaglio centrale in fase di build)
        "tone": "full",
        "folder": "Marcello Pipitone, MAMMA",
        "cover": "01.jpg",
        "cover_alt": "Close-up of layered, colourful sportswear jerseys in white, yellow, blue and red",
        "description": (
            "M:A,M,M,A (Moda, arte, materiali, musica, azione) is the platform conceived by Marcello Pipitone to "
            "bring together collections, collaborations and different artistic languages. The event was held at "
            "Fondazione Sozzani during Milan Men’s Fashion Week."
        ),
        "sections": [
            {"title": "", "dirs": ["."], "exclude": ["01.jpg"]},
        ],
    },
    {
        "slug": "il-ricettario-del-fuorisede",
        "title": "Il Ricettario del Fuorisede",
        "category": "art-direction",
        "discipline": "Art Direction, Photography",  # etichetta mostrata sotto il titolo ("Discipline")
        "year": "2024",
        "tone": "left",
        "folder": "Il Ricettario del Fuorisede",
        "cover": "01.png",  # lattina aperta (PNG 1024×768 con trasparenza): icona della HOME
        "cover_shape": "cutout",  # in home l'ombra segue la sagoma della lattina (drop-shadow, niente riquadro)
        "cover_size": "md",  # ampi margini trasparenti nel PNG: icona poco più grande (115% dell'area)
        "cover_alt": "An opened tin can and its lid photographed from above, with a transparent background",
        "description": (
            "A university project about the ironic, improvised relationship between students living away from "
            "home and cooking. Shot during the first years in Milan, the images step into the daily lives of "
            "friends and strangers: living far from home and, in the meantime, building a new one."
        ),
        # "booklet": nella pagina c'è solo il libretto (nessuna foto di copertina né griglia): le
        # vecchie immagini del progetto (00.jpg, 01.jpg, 02.JPG, pag1–6.png) restano in lavori/
        # ma non vengono più mostrate. Le pagine vengono dal PDF di stampa "IL RICETTARIO DA
        # VEDERE.pdf" (48 pagine), convertite con "swift strumenti/pdf_pages.swift" in libretto/.
        "gallery": "booklet",
        # 29/12: "nel progetto del ricettario aggiungi un simbolino, qualcosa che faccia
        # capire che quello è un libro e che si può sfogliare" → badge con icona libro/giro
        # pagina in alto a destra sulla copertina del libretto
        "book_hint": True,
        "sections": [
            {"title": "Libretto", "book": True, "dirs": ["libretto"]},
        ],
    },
    {
        # Nome lungo precedente: "Archivio: Il dolce ricordo della nostra disperata gioventù"
        "slug": "archivio-il-dolce-ricordo",
        "title": "Archivio 01",
        # 29/12: "il sottotitolo di archivio 01 diventa: Whatever became of us, in these
        # images, we're still there" + "togli inoltre il testo di descrizione da archivio 01"
        "subtitle": "Whatever became of us, in these images, we're still there",
        "category": "photography",
        "discipline": "Documentary Photography",  # etichetta mostrata sotto il titolo ("Discipline")
        "year": "2022–2025",
        "gallery": "slideshow",  # visore come M:A,M,M,A: copertina + immagini cliccando a destra/sinistra
        "uniform_cover": "3:2",  # solo la copertina viene portata a 3:2 (ritaglio centrale in fase di build)
        "shuffle_gallery": True,  # ordine delle immagini della galleria mescolato (deterministico, seed = slug)
        "tone": "right",
        "folder": "Archivio, Il dolce ricordo della nostra disperata gioventù",
        "cover": "DSC05197.jpg",
        "cover_alt": "Flash photograph of two friends in dark coats standing in a street at night",
        "description": "",  # 29/12: "togli inoltre il testo di descrizione da archivio 01"
        "sections": [
            {"title": "", "dirs": ["."], "exclude": ["DSC05197.jpg"]},
        ],
    },
    {
        "slug": "amore-genetliaco",
        "title": "Amore Genetliaco",
        "category": "photography",
        "discipline": "Photography",  # etichetta mostrata sotto il titolo ("Discipline")
        "year": "2026",
        "folder": "Amore Genetliaco",
        "cover": "mockup amor.png",  # mockup della fanzine aperta (PNG 4000×3000 con trasparenza): copertina per la HOME
        "cover_shape": "cutout",  # PNG con alpha: resta PNG e in home l'ombra segue la sagoma del mockup (drop-shadow)
        "cover_size": "lg",  # il mockup ha ampi margini trasparenti: in home icona un po' più grande (138% dell'area)
        "cover_alt": "Mockup of the open Amore Genetliaco fanzine: two redscale photographs of an exhibition room across the spread",
        "description": (
            "For Sherine Naifar’s second solo exhibition, held at Archivio Rachele Bianchi in Milan, "
            "I exhibited a fanzine entirely created using analogue photography and redscale film."
        ),
        # "booklet": la foto (copertina) sta da sola in alto, centrata a larghezza ridotta come
        # Simbiosi; sotto, nel visore, scorrono le pagine del libretto (una alla volta, 01 / 44).
        # Le pagine vengono dal PDF di stampa "Fanzine ultima.pdf" (44 pagine A5), convertite in
        # JPG con "swift strumenti/pdf_pages.swift" nella cartella fanzine/ (01.jpg … 44.jpg).
        "gallery": "booklet",
        # 29/12: "fai la stessa cosa con amore genetliaco" → stesso simbolino del Ricettario
        # (libro da sfogliare), visibile solo con il libro chiuso
        "book_hint": True,
        "sections": [
            {"title": "Fanzine", "dirs": ["fanzine"]},
        ],
    },
    {
        "slug": "cici",
        "title": "Cici",
        "category": "photography",
        "discipline": "Editorial Photography",  # etichetta mostrata sotto il titolo ("Discipline")
        "year": "2025",
        "folder": "Cici",
        "cover": "01.jpg",  # orizzontale 3:2 (4586×3057): perfetta com'è, niente ritaglio
        "cover_alt": "A woman lying on white sheets in a white long-sleeve top, olive cargo trousers, a woven belt and a black cap",
        "description": (
            "Cecilia Bounous is an art director and artist, also part of the creative group Ufficio Pupa. "
            "This photoshoot was created for one of her personal styling and art direction projects."
        ),
        # visore come gli altri progetti fotografici: copertina + immagini cliccando a destra/sinistra.
        # Ordine naturale (01→10 già in ordine di racconto), niente mescolamento.
        "gallery": "slideshow",
        "sections": [
            {"title": "", "dirs": ["."], "exclude": ["01.jpg"]},
        ],
    },
    {
        "slug": "meraviglioso-podcast",
        "title": "Meraviglioso Podcast",
        "home_title": "Meraviglioso",  # titolo mostrato solo in home (senza "Podcast")
        "category": "photography",
        "discipline": "Photography",  # etichetta mostrata sotto il titolo ("Discipline")
        "year": "2026 – present",
        "folder": "Meraviglioso Podcast",
        "cover": "01.png",  # logo rotondo del podcast, PNG con trasparenza (resta PNG: niente rettangolo bianco)
        "cover_shape": "cutout",  # in home l'ombra segue la sagoma del logo (filter: drop-shadow, niente box-shadow)
        "cover_alt": "Meraviglioso podcast logo: a round ornamental emblem in blue and gold with the word Meraviglioso",
        "description": (
            "Meraviglioso is a podcast by Lorenzo Casadei, in which he interviews some of his favourite singers, "
            "exploring the songs that have been part of their lives and personal journeys."
        ),
        # "sticker": la copertina (logo PNG trasparente) sta da sola come adesivo sopra il visore;
        # nel visore scorrono solo le 22 fotografie della galleria (niente logo tra le diapositive).
        "gallery": "sticker",
        # niente uniform_cover: il logo è rotondo, un ritaglio a 3:2 lo taglierebbe
        "sections": [
            {"title": "", "dirs": ["."], "exclude": ["01.png"]},
        ],
    },
    {
        # Nome precedente: "Archivio: In giro"
        "slug": "archivio-in-giro",
        "title": "Archivio 02",
        # 29/12: "Il sottotitolo di archivio 02 cambia in: Sri Lanka: an archive of first encounters"
        "subtitle": "Sri Lanka: an archive of first encounters",
        "category": "photography",
        "discipline": "Reportage",  # etichetta mostrata sotto il titolo ("Discipline")
        "year": "2024",
        "gallery": "slideshow",  # visore come M:A,M,M,A e Archivio 01: copertina + immagini cliccando
        "shuffle_gallery": True,  # ordine delle immagini della galleria mescolato (deterministico, seed = slug)
        "tone": "left",
        "folder": "Archivio, in giro",
        "cover": "001.jpg",  # nuova copertina scelta dalla designer il 25/12 (mercato del pesce, 3:2)
        "cover_alt": "Fresh fish laid out in rows on the ground at a market, with a red plastic crate and the legs of people standing around",
        "description": "",  # 29/12: "inoltre togli il testo di descrizione da archivio 02"
        "sections": [
            # la vecchia copertina 01.jpg (mercato in strada) resta nella galleria
            {"title": "", "dirs": ["."], "exclude": ["001.jpg"]},
        ],
    },
    {
        "slug": "simbiosi",
        "title": "Simbiosi",
        "category": "photography",
        "discipline": "Photography",  # etichetta mostrata sotto il titolo ("Discipline")
        "year": "2025",
        "folder": "Simbiosi",
        "cover": "Simbiosi.jpg",  # unica immagine disponibile: il poster/tavola con le 63 fotografie
        "cover_alt": "Black-and-white contact sheet of 63 photographs documenting the making of Sherine’s artwork, arranged in a 7 by 9 grid on a white poster",
        "description": (
            "Sherine is a friend and an emerging artist. Our collaboration began as she was preparing her first exhibition at "
            "Fondazione Paolina Brugnatelli in Milan, for which we created Simbiosi: a work made up of 63 images that documents "
            "the making of one of hers pieces and captures more than a month of collaboration and complicity."
        ),
        # Nessun visore e nessuna immagine extra: solo la tavola d'insieme (copertina), a larghezza ridotta.
        # (La foto dell'opera in mostra DSCF5593.jpg resta nella cartella lavori/ ma non viene mostrata.)
        "gallery": "single",
        "sections": [],
    },
    {
        "slug": "nss-x-ied",
        "title": "NSS x IED",
        "category": "photography",
        "discipline": "Event Photography",  # etichetta mostrata sotto il titolo ("Discipline")
        "year": "2025",
        "folder": "NSS x IED",
        "cover": "01.jpg",  # rinominata dalla designer (prima DSCF1975.jpg)
        "cover_alt": "Night event crowd singing and dancing, with raised hands and a person in sunglasses in the foreground",
        "description": (
            "IED Milano and NSS Magazine came together to create a moment of connection and exchange, "
            "made up of a talk followed by an event."
        ),
        "gallery": "slideshow",  # visore come M:A,M,M,A, Archivio 01 e Archivio 02: copertina + immagini cliccando
        "shuffle_gallery": True,  # ordine delle immagini della galleria mescolato (deterministico, seed = slug)
        "sections": [
            {"title": "", "dirs": ["."], "exclude": ["01.jpg"]},
        ],
    },
    {
        "slug": "pinhole-studies",
        "title": "Pinhole Studies",
        "category": "photography",
        "discipline": "Experimental Photography",  # etichetta mostrata sotto il titolo ("Discipline")
        "year": "2026",
        "folder": "Pinhole Studies",
        "cover": "ipad kid trasp.png",  # unica foto: provino fotografico (PNG 1080×1350 con trasparenza)
        "cover_shape": "cutout",  # PNG con alpha: resta PNG; in home l'ombra segue la sagoma del provino
        "cover_size": "ml",  # via di mezzo tra "md" e "lg": 132% a ≥1260px (prima "lg" = 138%, poi 125%)
        "cover_alt": "Black-and-white pinhole photograph of a person lying on a sofa in a room, printed with a dark border and scanned on a transparent background",
        "description": (
            "A photographic exploration using a handmade pinhole camera. I captured a series of images, "
            "which were then developed and printed in the darkroom."
        ),
        # una sola immagine per ora, come Simbiosi: mostrata centrata sotto la descrizione, senza visore
        "gallery": "single",
        "sections": [],
    },
    {
        "slug": "ascend-di-cristiana-conte",
        "title": "Ascend di Cristiana Conte",
        "home_title": "Ascend",  # titolo mostrato solo in home (senza "di Cristiana Conte")
        "category": "photography",
        "discipline": "Editorial Photography",  # etichetta mostrata sotto il titolo ("Discipline")
        "year": "2025",
        "folder": "Ascend di Cristiana Conte",
        "cover": "01.jpg",
        "cover_alt": "Model with orange-lit hair in a black outfit, standing in a dark doorway",
        "description": (
            "Cristiana Conte is a young Sicilian designer who presents her debut collection through this photographic series."
        ),
        "gallery": "slideshow",  # visore come gli altri progetti fotografici: copertina + immagini cliccando
        "sections": [
            {"title": "", "dirs": ["."], "exclude": ["01.jpg"]},
        ],
    },

]


def natkey(text: str):
    return [int(tok) if tok.isdigit() else tok.lower() for tok in re.split(r"(\d+)", text)]


# Didascalie delle immagini del visore: solo per i file che hanno per nome un nome di
# persona (es. "Arisa.jpg" → "Arisa", "Arisa02.jpg" → "Arisa", "Carl Brave.jpg" →
# "Carl Brave", "Cristiano De Andrè.jpg" → "Cristiano De André"). I file con numeri o
# sigle tecniche (02.jpg, DSCF2546.jpg, IMG_4508.jpg, pag1.png, Polaroid3.jpg…) restano
# senza didascalia.
CAPTION_RE = re.compile(r"^[A-Za-zÀ-ÖØ-öø-ÿ][A-Za-zÀ-ÖØ-öø-ÿ'’ .-]*$")
CAPTION_STOP = {"DSC", "DSCF", "DSCN", "IMG", "HPIM", "PAG", "POLAROID", "PHOTO", "SCAN"}  # sigle tecniche (HPIM = fotocamere HP)
# Grafia corretta quando il nome del file ha un refuso (es. "De Andrè" → "De André")
CAPTION_FIXES = {"Cristiano De Andrè": "Cristiano De André"}


def person_caption(filename: str):
    stem = unicodedata.normalize("NFC", Path(filename).stem).strip()
    base = re.sub(r"[\s_-]*\d+$", "", stem).strip()  # toglie l'eventuale numero finale
    if not base or not CAPTION_RE.match(base):
        return None
    if base.split()[0].upper() in CAPTION_STOP:
        return None
    base = re.sub(r"\s+", " ", base)
    return CAPTION_FIXES.get(base, base)


def page_whiteness(paths):
    """Per ogni immagine: (luminosità media 0-255, quota di pixel quasi bianchi 0-1),
    calcolate da strumenti/page_stats.swift. Serve per le pagine del libretto quasi
    bianche (vengono leggermente scurite nel sito per staccarle dal fondo bianco)."""
    paths = [Path(p) for p in paths]
    if not paths:
        return {}
    try:
        out = subprocess.run(["swift", str(ROOT / "strumenti" / "page_stats.swift")] + [str(x) for x in paths],
                             capture_output=True, text=True, check=True).stdout
    except Exception as e:  # se swift non c'è, nessuna pagina viene marcata
        print("  ! page_stats non riuscito:", e)
        return {}
    res = {}
    for line in out.strip().split("\n"):
        parts = line.split("\t")
        if len(parts) == 3:
            try:
                res[parts[0]] = (float(parts[1]), float(parts[2]))
            except ValueError:
                pass
    return res


def ensure_binary():
    src = ROOT / "strumenti" / "ottimizza.swift"
    # ricompila se il binario manca o se il sorgente è più recente
    if BIN.exists() and (not src.exists() or BIN.stat().st_mtime >= src.stat().st_mtime):
        return
    BIN.parent.mkdir(parents=True, exist_ok=True)
    print("Compilo il tool di ottimizzazione…")
    subprocess.run(["swiftc", "-O", str(src), "-o", str(BIN)], check=True)


def optimize(src: Path, dst: Path, max_dim: int, quality: int, crop=None):
    cmd = [str(BIN), str(src), str(dst), str(max_dim), str(quality)]
    if crop:
        cmd += [str(crop[0]), str(crop[1])]
    res = subprocess.run(cmd, capture_output=True, text=True)
    if res.returncode != 0:
        raise RuntimeError(f"Ottimizzazione fallita: {src}\n{res.stderr}")
    w, h = (int(v) for v in res.stdout.split())
    return w, h


def ensure_video_binary():
    src = ROOT / "strumenti" / "video_web.swift"
    # ricompila se il binario manca o se il sorgente è più recente
    if VIDEO_BIN.exists() and (not src.exists() or VIDEO_BIN.stat().st_mtime >= src.stat().st_mtime):
        return
    VIDEO_BIN.parent.mkdir(parents=True, exist_ok=True)
    print("Compilo il tool video…")
    subprocess.run(["swiftc", "-O", str(src), "-o", str(VIDEO_BIN)], check=True)


def ensure_polaroid_binary():
    src = ROOT / "strumenti" / "polaroid.swift"
    # ricompila se il binario manca o se il sorgente è più recente
    if POLAROID_BIN.exists() and (not src.exists() or POLAROID_BIN.stat().st_mtime >= src.stat().st_mtime):
        return
    POLAROID_BIN.parent.mkdir(parents=True, exist_ok=True)
    print("Compilo il tool polaroid…")
    subprocess.run(["swiftc", "-O", str(src), "-o", str(POLAROID_BIN)], check=True)


def ensure_audio_binary():
    src = ROOT / "strumenti" / "audio_clip.swift"
    # ricompila se il binario manca o se il sorgente è più recente
    if AUDIO_BIN.exists() and (not src.exists() or AUDIO_BIN.stat().st_mtime >= src.stat().st_mtime):
        return
    AUDIO_BIN.parent.mkdir(parents=True, exist_ok=True)
    print("Compilo il tool audio…")
    subprocess.run(["swiftc", "-O", str(src), "-o", str(AUDIO_BIN)], check=True)


def sips_dims(path: Path):
    out = subprocess.run(
        ["sips", "-g", "pixelWidth", "-g", "pixelHeight", str(path)],
        capture_output=True, text=True,
    ).stdout
    w = int(re.search(r"pixelWidth: (\d+)", out).group(1))
    h = int(re.search(r"pixelHeight: (\d+)", out).group(1))
    return w, h


def collect_images(base: Path, dirs, exclude, skip_dirs=None):
    files = []
    excluded = {e.lower() for e in (exclude or [])}
    skipped = {sd.strip("/").lower() for sd in (skip_dirs or [])}
    for d in dirs:
        target = base if d == "." else base / d
        if not target.exists():
            print(f"  ! cartella mancante: {target}")
            continue
        found = []
        for p in target.rglob("*"):
            if not p.is_file() or p.name.startswith("."):
                continue
            if p.suffix.lower() not in IMG_EXT:
                continue
            rel = p.relative_to(base).as_posix()
            rel_parts = [part.lower() for part in p.relative_to(base).parts[:-1]]
            if any(sd in rel_parts for sd in skipped):
                continue
            if rel.lower() in excluded or p.name.lower() in excluded and target == base:
                continue
            found.append(p)
        found.sort(key=lambda p: natkey(p.relative_to(base).as_posix()))
        files.extend(found)
    # niente duplicati
    seen, unique = set(), []
    for p in files:
        if p not in seen:
            seen.add(p)
            unique.append(p)
    return unique


_spotify_cache = {}


def spotify_preview(album_id):
    """Anteprima MP3 di 30s della traccia dell'album (dalla pagina embed pubblica di Spotify).
    Se la rete non è disponibile o la pagina cambia, restituisce None (il sito funziona lo
    stesso, senza audio al passaggio del cursore)."""
    if not album_id:
        return None
    if album_id in _spotify_cache:
        return _spotify_cache[album_id]
    url = None
    try:
        req = urllib.request.Request("https://open.spotify.com/embed/album/" + album_id,
                                     headers={"User-Agent": "Mozilla/5.0"})
        with urllib.request.urlopen(req, timeout=15) as r:
            html = r.read().decode("utf-8", "replace")
        m = re.search(r'audioPreview":\{"format":"MP3_96","url":"(https://p\.scdn\.co/[^"]+)"', html)
        url = m.group(1) if m else None
    except Exception as e:
        print(f"  ! anteprima Spotify non disponibile per {album_id}: {e}")
    if not url:
        print(f"  ! nessuna anteprima Spotify trovata per {album_id}")
    _spotify_cache[album_id] = url
    return url


def order_first(files, first):
    """Mette per primo il file indicato (per nome), lasciando le altre nello stesso ordine."""
    if not first:
        return files
    hit = [f for f in files if f.name == first]
    if not hit:
        return files
    return hit + [f for f in files if f.name != first]


def build():
    ensure_binary()
    ensure_video_binary()
    ensure_polaroid_binary()
    ensure_audio_binary()
    if not SRC.exists():
        sys.exit(f"Cartella non trovata: {SRC}")
    # Costruiamo in una cartella temporanea e poi la scambiamo con quella del sito:
    # così le immagini già pubblicate non spariscono mentre lo script lavora.
    tmp = OUT.with_name("img-tmp")
    if tmp.exists():
        shutil.rmtree(tmp)
    tmp.mkdir(parents=True)

    # Fase 1: raccogli i lavori da fare (in ordine di apparizione)
    jobs = []  # dict con info
    for p in PROJECTS:
        slug = p["slug"]
        base = SRC / p["folder"]
        cover_src = base / p["cover"]
        if not cover_src.exists():
            sys.exit(f"Copertina non trovata: {cover_src}")
        # Copertine "cutout" (es. logo PNG con trasparenza): si tiene il PNG con alpha,
        # niente conversione in JPEG su bianco (altrimenti si vedrebbe il rettangolo).
        keep_png = p.get("cover_shape") == "cutout" and cover_src.suffix.lower() == ".png"
        cover_dst = tmp / slug / ("cover.png" if keep_png else "cover.jpg")
        jobs.append({"kind": "cover", "slug": slug, "project": p, "src": cover_src,
                     "dst": cover_dst, "w": 0, "h": 0, "keep_png": keep_png})
        counter = 0
        for si, section in enumerate(p["sections"]):
            groups = section.get("groups") or [{"label": None, "dirs": section.get("dirs", []), "exclude": section.get("exclude")}]
            new_groups = []
            for g in groups:
                files = collect_images(base, g["dirs"], g.get("exclude") or section.get("exclude"),
                                       g.get("skip_dirs") or section.get("skip_dirs"))
                if p.get("shuffle_gallery") and len(files) > 1:
                    # ordine "casuale" ma stabile tra una build e l'altra (stesso seed = stesso ordine)
                    random.Random(p.get("shuffle_seed", slug)).shuffle(files)
                media = []
                for src in files:
                    counter += 1
                    ext = src.suffix.lower()
                    if ext == ".gif":
                        dst = tmp / slug / f"{counter:02d}.gif"
                        dst.parent.mkdir(parents=True, exist_ok=True)
                        shutil.copy2(src, dst)
                        w, h = sips_dims(src)
                        job = None
                    else:
                        dst = tmp / slug / f"{counter:02d}.jpg"
                        job = {"kind": "gallery", "slug": slug, "project": p, "src": src, "dst": dst,
                               "w": 0, "h": 0, "section": section.get("title") or "", "label": g.get("label") or "",
                               "n": counter}
                        jobs.append(job)
                        w, h = 0, 0
                    media.append({"type": "image", "src": f"assets/img/{slug}/{dst.name}",
                                  "w": w, "h": h, "_job": job, "_src": src, "_dst": dst})
                new_groups.append({"label": g.get("label") or None, "media": media})
            section["_groups"] = new_groups
        # "features" del progetto (es. pupa.mp3 → i singoli "pu pa", "Baby Looney Tunes",
        # "Renzo Piano"): cover (JPEG) e CD (PNG con trasparenza, resta PNG)
        for feat in p.get("features", []):
            fbase = base / feat.get("folder", "")
            if not fbase.exists():
                sys.exit(f"Cartella feature non trovata: {fbase}")
            fid = feat.get("id") or "single"
            jobs.append({"kind": "feature", "part": "cover", "slug": slug, "fid": fid, "src": fbase / feat["cover"],
                         "dst": tmp / slug / f"single-{fid}-cover.jpg", "w": 0, "h": 0,
                         "max_dim": COVER_MAX, "quality": COVER_QUALITY})
            jobs.append({"kind": "feature", "part": "disc", "slug": slug, "fid": fid, "src": fbase / feat["disc"],
                         "dst": tmp / slug / f"single-{fid}-cd.png", "w": 0, "h": 0,
                         "keep_png": True, "max_png": COVER_MAX})
            # "audio" del feature (es. pupa.mp3 → spezzone della canzone al passaggio del
            # cursore sul CD): si estrae solo l'audio del video (M4A/AAC), ritagliato
            if feat.get("audio"):
                acfg = feat["audio"]
                asrc = fbase / acfg["src"]
                if not asrc.exists():
                    sys.exit(f"Video audio feature non trovato: {asrc}")
                jobs.append({"kind": "audio", "slug": slug, "fid": fid, "src": asrc,
                             "dst": tmp / slug / f"single-{fid}-audio.m4a",
                             "start": float(acfg.get("start") or 0),
                             "duration": float(acfg.get("duration") or 10),
                             "w": 0, "h": 0})
        # "songs" del progetto (es. Eva Bloo / INRI → una sezione per canzone): la cover
        # diventa un JPG (song-<id>-cover.jpg) e gli eventuali video visual diventano MP4 H.264
        # + poster come i video della sezione Video (video-song-<id>-<n>.mp4)
        for sg in p.get("songs", []):
            sid = sg.get("id") or "song"
            ssrc = base / sg["cover"]
            if not ssrc.exists():
                sys.exit(f"Cover canzone non trovata: {ssrc}")
            jobs.append({"kind": "feature", "part": "cover", "slug": slug, "fid": f"song-{sid}", "src": ssrc,
                         "dst": tmp / slug / f"song-{sid}-cover.jpg", "w": 0, "h": 0,
                         "max_dim": COVER_MAX, "quality": COVER_QUALITY})
            for k, vcfg in enumerate(sg.get("videos", []), start=1):
                vsrc = base / vcfg["src"]
                if not vsrc.exists():
                    sys.exit(f"Video canzone non trovato: {vsrc}")
                vid = f"song-{sid}-{k}"
                jobs.append({"kind": "video", "slug": slug, "vid": vid, "src": vsrc,
                             "dst": tmp / slug / f"video-{vid}.mp4",
                             "poster": tmp / slug / f"video-{vid}-poster.jpg",
                             "bitrate": int(vcfg.get("bitrate") or 3000),
                             "poster_time": float(vcfg.get("poster_time") or 1.0),
                             "w": 0, "h": 0, "duration": 0.0})
        # "top_image" del progetto (es. Eva Bloo / INRI): foto in cima, di fianco a titolo e
        # descrizione, come il carosello di pupa.mp3 → top-image.jpg (max 1800px, qualità 80)
        if p.get("top_image"):
            tsrc = base / p["top_image"]["src"]
            if not tsrc.exists():
                sys.exit(f"Immagine in cima non trovata: {tsrc}")
            jobs.append({"kind": "feature", "part": "cover", "slug": slug, "fid": "top-image", "src": tsrc,
                         "dst": tmp / slug / "top-image.jpg", "w": 0, "h": 0,
                         "max_dim": GALLERY_MAX, "quality": GALLERY_QUALITY})
        # "blocks" del progetto (es. Eva Bloo / INRI): pagina a blocchi (renderBlocks in app.js)
        for blk in p.get("blocks", []):
            bk = blk.get("kind")
            bid = blk.get("id") or "block"
            if bk == "singles":
                for it in blk.get("items", []):
                    iid = it.get("id") or "single"
                    ssrc = base / it["cover"]
                    if not ssrc.exists():
                        sys.exit(f"Cover singolo non trovata: {ssrc}")
                    jobs.append({"kind": "feature", "part": "cover", "slug": slug, "fid": f"blk-{iid}", "src": ssrc,
                                 "dst": tmp / slug / f"single-{iid}-cover.jpg", "w": 0, "h": 0,
                                 "max_dim": COVER_MAX, "quality": COVER_QUALITY})
                    if it.get("disc"):
                        dsrc = base / it["disc"]
                        if dsrc.exists():
                            jobs.append({"kind": "feature", "part": "disc", "slug": slug, "fid": f"blk-{iid}", "src": dsrc,
                                         "dst": tmp / slug / f"single-{iid}-cd.png", "w": 0, "h": 0,
                                         "keep_png": True, "max_png": COVER_MAX})
            if bk == "loops":
                for k, lp in enumerate(blk.get("loops", []), start=1):
                    vsrc = base / lp["src"]
                    if not vsrc.exists():
                        sys.exit(f"Video loop non trovato: {vsrc}")
                    vid = f"blk-{bid}-{k}"
                    jobs.append({"kind": "video", "slug": slug, "vid": vid, "src": vsrc,
                                 "dst": tmp / slug / f"loop-{bid}-{k}.mp4",
                                 "poster": tmp / slug / f"loop-{bid}-{k}-poster.jpg",
                                 "bitrate": int(lp.get("bitrate") or 3000),
                                 "poster_time": float(lp.get("poster_time") or 1.0),
                                 "w": 0, "h": 0, "duration": 0.0})
            # "grid" con video (es. Venice → cella INRI): il video visual diventa MP4 H.264
            # + poster come i loop di Art Attack (visual-venice-5.mp4)
            if bk == "grid":
                for k, it in enumerate(blk.get("items", []), start=1):
                    if isinstance(it, dict) and it.get("video"):
                        vcfg = it["video"]
                        vsrc = base / vcfg["src"]
                        if not vsrc.exists():
                            sys.exit(f"Video visual non trovato: {vsrc}")
                        vid = f"blk-{bid}-{k}"
                        jobs.append({"kind": "video", "slug": slug, "vid": vid, "src": vsrc,
                                     "dst": tmp / slug / f"visual-{bid}-{k}.mp4",
                                     "poster": tmp / slug / f"visual-{bid}-{k}-poster.jpg",
                                     "bitrate": int(vcfg.get("bitrate") or 2500),
                                     "poster_time": float(vcfg.get("poster_time") or 1.0),
                                     "audio_kbps": 0 if vcfg.get("no_audio") else VIDEO_AUDIO_KBPS,
                                     "w": 0, "h": 0, "duration": 0.0})
            if bk in ("clip", "loops", "gallery", "polaroids"):
                gal = blk.get("gallery") if bk in ("clip", "loops") else blk
                if gal and gal.get("dirs"):
                    gid = gal.get("id") or bid
                    files = collect_images(base, gal["dirs"], gal.get("exclude"), gal.get("skip_dirs"))
                    files = order_first(files, gal.get("first"))
                    for n, src in enumerate(files, start=1):
                        # 28/12: polaroid senza sfondo di scansione → PNG con trasparenza
                        # (strumenti/polaroid.swift, taglio dal bordo) invece che JPG
                        is_pol = (bk == "polaroids")
                        dst = tmp / slug / (f"{gid}-{n:02d}." + ("png" if is_pol else "jpg"))
                        job = {"kind": "gallery", "slug": slug, "project": p, "src": src, "dst": dst,
                               "w": 0, "h": 0, "section": "", "label": "", "n": n}
                        if is_pol:
                            job["cutout"] = True
                            job["max_dim"] = POLAROID_MAX
                        jobs.append(job)
            # "polaroids" dentro un blocco clip/loops (es. 03 Dio Noodo): pila di polaroid
            # senza sfondo di scansione → PNG con trasparenza (taglio dal bordo)
            pola = blk.get("polaroids") if bk in ("clip", "loops") else None
            if pola and pola.get("dirs"):
                gid = pola.get("id") or f"{bid}-polaroids"
                files = collect_images(base, pola["dirs"], pola.get("exclude"), pola.get("skip_dirs"))
                for n, src in enumerate(files, start=1):
                    dst = tmp / slug / f"{gid}-{n:02d}.png"
                    jobs.append({"kind": "gallery", "slug": slug, "project": p, "src": src, "dst": dst,
                                 "w": 0, "h": 0, "section": "", "label": "", "n": n,
                                 "cutout": True, "max_dim": POLAROID_MAX})
            if bk == "cover":
                isrc = base / blk["image"]
                if not isrc.exists():
                    sys.exit(f"Copertina EP non trovata: {isrc}")
                jobs.append({"kind": "feature", "part": "cover", "slug": slug, "fid": f"blk-{bid}", "src": isrc,
                             "dst": tmp / slug / "ep-cover.jpg", "w": 0, "h": 0,
                             "max_dim": COVER_MAX, "quality": COVER_QUALITY})
        # "carousel" del progetto (es. pupa.mp3 → "Pupe pose"): la striscia lunga con le foto
        # affiancate, ottimizzata in carousel-strip.jpg (senza ridimensionarla: ogni foto resta
        # a 1082×1350, come le foto singole)
        car = p.get("carousel")
        if car:
            strip_src = base / car["strip"]
            if not strip_src.exists():
                sys.exit(f"Striscia carousel non trovata: {strip_src}")
            cjob = {"kind": "carousel", "slug": slug, "src": strip_src,
                    "dst": tmp / slug / "carousel-strip.jpg", "w": 0, "h": 0,
                    "max_dim": max(12000, sips_dims(strip_src)[0]), "quality": GALLERY_QUALITY}
            jobs.append(cjob)
            p["_carousel"] = cjob
        # "videos" del progetto (es. pupa.mp3 → sezione "Video"): ogni video diventa un MP4
        # H.264/AAC 1080p (bitrate indicato, audio 128 kbps, faststart) + poster JPG
        vids = p.get("videos")
        if vids:
            vjobs = []
            for item in vids.get("items", []):
                vsrc = base / item["src"]
                if not vsrc.exists():
                    sys.exit(f"Video non trovato: {vsrc}")
                vid = item.get("id") or f"video{len(vjobs) + 1}"
                vjob = {"kind": "video", "slug": slug, "vid": vid, "src": vsrc,
                        "dst": tmp / slug / f"video-{vid}.mp4",
                        "poster": tmp / slug / f"video-{vid}-poster.jpg",
                        "bitrate": int(item.get("bitrate") or 3500),
                        "poster_time": float(item.get("poster_time") or 1.0),
                        "w": 0, "h": 0, "duration": 0.0}
                jobs.append(vjob)
                vjobs.append(vjob)
            p["_videos"] = vjobs
        # "showcases" del progetto (es. pupa.mp3 → "Merchandising", "Pupa x Giuseppe Zanotti"):
        # foto JPG (se "jpg_only") ottimizzate come la galleria ma con nomi propri
        # (<id>-01.jpg, <id>-02.jpg, …; con l'ordine naturale dei file, "01.jpg" viene per primo)
        sc_entries = []
        for scw in p.get("showcases", []):
            files = collect_images(base, scw.get("dirs", []), scw.get("exclude"), scw.get("skip_dirs"))
            if scw.get("jpg_only"):
                files = [f for f in files if f.suffix.lower() in (".jpg", ".jpeg")]
            sid = scw.get("id") or f"showcase{len(sc_entries) + 1}"
            sc_media = []
            for n, src in enumerate(files, start=1):
                dst = tmp / slug / f"{sid}-{n:02d}.jpg"
                sjob = {"kind": "showcase", "slug": slug, "src": src, "dst": dst, "w": 0, "h": 0}
                jobs.append(sjob)
                sc_media.append({"type": "image", "src": f"assets/img/{slug}/{dst.name}", "w": 0, "h": 0,
                                 "_job": sjob, "_src": src, "_dst": dst})
            # eventuale video della showcase (es. Pupa x Luigi Pensa: il video è la prima cosa
            # che si vede): stessa conversione MP4 H.264/AAC + poster dei video della sezione Video
            vcfg = scw.get("video")
            vjob = None
            if vcfg:
                vsrc = base / vcfg["src"]
                if not vsrc.exists():
                    sys.exit(f"Video showcase non trovato: {vsrc}")
                pad = vcfg.get("pad") or [0, 0]
                vjob = {"kind": "video", "slug": slug, "vid": sid, "src": vsrc,
                        "dst": tmp / slug / f"{sid}.mp4", "poster": tmp / slug / f"{sid}-poster.jpg",
                        "bitrate": int(vcfg.get("bitrate") or 3500), "poster_time": float(vcfg.get("poster_time") or 1.0),
                        "audio_kbps": 0 if vcfg.get("no_audio") else VIDEO_AUDIO_KBPS,
                        "pad_w": int(pad[0]), "pad_h": int(pad[1]),
                        "w": 0, "h": 0, "duration": 0.0}
                jobs.append(vjob)
            sc_entries.append({"cfg": scw, "media": sc_media, "video_job": vjob})
        p["_showcases"] = sc_entries

    # Fase 2: ottimizza in parallelo
    def run(job):
        ratio = 0
        crop = None
        try:
            w0, h0 = sips_dims(job["src"])
            ratio = max(w0, h0) / max(1, min(w0, h0))
            # Progetti con "uniform_cover" (es. "3:2"): SOLO la copertina orizzontale viene
            # ritagliata al centro a quel rapporto (così nel visore riempie il riquadro 3:2).
            # Le immagini della galleria restano nel loro formato originale.
            uc = job["project"].get("uniform_cover")
            if job["kind"] == "cover" and uc and w0 > h0 and (w0 / h0) > 1.05:
                cw, ch = uc.split(":")
                crop = (int(cw), int(ch))
        except Exception:
            pass
        if job.get("cutout"):
            # polaroid con sfondo di scansione rimosso → PNG con trasparenza
            cmd = [str(POLAROID_BIN), str(job["src"]), str(job["dst"]), str(job.get("max_dim", POLAROID_MAX))]
            res = subprocess.run(cmd, capture_output=True, text=True)
            if res.returncode != 0:
                raise RuntimeError(f"Ritaglio polaroid fallito: {job['src']}\n{res.stderr}")
            w, h = (int(v) for v in res.stdout.split())
        elif job.get("keep_png"):
            # copertina con trasparenza: resta PNG con alpha; se è molto grande si ridimensiona
            # (sips mantiene la trasparenza), altrimenti si copia così com'è
            job["dst"].parent.mkdir(parents=True, exist_ok=True)
            w0, h0 = sips_dims(job["src"])
            max_png = job.get("max_png", COVER_MAX)
            if max(w0, h0) > max_png:
                subprocess.run(["sips", "-Z", str(max_png), str(job["src"]), "--out", str(job["dst"])],
                               check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            else:
                shutil.copy2(job["src"], job["dst"])
            w, h = sips_dims(job["dst"])
        elif job["kind"] == "cover":
            w, h = optimize(job["src"], job["dst"], COVER_MAX, COVER_QUALITY, crop)
        elif job["kind"] == "feature":
            w, h = optimize(job["src"], job["dst"], job["max_dim"], job["quality"])
        elif job["kind"] == "carousel":
            w, h = optimize(job["src"], job["dst"], job["max_dim"], job["quality"])
        elif job["kind"] == "video":
            cmd = [str(VIDEO_BIN), str(job["src"]), str(job["dst"]), str(VIDEO_MAX_W), str(VIDEO_MAX_H),
                   str(job["bitrate"]), str(job.get("audio_kbps", VIDEO_AUDIO_KBPS)), str(job["poster"]), str(job["poster_time"]),
                   str(job.get("pad_w", 0)), str(job.get("pad_h", 0))]
            vres = subprocess.run(cmd, capture_output=True, text=True)
            if vres.returncode != 0:
                raise RuntimeError(f"Conversione video fallita: {job['src']}\n{vres.stderr}")
            # AVAssetWriter lascia accanto all'MP4 un file temporaneo ".sb-…": si toglie
            for leftover in job["dst"].parent.glob(job["dst"].name + ".sb-*"):
                try:
                    leftover.unlink()
                except OSError:
                    pass
            vparts = vres.stdout.strip().split()
            w, h, vdur = int(vparts[0]), int(vparts[1]), float(vparts[2])
            job["duration"] = vdur
        elif job["kind"] == "audio":
            # estrae l'audio del video e ne ritaglia lo spezzone (M4A/AAC, senza video)
            cmd = [str(AUDIO_BIN), str(job["src"]), str(job["dst"]),
                   str(job.get("start", 0)), str(job.get("duration", 10))]
            ares = subprocess.run(cmd, capture_output=True, text=True)
            if ares.returncode != 0:
                raise RuntimeError(f"Estrazione audio fallita: {job['src']}\n{ares.stderr}")
            job["clip_duration"] = float(ares.stdout.strip().split()[0])
            w, h = 0, 0
        else:
            max_dim = PANORAMA_MAX if ratio > PANORAMA_RATIO else GALLERY_MAX
            w, h = optimize(job["src"], job["dst"], max_dim, GALLERY_QUALITY, crop)
        job["w"], job["h"] = w, h
        return job

    print(f"Ottimizzo {len(jobs)} immagini…")
    with ThreadPoolExecutor(max_workers=6) as ex:
        done = 0
        for job in ex.map(run, jobs):
            done += 1
            if done % 20 == 0 or done == len(jobs):
                print(f"  {done}/{len(jobs)}")

    # Fase 3: costruisci i dati
    projects_out = []
    for idx, p in enumerate(PROJECTS, start=1):
        slug = p["slug"]
        cover_job = next(j for j in jobs if j["kind"] == "cover" and j["slug"] == slug)
        sections_out = []
        book_out = []  # pagine del libretto (sezione con "book": True): elenco piatto in ordine
        for section in p["sections"]:
            groups_out = []
            for g in section["_groups"]:
                media_out = []
                for m in g["media"]:
                    if m["_job"] is not None:
                        m["w"], m["h"] = m["_job"]["w"], m["_job"]["h"]
                    n_in_group = len(media_out) + 1
                    parts = [p["title"]]
                    if section.get("title"):
                        parts.append(section["title"])
                    if g.get("label"):
                        parts.append(g["label"])
                    alt = " — ".join(parts) + f", image {n_in_group}"
                    # eventuale testo alternativo su misura per file (campo "alts" del progetto)
                    custom_alt = p.get("alts", {}).get(m["_src"].name) if m.get("_src") is not None else None
                    if custom_alt:
                        alt = custom_alt
                    item = {"type": m["type"], "src": m["src"], "w": m["w"], "h": m["h"], "alt": alt}
                    # didascalia (nome della persona) solo nel visore e solo se il file ha un nome di persona
                    if p.get("gallery") in ("slideshow", "sticker") and m.get("_src") is not None:
                        caption = person_caption(m["_src"].name)
                        if caption:
                            item["caption"] = caption
                    media_out.append(item)
                if media_out:
                    groups_out.append({"label": g.get("label") or None, "media": media_out})
            if section.get("book"):
                # sezione libretto: le pagine non vanno nella griglia ma nel libro da sfogliare.
                # Le pagine quasi tutte bianche vengono marcate "white" (nel libro sono un filo
                # più scure del fondo bianco del sito, così si vedono i bordi)
                group_items = []
                for g in groups_out:
                    book_out.extend(g["media"])
                    group_items.extend(g["media"])
                dst_map = {m["src"]: m["_dst"] for m in section["_groups"][0]["media"]} if False else {}
                for g in section["_groups"]:
                    for m in g["media"]:
                        if m.get("_dst") is not None:
                            dst_map[m["src"]] = m["_dst"]
                stats = page_whiteness([dst_map[it["src"]] for it in group_items if it["src"] in dst_map])
                for it in group_items:
                    st = stats.get(str(dst_map.get(it["src"], "")))
                    if st and st[1] >= 0.6 and st[0] >= 225:
                        it["white"] = True
            elif groups_out:
                sections_out.append({"title": section.get("title") or None, "groups": groups_out})
        features_out = []
        for feat in p.get("features", []):
            fid = feat.get("id") or "single"
            fj = {j["part"]: j for j in jobs if j["kind"] == "feature" and j["slug"] == slug and j.get("fid") == fid}
            def feature_item(part, alt):
                j = fj[part]
                return {"src": f"assets/img/{slug}/{j['dst'].name}", "w": j["w"], "h": j["h"], "alt": alt}
            aj = next((j for j in jobs if j["kind"] == "audio" and j["slug"] == slug and j.get("fid") == fid), None)
            features_out.append({
                "type": feat.get("type") or "single",
                "title": feat.get("title") or None,
                "count": feat.get("count") or None,
                "cover": feature_item("cover", feat["cover_alt"]),
                "disc": feature_item("disc", feat["disc_alt"]),
                "audio": ({"src": f"assets/img/{slug}/{aj['dst'].name}",
                           "duration": round(aj.get("clip_duration") or 10, 2)} if aj else None),
            })
        carousel_out = None
        if p.get("_carousel"):
            car = p["carousel"]
            cj = p["_carousel"]
            carousel_out = {
                "label": car.get("label") or None,
                "count": int(car.get("count") or 1),
                "strip": {"src": f"assets/img/{slug}/{cj['dst'].name}", "w": cj["w"], "h": cj["h"],
                          "alt": car.get("alt") or ""},
            }
        # i poster dei video hanno un "?v=<hash>" del file: così, rigenerandoli (es. cambio del
        # fotogramma di copertina), il browser non mostra la versione vecchia in cache
        def poster_url(vjob):
            h = hashlib.md5(vjob["poster"].read_bytes()).hexdigest()[:8]
            return f"assets/img/{slug}/{vjob['poster'].name}?v={h}"
        videos_out = None
        if p.get("_videos"):
            vids = p["videos"]
            vitems = []
            for item, vjob in zip(vids.get("items", []), p["_videos"]):
                vitems.append({"src": f"assets/img/{slug}/{vjob['dst'].name}",
                               "poster": poster_url(vjob),
                               "w": vjob["w"], "h": vjob["h"], "duration": vjob["duration"],
                               "caption": item.get("caption") or None,
                               "alt": item.get("alt") or ""})
            videos_out = {"title": vids.get("title") or "Video", "items": vitems}
        songs_out = None
        if p.get("songs"):
            slist = []
            for sg in p["songs"]:
                sid = sg.get("id") or "song"
                cj = next(j for j in jobs if j["kind"] == "feature" and j["slug"] == slug and j.get("fid") == f"song-{sid}")
                vids = []
                for k, vcfg in enumerate(sg.get("videos", []), start=1):
                    vid = f"song-{sid}-{k}"
                    vj = next(j for j in jobs if j["kind"] == "video" and j["slug"] == slug and j.get("vid") == vid)
                    vids.append({"src": f"assets/img/{slug}/{vj['dst'].name}", "poster": poster_url(vj),
                                 "w": vj["w"], "h": vj["h"], "duration": vj["duration"],
                                 "alt": vcfg.get("alt") or f"{sg['title']} — video visual"})
                yt = sg.get("youtube") or None
                slist.append({"title": sg["title"], "card": sg.get("card") or None, "text": sg.get("text") or None,
                              "cover": {"src": f"assets/img/{slug}/{cj['dst'].name}", "w": cj["w"], "h": cj["h"],
                                        "alt": sg.get("cover_alt") or ""},
                              "videos": vids or None,
                              "youtube": ({"id": yt["id"], "title": yt.get("title") or sg["title"]} if yt else None)})
            songs_out = slist
        blocks_out = None
        if p.get("blocks"):
            blist = []
            for blk in p["blocks"]:
                bk = blk.get("kind")
                bid = blk.get("id") or "block"
                item = {"kind": bk, "id": bid, "num": blk.get("num") or None,
                        "title": blk.get("title") or None, "text": blk.get("text") or None}
                if bk == "singles":
                    its = []
                    for k, it in enumerate(blk.get("items", []), start=1):
                        iid = it.get("id") or "single"
                        cj = next(j for j in jobs if j["kind"] == "feature" and j["slug"] == slug and j.get("fid") == f"blk-{iid}" and j["part"] == "cover")
                        dj = next((j for j in jobs if j["kind"] == "feature" and j["slug"] == slug and j.get("fid") == f"blk-{iid}" and j["part"] == "disc"), None)
                        prev = spotify_preview(it.get("spotify")) if it.get("spotify") else None
                        its.append({"n": f"{k:02d}", "title": it["title"], "card": it.get("card") or None,
                                    "cover": {"src": f"assets/img/{slug}/{cj['dst'].name}", "w": cj["w"], "h": cj["h"], "alt": it.get("cover_alt") or ""},
                                    "disc": ({"src": f"assets/img/{slug}/{dj['dst'].name}", "w": dj["w"], "h": dj["h"], "alt": it.get("disc_alt") or ""} if dj else None),
                                    "audio": ({"src": prev, "duration": 10} if prev else None)})
                    item["items"] = its
                    item["caption"] = blk.get("caption") or None
                elif bk in ("clip", "loops", "gallery", "polaroids"):
                    gal = blk.get("gallery") if bk in ("clip", "loops") else blk
                    imgs = []
                    if gal and gal.get("dirs"):
                        gid = gal.get("id") or bid
                        files = collect_images(SRC / p["folder"], gal["dirs"], gal.get("exclude"), gal.get("skip_dirs"))
                        files = order_first(files, gal.get("first"))
                        for n, _src in enumerate(files, start=1):
                            nm = f"{gid}-{n:02d}." + ("png" if bk == "polaroids" else "jpg")
                            gj = next((j for j in jobs if j["kind"] == "gallery" and j["slug"] == slug and j["dst"].name == nm), None)
                            if gj:
                                imgs.append({"src": f"assets/img/{slug}/{nm}", "w": gj["w"], "h": gj["h"],
                                             "alt": f"{p['title']} — {blk.get('title') or ''}, image {n}"})
                    if bk in ("clip", "loops"):
                        item["youtube"] = None
                        yt = blk.get("youtube")
                        if yt:
                            item["youtube"] = {"id": yt["id"], "title": yt.get("title") or blk.get("title") or "", "caption": yt.get("caption") or None}
                        item["gallery"] = ({"images": imgs} if imgs else None)
                        if bk == "clip":
                            pola = blk.get("polaroids")
                            pimgs = []
                            if pola and pola.get("dirs"):
                                pid = pola.get("id") or f"{bid}-polaroids"
                                files = collect_images(SRC / p["folder"], pola["dirs"], pola.get("exclude"), pola.get("skip_dirs"))
                                for n, _src in enumerate(files, start=1):
                                    nm = f"{pid}-{n:02d}.png"
                                    gj = next((j for j in jobs if j["kind"] == "gallery" and j["slug"] == slug and j["dst"].name == nm), None)
                                    if gj:
                                        pimgs.append({"src": f"assets/img/{slug}/{nm}", "w": gj["w"], "h": gj["h"],
                                                      "alt": f"{p['title']} — Behind the Scenes, image {n}"})
                            item["polaroids"] = ({"images": pimgs} if pimgs else None)
                        if bk == "loops":
                            item["caption"] = blk.get("caption") or None
                            lps = []
                            for k, lp in enumerate(blk.get("loops", []), start=1):
                                vid = f"blk-{bid}-{k}"
                                vj = next(j for j in jobs if j["kind"] == "video" and j["slug"] == slug and j.get("vid") == vid)
                                lps.append({"src": f"assets/img/{slug}/{vj['dst'].name}", "poster": poster_url(vj),
                                            "w": vj["w"], "h": vj["h"], "alt": lp.get("alt") or ""})
                            item["loops"] = lps
                    else:
                        item["images"] = imgs
                        if bk == "gallery":
                            item["placeholder"] = blk.get("placeholder") or None
                            item["shuffle"] = bool(blk.get("shuffle"))
                elif bk == "cover":
                    cj = next(j for j in jobs if j["kind"] == "feature" and j["slug"] == slug and j.get("fid") == f"blk-{bid}" and j["part"] == "cover")
                    item["image"] = {"src": f"assets/img/{slug}/{cj['dst'].name}", "w": cj["w"], "h": cj["h"], "alt": blk.get("alt") or ""}
                    item["caption"] = blk.get("caption") or None
                elif bk == "grid":
                    gitems = []
                    for k, it in enumerate(blk.get("items", []), start=1):
                        if isinstance(it, dict):
                            nm = it.get("name") or ""
                            vobj = None
                            if it.get("video"):
                                vid = f"blk-{bid}-{k}"
                                vj = next(j for j in jobs if j["kind"] == "video" and j["slug"] == slug and j.get("vid") == vid)
                                vobj = {"src": f"assets/img/{slug}/{vj['dst'].name}", "poster": poster_url(vj),
                                        "w": vj["w"], "h": vj["h"],
                                        "alt": it["video"].get("alt") or f"{p['title']} — {nm}"}
                            gitems.append({"name": nm, "image": None, "video": vobj})
                        else:
                            gitems.append({"name": it, "image": None, "video": None})
                    item["items"] = gitems
                    item["caption"] = blk.get("caption") or None
                elif bk == "credits":
                    item["credits"] = [{"role": r, "name": nm} for r, nm in blk.get("credits", [])]
                blist.append(item)
            blocks_out = blist
        top_image_out = None
        if p.get("top_image"):
            tj = next(j for j in jobs if j["kind"] == "feature" and j["slug"] == slug and j.get("fid") == "top-image" and j["part"] == "cover")
            top_image_out = {"src": f"assets/img/{slug}/{tj['dst'].name}", "w": tj["w"], "h": tj["h"],
                             "alt": p["top_image"].get("alt") or ""}
        showcases_out = []
        for entry in p.get("_showcases", []):
            scw = entry["cfg"]
            sc_media_out = []
            vjob = entry.get("video_job")
            if vjob:
                # il video è il primo elemento della showcase
                sc_media_out.append({"type": "video", "src": f"assets/img/{slug}/{vjob['dst'].name}",
                                     "poster": poster_url(vjob),
                                     "w": vjob["w"], "h": vjob["h"], "duration": vjob["duration"],
                                     "alt": (entry["cfg"].get("video") or {}).get("alt") or f"{p['title']} — {scw.get('title') or 'Images'} video"})
            for ci, m in enumerate(entry["media"], start=1):
                if m["_job"] is not None:
                    m["w"], m["h"] = m["_job"]["w"], m["_job"]["h"]
                sc_media_out.append({"type": "image", "src": m["src"], "w": m["w"], "h": m["h"],
                                     "alt": f"{p['title']} — {scw.get('title') or 'Images'}, image {ci}"})
            showcases_out.append({"title": scw.get("title") or None, "text": scw.get("text") or None, "media": sc_media_out})
        default_discipline = next((c["label"] for c in CATEGORIES if c["key"] == p["category"]), p["category"])
        projects_out.append({
            "slug": slug,
            "index": f"{idx:02d}",
            "title": p["title"],
            "home_title": p.get("home_title") or None,  # titolo breve mostrato solo in home (se assente: title)
            "subtitle": p.get("subtitle") or None,
            "category": p["category"],
            "discipline": p.get("discipline", default_discipline),
            "year": p["year"],
            "gallery": p.get("gallery", "grid"),
            "no_hero": bool(p.get("no_hero")),  # True = nessuna figura di copertina nella pagina progetto (es. pupa.mp3)
            "tone": p.get("tone", "full"),
            "description": p["description"],
            "descriptionStyle": p.get("description_style") or None,  # es. "italic" (pupa.mp3): descrizione in corsivo, a capo conservati
            "introCredits": p.get("intro_credits") or None,  # crediti sotto la descrizione iniziale (es. pupa.mp3)
            "texts": [{"before": t.get("before"), "text": t["text"], "style": t.get("style") or None}
                      for t in p.get("texts", [])] or None,  # testi di spiegazione prima delle sezioni (es. prima dei CD)
            "cover": {"src": f"assets/img/{slug}/{cover_job['dst'].name}", "w": cover_job["w"], "h": cover_job["h"],
                      "alt": p["cover_alt"], "shape": p.get("cover_shape", "rect"),
                      "size": p.get("cover_size") or None},
            "sections": sections_out,
            "carousel": carousel_out,  # es. pupa.mp3 → "pupe pose": visore/carosello iniziale dopo la descrizione
            "features": features_out or None,  # es. pupa.mp3 → i singoli (cover + CD animato al passaggio del cursore)
            "songs": songs_out,  # es. Eva Bloo / INRI → una sezione per canzone: nome, carta, testo, cover, video visual
            "blocks": blocks_out,  # pagine a blocchi (es. Eva Bloo / INRI → renderBlocks in app.js)
            "topImage": top_image_out,  # es. Eva Bloo / INRI → foto in cima, come il carosello "Pupe pose" di pupa.mp3
            "notes": ([{"title": n.get("title") or None, "paragraphs": list(n.get("paragraphs") or [])}
                       for n in p.get("notes", [])] or None),  # es. Eva Bloo / INRI → "Concept + Aesthetic" (sezione di solo testo)
            "videos": videos_out,  # es. pupa.mp3 → sezione "Video" (MP4 + poster)
            "showcases": showcases_out or None,  # es. pupa.mp3 → "Merchandising", "Pupa x Giuseppe Zanotti": visori a scorrimento dopo i Video
            "book": book_out or None,  # pagine del libretto (gallery "booklet" oppure aggiunto a un progetto a griglia)
            "bookHint": bool(p.get("book_hint")),  # simbolino "libro da sfogliare" (es. Ricettario)
            "credits": [],
        })

    data = {
        "designer": {"name": "Martina Bonora", "role": "Art Direction & Photography", "place": "Milan"},
        "about": ABOUT,
        "contacts": CONTACTS,
        "categories": CATEGORIES,
        "projects": projects_out,
    }
    DATA.parent.mkdir(parents=True, exist_ok=True)
    DATA.write_text(
        "// File generato da strumenti/build_assets.py — non modificare a mano.\n"
        "window.PORTFOLIO = " + json.dumps(data, ensure_ascii=False, indent=2) + ";\n",
        encoding="utf-8",
    )

    # Scambio atomico della cartella immagini
    if OUT.exists():
        shutil.rmtree(OUT)
    tmp.rename(OUT)

    # Riepilogo
    total = sum(f.stat().st_size for f in OUT.rglob("*") if f.is_file())
    print(f"Fatto: {len(projects_out)} progetti, {len(jobs)} immagini, {total / 1e6:.1f} MB in docs/assets/img")
    for pr in projects_out:
        n = sum(len(g["media"]) for s in pr["sections"] for g in s["groups"])
        print(f"  {pr['index']} {pr['title']}: cover {pr['cover']['w']}x{pr['cover']['h']}, {n} immagini gallery, "
              f"{len(pr['sections'])} sezioni")
    print(f"Dati scritti in {DATA.relative_to(ROOT)}")


if __name__ == "__main__":
    build()
