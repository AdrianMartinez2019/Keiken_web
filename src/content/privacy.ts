import { site } from './site';

/**
 * Privacy policy (GDPR art. 13) for /privacy. Update both languages whenever a
 * new service is added (analytics, chat, newsletter…). Keiken should review it before launch.
 */
export const PRIVACY_UPDATED = '2026-12-15';

export interface PolicySection {
  id: string;
  title: string;
  /** Paragraphs; an array inside the list renders as a bulleted list. */
  blocks: (string | string[])[];
}

const controller = (lang: 'EN' | 'PL') => {
  const { name, address, registration } = site.legal;
  const who = [name || 'Keiken', address, registration].filter(Boolean).join(', ');
  if (lang === 'PL') {
    return `Stronę keiken.pl prowadzi ${who} (dalej „Keiken”). Jesteśmy administratorem danych osobowych opisanych w tej polityce. Możesz się z nami skontaktować pod adresem ${site.email} lub numerem telefonu ${site.phone}.`;
  }
  return `This website (keiken.pl) is run by ${who} ("Keiken", "we"). We are the controller of the personal data described on this page. You can reach us at ${site.email} or ${site.phone}.`;
};

const english: PolicySection[] = [
  {
    id: 'who',
    title: 'Who we are',
    blocks: [controller('EN')],
  },
  {
    id: 'what',
    title: 'What we collect and why',
    blocks: [
      'When you send us an enquiry through the contact form or by email, we receive the details you give us:',
      ['your name', 'your email address', 'your company and the type of project, if you add them', 'your message'],
      'We use them only to reply to you and, if we go on to work together, to prepare and carry out the project. The legal basis is taking steps at your request before entering into a contract (art. 6(1)(b) GDPR) and our legitimate interest in answering business enquiries (art. 6(1)(f) GDPR).',
      'Giving us these details is voluntary, but without an email address we cannot reply. We do not use them for marketing, we do not sell them, and we make no automated decisions about you.',
      'When you visit the site, our hosting provider automatically processes technical data such as your IP address, browser type and the pages requested, to deliver the site and keep it secure (art. 6(1)(f) GDPR).',
    ],
  },
  {
    id: 'processors',
    title: 'Who processes data for us',
    blocks: [
      'We use a small number of providers who process data on our behalf, under data processing agreements:',
      [
        'Vercel Inc. hosts this website, serves the images and films and runs the contact form.',
        'Google Workspace provides our email service and receives your enquiry.',
      ],
      'Some of these providers may process data outside the European Economic Area, for example in the United States. Where they do, the transfer is covered by the safeguards the GDPR requires, such as the EU–US Data Privacy Framework or the European Commission’s standard contractual clauses.',
    ],
  },
  {
    id: 'retention',
    title: 'How long we keep it',
    blocks: [
      'We keep enquiries for as long as we need them to reply and follow up, and delete them when they are no longer needed: at the latest three years after our last contact, the general limitation period for claims. If we work together, project correspondence is kept for as long as accounting and tax law require.',
    ],
  },
  {
    id: 'cookies',
    title: 'Cookies',
    blocks: [
      'This website does not use cookies for analytics or advertising, and it does not track you across sites.',
      'We save your language choice (EN or PL) in your browser’s local storage. This preference stays on your device until you change it or clear the site data in your browser.',
    ],
  },
  {
    id: 'rights',
    title: 'Your rights',
    blocks: [
      'You have the right to access your data, have it corrected or deleted, restrict or object to its processing, and receive it in a portable format. To use any of these rights, write to us at ' +
        site.email +
        '.',
      'You can also lodge a complaint with the Polish data protection authority, the President of the Personal Data Protection Office (uodo.gov.pl).',
    ],
  },
  {
    id: 'changes',
    title: 'Changes',
    blocks: ['If anything here changes, we will update this page. The date at the top shows the current version.'],
  },
];

const polish: PolicySection[] = [
  {
    id: 'who',
    title: 'Kto jest administratorem danych',
    blocks: [controller('PL')],
  },
  {
    id: 'what',
    title: 'Jakie dane zbieramy i w jakim celu',
    blocks: [
      'Gdy kontaktujesz się z nami przez formularz lub e-mail, otrzymujemy podane przez Ciebie dane.',
      ['imię', 'adres e-mail', 'nazwę firmy i rodzaj projektu, jeśli je podasz', 'treść wiadomości'],
      'Korzystamy z tych danych, żeby odpowiedzieć na zapytanie, a jeśli nawiążemy współpracę, również po to, żeby przygotować i zrealizować projekt. Podstawą prawną jest podjęcie na Twoje żądanie działań przed zawarciem umowy (art. 6 ust. 1 lit. b RODO) oraz nasz prawnie uzasadniony interes polegający na odpowiadaniu na zapytania handlowe (art. 6 ust. 1 lit. f RODO).',
      'Podanie danych jest dobrowolne, ale bez adresu e-mail nie będziemy mogli odpowiedzieć. Nie wykorzystujemy tych danych do celów marketingowych, nie sprzedajemy ich ani nie podejmujemy wobec Ciebie decyzji w sposób zautomatyzowany.',
      'Podczas wizyty na stronie nasz dostawca hostingu automatycznie przetwarza dane techniczne, takie jak adres IP, rodzaj przeglądarki i adresy odwiedzanych podstron. Służy to prawidłowemu działaniu i bezpieczeństwu strony (art. 6 ust. 1 lit. f RODO).',
    ],
  },
  {
    id: 'processors',
    title: 'Kto przetwarza dane w naszym imieniu',
    blocks: [
      'Korzystamy z usług kilku dostawców, którzy przetwarzają dane w naszym imieniu na podstawie umów powierzenia przetwarzania danych.',
      [
        'Vercel Inc. zapewnia hosting strony, udostępnia zdjęcia i filmy oraz obsługuje formularz kontaktowy.',
        'Google w ramach Google Workspace obsługuje naszą pocztę, na którą trafiają zapytania.',
      ],
      'Niektórzy dostawcy mogą przetwarzać dane poza Europejskim Obszarem Gospodarczym, między innymi w Stanach Zjednoczonych. W takich przypadkach stosujemy zabezpieczenia wymagane przez RODO, takie jak ramy ochrony danych UE–USA lub standardowe klauzule umowne Komisji Europejskiej.',
    ],
  },
  {
    id: 'retention',
    title: 'Jak długo przechowujemy dane',
    blocks: [
      'Przechowujemy zapytania przez czas potrzebny na udzielenie odpowiedzi i dalszą korespondencję. Usuwamy je, gdy przestają być potrzebne, najpóźniej po upływie trzyletniego okresu przedawnienia roszczeń, licząc od ostatniego kontaktu. Jeśli nawiążemy współpracę, korespondencję dotyczącą projektu przechowujemy przez okres wymagany przez przepisy podatkowe i dotyczące rachunkowości.',
    ],
  },
  {
    id: 'cookies',
    title: 'Pliki cookies',
    blocks: [
      'Nie używamy plików cookies do celów analitycznych ani reklamowych. Nie śledzimy Twojej aktywności na innych stronach.',
      'Wybór języka (EN lub PL) zapisujemy w pamięci lokalnej przeglądarki. To ustawienie pozostaje na Twoim urządzeniu, dopóki nie zmienisz języka lub nie usuniesz danych tej strony w przeglądarce.',
    ],
  },
  {
    id: 'rights',
    title: 'Twoje prawa',
    blocks: [
      `Masz prawo dostępu do swoich danych, ich sprostowania, usunięcia i przenoszenia. Możesz też zażądać ograniczenia przetwarzania lub wnieść sprzeciw wobec przetwarzania. Aby skorzystać z tych praw, napisz do nas na adres ${site.email}.`,
      'Możesz również złożyć skargę do Prezesa Urzędu Ochrony Danych Osobowych (uodo.gov.pl).',
    ],
  },
  {
    id: 'changes',
    title: 'Zmiany w polityce prywatności',
    blocks: ['Każdą zmianę opublikujemy na tej stronie. Na górze znajdziesz datę ostatniej aktualizacji.'],
  },
];

export const privacyPolicy = (lang: 'EN' | 'PL') => (lang === 'PL' ? polish : english);
