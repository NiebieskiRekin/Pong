# Pong 

## Opis

Rozgrywka odbywa się pomiędzy 2 graczami, którzy odbijają piłkę rakietkami i próbują trafić w krawędź przeciwnika. Sterowanie może odbywać się za pomocą strzałek góra i dół. Gra obsługuje domyślnie 4 niezależne pokoje gier. Elementy gry korzystają z API `canvas` o stałym rozmiarze.

Cała komunikacja (ruchy piłki, rakietek, punktacja, pokoje) odbywa się za pomocą binarnych Websocket. Klient gry dokonuje predykcji położenia piłki i rakietki przeciwnika na podstawie ostatniej wiadomości dla lepszej rozgrywki przy gorszych połączeniach. Wiadomości są przesyłane wyłącznie podczas zmiany stanu gry.

Gra zakłada, że klient jest zaufany i komunikuje się zgodnie z protokołem. Klienci są identyfikowani przez losowo generowany token po stronie klienta przetrzymywany w `localStorage` w celu zapewnienia trwałości sesji mimo odświeżania strony.

## Kryteria:
projekt dotyczy wykorzystania technologii WebSocket do asynchronicznej komunikacji. Zakres funkcjonalny projektu jest dowolny. Ważne jest, aby w projekcie wystąpiły następujące elementy:
1. Kooperacja klientów – w przetwarzaniu jednocześnie musi uczestniczyć co najmniej 2 klientów, współpracujących ze sobą w sposób wymagający synchronizacji ich pracy przez serwer. Przykładem tego typu aplikacji mogą być różnego rodzaju gry.
2. Serwer powinien być w stanie jednocześnie obsługiwać wiele równoległych gier.
3. Należy zwrócić uwagę na optymalizację działania aplikacji, zarówno jeśli chodzi o obciążenie klienta, serwera (busy waiting), jak i liczbę przesyłanych komunikatów (polling).
4. Implementacja powinna być odporna na odświeżanie strony w przeglądarce; nie powinien być tracony stan gry.
5. Transfer danych pomiędzy serwerem a klientami ma się odbywać z wykorzystaniem binarnych komunikatów WebSocket.
6. Do prezentacji należy zastosować element `<canvas>`.

## Uruchomienie

Wymagania:
- NodeJS v22
- pnpm v10.8

```bash
pnpm install --frozen-lockfile
pnpm run dev
```

Strona: <http://localhost:5173/>