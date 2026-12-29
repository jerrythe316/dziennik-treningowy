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
const listaTreningow = document.getElementById("lista-treningow");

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

function pokazKomunikat(tekst) {
  komunikat.textContent = tekst;
  komunikat.hidden = false;
}


/* ==========================================================
   4. ZAKŁADKI
   ========================================================== */
function pokazWidok(nazwa) {
  const czyHistoria = nazwa === "historia";

  widokNowy.hidden = czyHistoria;
  widokHistoria.hidden = !czyHistoria;
  komunikat.hidden = true;

  // Oznaczamy otwartą zakładkę, a style.css ją wyróżnia
  zakladkaNowy.setAttribute("aria-current", czyHistoria ? "false" : "page");
  zakladkaHistoria.setAttribute("aria-current", czyHistoria ? "page" : "false");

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
  karta.querySelector(".nazwa").addEventListener("input", () => {
    pokazPodpowiedz(karta);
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

// Ujednolica nazwę, żeby "Przysiad" i " przysiad " znaczyły to samo.
function uproscNazwe(nazwa) {
  return nazwa.trim().replace(/\s+/g, " ").toLowerCase();
}

// Szuka ostatniego treningu z tym ćwiczeniem.
// Zwraca jego datę i serie albo null, gdy nic nie znajdzie.
function znajdzOstatnie(nazwa) {
  const szukana = uproscNazwe(nazwa);

  for (const trening of treningiOdNajnowszego()) {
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

  // Pytamy o zgodę, jeśli w seriach jest już coś wpisane
  const polaSerii = [...karta.querySelectorAll(".seria input")];
  const cosWpisano = polaSerii.some((pole) => pole.value.trim() !== "");
  if (cosWpisano && !confirm("Zastąpić wpisane serie seriami z ostatniego treningu?")) {
    return;
  }

  karta.querySelector(".lista-serii").replaceChildren(); // Usuwa obecne serie
  for (const seria of ostatnie.serie) {
    dodajSerie(karta, liczbaPoPolsku(seria.ciezar), seria.powtorzenia);
  }
  zapiszSzkic();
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
    // Czas w milisekundach i losowa końcówka dają unikalny identyfikator
    id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    data: poleDaty.value,
    cwiczenia
  };

  return { trening, bledy };
}

function obsluzZapis(zdarzenie) {
  // Domyślnie przeglądarka przeładowałaby stronę. Wyłączamy to.
  zdarzenie.preventDefault();
  ukryjBledy();

  const { trening, bledy } = odczytajFormularz();

  if (bledy.length > 0) {
    bladFormularza.textContent = bledy[0].tekst;
    bladFormularza.hidden = false;
    bledy[0].pole.focus(); // Przenosi do pierwszego błędnego pola
    return;
  }

  const treningi = wczytajTreningi();
  treningi.push(trening);

  if (!zapiszTreningi(treningi)) {
    bladFormularza.textContent =
      "Nie udało się zapisać treningu. Pamięć przeglądarki jest pełna lub zablokowana.";
    bladFormularza.hidden = false;
    return; // Formularz zostaje, więc wpisane dane nie przepadną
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

// Zapisuje formularz dokładnie tak, jak jest wypełniony.
// Niczego tu nie sprawdzamy: wartości zostają tekstem, także puste i błędne.
function zapiszSzkic() {
  const szkic = {
    data: poleDaty.value,
    cwiczenia: [...listaCwiczen.children].map((karta) => ({
      nazwa: karta.querySelector(".nazwa").value,
      serie: [...karta.querySelectorAll(".seria")].map((wiersz) => ({
        ciezar: wiersz.querySelector(".ciezar").value,
        powtorzenia: wiersz.querySelector(".powtorzenia").value
      }))
    }))
  };

  try {
    localStorage.setItem(KLUCZ_SZKICU, JSON.stringify(szkic));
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

// Wypełnia formularz danymi ze szkicu, jeśli szkic istnieje.
function przywrocSzkic() {
  const szkic = wczytajSzkic();
  if (szkic === null) {
    return;
  }

  poleDaty.value = szkic.data;
  listaCwiczen.replaceChildren();

  for (const cwiczenie of szkic.cwiczenia) {
    const karta = dodajCwiczenie();
    karta.querySelector(".nazwa").value = cwiczenie.nazwa;

    // Nowa karta ma jedną pustą serię. Zastępujemy ją seriami ze szkicu.
    karta.querySelector(".lista-serii").replaceChildren();
    for (const seria of cwiczenie.serie) {
      dodajSerie(karta, seria.ciezar, seria.powtorzenia);
    }
    pokazPodpowiedz(karta);
  }

  pokazKomunikat("Przywrócono niezapisany trening");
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

  const przyciskUsun = utworzElement("button", "przycisk-usun", "Usuń");
  przyciskUsun.type = "button";
  przyciskUsun.setAttribute("aria-label", `Usuń trening: ${data}`);
  przyciskUsun.addEventListener("click", () => usunTrening(trening.id, data));

  const gora = utworzElement("div", "trening-gora");
  gora.append(opis, przyciskUsun);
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
   10. START APLIKACJI
   Łączymy przyciski z funkcjami i przygotowujemy formularz.
   ========================================================== */
zakladkaNowy.addEventListener("click", () => {
  pokazWidok("nowy");
  // Historia mogła się zmienić, więc odświeżamy podpowiedzi
  [...listaCwiczen.children].forEach(pokazPodpowiedz);
});
zakladkaHistoria.addEventListener("click", () => pokazWidok("historia"));

document.getElementById("dodaj-cwiczenie").addEventListener("click", () => {
  dodajCwiczenie().querySelector(".nazwa").focus();
  zapiszSzkic();
});
document.getElementById("wyczysc-formularz").addEventListener("click", obsluzCzyszczenie);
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
