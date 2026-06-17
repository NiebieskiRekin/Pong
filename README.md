# Pong Websocket

Kryteria:
projekt dotyczy wykorzystania technologii WebSocket do asynchronicznej komunikacji. Zakres funkcjonalny projektu jest dowolny. Ważne jest, aby w projekcie wystąpiły następujące elementy:
1. Kooperacja klientów – w przetwarzaniu jednocześnie musi uczestniczyć co najmniej 2 klientów, współpracujących ze sobą w sposób wymagający synchronizacji ich pracy przez serwer. Przykładem tego typu aplikacji mogą być różnego rodzaju gry.
2. Serwer powinien być w stanie jednocześnie obsługiwać wiele równoległych gier.
3. Należy zwrócić uwagę na optymalizację działania aplikacji, zarówno jeśli chodzi o obciążenie klienta, serwera (busy waiting), jak i liczbę przesyłanych komunikatów (polling).
4. Implementacja powinna być odporna na odświeżanie strony w przeglądarce; nie powinien być tracony stan gry.
5. Transfer danych pomiędzy serwerem a klientami ma się odbywać z wykorzystaniem binarnych komunikatów WebSocket.
6. Do prezentacji należy zastosować element <canvas>.


Plan:
Chciałbym zaimplmentować grę Pong. Rozgrywka odbywa się pomiędzy 2 graczami, którzy odbijają piłkę rakietkami i próbują trafić w krawędź przeciwnika. Sterowanie może odbywać się za pomocą strzałek góra i dół. Na ekranie powinien pokazywać się licznik. Ważne, aby elementy gry korzystały z czystego api canvas oraz aby gra nie była zależna od wielkości ekranu. Gracze powinni mieć możliwość dołączenia do wybranej rozgrywki w lobby, dajmy na to, że domyślnie serwer obsługuje 4 pokoje gry. Nie jest wymagane uwierzytelnianie, ale serwer nie może mylić klientów. Dołączanie do lobby i część administracyjna może odbywać się po REST API, ale komunikaty gry takie jak ruch rakietek, piłki, zmiana punktów czy dostępności pokoi powinny odbywać się poprzez binarne, zoptymalizowane co do bajtu websockety. Kluczowe jest zachowanie sesji gry i płynna obsługa ruchu w przypadku gorszego połączenia. Dla uproszczenia można założyć, że klient gry jest zaufany.



TODO:
- [ ] implementacja połączenia do serwera za pomocą websocket
- [ ] implementacja rysowania rakietek i piłki na canvas
- [ ] implementacja ruszania obiektami
- [ ] implementacja kolizji
- [ ] liczenie punktów
- [ ] implementacja lobby
- [ ] przesyłanie stanu gry
    - [ ] ruch rakietek
    - [ ] ruch piłki
    - [ ] punkty
    - [ ] dostępne gry