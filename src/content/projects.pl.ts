import type { Lang } from '../i18n/I18nProvider';
import type { Project } from './projects';
import type { MediaAsset } from './types';
import photos from './portfolio-images.json';

type ProjectCopy = Pick<Project, 'title' | 'context' | 'meta' | 'challenge' | 'made'>;

// The original campaign names stay with the brands. Slugs and category keys never change.
const copy: Record<string, ProjectCopy> = {
  'burger-king-real-fame': {
    title: 'Real Fame',
    context: 'Film i sesja zdjęciowa do kampanii rekrutacyjnej dla pokolenia Z.',
    meta: 'Film i zdjęcia',
    challenge: 'Jak wygląda pierwsza praca w Burger King? W kampanii skierowanej do pokolenia Z oddaliśmy głos ekipie po drugiej stronie lady.',
    made: 'Przez środek restauracji rozwinęliśmy czerwony dywan. Resztę zostawiliśmy ekipie. Przed szerokokątnym obiektywem pozowali do filmu i serii portretów z bliska.',
  },
  'porsche-creative-talks': {
    title: 'Creative Talks',
    context: 'Wieczór z Porsche, prelegentami i publicznością Creative Talks.',
    meta: 'Relacja filmowa',
    challenge: 'Wystąpienia były tylko częścią wieczoru. W filmie musiało się też znaleźć miejsce na przyjazd gości, muzykę i rozmowy, które trwały jeszcze długo po zejściu prelegentów ze sceny.',
    made: 'Na otwarcie jedziemy za Porsche przez nocne miasto. W środku przeplatamy ujęcia prelegentów i publiczności z występem DJ-a pod szklanym dachem.',
  },
  'kfc-crew-reels': {
    title: 'Poznaj ekipę',
    context: 'Krótkie, pionowe portrety osób, które na co dzień noszą uniform KFC.',
    meta: 'Rolki do mediów społecznościowych',
    challenge: 'Każda osoba w serii rekrutacyjnej miała kilka sekund, żeby pokazać się od strony, której klienci zwykle nie znają.',
    made: 'Każdą rolkę poświęciliśmy innej osobie. Gitara, boisko do koszykówki i kubek na wynos dały nam trzy różne pomysły na otwarcie.',
  },
  'grupa-zywiec-careers': {
    title: 'Browary od środka',
    context: 'Trzy browary i jedno biuro na stronie kariery Grupy Żywiec.',
    meta: 'Zdjęcia i animacja',
    challenge: 'W Grupie Żywiec można trafić do biura, laboratorium albo na halę produkcyjną. Kandydatom chcieliśmy pokazać, jak różnie wygląda dzień pracy w każdym z tych miejsc.',
    made: 'Odwiedziliśmy wszystkie cztery lokalizacje. Fotografowaliśmy pracowników przy monitorach linii produkcyjnej i miedzianych kadziach warzelnych. Na stronie kariery te miejsca łączy film animowany.',
  },
  'lincoln-electric-product-films': {
    title: 'Filmy produktowe',
    meta: 'Zdjęcia filmowe i AI',
    context: 'W trzech filmach produktowych dla Lincoln Electric połączyliśmy materiał z planu ze scenami wygenerowanymi przez AI.',
    challenge: 'Przy wyborze sprzętu spawalniczego liczą się detale, takie jak układ przycisków i informacje na wyświetlaczu. Jak pokazać je z bliska, zachowując w filmie skalę przemysłowej hali?',
    made: 'W filmie o Speedtec od szerokiego planu hangaru lotniczego przechodzimy do zbliżeń na urządzenie. Obok ujęć ze spawania pojawiają się grafiki objaśniające poszczególne funkcje.',
  },
  'amrest-house-of-iconic-brands': {
    title: 'House of Iconic Brands',
    meta: 'Film i zdjęcia',
    context: 'Kampania rekrutacyjna dla firmy, która łączy pod jednym dachem kilka marek restauracyjnych.',
    challenge: 'Goście dobrze znają marki poszczególnych restauracji. Naszym zadaniem było pokazać kandydatom, że za nimi wszystkimi stoi jeden pracodawca, AmRest.',
    made: 'Nakręciliśmy film „House of Iconic Brands”, a w studiu sfotografowaliśmy zespół na tłach w intensywnych kolorach. W gotowych reklamach każdemu portretowi towarzyszy krótkie zaproszenie do pracy w AmRest.',
  },
  'starbucks-baristas': {
    title: 'Za ladą',
    context: 'Trzy filmy rekrutacyjne i seria rolek z baristami Starbucks.',
    challenge: 'Klient widzi ostatnie sekundy przygotowania zamówienia. Co za ladą chciałby zobaczyć ktoś, kto myśli o pracy w kawiarni?',
    made: 'Z kamerą stanęliśmy po stronie baristów. Z portretów, ujęć parzenia kawy i rozmów między pracownikami zmontowaliśmy filmy oraz krótkie materiały w pionie.',
  },
  'westfield-rebrand': {
    title: 'Nowa odsłona',
    context: 'Krótkie filmy na premierę nowego wizerunku Westfield, stworzone z pomocą AI.',
    challenge: 'Czym zaskoczyć kogoś, kto codziennie przechodzi obok tych samych witryn w centrum handlowym?',
    made: 'W serii krótkich scen bawiliśmy się skalą. W jednej z nich w różowej gablocie wśród miniaturowych drzewek stoi czerwone pudełko z prezentem.',
  },
  'stock-spirits-portraits': {
    title: 'Portrety zespołu',
    meta: 'Zdjęcia i reklamy rekrutacyjne',
    context: 'Sesja wizerunkowa pracowników i projekty reklam rekrutacyjnych dla Stock Spirits Group.',
    challenge: 'Zależało nam, żeby na każdym zdjęciu było widać charakter portretowanej osoby, a cała seria od razu kojarzyła się z jedną kampanią.',
    made: 'Każde zdjęcie otacza biały okrąg na granatowym tle. W środku wraz z kolejną osobą zmieniają się kolor, poza i odległość od obiektywu.',
  },
  'mpwik-wroclaw': {
    title: 'Woda dla Wrocławia',
    context: 'Seria filmów wizerunkowych o tym, jak woda trafia do mieszkańców miasta.',
    challenge: 'Większość pracy, dzięki której woda płynie z naszych kranów, odbywa się poza zasięgiem wzroku. Od czego zacząć taką opowieść?',
    made: 'Od ujęć rzeki przechodzimy do ludzi, którzy czuwają nad siecią wodociągową. W serii znalazły się też filmy na 150-lecie i 155-lecie MPWiK.',
  },
  'rodl-and-partner': {
    title: 'Kim jesteśmy',
    context: 'Poznaj ludzi, którzy na co dzień doradzają klientom Rödl & Partner.',
    challenge: 'Firma działa w kilku specjalistycznych dziedzinach. Każdy zespół miał w prosty sposób przedstawić się osobom, które po raz pierwszy stykają się z jego pracą.',
    made: 'W filmie „Who We Are” pracownicy mówią prosto do kamery, a za nimi pojawiają się nazwy ich specjalizacji. Dla firmy przygotowaliśmy też animację produktową, filmy rekrutacyjne i relacje z wydarzeń.',
  },
  'nie-kupuj-adoptuj': {
    title: 'Zaproszenie do adopcji',
    context: 'Polski spot zachęcający do adopcji zwierzęcia ze schroniska.',
    challenge: 'Chcieliśmy dotrzeć do osób, które myślą o przyjęciu zwierzęcia pod swój dach i jeszcze się zastanawiają, gdzie go szukać.',
    made: 'Osią spotu jest proste zaproszenie do adopcji. W salonie pełnym roślin prowadząca zwraca się wprost do widza.',
  },
  'eurobank-our-people': {
    title: 'Nasi ludzie',
    context: 'Film o pracy w Eurobanku, który zaczyna się na boisku piłkarskim.',
    challenge: 'Jak przedstawić kandydatom ich przyszłych współpracowników? Zaczęliśmy od tego, czym ludzie z Eurobanku pasjonują się po godzinach.',
    made: 'W pierwszej scenie towarzyszymy piłkarzowi na treningu. Stopa na piłce, slalom między pachołkami i strzał na bramkę. Dopiero potem poznajemy nazwę jego stanowiska.',
  },
  'jazz-nad-odra': {
    title: 'Otwarcie festiwalu',
    context: 'Film otwierający 48. edycję wrocławskiego festiwalu Jazz nad Odrą.',
    challenge: 'Jeszcze przed pierwszym koncertem chcieliśmy przedstawić artystów z programu i wprowadzić publiczność w nastrój festiwalu.',
    made: 'Pojedynczy snop światła wydobywa sylwetkę muzyka z ciemności sceny. Wokół niej pojawiają się nazwa festiwalu, daty i nazwiska wykonawców.',
  },
  'qubic-system-qs-v20': {
    title: 'QS-V20',
    context: 'Film produktowy, w którym zaglądamy do wnętrza symulatora ruchu.',
    challenge: 'Osoba w fotelu czuje każdy ruch symulatora. Widzowi przed ekranem najwięcej powie to, co dzieje się pod fotelem.',
    made: 'Pokazaliśmy QS-V20 z bliska, aż po ruchome części mechanizmu. Ujęcia prowadzącego przeplataliśmy zbliżeniami sprzętu w czerwonym i fioletowym świetle.',
  },
};

// Match by image source instead of gallery position so a reorder cannot swap the captions.
const altText: Record<keyof typeof photos, string> = {
  'burger-king-crew-friends': 'Ekipa Burger King z kubkiem w dłoni pozuje tuż przed obiektywem',
  'burger-king-playful-portrait': 'Pracownica restauracji robi z dłoni okulary',
  'burger-king-crew-close-up': 'Uśmiechnięta twarz z ekipy Burger King w szerokokątnym zbliżeniu',
  'burger-king-orange-shades': 'Portret w pomarańczowych okularach przeciwsłonecznych',
  'burger-king-group-selfie': 'Ekipa pozuje do wspólnego selfie przy oknach restauracji',
  'burger-king-counter-team': 'Zespół przed ladą restauracji',
  'burger-king-dining-room': 'Portret ekipy na sali w restauracji Burger King',
  'porsche-creative-talks-night': 'Porsche wjeżdża nocą na brukowaną ulicę',
  'porsche-creative-talks-speaker': 'Rozmowa z prelegentem Creative Talks',
  'porsche-creative-talks-dj': 'DJ gra pod szklanym dachem podczas Creative Talks',
  'porsche-creative-talks-reception': 'Goście spotykają się w przestrzeni wystawowej',
  'kfc-crew-reel': 'Kobieta z kubkiem na wynos w rolce rekrutacyjnej KFC',
  'kfc-crew-reel-guitar': 'Gra na gitarze na schodach w rolce rekrutacyjnej KFC',
  'kfc-crew-reel-basketball': 'Koszykarz na czerwonym boisku w rolce rekrutacyjnej KFC',
  'kfc-team-kitchen': 'Ekipa KFC z kubełkiem w kuchni restauracji',
  'grupa-zywiec-brewery-portrait': 'Uśmiechnięty pracownik przy miedzianej kadzi warzelnej',
  'grupa-zywiec-office': 'Dwie osoby pracują przy jednym biurku',
  'grupa-zywiec-kegs': 'Troje pracowników przy stosie beczek w browarze',
  'grupa-zywiec-yard': 'Pracownicy przechodzą przez dziedziniec browaru',
  'grupa-zywiec-lab': 'Dwie osoby sprawdzają próbkę w laboratorium',
  'grupa-zywiec-vessel': 'Pracownik na podeście przy dużym zbiorniku w browarze',
  'grupa-zywiec-control-room': 'Pracownicy śledzą przebieg produkcji na monitorach',
  'lincoln-electric-speedtec': 'Zbliżenie na obudowę i wyświetlacz urządzenia Lincoln Electric',
  'lincoln-electric-hangar': 'Hangar widziany z góry w filmie o Speedtec',
  'lincoln-electric-product-features': 'Ujęcie spawania obok opisu funkcji urządzenia',
  'lincoln-electric-mountain-landscape': 'Napis Lincoln Electric na tle gór',
  'amrest-studio-portrait': 'Portret studyjny na różowo-pomarańczowym tle',
  'amrest-recruitment-spread-your-wings': 'Reklama AmRest z hasłem „Spread your wings with our iconic brands”',
  'amrest-recruitment-join-us': 'Grafika rekrutacyjna z hasłem „This is your sign to join AmRest”',
  'amrest-recruitment-team': 'Trzy osoby pozują do reklamy „Spice up your career”',
  'amrest-recruitment-success': 'Portret pracownika w kampanii „Success is in your hands”',
  'amrest-recruitment-green': 'Portret z kubkiem kawy na zielonym tle',
  'amrest-recruitment-red': 'Portret w białej koszuli do kampanii „Spread your wings”',
  'starbucks-barista': 'Uśmiechnięty barista przy ladzie w kawiarni Starbucks',
  'westfield-gift': 'Czerwone pudełko z prezentem i miniaturowe drzewka w różowej gablocie',
  'stock-spirits-portraits': 'Portret w żółtym szaliku w okrągłej ramce',
  'stock-spirits-camera': 'Pracownik wskazuje palcem na obiektyw',
  'stock-spirits-red': 'Portret w czerwonym świetle',
  'stock-spirits-hand': 'Dłoń wyciągnięta w stronę obiektywu na żółtym tle',
  'stock-spirits-team': 'Dwie osoby z zespołu w zielonych i żółtych ubraniach',
  'stock-spirits-yellow': 'Portret z niebieskim szalikiem na żółtym tle',
  'stock-spirits-orange': 'Pracownik w pomarańczowym swetrze rozkłada ręce',
  'mpwik-wroclaw-operators': 'Operatorzy przy stanowisku z rzędem monitorów',
  'rodl-partner-accounting': 'Pracownik Rödl & Partner opowiada o rachunkowości finansowej',
  'nie-kupuj-adoptuj-campaign': 'Kobieta w czerwonej sukience wśród roślin doniczkowych w spocie o adopcji',
  'eurobank-our-people': 'Piłkarz uderza piłkę na treningu',
  'jazz-nad-odra-festival': 'Muzyk w wąskim snopie światła w filmie otwierającym festiwal',
  'qubic-system-qs-v20': 'Fragment mechanizmu QS-V20 w czerwonym świetle',
};

const altBySrc = new Map((Object.keys(altText) as (keyof typeof photos)[]).map((key) => [photos[key].src, altText[key]]));

function localizedImage<T extends MediaAsset>(image: T): T {
  const alt = image.src && altBySrc.get(image.src);
  return alt ? { ...image, alt, label: 'Zdjęcie z projektu' } : image;
}

/** Keep the original CMS data for new projects and assets without a Polish translation. */
export function localizedProject(project: Project, lang: Lang): Project {
  if (lang !== 'PL' || !Object.hasOwn(copy, project.slug)) return project;
  return {
    ...project,
    ...copy[project.slug],
    cover: localizedImage(project.cover),
    gallery: project.gallery.map(localizedImage),
  };
}
