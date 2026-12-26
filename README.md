# Due euro

Il gioco della limonata sul mare: parti con 2 €, un chiosco e una settimana. Ogni giorno scegli quanti bicchieri preparare, a che prezzo venderli e quanti cartelli mettere.

Gioca: https://lorenzopetruzziello-prog.github.io/due-euro/

Sull'iPhone apri il link in Safari, tocca Condividi e poi "Aggiungi alla schermata Home": si apre a schermo intero e funziona anche senza internet.

## Modalità

Classica, Purista, Follia, Settimana del giorno e Su misura, più due partite lunghe da 30 giorni: **Maratona** (la fama cresce, e con lei folla e prezzi) ed **Estate intera** (cinque capitoli con affitto, rincari, guasti e scelte).

## File

- `engine.js` regole, meteo, folla e mossa migliore (funzioni pure, importi in centesimi)
- `scene.js` la piazza animata su canvas
- `app.js` schermate, salvataggi, commenti di nonna Pina
- `duel.js` sfida tra amici: codice, regole e punteggi ricalcolati dalle mosse
- `net.js` classifica in diretta tramite tre servizi MQTT pubblici
- `art.js` disegni SVG, `audio.js` musica ed effetti sintetizzati
- `intro.js` schermata d'apertura
- `sw.js` funzionamento offline

Nessuna compilazione: sono file statici. Record e partite restano nel browser di chi gioca. Nelle sfide viaggiano solo il soprannome e le mosse.

Caratteri inclusi con la loro licenza: Shrikhand e Gabarito (OFL).
