# Rejestr rozstrzygnięć

data | decyzja | uzasadnienie | jak cofnąć
---|---|---|---
2026-12-25 | Grafika malowana w kodzie zamiast arkusza Kenneya | daje cztery pory roku i ostry obraz po przybliżeniu bez pobierania plików | przywrócić `src/render/scenaGry.ts` z commita 3d79523
2026-12-25 | Arkusz Kenneya zostaje w `public/grafika`, choć gra go nie wczytuje | usuwanie plików wymaga zgody | skasować katalog
2026-12-25 | Gra wymaga WebGL | teren liczy shader | przywrócić poprzednią scenę
2026-12-25 | Interfejs na całe okno z zakładkami | stara strona miała 1875 px wysokości i na tablecie nie dało się grać | przywrócić `index.html` i `src/ui` z 3d79523
2026-12-25 | Na ekranie dotykowym budynek stawiają dwa dotknięcia | palec zasłania miejsce, które wskazuje | warunek `dotyk` w `naKlikniecieKafelka` w `src/main.ts`
2026-12-25 | Autozapis i ręczny zapis mają osobne klucze | autozapis nie może nadpisać chwili zapamiętanej przez gracza | `src/zapis.ts`
2026-12-25 | Ręczny zapis znika przy przejściu do następnego miejsca | powrót do starej mapy cofałby wędrówkę | wywołanie `skasujZapisReczny` w `src/main.ts`
2026-12-25 | `?ziarno=` otwiera osadę próbną, która nie rusza zapisu | przy autozapisie link testowy skasowałby prawdziwą osadę | stała sprawdzająca `ziarno` w `src/main.ts`
2026-12-25 | „Nowa osada” wymaga dwóch kliknięć | stara osada znika od razu | przycisk w menu w `src/main.ts`
2026-12-25 | Wczytana gra startuje na pauzie | tak samo jak nowa osada, dziecko zdąży się rozejrzeć | `predkosc = 0` przy wczytaniu
2026-12-25 | Święto daje dwie opowieści | bez nich świętująca osada była mniejsza od nieświętującej | `opowiesci` w `dane/swieta.json`
2026-12-25 | Próg „osada ludna”: Jezierzysko 73, Kamieniec 68 | stare progi były nieosiągalne dla osady, która świętuje | `dane/kraina.json`
2026-12-25 | Najwyżej dwa wozy po czworo osadników, dopiero z Grodu | kampania ma przenosić ludzi, ale nie zastępować rozwoju | `woz` w `dane/stale.json`
2026-12-25 | Dźwięki liczone w przeglądarce | bez pobierania plików i bez pytań o licencje | `src/dzwieki.ts`
2026-12-25 | Obraz najwyżej 1,5 piksela na piksel strony | oko nie widzi różnicy, a słabszy tablet tak | `gestosc()` w `src/main.ts`
