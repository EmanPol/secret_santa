# Secret Santa 🎅

Prosta strona do losowania prezentów w grupie — bez kont, bez serwera, bez maili.
Organizator wpisuje uczestników, klika „Losuj” i rozsyła każdemu jego osobisty link.
Każdy po otwarciu swojego linku widzi tylko to, komu robi prezent.

## Jak to działa

1. **Dodaj uczestników** — wpisz imiona wszystkich osób biorących udział.
2. **Ustaw wykluczenia (opcjonalnie)** — np. pary, które nie powinny się wylosować nawzajem.
   Wykluczenie działa w obie strony.
3. **Kliknij „🎲 Losuj”** — każdy dostaje dokładnie jedną osobę, nikt nie trafia na siebie
   ani na osobę, z którą jest wykluczony.
4. **Roześlij linki** — przy każdym imieniu jest przycisk „Kopiuj” (na telefonie także „Wyślij”),
   można też skopiować wszystkie naraz. Wyślij każdemu jego link np. na Messengerze albo WhatsAppie.
5. **Uczestnik otwiera link** i klika „🎁 Pokaż, kogo wylosowałem/am”. Na stronie widać też,
   kiedy odbyło się losowanie — przydaje się, gdy losowano kilka razy i ktoś ma stary link.

Dobrze wiedzieć:

- Organizator też może brać udział — wystarczy, że nie będzie zaglądał w cudze linki.
  Link jest zakodowany.
- Lista uczestników i wykluczeń zapisuje się w przeglądarce organizatora, więc po odświeżeniu
  strony nic nie znika. „Wyczyść wszystko” zaczyna od nowa.
- Jeśli wykluczeń jest tyle, że poprawne losowanie jest niemożliwe, strona o tym powie.
- Każde ponowne losowanie daje nowe linki — stare przestają mieć sens, trzeba rozesłać nowe.


## Uruchomienie

To zwykła strona HTML — wystarczy otworzyć `index.html` w przeglądarce
albo wrzucić pliki `index.html` i `santa.js` na dowolny hosting statyczny.

## Testy

Wymagany Node.js 18+ (nic nie trzeba instalować — testy używają wbudowanego `node:test`).

```sh
npm test
```

Testy są w [test/santa.test.js](test/santa.test.js) i sprawdzają m.in. poprawność losowania,
wykluczenia, równomierność wyników oraz kodowanie linków. Całość trwa ok. 10 sekund.
