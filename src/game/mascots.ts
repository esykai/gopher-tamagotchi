import gopher from '../assets/mascots/gopher.webp';
import gopherFace from '../assets/mascots/gopher-face.webp';
import owl from '../assets/mascots/owl.webp';
import android from '../assets/mascots/android.webp';
import cube from '../assets/mascots/cube.webp';
import bird from '../assets/mascots/bird.webp';
import cat from '../assets/mascots/cat.webp';
import dba from '../assets/mascots/dba.webp';
import snake from '../assets/mascots/snake.webp';
import ds from '../assets/mascots/ds.webp';

export const GOPHER = {
  name: 'Гофер',
  sprite: gopher,
  face: gopherFace,
};

export type MascotId = 'owl' | 'cat' | 'android' | 'cube' | 'bird' | 'dba' | 'snake' | 'ds';

export interface Mascot {
  id: MascotId;
  name: string;
  role: string;
  img: string;
  bg: string;
  accent: string;
  quip: string;
  greeting: string;
  bubbles: string[];
  index: string;
}

/**
 * Соседи Гофера. Все картинки — маскоты, спарсенные с avito.tech
 * (страницы «Кто мы» и главная), и оптимизированные в WebP.
 */
export const MASCOTS: Mascot[] = [
  {
    id: 'owl',
    name: 'Сова',
    role: 'Тимлид',
    img: owl,
    bg: '#f2d7a0',
    accent: '#8a4b12',
    quip: 'Следит за дедлайнами и ревью. Иногда поглядывает и на твой вайб.',
    greeting: 'Сова-тимлид прилетела на ревью.',
    bubbles: ['РЕВЬЮ В 10!', 'ГДЕ ДЕДЛАЙН?', 'LGTM, ПОЧТИ', 'ЕЩЁ РАЗОК?', 'ГДЕ ТИКЕТ?', 'СТЕНДАП В 11', 'БЛОКЕР ЕСТЬ?', 'СПРИНТ ГОРИТ', 'ПРИОРИТЕТЫ?', 'ОК, В БЭКЛОГ'],
    index: '01',
  },
  {
    id: 'cat',
    name: 'Кот',
    role: 'QA-инженер',
    img: cat,
    bg: '#c5efcf',
    accent: '#1f7a52',
    quip: 'Находит баги даже там, где разработчик уже поставил галочку «проверено».',
    greeting: 'Кот-QA пришёл с лупой на охоту за багами.',
    bubbles: ['А ТЕСТЫ ГДЕ?', 'БАГ ПОЙМАН!', 'А ЕСЛИ ТАК?', 'КРИТИЧНО!', 'ГДЕ ШАГИ?', 'РЕГРЕСС ЖДЁТ', 'ЗЕЛЁНЫЙ ПРОГОН', 'EDGE CASE!', 'БАГ В ПРОДЕ!', 'ЕЩЁ ОДИН ТЕСТ'],
    index: '02',
  },
  {
    id: 'android',
    name: 'Дроид',
    role: 'Android-разработчик',
    img: android,
    bg: '#b9e8ff',
    accent: '#0b5a82',
    quip: 'Собирает APK быстрее, чем ты успеваешь найти зарядку.',
    greeting: 'Дроид-разработчик пришёл с новым билдом.',
    bubbles: ['APK СОБРАН', 'GRADLE ЖДЁТ', 'MIN SDK 24', 'KOTLIN? JAVA?', 'COROUTINE OK', 'LINT ЧИСТ', 'VIEWMODEL OK', 'JETPACK В ДЕЛЕ', 'LOGCAT МОЛЧИТ', 'ANR? НЕ СЕЙЧАС'],
    index: '03',
  },
  {
    id: 'cube',
    name: 'Кубик',
    role: 'Фронтендер',
    img: cube,
    bg: '#ffca8a',
    accent: '#853800',
    quip: 'Верстает в четыре руки. Попробуй успеть за ним.',
    greeting: 'Кубик-фронтендер пришёл потыкать в вёрстку.',
    bubbles: ['FLEX ВЛЕВО', 'PIXEL PERFECT', 'ГДЕ МАКЕТ?', 'HOVER OK', 'Z-INDEX? ОЙ', 'GRID РОВНЫЙ', 'АДАПТИВ ОК', 'HOOKS ЖИВЫ', 'LIGHTHOUSE 100', 'A11Y OK'],
    index: '04',
  },
  {
    id: 'bird',
    name: 'Птиц',
    role: 'iOS-разработчик',
    img: bird,
    bg: '#ffb9bd',
    accent: '#9c272c',
    quip: 'Пишет на Swift для iPhone. Зарядку всё равно ищи сам.',
    greeting: 'Птиц-iOS-разработчик прилетел с релизом.',
    bubbles: ['SWIFT OK', 'XCODE ЖРЁТ', 'TESTFLIGHT!', 'ARC, ПРИВЕТ', 'UIKIT? SWIFTUI!', 'SPM СОБРАЛ', 'SIMULATOR OK', 'FACE ID OK', 'DARK MODE OK', 'APP STORE ЖДЁТ'],
    index: '05',
  },
  {
    id: 'dba',
    name: 'Кибер-кит',
    role: 'DBA-инженер',
    img: dba,
    bg: '#c9dcff',
    accent: '#234a8a',
    quip: 'Следит за базами данных и не даёт запросам разбежаться.',
    greeting: 'Кибер-кит-DBA приплыл проверить базы.',
    bubbles: ['EXPLAIN ЭТО', 'ИНДЕКС ЕСТЬ', 'БЭКАП СНЯТ', 'БАЗА ЖИВА', 'SELECT *? ОЙ', 'VACUUM ЖДЁТ', 'DEADLOCK? НЕТ', 'REPLICA OK', 'JOIN БОЛИТ', 'COMMIT ПРОШЁЛ'],
    index: '06',
  },
  {
    id: 'snake',
    name: 'Змей',
    role: 'Python-бэкендер',
    img: snake,
    bg: '#f2e3ad',
    accent: '#5e4b08',
    quip: 'Тащит 5700 сервисов на Python. По выходным ползает по логам.',
    greeting: 'Змей-Python-бэкендер приполз проверить прод.',
    bubbles: ['IMPORT THIS', 'PYTEST OK', 'GIL, ПРИВЕТ', 'PIP INSTALL?', 'VENV АКТИВЕН', 'PEP8 ОК', 'ASYNCIO ЖДЁТ', 'FASTAPI OK', 'LIST COMP!', 'ОТСТУПЫ ОК'],
    index: '07',
  },
  {
    id: 'ds',
    name: 'Робо',
    role: 'DS-инженер',
    img: ds,
    bg: '#dcc9ff',
    accent: '#4b28b8',
    quip: 'Обучает модель на твоих байтиках. Ты только не обижайся.',
    greeting: 'Робо-DS пришёл покормить модель.',
    bubbles: ['LOSS ПАДАЕТ', 'ЭПОХА ПРОШЛА', 'OVERFIT? НЕТ', 'ГРАДИЕНТ ЖДЁТ', 'LR ПОДОБРАН', 'GPU ГРЕЕТСЯ', 'ATTENTION!', 'DATASET ЧИСТ', 'CHECKPOINT OK', 'CUDA ЖДЁТ'],
    index: '08',
  },
];

export const MASCOT_BY_ID = Object.fromEntries(MASCOTS.map((m) => [m.id, m])) as Record<MascotId, Mascot>;
