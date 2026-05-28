# Pong Websocket

projekt dotyczy wykorzystania technologii WebSocket do asynchronicznej komunikacji. Zakres funkcjonalny projektu jest dowolny. Ważne jest, aby w projekcie wystąpiły następujące elementy:
1. Kooperacja klientów – w przetwarzaniu jednocześnie musi uczestniczyć co najmniej 2 klientów, współpracujących ze sobą w sposób wymagający synchronizacji ich pracy przez serwer. Przykładem tego typu aplikacji mogą być różnego rodzaju gry.
2. Serwer powinien być w stanie jednocześnie obsługiwać wiele równoległych gier.
3. Należy zwrócić uwagę na optymalizację działania aplikacji, zarówno jeśli chodzi o obciążenie klienta, serwera (busy waiting), jak i liczbę przesyłanych komunikatów (polling).
4. Implementacja powinna być odporna na odświeżanie strony w przeglądarce; nie powinien być tracony stan gry.
5. Transfer danych pomiędzy serwerem a klientami ma się odbywać z wykorzystaniem binarnych komunikatów WebSocket.
6. Do prezentacji należy zastosować element <canvas>.


TODO:
- [ ] implementacja połączenia do serwera za pomocą websocket
- [ ] implementacja rysowania paddle i ball na canvas https://p5js.org/examples/games-ping-pong/
- [ ] implementacja ruszania obiektami
- [ ] implementacja kolizji
- [ ] liczenie punktów
- [ ] implementacja lobby
- [ ] przesyłanie stanu gry
    - [ ] ruch paddle
    - [ ] ruch ball
    - [ ] punkty
    - [ ] dostępne gry