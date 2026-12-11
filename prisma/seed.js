import bcrypt from 'bcryptjs';
import { env } from '../src/config/env.js';
import { prisma } from '../src/config/prisma.js';

const posterBaseUrl = `http://localhost:${env.PORT}/posters`;

const WIKI_API = 'https://en.wikipedia.org/w/api.php';
const WIKI_HEADERS = { 'User-Agent': 'movie-catalog-seed/1.0 (educational project)' };

// Exact English Wikipedia article for every poster slug.
// The poster is the article's lead image.
const WIKI_ARTICLES = {
  'inception': 'Inception',
  'the-dark-knight': 'The Dark Knight',
  'interstellar': 'Interstellar (film)',
  'pulp-fiction': 'Pulp Fiction',
  'parasite': 'Parasite (2019 film)',
  'spirited-away': 'Spirited Away',
  'reservoir-dogs': 'Reservoir Dogs',
  'inglourious-basterds': 'Inglourious Basterds',
  'django-unchained': 'Django Unchained',
  'memories-of-murder': 'Memories of Murder',
  'snowpiercer': 'Snowpiercer',
  'princess-mononoke': 'Princess Mononoke',
  'howls-moving-castle': "Howl's Moving Castle (film)",
  'my-neighbor-totoro': 'My Neighbor Totoro',
  'arrival': 'Arrival (film)',
  'blade-runner-2049': 'Blade Runner 2049',
  'dune': 'Dune (2021 film)',
  'dune-part-two': 'Dune: Part Two',
  'sicario': 'Sicario (2015 film)',
  'goodfellas': 'Goodfellas',
  'taxi-driver': 'Taxi Driver',
  'the-departed': 'The Departed',
  'shutter-island': 'Shutter Island (film)',
  'alien': 'Alien (film)',
  'blade-runner': 'Blade Runner',
  'gladiator': 'Gladiator (2000 film)',
  'the-martian': 'The Martian (film)',
  'se7en': 'Seven (1995 film)',
  'fight-club': 'Fight Club',
  'zodiac': 'Zodiac (film)',
  'the-social-network': 'The Social Network',
  '2001-a-space-odyssey': '2001: A Space Odyssey (film)',
  'the-shining': 'The Shining (film)',
  'jurassic-park': 'Jurassic Park (film)',
  'schindlers-list': "Schindler's List",
  'saving-private-ryan': 'Saving Private Ryan',
  'the-godfather': 'The Godfather',
  'the-godfather-part-ii': 'The Godfather Part II',
  'lotr-fellowship': 'The Lord of the Rings: The Fellowship of the Ring',
  'lotr-return-of-the-king': 'The Lord of the Rings: The Return of the King',
  'terminator-2': 'Terminator 2: Judgment Day',
  'grand-budapest-hotel': 'The Grand Budapest Hotel',
  'shawshank-redemption': 'The Shawshank Redemption',
  'no-country-for-old-men': 'No Country for Old Men (film)',
  'fargo': 'Fargo (1996 film)',
  'breaking-bad': 'Breaking Bad',
  'chernobyl': 'Chernobyl (miniseries)',
  'better-call-saul': 'Better Call Saul',
};

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Asks Wikipedia for the lead images of up to 50 articles in ONE request.
// Returns Map<requested title, image URL>.
async function fetchWikipediaImages(titles) {
  const params = new URLSearchParams({
    action: 'query',
    format: 'json',
    formatversion: '2',
    redirects: '1',
    prop: 'pageimages',
    piprop: 'thumbnail',
    pithumbsize: '500',
    pilicense: 'any', // posters are non-free images, excluded by default
    pilimit: '50',
    titles: titles.join('|'),
  });

  const MAX_ATTEMPTS = 5;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    if (attempt > 1) await sleep(2000 * attempt);
    try {
      const res = await fetch(`${WIKI_API}?${params}`, {
        headers: WIKI_HEADERS,
        signal: AbortSignal.timeout(20000),
      });
      if (!res.ok) {
        console.warn(`  Wikipedia answered ${res.status}, retrying (${attempt}/${MAX_ATTEMPTS})...`);
        continue;
      }
      const data = await res.json();

      // Follow title normalization and redirects back to the title we asked for.
      const back = new Map();
      for (const { from, to } of [...(data.query?.normalized || []), ...(data.query?.redirects || [])]) {
        back.set(to, back.get(from) || from);
      }
      const result = new Map();
      for (const page of data.query?.pages || []) {
        if (page.thumbnail?.source) {
          result.set(back.get(page.title) || page.title, page.thumbnail.source);
        }
      }
      return result;
    } catch (err) {
      console.warn(`  Wikipedia request failed: ${err.message} (${attempt}/${MAX_ATTEMPTS})`);
    }
  }
  return new Map();
}

async function loadPosterUrls() {
  const titles = Object.values(WIKI_ARTICLES);
  const images = await fetchWikipediaImages(titles);
  const urls = new Map();
  for (const [slug, title] of Object.entries(WIKI_ARTICLES)) {
    const url = images.get(title);
    if (url) {
      urls.set(slug, url);
    } else {
      console.warn(`No Wikipedia poster for "${title}", using local /posters/${slug}.svg`);
    }
  }
  console.log(`Wikipedia posters found: ${urls.size}/${titles.length}`);
  return urls;
}

function posterUrlFor(posterUrls, slug) {
  return posterUrls.get(slug) || `${posterBaseUrl}/${slug}.svg`;
}

const GENRES = [
  { name: 'Drama', description: 'Истории о человеческих чувствах, характерах и жизненных конфликтах.' },
  { name: 'Sci-Fi', description: 'Фантастические сюжеты о науке, технологиях будущего и космосе.' },
  { name: 'Crime', description: 'Криминальные истории о преступлениях, расследованиях и преступном мире.' },
  { name: 'Thriller', description: 'Напряжённые сюжеты с интригой, тайнами и высокими ставками.' },
  { name: 'Comedy', description: 'Лёгкие и остроумные истории, созданные для хорошего настроения.' },
  { name: 'Animation', description: 'Анимационные полнометражные фильмы и сериалы.' },
  { name: 'Fantasy', description: 'Волшебные миры с магией, мифами и сверхъестественными явлениями.' },
  { name: 'Action', description: 'Динамичные фильмы с погонями, трюками и напряжёнными сценами.' },
];

const DIRECTORS = [
  { name: 'Christopher Nolan', country: 'Великобритания', birthYear: 1970 },
  { name: 'Quentin Tarantino', country: 'США', birthYear: 1963 },
  { name: 'Bong Joon-ho', country: 'Южная Корея', birthYear: 1969 },
  { name: 'Hayao Miyazaki', country: 'Япония', birthYear: 1941 },
  { name: 'Vince Gilligan', country: 'США', birthYear: 1967 },
  { name: 'Johan Renck', country: 'Швеция', birthYear: 1966 },
  { name: 'Denis Villeneuve', country: 'Канада', birthYear: 1967 },
  { name: 'Martin Scorsese', country: 'США', birthYear: 1942 },
  { name: 'Ridley Scott', country: 'Великобритания', birthYear: 1937 },
  { name: 'David Fincher', country: 'США', birthYear: 1962 },
  { name: 'Stanley Kubrick', country: 'США', birthYear: 1928 },
  { name: 'Steven Spielberg', country: 'США', birthYear: 1946 },
  { name: 'Francis Ford Coppola', country: 'США', birthYear: 1939 },
  { name: 'Peter Jackson', country: 'Новая Зеландия', birthYear: 1961 },
  { name: 'James Cameron', country: 'Канада', birthYear: 1954 },
  { name: 'Wes Anderson', country: 'США', birthYear: 1969 },
  { name: 'Frank Darabont', country: 'США', birthYear: 1959 },
  { name: 'Joel Coen', country: 'США', birthYear: 1954 },
];

const FILMS = [
  {
    title: 'Inception',
    description: 'Начало: профессиональный вор похищает секреты через сны и получает шанс на искупление, если внедрит идею в подсознание.',
    releaseYear: 2010,
    durationMin: 148,
    posterSlug: 'inception',
    directorName: 'Christopher Nolan',
    genres: ['Sci-Fi', 'Action', 'Thriller'],
  },
  {
    title: 'The Dark Knight',
    description: 'Тёмный рыцарь: Бэтмен сталкивается с безжалостным Джокером, который погружает Готэм в хаос и проверяет границы справедливости.',
    releaseYear: 2008,
    durationMin: 152,
    posterSlug: 'the-dark-knight',
    directorName: 'Christopher Nolan',
    genres: ['Action', 'Crime', 'Drama'],
  },
  {
    title: 'Interstellar',
    description: 'Интерстеллар: команда исследователей отправляется через червоточину в далёкий космос, чтобы найти новый дом для человечества.',
    releaseYear: 2014,
    durationMin: 169,
    posterSlug: 'interstellar',
    directorName: 'Christopher Nolan',
    genres: ['Sci-Fi', 'Drama'],
  },
  {
    title: 'Pulp Fiction',
    description: 'Криминальное чтиво: судьбы двух гангстеров, боксёра и пары грабителей переплетаются в четырёх ироничных криминальных новеллах.',
    releaseYear: 1994,
    durationMin: 154,
    posterSlug: 'pulp-fiction',
    directorName: 'Quentin Tarantino',
    genres: ['Crime', 'Drama'],
  },
  {
    title: 'Parasite',
    description: 'Паразиты: бедная семья постепенно устраивается в дом богатых хозяев, но хрупкий баланс оборачивается непредсказуемой трагедией.',
    releaseYear: 2019,
    durationMin: 132,
    posterSlug: 'parasite',
    directorName: 'Bong Joon-ho',
    genres: ['Thriller', 'Drama', 'Comedy'],
  },
  {
    title: 'Spirited Away',
    description: 'Унесённые призраками: переезжая в новый город, девочка Тихиро попадает в загадочный мир духов и пытается спасти родителей.',
    releaseYear: 2001,
    durationMin: 125,
    posterSlug: 'spirited-away',
    directorName: 'Hayao Miyazaki',
    genres: ['Animation', 'Fantasy'],
  },
  {
    title: 'Reservoir Dogs',
    description: 'Бешеные псы: после провального ограбления ювелирного магазина выжившие бандиты пытаются выяснить, кто из них информатор.',
    releaseYear: 1992,
    durationMin: 99,
    posterSlug: 'reservoir-dogs',
    directorName: 'Quentin Tarantino',
    genres: ['Crime', 'Thriller'],
  },
  {
    title: 'Inglourious Basterds',
    description: 'Бесславные ублюдки: в оккупированной Франции отряд диверсантов и владелица кинотеатра готовят дерзкое покушение.',
    releaseYear: 2009,
    durationMin: 153,
    posterSlug: 'inglourious-basterds',
    directorName: 'Quentin Tarantino',
    genres: ['Action', 'Drama'],
  },
  {
    title: 'Django Unchained',
    description: 'Джанго освобождённый: с помощью охотника за головами освобождённый раб отправляется спасать жену от жестокого плантатора.',
    releaseYear: 2012,
    durationMin: 165,
    posterSlug: 'django-unchained',
    directorName: 'Quentin Tarantino',
    genres: ['Action', 'Drama'],
  },
  {
    title: 'Memories of Murder',
    description: 'Воспоминания об убийстве: два детектива в корейской провинции расследуют серию загадочных преступлений в конце 1980-х.',
    releaseYear: 2003,
    durationMin: 132,
    posterSlug: 'memories-of-murder',
    directorName: 'Bong Joon-ho',
    genres: ['Crime', 'Drama', 'Thriller'],
  },
  {
    title: 'Snowpiercer',
    description: 'Сквозь снег: после глобального похолодания остатки человечества выживают в гигантском поезде, разделённом на жёсткие классы.',
    releaseYear: 2013,
    durationMin: 126,
    posterSlug: 'snowpiercer',
    directorName: 'Bong Joon-ho',
    genres: ['Action', 'Sci-Fi', 'Drama'],
  },
  {
    title: 'Princess Mononoke',
    description: 'Принцесса Мононоке: юный воин ищет исцеление от проклятия и оказывается между духами древнего леса и промышленным городом.',
    releaseYear: 1997,
    durationMin: 134,
    posterSlug: 'princess-mononoke',
    directorName: 'Hayao Miyazaki',
    genres: ['Animation', 'Fantasy', 'Action'],
  },
  {
    title: 'Howl’s Moving Castle',
    description: 'Ходячий замок: заколдованная девушкой-ведьмой Софи превращается в старуху и находит приют в волшебном замке мага Хаула.',
    releaseYear: 2004,
    durationMin: 119,
    posterSlug: 'howls-moving-castle',
    directorName: 'Hayao Miyazaki',
    genres: ['Animation', 'Fantasy'],
  },
  {
    title: 'My Neighbor Totoro',
    description: 'Мой сосед Тоторо: две сестры переезжают в деревню и знакомятся с добрыми лесными духами во главе с огромным Тоторо.',
    releaseYear: 1988,
    durationMin: 86,
    posterSlug: 'my-neighbor-totoro',
    directorName: 'Hayao Miyazaki',
    genres: ['Animation', 'Fantasy'],
  },
  {
    title: 'Arrival',
    description: 'Прибытие: лингвист пытается расшифровать язык загадочных пришельцев, чьи корабли появились в двенадцати точках Земли.',
    releaseYear: 2016,
    durationMin: 116,
    posterSlug: 'arrival',
    directorName: 'Denis Villeneuve',
    genres: ['Sci-Fi', 'Drama'],
  },
  {
    title: 'Blade Runner 2049',
    description: 'Бегущий по лезвию 2049: офицер полиции раскрывает давнюю тайну и отправляется на поиски исчезнувшего Рика Декарда.',
    releaseYear: 2017,
    durationMin: 164,
    posterSlug: 'blade-runner-2049',
    directorName: 'Denis Villeneuve',
    genres: ['Sci-Fi', 'Action', 'Thriller'],
  },
  {
    title: 'Dune',
    description: 'Дюна: благородный дом Атрейдесов оказывается в центре борьбы за пустынную планету Арракис и самый ценный ресурс вселенной.',
    releaseYear: 2021,
    durationMin: 155,
    posterSlug: 'dune',
    directorName: 'Denis Villeneuve',
    genres: ['Sci-Fi', 'Action', 'Drama'],
  },
  {
    title: 'Dune: Part Two',
    description: 'Дюна: Часть вторая: Пол Атрейдес объединяется с фрименами, чтобы отомстить за гибель семьи и предотвратить войну.',
    releaseYear: 2024,
    durationMin: 166,
    posterSlug: 'dune-part-two',
    directorName: 'Denis Villeneuve',
    genres: ['Sci-Fi', 'Action', 'Drama'],
  },
  {
    title: 'Sicario',
    description: 'Убийца: принципиальный агент ФБР участвует в спецоперации на границе с Мексикой, где стираются границы закона.',
    releaseYear: 2015,
    durationMin: 121,
    posterSlug: 'sicario',
    directorName: 'Denis Villeneuve',
    genres: ['Action', 'Crime', 'Thriller'],
  },
  {
    title: 'Goodfellas',
    description: 'Славные парни: взлёт и падение Генри Хилла, который с юности мечтал стать гангстером в нью-йоркском криминальном клане.',
    releaseYear: 1990,
    durationMin: 145,
    posterSlug: 'goodfellas',
    directorName: 'Martin Scorsese',
    genres: ['Crime', 'Drama'],
  },
  {
    title: 'Taxi Driver',
    description: 'Таксист: одинокий ветеран работает в ночную смену на улицах Нью-Йорка, всё глубже погружаясь в отчуждение и гнев.',
    releaseYear: 1976,
    durationMin: 114,
    posterSlug: 'taxi-driver',
    directorName: 'Martin Scorsese',
    genres: ['Crime', 'Drama'],
  },
  {
    title: 'The Departed',
    description: 'Отступники: полицейский под прикрытием и информатор мафии в полиции пытаются вычислить друг друга в Бостоне.',
    releaseYear: 2006,
    durationMin: 151,
    posterSlug: 'the-departed',
    directorName: 'Martin Scorsese',
    genres: ['Crime', 'Drama', 'Thriller'],
  },
  {
    title: 'Shutter Island',
    description: 'Остров проклятых: судебный пристав расследует таинственное исчезновение пациентки из клиники на закрытом острове.',
    releaseYear: 2010,
    durationMin: 138,
    posterSlug: 'shutter-island',
    directorName: 'Martin Scorsese',
    genres: ['Thriller', 'Drama'],
  },
  {
    title: 'Alien',
    description: 'Чужой: экипаж грузового звездолёта принимает сигнал бедствия с неизвестной планеты и сталкивается со смертельным хищником.',
    releaseYear: 1979,
    durationMin: 117,
    posterSlug: 'alien',
    directorName: 'Ridley Scott',
    genres: ['Sci-Fi', 'Thriller'],
  },
  {
    title: 'Blade Runner',
    description: 'Бегущий по лезвию: в мрачном Лос-Анджелесе будущего детектив должен выследить сбежавших репликантов.',
    releaseYear: 1982,
    durationMin: 117,
    posterSlug: 'blade-runner',
    directorName: 'Ridley Scott',
    genres: ['Sci-Fi', 'Thriller', 'Drama'],
  },
  {
    title: 'Gladiator',
    description: 'Гладиатор: преданный римский полководец становится рабом и выходит на арену Колизея, чтобы отомстить узурпатору.',
    releaseYear: 2000,
    durationMin: 155,
    posterSlug: 'gladiator',
    directorName: 'Ridley Scott',
    genres: ['Action', 'Drama'],
  },
  {
    title: 'The Martian',
    description: 'Марсианин: после бури астронавт остаётся один на Марсе и применяет научную смекалку, чтобы дождаться спасения.',
    releaseYear: 2015,
    durationMin: 144,
    posterSlug: 'the-martian',
    directorName: 'Ridley Scott',
    genres: ['Sci-Fi', 'Drama'],
  },
  {
    title: 'Se7en',
    description: 'Семь: двое детективов идут по следу изощрённого преступника, использующего семь смертных грехов как сценарий.',
    releaseYear: 1995,
    durationMin: 127,
    posterSlug: 'se7en',
    directorName: 'David Fincher',
    genres: ['Crime', 'Drama', 'Thriller'],
  },
  {
    title: 'Fight Club',
    description: 'Бойцовский клуб: уставший от рутины клерк и харизматичный бунтарь создают подпольный клуб, который выходит из-под контроля.',
    releaseYear: 1999,
    durationMin: 139,
    posterSlug: 'fight-club',
    directorName: 'David Fincher',
    genres: ['Drama', 'Thriller'],
  },
  {
    title: 'Zodiac',
    description: 'Зодиак: журналисты и сыщики Сан-Франциско годами пытаются раскрыть личность неуловимого убийцы, присылающего шифры в прессу.',
    releaseYear: 2007,
    durationMin: 157,
    posterSlug: 'zodiac',
    directorName: 'David Fincher',
    genres: ['Crime', 'Drama', 'Thriller'],
  },
  {
    title: 'The Social Network',
    description: 'Социальная сеть: история создания Facebook в стенах Гарварда и громких судебных споров между основателями.',
    releaseYear: 2010,
    durationMin: 120,
    posterSlug: 'the-social-network',
    directorName: 'David Fincher',
    genres: ['Drama'],
  },
  {
    title: '2001: A Space Odyssey',
    description: 'Космическая одиссея 2001 года: после находки загадочного монолита на Луне экспедиция с бортовым ИИ HAL-9000 летит к Юпитеру.',
    releaseYear: 1968,
    durationMin: 149,
    posterSlug: '2001-a-space-odyssey',
    directorName: 'Stanley Kubrick',
    genres: ['Sci-Fi', 'Drama'],
  },
  {
    title: 'The Shining',
    description: 'Сияние: семья остаётся на зиму в пустом горном отеле «Оверлук», где зловещая атмосфера сводит отца с ума.',
    releaseYear: 1980,
    durationMin: 146,
    posterSlug: 'the-shining',
    directorName: 'Stanley Kubrick',
    genres: ['Drama', 'Thriller'],
  },
  {
    title: 'Jurassic Park',
    description: 'Парк Юрского периода: учёные приезжают на остров с клонированными динозаврами, но система безопасности даёт сбой.',
    releaseYear: 1993,
    durationMin: 127,
    posterSlug: 'jurassic-park',
    directorName: 'Steven Spielberg',
    genres: ['Sci-Fi', 'Action', 'Thriller'],
  },
  {
    title: 'Schindler’s List',
    description: 'Список Шиндлера: реальная история промышленника Оскара Шиндлера, спасшего более тысячи жизней во время Второй мировой войны.',
    releaseYear: 1993,
    durationMin: 195,
    posterSlug: 'schindlers-list',
    directorName: 'Steven Spielberg',
    genres: ['Drama'],
  },
  {
    title: 'Saving Private Ryan',
    description: 'Спасти рядового Райана: после высадки в Нормандии отряд солдат получает приказ разыскать и вернуть домой последнего выжившего брата.',
    releaseYear: 1998,
    durationMin: 169,
    posterSlug: 'saving-private-ryan',
    directorName: 'Steven Spielberg',
    genres: ['Action', 'Drama'],
  },
  {
    title: 'The Godfather',
    description: 'Крёстный отец: глава могущественного клана Корлеоне передаёт управление семейной империей своему младшему сыну Майклу.',
    releaseYear: 1972,
    durationMin: 175,
    posterSlug: 'the-godfather',
    directorName: 'Francis Ford Coppola',
    genres: ['Crime', 'Drama'],
  },
  {
    title: 'The Godfather Part II',
    description: 'Крёстный отец 2: история становления молодого Вито Корлеоне переплетается с попытками Майкла удержать власть семьи.',
    releaseYear: 1974,
    durationMin: 202,
    posterSlug: 'the-godfather-part-ii',
    directorName: 'Francis Ford Coppola',
    genres: ['Crime', 'Drama'],
  },
  {
    title: 'The Lord of the Rings: The Fellowship of the Ring',
    description: 'Братство Кольца: хоббит Фродо и восемь спутников отправляются в опасный поход, чтобы уничтожить Кольцо Всевластья.',
    releaseYear: 2001,
    durationMin: 178,
    posterSlug: 'lotr-fellowship',
    directorName: 'Peter Jackson',
    genres: ['Fantasy', 'Action', 'Drama'],
  },
  {
    title: 'The Lord of the Rings: The Return of the King',
    description: 'Возвращение короля: решающая битва за Средиземье, пока Фродо и Сэм из последних сил приближаются к Роковой горе.',
    releaseYear: 2003,
    durationMin: 201,
    posterSlug: 'lotr-return-of-the-king',
    directorName: 'Peter Jackson',
    genres: ['Fantasy', 'Action', 'Drama'],
  },
  {
    title: 'Terminator 2: Judgment Day',
    description: 'Терминатор 2: Судный день: перепрограммированный киборг должен защитить юного Джона Коннора от совершенного убийцы из будущего.',
    releaseYear: 1991,
    durationMin: 137,
    posterSlug: 'terminator-2',
    directorName: 'James Cameron',
    genres: ['Action', 'Sci-Fi', 'Thriller'],
  },
  {
    title: 'The Grand Budapest Hotel',
    description: 'Отель «Гранд Будапешт»: эксцентричный консьерж Густав и его юный ученик оказываются в центре охоты за старинным наследством.',
    releaseYear: 2014,
    durationMin: 99,
    posterSlug: 'grand-budapest-hotel',
    directorName: 'Wes Anderson',
    genres: ['Comedy', 'Drama'],
  },
  {
    title: 'The Shawshank Redemption',
    description: 'Побег из Шоушенка: несправедливо осуждённый банкир находит дружбу и надежду за стенами суровой тюрьмы.',
    releaseYear: 1994,
    durationMin: 142,
    posterSlug: 'shawshank-redemption',
    directorName: 'Frank Darabont',
    genres: ['Drama'],
  },
  {
    title: 'No Country for Old Men',
    description: 'Старикам тут не место: случайная находка чемодана с деньгами в техасской пустыне запускает смертельную погоню.',
    releaseYear: 2007,
    durationMin: 122,
    posterSlug: 'no-country-for-old-men',
    directorName: 'Joel Coen',
    genres: ['Crime', 'Drama', 'Thriller'],
  },
  {
    title: 'Fargo',
    description: 'Фарго: неудачная афера автодилера из Миннесоты оборачивается цепью нелепых и жестоких преступлений среди снежных равнин.',
    releaseYear: 1996,
    durationMin: 98,
    posterSlug: 'fargo',
    directorName: 'Joel Coen',
    genres: ['Crime', 'Drama', 'Comedy'],
  },
];

const SERIES_LIST = [
  {
    title: 'Breaking Bad',
    description: 'Во все тяжкие: школьный учитель химии, узнав о тяжёлом диагнозе, решает обеспечить семью опасным криминальным бизнесом.',
    startYear: 2008,
    endYear: 2013,
    seasonsCount: 5,
    episodesCount: 62,
    status: 'ended',
    posterSlug: 'breaking-bad',
    directorName: 'Vince Gilligan',
    genres: ['Crime', 'Drama', 'Thriller'],
  },
  {
    title: 'Chernobyl',
    description: 'Чернобыль: художественная реконструкция событий 1986 года, ликвидации последствий аварии на ЧАЭС и поиска причин катастрофы.',
    startYear: 2019,
    endYear: 2019,
    seasonsCount: 1,
    episodesCount: 5,
    status: 'ended',
    posterSlug: 'chernobyl',
    directorName: 'Johan Renck',
    genres: ['Drama', 'Thriller'],
  },
  {
    title: 'Better Call Saul',
    description: 'Лучше звоните Солу: история превращения скромного адвоката Джимми Макгилла в знаменитого защитника преступного мира.',
    startYear: 2015,
    endYear: 2022,
    seasonsCount: 6,
    episodesCount: 63,
    status: 'ended',
    posterSlug: 'better-call-saul',
    directorName: 'Vince Gilligan',
    genres: ['Crime', 'Drama'],
  },
];

async function upsertUser({ email, name, password, role }) {
  const normalizedEmail = email.trim().toLowerCase();
  const passwordHash = await bcrypt.hash(password, env.BCRYPT_SALT_ROUNDS); // Хешируем с bcrypt

  return prisma.user.upsert({
    where: { email: normalizedEmail },
    update: { name, role, passwordHash },
    create: {
      email: normalizedEmail,
      name,
      role,
      passwordHash,
    },
    select: { id: true, email: true, name: true, role: true },
  });
}

async function upsertDirector({ name, country, birthYear }) {
  const existing = await prisma.director.findFirst({
    where: { name },
  });

  if (existing) {
    return prisma.director.update({
      where: { id: existing.id },
      data: { country, birthYear },
    });
  }

  return prisma.director.create({
    data: { name, country, birthYear },
  });
}

async function main() {
  if (!env.ADMIN_EMAIL || !env.ADMIN_PASSWORD || !env.ADMIN_NAME) {
    throw new Error('ADMIN_EMAIL, ADMIN_PASSWORD, and ADMIN_NAME must be set in .env to run seed');
  }

  const adminUser = await upsertUser({
    email: env.ADMIN_EMAIL,
    name: env.ADMIN_NAME,
    password: env.ADMIN_PASSWORD,
    role: 'admin',
  });

  const testUser1 = await upsertUser({
    email: 'user@example.com',
    name: 'Test User',
    password: 'User12345!',
    role: 'user',
  });

  const testUser2 = await upsertUser({
    email: 'user2@example.com',
    name: 'Second User',
    password: 'User12345!',
    role: 'user',
  });

  const posterUrls = await loadPosterUrls();

  const genreMap = new Map();
  for (const genreData of GENRES) {
    const genre = await prisma.genre.upsert({
      where: { name: genreData.name },
      update: { description: genreData.description },
      create: genreData,
    });
    genreMap.set(genre.name, genre.id);
  }

  const directorMap = new Map();
  for (const directorData of DIRECTORS) {
    const director = await upsertDirector(directorData);
    directorMap.set(director.name, director.id);
  }

  const filmMap = new Map();
  for (const filmData of FILMS) {
    const directorId = directorMap.get(filmData.directorName);
    const genreIds = filmData.genres.map((name) => genreMap.get(name));
    const posterUrl = posterUrlFor(posterUrls, filmData.posterSlug);

    const film = await prisma.film.upsert({
      where: {
        title_releaseYear: {
          title: filmData.title,
          releaseYear: filmData.releaseYear,
        },
      },
      update: {
        description: filmData.description,
        durationMin: filmData.durationMin,
        posterUrl,
        directorId,
        genres: {
          deleteMany: {},
          create: genreIds.map((genreId) => ({ genreId })),
        },
      },
      create: {
        title: filmData.title,
        description: filmData.description,
        releaseYear: filmData.releaseYear,
        durationMin: filmData.durationMin,
        posterUrl,
        directorId,
        genres: {
          create: genreIds.map((genreId) => ({ genreId })),
        },
      },
    });
    filmMap.set(film.title, film.id);
  }

  const seriesMap = new Map();
  for (const seriesData of SERIES_LIST) {
    const directorId = directorMap.get(seriesData.directorName);
    const genreIds = seriesData.genres.map((name) => genreMap.get(name));
    const posterUrl = posterUrlFor(posterUrls, seriesData.posterSlug);

    const series = await prisma.series.upsert({
      where: {
        title_startYear: {
          title: seriesData.title,
          startYear: seriesData.startYear,
        },
      },
      update: {
        description: seriesData.description,
        endYear: seriesData.endYear,
        seasonsCount: seriesData.seasonsCount,
        episodesCount: seriesData.episodesCount,
        status: seriesData.status,
        posterUrl,
        directorId,
        genres: {
          deleteMany: {},
          create: genreIds.map((genreId) => ({ genreId })),
        },
      },
      create: {
        title: seriesData.title,
        description: seriesData.description,
        startYear: seriesData.startYear,
        endYear: seriesData.endYear,
        seasonsCount: seriesData.seasonsCount,
        episodesCount: seriesData.episodesCount,
        status: seriesData.status,
        posterUrl,
        directorId,
        genres: {
          create: genreIds.map((genreId) => ({ genreId })),
        },
      },
    });
    seriesMap.set(series.title, series.id);
  }

  const filmRatings = [
    { userId: testUser1.id, filmId: filmMap.get('Inception'), score: 9, comment: 'Захватывающий шедевр о многослойных снах.' },
    { userId: testUser1.id, filmId: filmMap.get('Pulp Fiction'), score: 8, comment: 'Культовые диалоги и блестящий монтаж.' },
    { userId: testUser2.id, filmId: filmMap.get('Inception'), score: 8, comment: 'Отличная идея, саундтрек и визуал.' },
    { userId: testUser2.id, filmId: filmMap.get('Parasite'), score: 9, comment: 'Острая сатира с неожиданным поворотом.' },
  ];

  for (const rating of filmRatings) {
    await prisma.rating.upsert({
      where: {
        userId_filmId: {
          userId: rating.userId,
          filmId: rating.filmId,
        },
      },
      update: {
        score: rating.score,
        comment: rating.comment,
      },
      create: rating,
    });
  }

  const seriesRatings = [
    { userId: testUser1.id, seriesId: seriesMap.get('Breaking Bad'), score: 10, comment: 'Эталонное развитие главного героя.' },
  ];

  for (const rating of seriesRatings) {
    await prisma.rating.upsert({
      where: {
        userId_seriesId: {
          userId: rating.userId,
          seriesId: rating.seriesId,
        },
      },
      update: {
        score: rating.score,
        comment: rating.comment,
      },
      create: rating,
    });
  }

  const [usersCount, genresCount, directorsCount, filmsCount, seriesCount, ratingsCount] = await Promise.all([
    prisma.user.count(),
    prisma.genre.count(),
    prisma.director.count(),
    prisma.film.count(),
    prisma.series.count(),
    prisma.rating.count(),
  ]);

  console.log(
    `Seed completed. Users: ${usersCount}, Genres: ${genresCount}, Directors: ${directorsCount}, Films: ${filmsCount}, Series: ${seriesCount}, Ratings: ${ratingsCount}`,
  );
  console.log(`Test accounts: admin=${adminUser.email}, user=${testUser1.email}, user2=${testUser2.email}`);
}

try {
  await main();
} catch (err) {
  console.error('Seed failed:', err);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
