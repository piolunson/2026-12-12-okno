# Okno

Wspólne godziny pracy dla ludzi w różnych strefach czasowych. Oś pokazuje dwa kolejne dni, więc widać też okna przechodzące przez północ.

## Jak używać

1. Zostaw siebie i dopisz kolejne osoby (miasto albo własna strefa IANA).
2. Ustaw godziny pracy w **lokalnym** czasie każdej osoby. Koniec wcześniejszy niż początek oznacza zmianę nocną.
3. Wybierz dzień i osobę, według której opisane są godziny. Sobota i niedziela są pomijane, dopóki nie włączysz weekendów.
4. Skopiuj gotowy tekst albo zapisz zestaw. Zestawy zostają w tej przeglądarce (`localStorage`).

## Działanie

Aplikacja nie korzysta z zewnętrznego API. Strefy i czas letni bierze z bazy IANA wbudowanej w przeglądarkę (`Intl`). Działa bez internetu. Nic nie jest wysyłane na serwer.

## Wersja live

https://piolunson.github.io/2026-12-12-okno/

## Licencja

MIT
