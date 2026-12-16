export interface LocalizedCopy {
  en: string;
  uk: string;
}

export interface CityTransitGuide {
  id: string;
  cityName: string;
  matchTerms: readonly string[];
  publicTransitApp: {
    name: string;
    url: string;
    note: LocalizedCopy;
  };
  rideHailingApps: readonly string[];
  airportToCenter: LocalizedCopy;
  ticketPassTip: LocalizedCopy;
  drivingTip: LocalizedCopy;
}

export const CITY_TRANSIT_GUIDES: readonly CityTransitGuide[] = [
  {
    id: "budapest",
    cityName: "Budapest",
    matchTerms: ["budapest", "будапешт"],
    publicTransitApp: {
      name: "BudapestGO",
      url: "https://bkk.hu/en/apps/budapestgo/",
      note: {
        en: "Official BKK app for metro, trams, buses, and digital 24h/72h passes.",
        uk: "Офіційний додаток BKK для метро, трамваїв, автобусів і цифрових проїзних на 24/72 год.",
      },
    },
    rideHailingApps: ["Bolt", "Uber", "Főtaxi"],
    airportToCenter: {
      en: "100E Airport Express bus runs direct to Deák Ferenc tér (~35 min, ~€5.50). Official Főtaxi stand outside Terminal 2 (~€28–35).",
      uk: "Автобус 100E Airport Express їде напряму до Deák Ferenc tér (~35 хв, ~€5.50). Офіційне таксі Főtaxi біля Терміналу 2 (~€28–35).",
    },
    ticketPassTip: {
      en: "24h / 72h Budapest Travelcard covers all metro, trams, and buses. Validate single tickets before boarding.",
      uk: "Проїзний на 24/72 год покриває все метро, трамваї й автобуси. Одноразові квитки потрібно компостувати перед посадкою.",
    },
    drivingTip: {
      en: "Hungarian e-Vignette required on motorways (M1–M7). Paid street parking zones Mon–Fri 08:00–22:00.",
      uk: "Для автомагістралей Угорщини потрібна е-віньєтка. Платні зони паркування діють Пн–Пт 08:00–22:00.",
    },
  },
  {
    id: "vienna",
    cityName: "Vienna",
    matchTerms: ["vienna", "wien", "відень"],
    publicTransitApp: {
      name: "WienMobil",
      url: "https://www.wienerlinien.at/wienmobil",
      note: {
        en: "Official Wiener Linien app for U-Bahn, trams, buses, and mobile tickets.",
        uk: "Офіційний додаток Wiener Linien для метро, трамваїв, автобусів і квитків.",
      },
    },
    rideHailingApps: ["Uber", "Bolt", "Taxi 40100"],
    airportToCenter: {
      en: "ÖBB Railjet (15 min to Hauptbahnhof, ~€4.50) or S7 S-Bahn (~25 min) are much cheaper than the CAT train.",
      uk: "Поїзд ÖBB Railjet (15 хв до Hauptbahnhof, ~€4.50) або S7 (~25 хв) значно вигідніші за CAT.",
    },
    ticketPassTip: {
      en: "24h / 48h / 72h Vienna tickets include all city zones (Zone 100).",
      uk: "Квитки на 24/48/72 год діють на весь міський транспорт у зоні 100.",
    },
    drivingTip: {
      en: "Austrian motorway vignette required. Almost all street parking in Vienna is short-term paid (Kurzparkzone).",
      uk: "Потрібна австрійська віньєтка. Майже все вуличне паркування у Відні платне (Kurzparkzone) — вигідніше Park+Ride.",
    },
  },
  {
    id: "prague",
    cityName: "Prague",
    matchTerms: ["prague", "praha", "прага"],
    publicTransitApp: {
      name: "PID Lítačka",
      url: "https://pidlitacka.cz/en",
      note: {
        en: "Official Prague transit app — buy and activate 30m, 90m, 24h, or 72h tickets.",
        uk: "Офіційний додаток транспорту Праги — квитки на 30 хв, 90 хв, 24 або 72 год.",
      },
    },
    rideHailingApps: ["Bolt", "Uber", "Liftago"],
    airportToCenter: {
      en: "Trolleybus 59 to Nádraží Veleslavín + Metro Line A (~35 min, ~€1.60), or official Uber Airport desk.",
      uk: "Тролейбус 59 до Nádraží Veleslavín + метро лінії A (~35 хв, ~€1.60) або офіційний Uber Airport.",
    },
    ticketPassTip: {
      en: "Activate mobile tickets in PID Lítačka 2 minutes before boarding (2-minute activation delay).",
      uk: "Активуйте мобільний квиток у PID Lítačka за 2 хв до посадки (діє 2-хвилинна затримка активації).",
    },
    drivingTip: {
      en: "Czech e-Vignette required on highways. Blue residential zones in central Prague are residents-only; use P+R garages.",
      uk: "Потрібна чеська е-віньєтка. Сині зони в центрі лише для резидентів — користуйтесь паркінгами P+R.",
    },
  },
  {
    id: "london",
    cityName: "London",
    matchTerms: ["london", "лондон"],
    publicTransitApp: {
      name: "TfL Go",
      url: "https://tfl.gov.uk/maps_/tfl-go",
      note: {
        en: "Live Tube, Overground, Elizabeth line, and bus status directly from Transport for London.",
        uk: "Розклад метро (Tube), Elizabeth line та автобусів у реальному часі від TfL.",
      },
    },
    rideHailingApps: ["Uber", "Bolt", "FreeNow"],
    airportToCenter: {
      en: "Elizabeth line or Piccadilly line from Heathrow; Thameslink/Gatwick Express from Gatwick; Stansted Express from Stansted.",
      uk: "Elizabeth line або Piccadilly line з Хітроу; Thameslink з Гатвіка; Stansted Express зі Станстеда.",
    },
    ticketPassTip: {
      en: "No paper tickets needed — tap any contactless bank card or Apple/Google Pay for automatic daily fare capping.",
      uk: "Паперові квитки не потрібні — прикладайте безконтактну картку чи Apple/Google Pay для авто-ліміту за день.",
    },
    drivingTip: {
      en: "Avoid driving in central London: Congestion Charge + ULEZ fees apply daily and parking is very expensive.",
      uk: "Уникайте авто в центрі Лондона: діють щоденні збори Congestion Charge + ULEZ та дуже дороге паркування.",
    },
  },
  {
    id: "paris",
    cityName: "Paris",
    matchTerms: ["paris", "париж"],
    publicTransitApp: {
      name: "Île-de-France Mobilités",
      url: "https://www.iledefrance-mobilites.fr/en",
      note: {
        en: "Buy Navigo passes and Metro/RER tickets directly onto Apple Wallet or Android NFC.",
        uk: "Купівля проїзних Navigo та квитків на метро/RER прямо в Apple Wallet або Android NFC.",
      },
    },
    rideHailingApps: ["Uber", "Bolt", "G7 Taxi"],
    airportToCenter: {
      en: "RER B from CDG (~35 min) or Metro Line 14 direct from Orly (~25 min). Official taxis have fixed flat fares to Left/Right Bank.",
      uk: "RER B з CDG (~35 хв) або метро лінії 14 напряму з Орлі (~25 хв). Офіційне таксі має фіксований тариф до центру.",
    },
    ticketPassTip: {
      en: "Load Navigo Easy or Navigo Semaine onto your phone to skip ticket machine queues.",
      uk: "Оформіть Navigo Easy або Navigo Semaine у смартфоні, щоб не стояти в чергах до автоматів.",
    },
    drivingTip: {
      en: "Crit'Air emissions sticker required for Paris ZFE. Public transit is far faster than driving inside the Périphérique.",
      uk: "Для в'їзду потрібна еко-наліпка Crit'Air. Громадський транспорт значно швидший за авто в межах міста.",
    },
  },
  {
    id: "rome",
    cityName: "Rome",
    matchTerms: ["rome", "roma", "рим"],
    publicTransitApp: {
      name: "Moovit / ATAC Tap&Go",
      url: "https://www.atac.roma.it/en",
      note: {
        en: "Tap contactless card directly at metro turnstiles and bus validators (Tap&Go).",
        uk: "Прикладайте безконтактну картку на турнікетах метро й в автобусах (система Tap&Go).",
      },
    },
    rideHailingApps: ["FreeNow", "itTaxi", "Uber (Black/Taxi)"],
    airportToCenter: {
      en: "Leonardo Express train from Fiumicino to Roma Termini (32 min, €14). Official white taxis have a fixed €55 rate inside Aurelian Walls.",
      uk: "Поїзд Leonardo Express із Ф'юмічіно до Termini (32 хв, €14). Офіційне біле таксі має фіксований тариф €55 до центру.",
    },
    ticketPassTip: {
      en: "100-minute BIT ticket (€1.50) or 24h/48h/72h Roma passes work on metro, trams, and ATAC buses.",
      uk: "Квиток BIT на 100 хв (€1.50) або проїзні на 24/48/72 год діють на метро, трамваї й автобуси ATAC.",
    },
    drivingTip: {
      en: "Strict ZTL (limited traffic zones) with automatic camera fines cover historic Rome — park outside the ZTL.",
      uk: "У центрі діють суворі зони ZTL з автоматичними штрафами — паркуйте авто за межами ZTL.",
    },
  },
  {
    id: "barcelona",
    cityName: "Barcelona",
    matchTerms: ["barcelona", "барселона"],
    publicTransitApp: {
      name: "TMB App",
      url: "https://www.tmb.cat/en/home",
      note: {
        en: "Official metro and bus planner + T-mobilitat digital pass reload.",
        uk: "Офіційний додаток метро й автобусів Барселони та поповнення T-mobilitat.",
      },
    },
    rideHailingApps: ["FreeNow", "Cabify", "Uber"],
    airportToCenter: {
      en: "Aerobús A1/A2 runs every 5–10 min to Plaça de Catalunya (~35 min), or Metro L9 Sud from T1/T2.",
      uk: "Автобус Aerobús A1/A2 курсує кожні 5–10 хв до Plaça de Catalunya (~35 хв), або метро L9 Sud.",
    },
    ticketPassTip: {
      en: "T-casual (10 rides) is great for short stays; Hola Barcelona card includes unlimited rides + airport metro.",
      uk: "T-casual (10 поїздок) вигідний на кілька днів; картка Hola Barcelona дає безліміт і метро з аеропорту.",
    },
    drivingTip: {
      en: "Low-Emission Zone (ZBE) applies Mon–Fri 07:00–20:00. Underground B:SM garages are safest for overnight parking.",
      uk: "Зона низьких викидів (ZBE) діє Пн–Пт 07:00–20:00. Для нічного паркування обирайте підземні паркінги B:SM.",
    },
  },
  {
    id: "lisbon",
    cityName: "Lisbon",
    matchTerms: ["lisbon", "lisboa", "лісабон"],
    publicTransitApp: {
      name: "Navegante / Carris",
      url: "https://www.carris.pt/en/",
      note: {
        en: "Metro, iconic trams (28E), funiculars, and buses across Lisbon.",
        uk: "Метро, історичні трамваї (28E), фунікулери й автобуси Лісабона.",
      },
    },
    rideHailingApps: ["Bolt", "Uber"],
    airportToCenter: {
      en: "Red Line Metro connects Humberto Delgado Airport to the center in ~25 min; Bolt/Uber rides are typically €10–16.",
      uk: "Червона гілка метро з'єднує аеропорт із центром за ~25 хв; поїздка Bolt/Uber зазвичай коштує €10–16.",
    },
    ticketPassTip: {
      en: "Buy a €0.50 rechargeable Navegante card and load 24h unlimited or Zapping credit (cheaper than onboard tram fares).",
      uk: "Придбайте картку Navegante (€0.50) і поповніть на 24 год або Zapping — це вдвічі дешевше за квиток у трамваї.",
    },
    drivingTip: {
      en: "Narrow Alfama/Bairro Alto streets are best explored on foot; ensure your rental car has a Via Verde toll transponder for highways.",
      uk: "Для трас Португалії обов'язково візьміть в оренді транспондер Via Verde (електронні платні дороги).",
    },
  },
  {
    id: "berlin",
    cityName: "Berlin",
    matchTerms: ["berlin", "берлін"],
    publicTransitApp: {
      name: "BVG Jelbi",
      url: "https://www.jelbi.de/en/home/",
      note: {
        en: "Official BVG app for U-Bahn, S-Bahn, trams, buses, plus shared bikes/scooters/taxis.",
        uk: "Офіційний додаток BVG для метро, S-Bahn, трамваїв, автобусів і спільного транспорту.",
      },
    },
    rideHailingApps: ["Uber", "Bolt", "FreeNow"],
    airportToCenter: {
      en: "FEX Airport Express or RE8 regional train from BER to Hauptbahnhof (~30 min, ABC zone ticket ~€4.40).",
      uk: "Експрес FEX або поїзд RE8 з аеропорту BER до Hauptbahnhof (~30 хв, квиток зони ABC ~€4.40).",
    },
    ticketPassTip: {
      en: "Use Zone AB for central Berlin and Zone ABC when traveling to/from BER Airport or Potsdam.",
      uk: "Обирайте зону AB для центру Берліна та зону ABC для поїздок в аеропорт BER чи Потсдам.",
    },
    drivingTip: {
      en: "Green Umweltplakette (emissions sticker) is mandatory inside the S-Bahn ring.",
      uk: "Для в'їзду в межі кільця S-Bahn обов'язкова зелена еко-наліпка Umweltplakette.",
    },
  },
  {
    id: "munich",
    cityName: "Munich",
    matchTerms: ["munich", "münchen", "munchen", "мюнхен"],
    publicTransitApp: {
      name: "MVGO",
      url: "https://www.mvg.de/services/mobile-services/mvgo.html",
      note: {
        en: "Official MVG app for U-Bahn, S-Bahn, trams, buses, and group day tickets.",
        uk: "Офіційний додаток MVG для метро, S-Bahn, трамваїв, автобусів і групових денних квитків.",
      },
    },
    rideHailingApps: ["Uber", "FreeNow", "Bolt"],
    airportToCenter: {
      en: "S1 or S8 S-Bahn (~40 min) or Lufthansa Express Bus to Hauptbahnhof. Group Day Ticket (Zone M–5) is great value for 2–5 people.",
      uk: "Електричка S1 або S8 (~40 хв) чи Lufthansa Express Bus. Груповий квиток на день (зони M–5) дуже вигідний для 2–5 осіб.",
    },
    ticketPassTip: {
      en: "MVV Group Day Ticket covers up to 5 adults — much cheaper than individual tickets for a crew.",
      uk: "Груповий денний квиток MVV діє до 5 дорослих — значно вигідніше за окремі квитки.",
    },
    drivingTip: {
      en: "Green Umweltplakette required inside the Mittlerer Ring; P+R garages connect directly to U-Bahn/S-Bahn.",
      uk: "У межах Mittlerer Ring потрібна зелена еко-наліпка; зручно залишати авто на паркінгах P+R.",
    },
  },
  {
    id: "zurich",
    cityName: "Zurich",
    matchTerms: ["zurich", "zürich", "цюрих"],
    publicTransitApp: {
      name: "SBB Mobile",
      url: "https://www.sbb.ch/en/travel-information/apps/sbb-mobile.html",
      note: {
        en: "Swiss national app with EasyRide swipe-to-ride across all trains, trams, buses, and lake boats.",
        uk: "Національний додаток SBB з функцією EasyRide для поїздів, трамваїв, автобусів і корабликів.",
      },
    },
    rideHailingApps: ["Uber", "Bolt"],
    airportToCenter: {
      en: "Direct SBB trains run every 5–10 min from Zurich Airport to Zürich HB in just 10 minutes.",
      uk: "Прямі поїзди SBB ходять кожні 5–10 хв з аеропорту до Zürich HB усього за 10 хвилин.",
    },
    ticketPassTip: {
      en: "Enable EasyRide in SBB Mobile — it automatically calculates the cheapest daily cap across zones.",
      uk: "Увімкніть EasyRide у SBB Mobile — додаток сам порахує найвигідніший денний тариф.",
    },
    drivingTip: {
      en: "Swiss motorway vignette (annual) is mandatory for all expressways; city garage parking is pricey.",
      uk: "Для всіх автобанів Швейцарії обов'язкова річна віньєтка; паркування в місті дороге.",
    },
  },
  {
    id: "amsterdam",
    cityName: "Amsterdam",
    matchTerms: ["amsterdam", "амстердам"],
    publicTransitApp: {
      name: "9292 / GVB",
      url: "https://9292.nl/en",
      note: {
        en: "Door-to-door Dutch rail, tram, metro, bus, and ferry routing.",
        uk: "Маршрути поїздів, трамваїв, метро, автобусів і поромів по всіх Нідерландах.",
      },
    },
    rideHailingApps: ["Uber", "Bolt"],
    airportToCenter: {
      en: "Direct NS Intercity train from Schiphol Airport to Amsterdam Centraal takes 15–17 min (~€5.90).",
      uk: "Прямий поїзд NS зі Схіпхола до Amsterdam Centraal їде 15–17 хв (~€5.90).",
    },
    ticketPassTip: {
      en: "OVpay lets you tap in AND tap out with any contactless bank card on trains, trams, and metros.",
      uk: "Система OVpay дозволяє оплачувати безконтактною карткою — не забувайте прикладати її на вході й на виході.",
    },
    drivingTip: {
      en: "Canal-ring street parking exceeds €7.50/hr — use P+R garages on the edge of the city.",
      uk: "Паркування біля каналів коштує понад €7.50/год — краще залишати авто на P+R на в'їзді в місто.",
    },
  },
  {
    id: "madrid",
    cityName: "Madrid",
    matchTerms: ["madrid", "мадрид"],
    publicTransitApp: {
      name: "Metro de Madrid",
      url: "https://www.metromadrid.es/en",
      note: {
        en: "Official metro map, live arrivals, and Multi card guidance.",
        uk: "Офіційна схема метро, розклад у реальному часі та гід по картці Multi.",
      },
    },
    rideHailingApps: ["Uber", "Cabify", "FreeNow"],
    airportToCenter: {
      en: "Metro Line 8 to Nuevos Ministerios (~20 min), Cercanías C1/C10 from T4, or fixed €33 official taxi flat rate to inside the M-30.",
      uk: "Метро лінії 8 (~20 хв), електричка Cercanías із Т4 або офіційне таксі за фіксованим тарифом €33 у межах M-30.",
    },
    ticketPassTip: {
      en: "A single Multi card can be shared by a group using a 10-trip Metrobus pass.",
      uk: "Одну картку Multi з квитком на 10 поїздок можна передавати один одному в компанії.",
    },
    drivingTip: {
      en: "Madrid Distrito Centro is a restricted Low-Emission Zone — rental cars must enter only to an authorized public garage.",
      uk: "Центр Мадрида (Distrito Centro) — зона обмеженого руху, в'їзд на авто дозволено лише до офіційних паркінгів.",
    },
  },
  {
    id: "warsaw",
    cityName: "Warsaw",
    matchTerms: ["warsaw", "warszawa", "варшава"],
    publicTransitApp: {
      name: "Jakdojade",
      url: "https://jakdojade.pl/",
      note: {
        en: "Live tram, bus, and metro routing plus instant mobile ticket purchase across Poland.",
        uk: "Розклад трамваїв, автобусів і метро та миттєва купівля квитків по всій Польщі.",
      },
    },
    rideHailingApps: ["Bolt", "Uber", "FreeNow"],
    airportToCenter: {
      en: "SKM S2/S3 or KM train from Chopin Airport (~20 min, Zone 1 ticket ~€1) or Bus 175.",
      uk: "Поїзд SKM S2/S3 або KM з аеропорту Шопена (~20 хв, квиток зони 1 ~€1) або автобус 175.",
    },
    ticketPassTip: {
      en: "Weekend Group Ticket (up to 5 people, Fri 19:00 – Mon 08:00) is an unbeatable deal for crews.",
      uk: "Груповий квиток вихідного дня (до 5 осіб, Пт 19:00 – Пн 08:00) — супервигідний варіант для компанії.",
    },
    drivingTip: {
      en: "Paid street parking (SPPN) applies Mon–Fri 08:00–20:00; pay easily via mobile apps.",
      uk: "Платне паркування на вулицях (SPPN) діє Пн–Пт 08:00–20:00.",
    },
  },
  {
    id: "krakow",
    cityName: "Krakow",
    matchTerms: ["krakow", "kraków", "краків"],
    publicTransitApp: {
      name: "Jakdojade",
      url: "https://jakdojade.pl/",
      note: {
        en: "Real-time Krakow tram & bus navigation plus mobile ticket validation.",
        uk: "Навігація трамваями й автобусами Кракова та мобільні квитки.",
      },
    },
    rideHailingApps: ["Bolt", "Uber", "FreeNow"],
    airportToCenter: {
      en: "SKA1 airport train reaches Kraków Główny in 17 minutes (~€4); Bolt/Uber takes ~25 min.",
      uk: "Поїзд SKA1 доїжджає до Kraków Główny за 17 хв (~€4); Bolt/Uber займає ~25 хв.",
    },
    ticketPassTip: {
      en: "24h / 48h / 72h Zone I tickets cover all trams and buses across Krakow.",
      uk: "Квитки на 24/48/72 год у зоні I покривають усі трамваї й автобуси Кракова.",
    },
    drivingTip: {
      en: "Old Town (Stare Miasto) is pedestrian-restricted; use underground garages near Wawel or Galeria Krakowska.",
      uk: "Старе місто закрите для транзитного авто — користуйтеся підземними паркінгами біля Вавеля чи вокзалу.",
    },
  },
  {
    id: "athens",
    cityName: "Athens",
    matchTerms: ["athens", "афіни"],
    publicTransitApp: {
      name: "OASA Telematics",
      url: "https://www.oasa.gr/en/",
      note: {
        en: "Live Athens bus, trolley, tram, and metro arrivals + contactless tap-to-ride.",
        uk: "Розклад метро, трамваїв і автобусів Афін + безконтактна оплата карткою.",
      },
    },
    rideHailingApps: ["FreeNow", "Uber (Taxi)"],
    airportToCenter: {
      en: "Metro Line 3 direct to Syntagma (~40 min, €9) or X95 express bus 24/7 (€5.50). Official taxis have fixed flat fares.",
      uk: "Метро лінії 3 напряму до площі Синтагма (~40 хв, €9) або цілодобовий автобус X95 (€5.50).",
    },
    ticketPassTip: {
      en: "3-Day Tourist Ticket (€20) includes round-trip airport metro/bus plus unlimited city rides.",
      uk: "Туристичний квиток на 3 дні (€20) включає поїздку з/в аеропорт і безліміт по місту.",
    },
    drivingTip: {
      en: "Central Athens ring (Daktylios) has odd/even plate restrictions on weekdays; parking near Plaka is scarce.",
      uk: "У центрі діє обмеження Daktylios у будні; паркування біля Плаки дуже обмежене.",
    },
  },
  {
    id: "tokyo",
    cityName: "Tokyo",
    matchTerms: ["tokyo", "токіо"],
    publicTransitApp: {
      name: "Suica / PASMO + Google Maps",
      url: "https://www.jreast.co.jp/multi/en/pass/suica.html",
      note: {
        en: "Add a digital Suica or PASMO card directly in Apple Wallet for instant tap-and-go rail & subway.",
        uk: "Додайте цифрову картку Suica або PASMO в Apple Wallet для миттєвої оплати метро й поїздів.",
      },
    },
    rideHailingApps: ["GO Taxi", "Uber", "S.RIDE"],
    airportToCenter: {
      en: "Keikyu Line / Tokyo Monorail from Haneda (~20 min); Narita Express (N'EX) or Keisei Skyliner from Narita (~40–60 min).",
      uk: "Keikyu Line / Monorail з Ханеди (~20 хв); Narita Express або Keisei Skyliner з Наріти (~40–60 хв).",
    },
    ticketPassTip: {
      en: "Tokyo Subway 24h/48h/72h Ticket is great value if riding Tokyo Metro & Toei lines heavily.",
      uk: "Проїзний Tokyo Subway на 24/48/72 год вигідний для активних поїздок метро.",
    },
    drivingTip: {
      en: "International Driving Permit (1949 Geneva Convention) required; rail is faster and simpler inside Tokyo.",
      uk: "Для авто потрібні міжнародні права (Женевська конвенція 1949), але в Токіо залізниця значно зручніша.",
    },
  },
];

export function findCityTransitGuide(locationSummary: string): CityTransitGuide | null {
  const normalized = locationSummary.trim().toLowerCase();
  if (!normalized) return null;
  for (const guide of CITY_TRANSIT_GUIDES) {
    if (guide.matchTerms.some((term) => normalized.includes(term))) {
      return guide;
    }
  }
  return null;
}
