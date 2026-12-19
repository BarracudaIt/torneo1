# Torneo Giochini — sfida settimanale in solitaria

Sito web per un torneo in solitaria, con un solo partecipante:

- dado 3D animato che estrae un gioco a caso tra i 18 del tabellone;
- all'inizio di ogni giornata di torneo parte un jingle casuale (mp3 o mp4) dalla cartella `public/jingle`;
- appena esce il gioco, il sito del gioco si apre da solo in una nuova scheda (se il browser blocca la scheda, nella modale c'è il pulsante «Apri il gioco»);
- per ogni gioco scegli «Ho vinto» o «Ho perso»; se il gioco ha un punteggio massimo scrivi il punteggio e vinci raggiungendo la soglia (default 75%);
- classifica settimanale (lunedì–domenica) con i punti di ogni giorno e lo storico completo di tutte le settimane;
- pannello admin per testi, giochi (link, punteggio massimo, percentuale), storico e salvataggio online.

## Anteprima locale

```sh
bun install
bun run dev
```

Apri l'indirizzo mostrato da Vite (porta 3000). In locale il salvataggio passa dal server di sviluppo e scrive `public/data.json`: non usa `localStorage`. Il pannello Admin è già sbloccato.

Altri comandi:

```sh
bun run typecheck
bun test
bun run build
bun run preview
```

## Jingle

Metti i file `.mp3` e `.mp4` in `public/jingle/`. A ogni nuova giornata il sito ne sceglie uno a caso e lo riproduce prima del lancio del dado. I file attuali (`jingle.mp3`, `jingle2.mp3`, `jingle.mp4`) sono jingle segnaposto generati: sostituiscili con i tuoi mantenendo le estensioni. Dopo aver aggiunto o rimosso file, riavvia `bun run dev` (oppure ricompila per GitHub Pages).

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

Il file `public/data.json` viene incluso nella build: il sito pubblicato legge i dati da lì. Anche la cartella `public/jingle` e `public/waiting.html` finiscono nella build.

## Pannello admin su GitHub Pages

Su GitHub Pages non esiste un server: per pubblicare le modifiche il pannello usa le API di GitHub e salva `public/data.json` nel repository.

1. Crea un **token fine-grained** su GitHub: <https://github.com/settings/personal-access-tokens/new>.
2. Imposta come accesso al repository solo quello del sito.
3. In **Repository permissions** attiva **Contents: Read and write** (Metadata: Read è automatico).
4. Apri il sito, clicca **Admin**, inserisci repository (`utente/repository`), branch (`main`) e token, poi premi **Connetti e verifica**.

Nel pannello:

- **Generale**: nome del sito, titoli e testi delle sezioni.
- **Giochi**: percentuale per vincere (default 75%), elenco giochi con emoji, titolo, link e punteggio massimo (vuoto = solo vinto/perso).
- **Storico**: tutte le giornate registrate, con possibilità di eliminare una giornata per correggere un errore.

Il token resta solo in `sessionStorage` (la scheda del browser): non viene scritto in `data.json` né nel repository. Dopo la pubblicazione GitHub Pages si aggiorna di solito entro 1–2 minuti.

## Struttura

- `src/shared/` — tipi, dati predefiniti, validazione, sorteggio e funzioni di storico/settimana.
- `src/client/` — interfaccia React, stili e salvataggio.
- `src/client/gameTab.ts` — apertura automatica del sito del gioco in una nuova scheda.
- `src/client/storage.ts` — lettura/scrittura locale e GitHub.
- `vite.config.ts` — server locale `/api/state` e lista dei jingle in `public/jingle`.
- `public/data.json` — dati del torneo serviti dal sito.
- `public/jingle/` — jingle mp3/mp4.
- `public/waiting.html` — scheda di attesa mostrata mentre il dado sceglie il gioco.
- `tests/` — test di validazione, punteggio, storico e sorteggio.
