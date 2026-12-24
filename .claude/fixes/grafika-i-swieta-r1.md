# Poprawki po recenzji, runda 1 (gałąź `grafika-i-swieta`)

Poprawione:
- Odświeżenie strony na wprowadzeniu do nowego miejsca przeskakiwało mapę kampanii. Nowa osada kasuje stary zapis od razu.
- Dwa budynki dostawały to samo id po odświeżeniu strony tego samego dnia. Id jest teraz sprawdzane w stanie gry.
- Ruch myszy bez budynku w ręce rzucał wyjątek. Podgląd działa tylko w trybie budowy.
- Osada próbna `?ziarno=` mogła nadpisać ręczny zapis i kampanię. Nie ma guzików zapisu i nie rusza kampanii.
- Spacja puszczała czas pod ekranem wprowadzenia i nie wciskała guzików.
- Kupno ulepszenia gasiło ognisko i przestawiało kamerę.
- Trawa zostawała pod nowym placem budowy.

Nie zmienione:
- Święta nie powiększają osady (różnica od 0 do 2,5 osoby na minus). To decyzja o balansie, liczby są w `docs/POMIARY.md`.
- `innerHTML` z danych zapisu, bo zapisu nie da się podstawić z zewnątrz.
- Kodeks porównuje liczbę wpisów, a „Czworo osadników" jest wpisane w `src/ui/woz.ts`. Rzadkie i mało szkodliwe.

Sprawdzone: `tsc`, `mapa`, `zapis`, `kraina`, build, `bilans.ts` na ośmiu ziarnach (nie zgadza się tylko 1234, tak jak przed zmianą) oraz pięć pierwszych punktów w przeglądarce.
Niesprawdzone na ekranie: ognisko po zakupie ulepszenia, trawa po rozbiórce.
