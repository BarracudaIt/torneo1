# Torneo Giochini — sfida settimanale in solitaria

Sito web per un torneo in solitaria, con un solo partecipante:

- dado 3D animato che estrae un gioco a caso tra quelli del tabellone;
- tema chiaro o scuro: il pulsante accanto ad **Admin** cambia modalità e la scelta resta salvata nel browser;
- all'inizio di ogni giornata di torneo parte un jingle casuale (mp3 o mp4) dalla cartella `public/jingle`, con controlli play/pausa, mute e volume;
- quando il dado si ferma, prima compare il gioco estratto nella modale e subito dopo il sito del gioco si apre da solo in una nuova scheda (se il browser blocca la scheda, nella modale c'è il pulsante «Apri il gioco»);
- per ogni gioco scegli «Ho vinto» o «Ho perso»; se il gioco ha un punteggio massimo scrivi il punteggio e vinci raggiungendo la soglia (default 75%);
- classifica settimanale (lunedì–domenica) con i punti di ogni giorno e lo storico completo di tutte le settimane;
- pannello admin protetto da account (utente `admin`, password `belgioco`) per testi, giochi (link, punteggio massimo, percentuale), storico e salvataggio online.

## Anteprima locale

```sh
bun install
bun run dev
```

Apri l'indirizzo mostrato da Vite (porta 3000). In locale il salvataggio passa dal server di sviluppo e scrive `public/data.json`: non usa `localStorage` per i dati del torneo. Per entrare nel pannello Admin accedi con utente `admin` e password `belgioco`; in locale non serve alcun token GitHub.

Altri comandi:

```sh
bun run typecheck
bun test
bun run build
bun run preview
```

## Jingle

Metti in `public/jingle/` qualsiasi file audio o video con estensione `.mp3` o `.mp4` (e anche `.m4v`, `.webm`, `.mov`, `.ogg`, `.wav`, `.m4a`, `.aac`), con il nome che vuoi. A ogni nuova giornata il sito ne sceglie uno a caso e lo riproduce prima del lancio del dado. Durante la riproduzione hai i controlli **play/pausa**, **mute** e lo **slider del volume**; con «Salta jingle» passi subito al dado. Se il jingle finisce da solo, la modale mostra «Lancia il dado» con il pulsante per far partire il sorteggio.

- In locale (`bun run dev`): copia o sostituisci i file nella cartella e ricarica la pagina. Il server rilegge la cartella a ogni richiesta, senza riavviare.
- Su GitHub Pages: carica i file in `public/jingle/` nel repository (anche dalla pagina GitHub, con «Add file → Upload files»). Il deploy ricompila il sito e include tutti i file della cartella; nessuna modifica al codice è necessaria.
- Per i video usa MP4 con video H.264 e audio AAC. Evita H.265/HEVC, che Chrome e Firefox spesso non leggono.

I file attuali (`jingle.mp3`, `jingle4.mp4`, `jingle6.mp3`) sono jingle segnaposto generati: puoi aggiungerne altri, rinominarli o sostituirli liberamente.

## Punteggio e storico

- Ogni vittoria vale 1 punto, ogni sconfitta 0.
- Giochi senza punteggio massimo: scegli «Ho vinto» o «Ho perso».
- Giochi con punteggio massimo: scrivi il punteggio ottenuto. Vinci se raggiungi la percentuale impostata nel pannello admin (default 75%): per esempio GeoGuessr ha massimo 25.000, quindi servono almeno 18.750 punti.
- Ogni gioco si può registrare una sola volta al giorno; l'ultimo risultato si può annullare dalla modale.
- I risultati si salvano subito nello storico della giornata; «Concludi e vedi il punteggio» mostra il bilancio di oggi.
- La classifica mostra i punti della settimana in corso, il grafico lunedì–domenica e tutte le giornate passate raggruppate per settimana.

## Pubblicazione su GitHub Pages

1. Crea un repository GitHub e carica il progetto sul branch `main`.
2. In **Settings → Pages → Build and deployment** scegli **GitHub Actions** come sorgente.
3. Il workflow `.github/workflows/deploy.yml` compila il sito e lo pubblica a ogni push.
4. Il sito sarà disponibile su `https://<utente>.github.io/<repository>/`.

Il file `public/data.json` viene incluso nella build: il sito pubblicato legge i dati da lì. Anche la cartella `public/jingle` finisce nella build.

## Pannello admin su GitHub Pages

L'accesso al pannello usa un account fisso: utente `admin`, password `belgioco`. L'accesso resta attivo in questo browser (salvato in `localStorage`) finché non premi **Esci**. Il sito è statico, quindi l'account vale solo per questo pannello nel browser e non protegge i dati lato server: usa un browser personale.

Su GitHub Pages non esiste un server: per pubblicare le modifiche il pannello usa le API di GitHub e salva `public/data.json` nel repository.

1. Crea un **token fine-grained** su GitHub: <https://github.com/settings/personal-access-tokens/new>.
2. Imposta come accesso al repository solo quello del sito.
3. In **Repository permissions** attiva **Contents: Read and write** (Metadata: Read è automatico).
4. Apri il sito, clicca **Admin**, accedi con `admin` / `belgioco` e, la prima volta, inserisci repository (`utente/repository`), branch (`main`) e token, poi premi **Salva token e verifica**.

Dopo il primo accesso il token non viene più chiesto: resta salvato solo nel `localStorage` di questo browser e non viene scritto in `data.json` né nel repository. Dal pannello puoi premere **Cambia token** o **Scollega** quando vuoi.

Nel pannello:

- **Generale**: nome del sito, titoli e testi delle sezioni.
- **Colori**: palette del sito (Classica, Oceano, Tramonto, Foresta, Neon, Confetto, Ghiaccio, Caffè). Cliccando una palette l'anteprima si applica subito; «Salva modifiche» la rende definitiva per tutti i visitatori. Ogni palette ha una versione chiara e una scura, e nel pannello puoi passare da Chiaro a Scuro per vedere entrambe.
- **Giochi**: percentuale per vincere (default 75%), elenco giochi con emoji, titolo, link e punteggio massimo (vuoto = solo vinto/perso).
- **Storico**: tutte le giornate registrate, con possibilità di eliminare una giornata per correggere un errore.

Quando registri o annulli un risultato, il sito rilegge l'ultima versione di `public/data.json` da GitHub (senza cache), applica la modifica e la salva: se nel frattempo i dati online sono cambiati, riprova da solo con il nuovo SHA senza sovrascrivere gli altri risultati. Anche il pannello si ferma se i dati online cambiano dopo la sua apertura, così le modifiche admin non cancellano nuovi risultati. Dopo la pubblicazione GitHub Pages si aggiorna di solito entro 1–2 minuti.

## Struttura

- `src/shared/` — tipi, dati predefiniti, validazione, sorteggio e funzioni di storico/settimana.
- `src/client/` — interfaccia React, stili e salvataggio.
- `src/client/gameTab.ts` — apertura del sito del gioco in una nuova scheda, dopo il risultato.
- `src/client/storage.ts` — account admin, lettura/scrittura locale e GitHub (token in `localStorage`).
- `src/shared/palettes.ts` — palette del sito, con colori per modalità chiara e scura.
- `src/client/theme.ts` e `src/client/theme.css` — tema chiaro/scuro e applicazione della palette.
- `src/client/components/JingleGate.tsx` — riproduzione del jingle con play/pausa, mute e volume.
- `vite.config.ts` — server locale `/api/state`, `/api/jingles` e lista dei jingle in `public/jingle`.
- `public/data.json` — dati del torneo serviti dal sito, con la palette scelta (`palette`).
- `public/jingle/` — jingle audio e video.
- `tests/` — test di validazione, punteggio, storico, sorteggio e salvataggio GitHub (retry e conflitti).
