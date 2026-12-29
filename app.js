"use strict"; // Tryb ścisły: przeglądarka zgłasza więcej naszych pomyłek

/* ==========================================================
   1. ELEMENTY STRONY
   Pobieramy z index.html elementy, z których będziemy korzystać.
   ========================================================== */
const zakladkaNowy = document.getElementById("zakladka-nowy");
const zakladkaHistoria = document.getElementById("zakladka-historia");
const widokNowy = document.getElementById("widok-nowy");
const widokHistoria = document.getElementById("widok-historia");
const komunikat = document.getElementById("komunikat");

const formularz = document.getElementById("formularz");
const poleDaty = document.getElementById("data-treningu");
const listaCwiczen = document.getElementById("lista-cwiczen");
const bladFormularza = document.getElementById("blad-formularza");
const tytulFormularza = document.getElementById("tytul-formularza");
const przyciskZapisz = document.getElementById("zapisz-formularz");
const przyciskWyczysc = document.getElementById("wyczysc-formularz");
const przyciskAnuluj = document.getElementById("anuluj-edycje");
const listaTreningow = document.getElementById("lista-treningow");
const polePliku = document.getElementById("plik-kopii");

const szablonCwiczenia = document.getElementById("szablon-cwiczenia");
const szablonSerii = document.getElementById("szablon-serii");


/* ==========================================================
   2. PRZECHOWYWANIE DANYCH
   localStorage działa jak szafka z podpisanymi szufladami.
   Nasza szuflada ma nazwę zapisaną w KLUCZ_DANYCH.
   ========================================================== */
const KLUCZ_DANYCH = "dziennik-treningowy";
const KLUCZ_SZKICU = "dziennik-treningowy-szkic"; // Osobna szuflada na szkic

// Zwraca tablicę (listę) wszystkich zapisanych treningów.
function wczytajTreningi() {
  const tekst = localStorage.getItem(KLUCZ_DANYCH);
  if (tekst === null) {
    return []; // Nic jeszcze nie zapisano
  }

  try {
    // JSON.parse zamienia tekst z powrotem na dane
    const treningi = JSON.parse(tekst);
    if (Array.isArray(treningi)) {
      return treningi;
    }
  } catch (blad) {
    console.error("Nie udało się odczytać danych:", blad);
  }

  // Dane są uszkodzone. Odkładamy ich kopię do osobnej szuflady,
  // żeby następny zapis nie zniszczył ich bezpowrotnie.
  localStorage.setItem(KLUCZ_DANYCH + "-uszkodzone", tekst);
  return [];
}

// Zapisuje całą listę. Zwraca true, gdy się udało, a false, gdy nie.
function zapiszTreningi(treningi) {
  try {
    // localStorage przyjmuje tylko tekst, więc zamieniamy dane na JSON
    localStorage.setItem(KLUCZ_DANYCH, JSON.stringify(treningi));
    return true;
  } catch (blad) {
    console.error("Nie udało się zapisać danych:", blad);
    return false;
  }
}

// Zwraca treningi od najnowszego. Przy tej samej dacie
// pierwszy jest ten, który dodano później.
function treningiOdNajnowszego() {
  return wczytajTreningi()
    .reverse()
    .sort((a, b) => b.data.localeCompare(a.data));
}


/* ==========================================================
   3. FUNKCJE POMOCNICZE
   ========================================================== */

// Dzisiejsza data w postaci "2026-12-29", której wymaga pole daty.
function dzisiejszaData() {
  const dzis = new Date();
  const rok = dzis.getFullYear();
  // Miesiące są liczone od 0, dlatego dodajemy 1.
  // padStart dopisuje zero z przodu: "5" -> "05"
  const miesiac = String(dzis.getMonth() + 1).padStart(2, "0");
  const dzien = String(dzis.getDate()).padStart(2, "0");
  return `${rok}-${miesiac}-${dzien}`;
}

// Zamienia "2026-12-29" na "29 grudnia 2026".
function ladnaData(data) {
  const [rok, miesiac, dzien] = data.split("-").map(Number);
  return new Date(rok, miesiac - 1, dzien).toLocaleDateString("pl-PL", {
    day: "numeric",
    month: "long",
    year: "numeric"
  });
}

// Wybiera polską odmianę, np. 1 seria, 2 serie, 5 serii.
function odmien(liczba, jeden, kilka, wiele) {
  const ostatnia = liczba % 10;
  const dwieOstatnie = liczba % 100;

  if (liczba === 1) {
    return `${liczba} ${jeden}`;
  }
  if (ostatnia >= 2 && ostatnia <= 4 && (dwieOstatnie < 12 || dwieOstatnie > 14)) {
    return `${liczba} ${kilka}`;
  }
  return `${liczba} ${wiele}`;
}

// Zapisuje liczbę po polsku: 62.5 -> "62,5"
function liczbaPoPolsku(liczba) {
  return String(liczba).replace(".", ",");
}

// Zamienia listę serii na tekst: "60 kg × 10, 65 kg × 8"
function opisSerii(serie) {
  return serie
    .map((seria) => `${liczbaPoPolsku(seria.ciezar)} kg × ${seria.powtorzenia}`)
    .join(", ");
}

// Tworzy element HTML z klasą i tekstem.
// textContent wstawia zwykły tekst, więc wpisane znaki, np. "<",
// nigdy nie zostaną potraktowane jak kod strony.
function utworzElement(znacznik, klasa, tekst = "") {
  const element = document.createElement(znacznik);
  element.className = klasa;
  element.textContent = tekst;
  return element;
}

// Drugi argument jest opcjonalny: true oznacza czerwony komunikat o błędzie.
function pokazKomunikat(tekst, czyBlad = false) {
  komunikat.textContent = tekst;
  komunikat.classList.toggle("komunikat-blad", czyBlad);
  komunikat.hidden = false;
}


/* ==========================================================
   4. ZAKŁADKI
   ========================================================== */
// Widoki: "nowy", "historia" i "edycja" (ten sam formularz, ale z zakładki Historia).
function pokazWidok(nazwa) {
  const czyHistoria = nazwa === "historia";
  const zZakladkiNowy = nazwa === "nowy";

  widokNowy.hidden = czyHistoria;
  widokHistoria.hidden = !czyHistoria;
  komunikat.hidden = true;

  // Oznaczamy otwartą zakładkę, a style.css ją wyróżnia
  zakladkaNowy.setAttribute("aria-current", zZakladkiNowy ? "page" : "false");
  zakladkaHistoria.setAttribute("aria-current", zZakladkiNowy ? "false" : "page");

  if (czyHistoria) {
    wyswietlHistorie();
  }
}


/* ==========================================================
   5. FORMULARZ: ĆWICZENIA I SERIE
   ========================================================== */

// Dodaje do formularza kartę ćwiczenia z jedną pustą serią.
function dodajCwiczenie() {
  // Kopiujemy wzór z <template> w index.html
  const kopia = szablonCwiczenia.content.cloneNode(true);
  const karta = kopia.querySelector(".cwiczenie");

  // Ustalamy, co ma się stać po użyciu elementów tej karty
  przygotujPoleNazwy(karta);
  // Od pierwszej ręcznej zmiany serie są "Twoje" i nie zmienią się same
  karta.querySelector(".lista-serii").addEventListener("input", () => {
    delete karta.dataset.serieAutomatyczne;
  });
  karta.querySelector(".przycisk-wstaw").addEventListener("click", () => {
    wstawOstatnieSerie(karta);
  });
  karta.querySelector(".dodaj-serie").addEventListener("click", () => {
    dodajKolejnaSerie(karta);
  });
  karta.querySelector(".usun-cwiczenie").addEventListener("click", () => {
    karta.remove();
    // W formularzu zawsze zostaje przynajmniej jedno ćwiczenie
    if (listaCwiczen.children.length === 0) {
      dodajCwiczenie();
    }
    zapiszSzkic();
  });

  dodajSerie(karta);
  listaCwiczen.append(karta);
  return karta;
}

// Dodaje jedną serię. Bez podanych wartości pola będą puste.
function dodajSerie(karta, ciezar = "", powtorzenia = "") {
  const kopia = szablonSerii.content.cloneNode(true);
  const wiersz = kopia.querySelector(".seria");

  wiersz.querySelector(".ciezar").value = ciezar;
  wiersz.querySelector(".powtorzenia").value = powtorzenia;

  wiersz.querySelector(".usun-serie").addEventListener("click", () => {
    obsluzZmianeNazwy(karta); // Najpierw dopasowujemy serie do nowej nazwy
    delete karta.dataset.serieAutomatyczne;
    wiersz.remove();
    // Ćwiczenie zawsze ma przynajmniej jedną serię
    if (karta.querySelectorAll(".seria").length === 0) {
      dodajSerie(karta);
    }
    ponumerujSerie(karta);
    zapiszSzkic();
  });

  karta.querySelector(".lista-serii").append(wiersz);
  ponumerujSerie(karta);
  return wiersz;
}

// Obsługuje przycisk "Dodaj serię": kopiuje wartości z ostatniej serii.
function dodajKolejnaSerie(karta) {
  obsluzZmianeNazwy(karta); // Najpierw dopasowujemy serie do nowej nazwy
  delete karta.dataset.serieAutomatyczne;

  const serie = karta.querySelectorAll(".seria");
  const ostatnia = serie[serie.length - 1];

  const nowa = dodajSerie(
    karta,
    ostatnia.querySelector(".ciezar").value,
    ostatnia.querySelector(".powtorzenia").value
  );
  nowa.querySelector(".ciezar").focus(); // Ustawia kursor w nowym polu
  zapiszSzkic();
}

// Nadaje seriom numery 1, 2, 3... (także po usunięciu którejś z nich).
function ponumerujSerie(karta) {
  karta.querySelectorAll(".seria").forEach((wiersz, indeks) => {
    wiersz.querySelector(".numer-serii").textContent = indeks + 1;
  });
}


/* ==========================================================
   6. PODPOWIEDZI Z POPRZEDNICH TRENINGÓW
   ========================================================== */

// Ujednolica nazwę, żeby "Ławka", " ławka " i "lawka" znaczyły to samo.
function uproscNazwe(nazwa) {
  return nazwa
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase()
    .replace(/ł/g, "l")
    // normalize rozdziela np. "ó" na "o" i kreskę, a replace usuwa kreski i ogonki.
    // Litera "ł" tak się nie rozdziela, dlatego zamieniamy ją osobno.
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

// Szuka ostatniego treningu z tym ćwiczeniem.
// Zwraca jego datę i serie albo null, gdy nic nie znajdzie.
function znajdzOstatnie(nazwa) {
  const szukana = uproscNazwe(nazwa);

  for (const trening of treningiOdNajnowszego()) {
    if (trening.id === edytowany?.id) {
      continue; // Edytowany trening nie może podpowiadać samemu sobie
    }

    const cwiczenie = trening.cwiczenia.find(
      (jedno) => uproscNazwe(jedno.nazwa) === szukana
    );
    if (cwiczenie) {
      return { data: trening.data, serie: cwiczenie.serie };
    }
  }
  return null;
}

// Pokazuje podpowiedź pod nazwą ćwiczenia albo ją ukrywa.
function pokazPodpowiedz(karta) {
  const ostatnie = znajdzOstatnie(karta.querySelector(".nazwa").value);
  const podpowiedz = karta.querySelector(".podpowiedz");

  podpowiedz.hidden = ostatnie === null;
  if (ostatnie) {
    karta.querySelector(".podpowiedz-tekst").textContent =
      `Ostatnio (${ladnaData(ostatnie.data)}): ${opisSerii(ostatnie.serie)}`;
  }
}

// Zastępuje serie w formularzu seriami z ostatniego treningu.
function wstawOstatnieSerie(karta) {
  const ostatnie = znajdzOstatnie(karta.querySelector(".nazwa").value);
  if (ostatnie === null) {
    return;
  }

  // Pytamy o zgodę, jeśli w seriach jest coś wpisanego ręcznie
  if (
    !czyMoznaZastapicSerie(karta) &&
    !confirm("Zastąpić wpisane serie seriami z ostatniego treningu?")
  ) {
    return;
  }

  zastapSerie(karta, ostatnie.serie);
  delete karta.dataset.serieAutomatyczne; // To Twój wybór, więc go chronimy
  zapiszSzkic();
}

// Wstawia podane serie w miejsce obecnych. Istniejące wiersze wypełnia
// ponownie zamiast tworzyć je od nowa, żeby kursor nie zniknął z pola.
function zastapSerie(karta, serie) {
  const lista = karta.querySelector(".lista-serii");
  const wiersze = [...lista.children];
  const aktywne = document.activeElement;
  const kursorWSeriach = lista.contains(aktywne) && aktywne.tagName === "INPUT";

  serie.forEach((seria, indeks) => {
    const wiersz = wiersze[indeks] ?? dodajSerie(karta);
    wiersz.querySelector(".ciezar").value = liczbaPoPolsku(seria.ciezar);
    wiersz.querySelector(".powtorzenia").value = seria.powtorzenia;
    wiersz.querySelectorAll("input").forEach((pole) => pole.removeAttribute("aria-invalid"));
  });

  // Usuwamy wiersze, których jest za dużo
  wiersze.slice(serie.length).forEach((wiersz) => wiersz.remove());
  ponumerujSerie(karta);

  if (kursorWSeriach) {
    // Zaznaczamy wartość, więc pisanie od razu ją zastąpi
    const pole = aktywne.isConnected ? aktywne : lista.querySelector(".ciezar");
    pole.focus();
    pole.select();
  }
}

/*
  AUTOMATYCZNE WSTAWIANIE SERII
  Na karcie ćwiczenia zapisujemy dwie notatki (dataset):
  - serieAutomatyczne: serie wstawiła aplikacja i nikt ich nie zmienił,
  - sprawdzonaNazwa: nazwa, dla której serie są już dopasowane.
*/

// Serie wolno zastąpić, gdy są puste albo nadal takie, jak wstawiła aplikacja.
function czyMoznaZastapicSerie(karta) {
  const pola = [...karta.querySelectorAll(".seria input")];
  const wszystkiePuste = pola.every((pole) => pole.value.trim() === "");
  return wszystkiePuste || karta.dataset.serieAutomatyczne === "tak";
}

// Dopasowuje serie do nazwy ćwiczenia. Zwraca true, gdy wstawiła serie.
// czyWybrano oznacza, że nazwę wybrano z listy.
function obsluzZmianeNazwy(karta, czyWybrano = false) {
  const nazwa = uproscNazwe(karta.querySelector(".nazwa").value);
  const bezZmian = nazwa === karta.dataset.sprawdzonaNazwa && !czyWybrano;

  // isConnected sprawdza, czy karty nie usunięto w międzyczasie
  if (!karta.isConnected || nazwa === "" || bezZmian) {
    return false;
  }
  karta.dataset.sprawdzonaNazwa = nazwa;

  if (!czyMoznaZastapicSerie(karta)) {
    return false;
  }

  const ostatnie = znajdzOstatnie(nazwa);
  if (ostatnie) {
    zastapSerie(karta, ostatnie.serie);
    karta.dataset.serieAutomatyczne = "tak";
  } else {
    // Nowe ćwiczenie: serie z poprzedniego już nie pasują
    zastapSerie(karta, [{ ciezar: "", powtorzenia: "" }]);
    delete karta.dataset.serieAutomatyczne;
  }
  zapiszSzkic();
  return ostatnie !== null;
}

/*
  LISTA NAZW POD POLEM ĆWICZENIA
*/
const MAKS_PROPOZYCJI = 6;
let licznikList = 0; // Każda lista dostaje własny numer
let przyciskMyszyWcisniety = false; // Dotknięcie ekranu też wysyła te zdarzenia

document.addEventListener("mousedown", () => { przyciskMyszyWcisniety = true; }, true);
document.addEventListener("mouseup", () => { przyciskMyszyWcisniety = false; }, true);

// Zwraca pasujące nazwy z historii, od ostatnio używanych.
function znajdzPropozycje(tekst) {
  const szukane = uproscNazwe(tekst);
  if (szukane === "") {
    return [];
  }

  // Map przechowuje pary: uproszczona nazwa -> nazwa do pokazania.
  // Każdą uproszczoną nazwę dodajemy raz, więc nie ma powtórzeń.
  const znalezione = new Map();
  for (const trening of treningiOdNajnowszego()) {
    for (const { nazwa } of trening.cwiczenia) {
      const uproszczona = uproscNazwe(nazwa);
      if (uproszczona.includes(szukane) && !znalezione.has(uproszczona)) {
        znalezione.set(uproszczona, nazwa);
      }
    }
  }
  return [...znalezione.values()].slice(0, MAKS_PROPOZYCJI);
}

// Podłącza listę propozycji i obsługę klawiatury do pola nazwy.
function przygotujPoleNazwy(karta) {
  const pole = karta.querySelector(".nazwa");
  const lista = karta.querySelector(".propozycje");

  licznikList += 1;
  lista.id = `propozycje-${licznikList}`;
  pole.setAttribute("aria-controls", lista.id);

  function zamknijListe() {
    lista.hidden = true;
    lista.replaceChildren();
    pole.setAttribute("aria-expanded", "false");
    pole.removeAttribute("aria-activedescendant");
  }

  function otworzListe() {
    zamknijListe();
    znajdzPropozycje(pole.value).forEach((nazwa, indeks) => {
      const pozycja = utworzElement("li", "propozycja", nazwa);
      pozycja.id = `${lista.id}-${indeks}`;
      pozycja.setAttribute("role", "option");
      pozycja.setAttribute("aria-selected", "false");
      pozycja.addEventListener("click", () => {
        wybierzNazwe(nazwa);
        pole.blur(); // Na telefonie chowa klawiaturę i odsłania serie
      });
      lista.append(pozycja);
    });

    lista.hidden = lista.children.length === 0;
    pole.setAttribute("aria-expanded", String(!lista.hidden));
  }

  function wybierzNazwe(nazwa) {
    pole.value = nazwa;
    zamknijListe();
    pokazPodpowiedz(karta);
    obsluzZmianeNazwy(karta, true);
    zapiszSzkic();
  }

  // Przesuwa zaznaczenie: krok 1 w dół, krok -1 w górę.
  function przesunZaznaczenie(krok) {
    const pozycje = [...lista.children];
    const obecna = pozycje.findIndex((p) => p.getAttribute("aria-selected") === "true");
    let nowa = obecna + krok;

    // Za końcem wracamy na początek, a przed początkiem na koniec
    if (nowa >= pozycje.length) {
      nowa = 0;
    } else if (nowa < 0) {
      nowa = pozycje.length - 1;
    }

    pozycje.forEach((p, indeks) => p.setAttribute("aria-selected", String(indeks === nowa)));
    pole.setAttribute("aria-activedescendant", pozycje[nowa].id);
    pozycje[nowa].scrollIntoView({ block: "nearest" });
  }

  pole.addEventListener("input", () => {
    pokazPodpowiedz(karta);
    otworzListe();
  });

  pole.addEventListener("keydown", (zdarzenie) => {
    if (zdarzenie.key === "ArrowDown" || zdarzenie.key === "ArrowUp") {
      if (lista.hidden) {
        otworzListe();
      }
      if (!lista.hidden) {
        zdarzenie.preventDefault(); // Kursor w polu zostaje na miejscu
        przesunZaznaczenie(zdarzenie.key === "ArrowDown" ? 1 : -1);
      }
    } else if (zdarzenie.key === "Enter") {
      const zaznaczona = lista.querySelector('[aria-selected="true"]');
      if (zaznaczona) {
        wybierzNazwe(zaznaczona.textContent);
      } else {
        zamknijListe();
      }
    } else if (zdarzenie.key === "Escape") {
      zamknijListe();
    }
  });

  // Bez tego naciśnięcie listy zabrałoby kursor z pola i zamknęło ją przed wyborem
  lista.addEventListener("mousedown", (zdarzenie) => zdarzenie.preventDefault());

  // "blur" oznacza wyjście z pola, także przez dotknięcie obok
  pole.addEventListener("blur", () => {
    zamknijListe();
    if (przyciskMyszyWcisniety) {
      // Wstawione serie przesuwają stronę. Czekamy na koniec kliknięcia,
      // żeby przycisk nie uciekł spod palca lub myszy.
      document.addEventListener(
        "mouseup",
        () => setTimeout(() => obsluzZmianeNazwy(karta), 0),
        { once: true }
      );
    } else {
      obsluzZmianeNazwy(karta);
    }
  });
}


/* ==========================================================
   7. SPRAWDZANIE I ZAPIS FORMULARZA
   ========================================================== */

// Zamienia tekst na ciężar. Przyjmuje przecinek i kropkę.
// Zwraca null, gdy tekst nie jest poprawnym ciężarem.
function odczytajCiezar(tekst) {
  const poprawiony = tekst.trim().replace(",", ".");
  // Wzorzec oznacza: cyfry i ewentualnie kropka z kolejnymi cyframi
  return /^\d{1,4}(\.\d+)?$/.test(poprawiony) ? Number(poprawiony) : null;
}

// Zamienia tekst na liczbę powtórzeń: całkowitą, co najmniej 1.
function odczytajPowtorzenia(tekst) {
  const poprawiony = tekst.trim();
  const liczba = Number(poprawiony);
  return /^\d{1,4}$/.test(poprawiony) && liczba >= 1 ? liczba : null;
}

function ukryjBledy() {
  bladFormularza.hidden = true;
  formularz.querySelectorAll("[aria-invalid]").forEach((pole) => {
    pole.removeAttribute("aria-invalid");
  });
}

// Odczytuje formularz. Zwraca gotowy trening oraz listę błędów.
function odczytajFormularz() {
  const bledy = [];

  // Zapamiętuje pole z błędem i zaznacza je na czerwono
  function zglosBlad(pole, tekst) {
    pole.setAttribute("aria-invalid", "true");
    bledy.push({ pole, tekst });
  }

  if (poleDaty.value === "") {
    zglosBlad(poleDaty, "Podaj datę treningu.");
  }

  const cwiczenia = [...listaCwiczen.children].map((karta) => {
    const poleNazwy = karta.querySelector(".nazwa");
    const nazwa = poleNazwy.value.trim();
    if (nazwa === "") {
      zglosBlad(poleNazwy, "Podaj nazwę ćwiczenia.");
    }

    const serie = [...karta.querySelectorAll(".seria")].map((wiersz) => {
      const poleCiezaru = wiersz.querySelector(".ciezar");
      const polePowtorzen = wiersz.querySelector(".powtorzenia");
      const ciezar = odczytajCiezar(poleCiezaru.value);
      const powtorzenia = odczytajPowtorzenia(polePowtorzen.value);

      if (ciezar === null) {
        zglosBlad(poleCiezaru, "Podaj ciężar, np. 60 lub 62,5. Bez obciążenia wpisz 0.");
      }
      if (powtorzenia === null) {
        zglosBlad(polePowtorzen, "Podaj liczbę powtórzeń: liczbę całkowitą od 1.");
      }
      return { ciezar, powtorzenia };
    });

    return { nazwa, serie };
  });

  const trening = {
    // Edytowany trening zachowuje swoje id. Dla nowego tworzymy je
    // z czasu w milisekundach i losowej końcówki, żeby było unikalne.
    id: edytowany?.id ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    data: poleDaty.value,
    cwiczenia
  };

  return { trening, bledy };
}

function obsluzZapis(zdarzenie) {
  // Domyślnie przeglądarka przeładowałaby stronę. Wyłączamy to.
  zdarzenie.preventDefault();
  ukryjBledy();

  // Kliknięcie "Zapisz" zaraz po wpisaniu nazwy może dopiero wstawić serie.
  // Nie zapisujemy ich od razu, żebyś mógł je najpierw zobaczyć.
  const wstawiono = [...listaCwiczen.children].map((karta) => obsluzZmianeNazwy(karta));
  if (wstawiono.includes(true)) {
    bladFormularza.textContent =
      "Wstawiono serie z ostatniego treningu. Sprawdź je i zapisz trening ponownie.";
    bladFormularza.hidden = false;
    return;
  }

  const { trening, bledy } = odczytajFormularz();

  if (bledy.length > 0) {
    bladFormularza.textContent = bledy[0].tekst;
    bladFormularza.hidden = false;
    bledy[0].pole.focus(); // Przenosi do pierwszego błędnego pola
    return;
  }

  const treningi = wczytajTreningi();
  if (edytowany) {
    const miejsce = treningi.findIndex((zapisany) => zapisany.id === edytowany.id);
    if (miejsce === -1) {
      // Możliwe, gdy trening usunięto w drugiej karcie przeglądarki
      bladFormularza.textContent = "Tego treningu nie ma już w historii, więc nie można go zmienić.";
      bladFormularza.hidden = false;
      return;
    }
    // Podmieniamy trening w tym samym miejscu listy
    treningi[miejsce] = { ...treningi[miejsce], ...trening };
  } else {
    treningi.push(trening);
  }

  if (!zapiszTreningi(treningi)) {
    bladFormularza.textContent =
      "Nie udało się zapisać treningu. Pamięć przeglądarki jest pełna lub zablokowana.";
    bladFormularza.hidden = false;
    return; // Formularz zostaje, więc wpisane dane nie przepadną
  }

  if (edytowany) {
    zakonczEdycje(); // Szkic nowego treningu zostaje bez zmian
    pokazWidok("historia");
    pokazKomunikat("Zmiany zapisane.");
    return;
  }

  wyczyscFormularz();
  usunSzkic(); // Trening jest już w historii, więc szkic nie jest potrzebny
  pokazWidok("historia");
  pokazKomunikat("Trening zapisany.");
}

// Przywraca formularz do stanu początkowego.
function wyczyscFormularz() {
  ukryjBledy();
  poleDaty.value = dzisiejszaData();
  listaCwiczen.replaceChildren();
  dodajCwiczenie();
}

// Obsługuje przycisk "Wyczyść formularz".
function obsluzCzyszczenie() {
  // Pytamy tylko wtedy, gdy jest co stracić
  const pola = [...listaCwiczen.querySelectorAll("input")];
  const cosWpisano = pola.some((pole) => pole.value.trim() !== "");

  if (!cosWpisano || confirm("Wyczyścić cały formularz? Wpisane dane przepadną.")) {
    wyczyscFormularz();
    usunSzkic();
    komunikat.hidden = true; // Informacja o przywróceniu szkicu jest już nieaktualna
  }
}


/* ==========================================================
   8. SZKIC NIEZAPISANEGO TRENINGU
   Szkic to kopia formularza. Zapisujemy go po każdej zmianie,
   żeby przypadkowe zamknięcie strony nie skasowało wpisanych danych.
   ========================================================== */

// Zwraca zawartość pól dokładnie taką, jaka jest wpisana.
// Niczego tu nie sprawdzamy: wartości zostają tekstem, także puste i błędne.
function odczytajPola() {
  return {
    data: poleDaty.value,
    cwiczenia: [...listaCwiczen.children].map((karta) => ({
      nazwa: karta.querySelector(".nazwa").value,
      serie: [...karta.querySelectorAll(".seria")].map((wiersz) => ({
        ciezar: wiersz.querySelector(".ciezar").value,
        powtorzenia: wiersz.querySelector(".powtorzenia").value
      }))
    }))
  };
}

function zapiszSzkic() {
  if (edytowany) {
    return; // Szkic należy do nowego treningu, więc edycja go nie rusza
  }

  try {
    localStorage.setItem(KLUCZ_SZKICU, JSON.stringify(odczytajPola()));
  } catch (blad) {
    // Brak szkicu nie przeszkadza w dalszym wypełnianiu formularza
    console.error("Nie udało się zapisać szkicu:", blad);
  }
}

function usunSzkic() {
  try {
    localStorage.removeItem(KLUCZ_SZKICU);
  } catch (blad) {
    console.error("Nie udało się usunąć szkicu:", blad);
  }
}

// Sprawdza budowę szkicu: czy ma datę, ćwiczenia i serie.
// Nie ocenia wpisanych wartości, bo szkic może być niepełny.
// Zapis "?." chroni przed błędem, gdy brakuje całego elementu.
function czySzkicPoprawny(szkic) {
  const czyTekst = (wartosc) => typeof wartosc === "string";
  const czyNiepustaLista = (wartosc) => Array.isArray(wartosc) && wartosc.length > 0;

  // every sprawdza, czy warunek spełnia każdy element listy
  return (
    czyTekst(szkic?.data) &&
    czyNiepustaLista(szkic.cwiczenia) &&
    szkic.cwiczenia.every(
      (cwiczenie) =>
        czyTekst(cwiczenie?.nazwa) &&
        czyNiepustaLista(cwiczenie.serie) &&
        cwiczenie.serie.every(
          (seria) => czyTekst(seria?.ciezar) && czyTekst(seria?.powtorzenia)
        )
    )
  );
}

// Zwraca szkic albo null, gdy go nie ma lub jest uszkodzony.
function wczytajSzkic() {
  try {
    const tekst = localStorage.getItem(KLUCZ_SZKICU);
    if (tekst === null) {
      return null;
    }

    const szkic = JSON.parse(tekst);
    if (czySzkicPoprawny(szkic)) {
      return szkic;
    }
  } catch (blad) {
    console.error("Nie udało się odczytać szkicu:", blad);
  }

  usunSzkic(); // Uszkodzonego szkicu nie da się przywrócić
  return null;
}

// Wypełnia formularz danymi ze szkicu albo z edytowanego treningu.
function wypelnijFormularz(dane) {
  poleDaty.value = dane.data;
  listaCwiczen.replaceChildren();

  for (const cwiczenie of dane.cwiczenia) {
    const karta = dodajCwiczenie();
    karta.querySelector(".nazwa").value = cwiczenie.nazwa;
    // Ta nazwa jest już sprawdzona, więc wczytane serie zostaną bez zmian
    karta.dataset.sprawdzonaNazwa = uproscNazwe(cwiczenie.nazwa);

    // Nowa karta ma jedną pustą serię. Zastępujemy ją wczytanymi.
    karta.querySelector(".lista-serii").replaceChildren();
    for (const seria of cwiczenie.serie) {
      dodajSerie(karta, seria.ciezar, seria.powtorzenia);
    }
    pokazPodpowiedz(karta);
  }
}

// Przywraca szkic przy starcie aplikacji, jeśli istnieje.
function przywrocSzkic() {
  const szkic = wczytajSzkic();
  if (szkic !== null) {
    wypelnijFormularz(szkic);
    pokazKomunikat("Przywrócono niezapisany trening");
  }
}


/* ==========================================================
   9. HISTORIA TRENINGÓW
   ========================================================== */

// Buduje listę treningów od nowa na podstawie zapisanych danych.
function wyswietlHistorie() {
  const treningi = treningiOdNajnowszego();
  listaTreningow.replaceChildren();

  if (treningi.length === 0) {
    listaTreningow.append(
      utworzElement(
        "p",
        "karta pusta-historia",
        "Nie masz jeszcze zapisanych treningów. Dodaj pierwszy w zakładce „Nowy trening”."
      )
    );
    return;
  }

  for (const trening of treningi) {
    listaTreningow.append(utworzKarteTreningu(trening));
  }
}

function utworzKarteTreningu(trening) {
  const karta = utworzElement("article", "karta");
  const data = ladnaData(trening.data);

  // Sumujemy serie ze wszystkich ćwiczeń
  const liczbaSerii = trening.cwiczenia.reduce(
    (suma, cwiczenie) => suma + cwiczenie.serie.length,
    0
  );

  const opis = utworzElement("div", "");
  opis.append(
    utworzElement("h3", "", data),
    utworzElement(
      "p",
      "podsumowanie",
      odmien(trening.cwiczenia.length, "ćwiczenie", "ćwiczenia", "ćwiczeń") +
        ", " +
        odmien(liczbaSerii, "seria", "serie", "serii")
    )
  );

  const przyciskEdytuj = utworzElement("button", "przycisk-tekstowy", "Edytuj");
  przyciskEdytuj.type = "button";
  przyciskEdytuj.setAttribute("aria-label", `Edytuj trening: ${data}`);
  przyciskEdytuj.addEventListener("click", () => rozpocznijEdycje(trening));

  const przyciskUsun = utworzElement("button", "przycisk-usun", "Usuń");
  przyciskUsun.type = "button";
  przyciskUsun.setAttribute("aria-label", `Usuń trening: ${data}`);
  przyciskUsun.addEventListener("click", () => usunTrening(trening.id, data));

  const przyciski = utworzElement("div", "trening-przyciski");
  przyciski.append(przyciskEdytuj, przyciskUsun);

  const gora = utworzElement("div", "trening-gora");
  gora.append(opis, przyciski);
  karta.append(gora);

  for (const cwiczenie of trening.cwiczenia) {
    const blok = utworzElement("div", "trening-cwiczenie");
    blok.append(
      utworzElement("p", "trening-nazwa", cwiczenie.nazwa),
      utworzElement("p", "", opisSerii(cwiczenie.serie))
    );
    karta.append(blok);
  }

  return karta;
}

function usunTrening(id, data) {
  if (!confirm(`Usunąć trening z dnia ${data}? Tego nie da się cofnąć.`)) {
    return;
  }

  // filter zostawia wszystkie treningi oprócz tego o podanym id
  const pozostale = wczytajTreningi().filter((trening) => trening.id !== id);
  const udaloSie = zapiszTreningi(pozostale);

  wyswietlHistorie();
  pokazKomunikat(udaloSie ? "Trening usunięty." : "Nie udało się usunąć treningu.");
}


/* ==========================================================
   10. EDYCJA TRENINGU
   Edycja używa tego samego formularza co nowy trening. Na ten czas
   odkładamy karty nowego treningu na bok, a potem kładziemy je z powrotem.
   ========================================================== */

// null oznacza, że nic nie edytujemy. Podczas edycji jest tu obiekt z:
// id treningu, odłożonym nowym treningiem i początkową treścią pól.
let edytowany = null;

function rozpocznijEdycje(trening) {
  ukryjBledy();
  edytowany = {
    id: trening.id,
    odlozonaData: poleDaty.value,
    odlozoneKarty: [...listaCwiczen.children],
    poczatek: ""
  };

  // W polach formularza jest tekst, więc zamieniamy liczby na tekst
  wypelnijFormularz({
    data: trening.data,
    cwiczenia: trening.cwiczenia.map((cwiczenie) => ({
      nazwa: cwiczenie.nazwa,
      serie: cwiczenie.serie.map((seria) => ({
        ciezar: liczbaPoPolsku(seria.ciezar),
        powtorzenia: String(seria.powtorzenia)
      }))
    }))
  });
  // Zapamiętujemy treść pól, żeby później sprawdzić, czy coś się zmieniło
  edytowany.poczatek = JSON.stringify(odczytajPola());

  ustawPrzyciskiFormularza();
  pokazWidok("edycja");
  window.scrollTo(0, 0);
  tytulFormularza.focus();
}

// Kończy edycję i przywraca formularz nowego treningu.
function zakonczEdycje() {
  ukryjBledy();
  poleDaty.value = edytowany.odlozonaData;
  listaCwiczen.replaceChildren(...edytowany.odlozoneKarty);
  edytowany = null;
  ustawPrzyciskiFormularza();
  window.scrollTo(0, 0);
}

// Dopasowuje tytuł i przyciski do trybu: nowy trening albo edycja.
function ustawPrzyciskiFormularza() {
  const czyEdycja = edytowany !== null;
  tytulFormularza.textContent = czyEdycja ? "Edycja treningu" : "Nowy trening";
  przyciskZapisz.textContent = czyEdycja ? "Zapisz zmiany" : "Zapisz trening";
  przyciskWyczysc.hidden = czyEdycja;
  przyciskAnuluj.hidden = !czyEdycja;
}

// Próbuje wyjść z edycji bez zapisu. Zwraca false, gdy chcesz w niej zostać.
function porzucEdycje() {
  if (edytowany === null) {
    return true;
  }

  const czyZmieniono = JSON.stringify(odczytajPola()) !== edytowany.poczatek;
  if (czyZmieniono && !confirm("Porzucić zmiany w tym treningu? Nie zostaną zapisane.")) {
    return false;
  }

  zakonczEdycje();
  return true;
}


/* ==========================================================
   11. KOPIA ZAPASOWA
   Kopia to plik JSON z numerem wersji i listą treningów.
   Jeśli kiedyś zmienimy budowę pliku, zwiększymy numer wersji,
   a aplikacja będzie wiedziała, jak odczytać dany plik.
   ========================================================== */
const WERSJA_KOPII = 1;

// Obsługuje przycisk "Pobierz kopię".
function pobierzKopie() {
  const treningi = wczytajTreningi();
  const kopia = { wersja: WERSJA_KOPII, treningi };

  // Blob to plik w pamięci. Liczba 2 dodaje wcięcia, żeby był czytelny.
  const plik = new Blob([JSON.stringify(kopia, null, 2)], { type: "application/json" });
  const adres = URL.createObjectURL(plik);

  // Plik pobiera się przez link, więc tworzymy go i sami "klikamy"
  const link = document.createElement("a");
  link.href = adres;
  link.download = `dziennik-${dzisiejszaData()}.json`;
  document.body.append(link);
  link.click();
  link.remove();

  // Po minucie zwalniamy pamięć. Do tego czasu pobieranie zdąży się zacząć.
  setTimeout(() => URL.revokeObjectURL(adres), 60000);

  pokazKomunikat(
    `Przygotowano kopię: ${odmien(treningi.length, "trening", "treningi", "treningów")}.`
  );
}

// Sprawdza, czy tekst jest prawdziwą datą, np. odrzuca "2026-02-30".
function czyDataPoprawna(tekst) {
  if (typeof tekst !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(tekst)) {
    return false;
  }
  const data = new Date(`${tekst}T00:00:00Z`);
  // Nieistniejący dzień daje błędną datę albo przeskakuje na inny dzień
  return !Number.isNaN(data.getTime()) && data.toISOString().startsWith(tekst);
}

// Poniższe funkcje pilnują tych samych zasad co formularz.
function czySeriaPoprawna(seria) {
  return (
    Number.isFinite(seria?.ciezar) &&
    seria.ciezar >= 0 &&
    seria.ciezar < 10000 &&
    Number.isInteger(seria.powtorzenia) &&
    seria.powtorzenia >= 1 &&
    seria.powtorzenia < 10000
  );
}

function czyCwiczeniePoprawne(cwiczenie) {
  return (
    typeof cwiczenie?.nazwa === "string" &&
    cwiczenie.nazwa.trim() !== "" &&
    Array.isArray(cwiczenie.serie) &&
    cwiczenie.serie.length > 0 &&
    cwiczenie.serie.every(czySeriaPoprawna)
  );
}

function czyTreningPoprawny(trening) {
  return (
    typeof trening?.id === "string" &&
    trening.id !== "" &&
    czyDataPoprawna(trening.data) &&
    Array.isArray(trening.cwiczenia) &&
    trening.cwiczenia.length > 0 &&
    trening.cwiczenia.every(czyCwiczeniePoprawne)
  );
}

// Zamienia treść pliku na listę treningów.
// "throw" przerywa pracę i przekazuje treść błędu do wczytajKopie.
function odczytajKopie(tekst) {
  let kopia;
  try {
    kopia = JSON.parse(tekst);
  } catch (blad) {
    throw new Error("To nie jest poprawny plik JSON.");
  }

  if (!Number.isInteger(kopia?.wersja) || !Array.isArray(kopia.treningi)) {
    throw new Error("To nie jest kopia z dziennika treningowego.");
  }
  if (kopia.wersja !== WERSJA_KOPII) {
    throw new Error(`Ta aplikacja nie obsługuje wersji ${kopia.wersja} pliku kopii.`);
  }

  // findIndex zwraca miejsce pierwszego błędnego treningu albo -1
  const bledny = kopia.treningi.findIndex((trening) => !czyTreningPoprawny(trening));
  if (bledny !== -1) {
    throw new Error(`Trening nr ${bledny + 1} w pliku zawiera błędne dane.`);
  }
  return kopia.treningi;
}

// Obsługuje wybrany plik: najpierw sprawdza całość, dopiero potem zapisuje.
// "async" i "await" pozwalają poczekać na odczyt pliku bez blokowania strony.
async function wczytajKopie() {
  const plik = polePliku.files[0];
  if (!plik) {
    return; // Zamknięto okno bez wybrania pliku
  }

  let zPliku;
  try {
    zPliku = odczytajKopie(await plik.text());
  } catch (blad) {
    pokazKomunikat(`Nie wczytano kopii. ${blad.message} Twoje dane się nie zmieniły.`, true);
    return;
  } finally {
    // "finally" działa zawsze. Czyścimy pole, żeby dało się
    // ponownie wybrać ten sam plik.
    polePliku.value = "";
  }

  const treningi = wczytajTreningi();
  // Set to zbiór, w którym szybko sprawdzimy, czy dane id już jest
  const znaneId = new Set(treningi.map((trening) => trening.id));
  let dodane = 0;

  for (const trening of zPliku) {
    if (!znaneId.has(trening.id)) {
      znaneId.add(trening.id);
      treningi.push(trening);
      dodane += 1;
    }
  }

  if (dodane > 0 && !zapiszTreningi(treningi)) {
    pokazKomunikat(
      "Nie udało się zapisać treningów z kopii. Pamięć przeglądarki jest pełna lub zablokowana. " +
        "Twoje dane się nie zmieniły.",
      true
    );
    return;
  }

  wyswietlHistorie();
  const pominiete = zPliku.length - dodane;
  pokazKomunikat(
    `Dodano: ${odmien(dodane, "trening", "treningi", "treningów")}. ` +
      `Pominięto: ${odmien(pominiete, "trening", "treningi", "treningów")}.`
  );
}


/* ==========================================================
   12. START APLIKACJI
   Łączymy przyciski z funkcjami i przygotowujemy formularz.
   ========================================================== */
zakladkaNowy.addEventListener("click", () => {
  if (!porzucEdycje()) {
    return; // Zostajemy w edycji
  }
  pokazWidok("nowy");
  // Historia mogła się zmienić, więc odświeżamy podpowiedzi
  [...listaCwiczen.children].forEach(pokazPodpowiedz);
});

// Zakładka Historia i przycisk "Anuluj" robią to samo: wychodzą z edycji
function przejdzDoHistorii() {
  if (porzucEdycje()) {
    pokazWidok("historia");
  }
}
zakladkaHistoria.addEventListener("click", przejdzDoHistorii);
przyciskAnuluj.addEventListener("click", przejdzDoHistorii);

document.getElementById("pobierz-kopie").addEventListener("click", pobierzKopie);
document.getElementById("wczytaj-kopie").addEventListener("click", () => polePliku.click());
polePliku.addEventListener("change", wczytajKopie);

document.getElementById("dodaj-cwiczenie").addEventListener("click", () => {
  dodajCwiczenie().querySelector(".nazwa").focus();
  zapiszSzkic();
});
przyciskWyczysc.addEventListener("click", obsluzCzyszczenie);
formularz.addEventListener("submit", obsluzZapis);

// Zdarzenie "input" z każdego pola dociera też do całego formularza,
// więc jedna linia obsługuje datę, nazwy, ciężary i powtórzenia
formularz.addEventListener("input", zapiszSzkic);

// Enter w polu nie zapisuje treningu, żeby nie zrobić tego przypadkiem
formularz.addEventListener("keydown", (zdarzenie) => {
  if (zdarzenie.key === "Enter" && zdarzenie.target.tagName === "INPUT") {
    zdarzenie.preventDefault();
  }
});

wyczyscFormularz();
pokazWidok("nowy");
przywrocSzkic(); // Na końcu, bo pokazWidok ukrywa komunikaty
