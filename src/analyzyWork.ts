// Импорт необходимых модулей и зависимостей
import { expose } from 'threads/worker'; // Импорт функции expose для экспорта функции воркера
import { promises as fsPromises } from 'fs';
import fs from 'fs';
import path from 'path'; // Модуль для работы с путями файлов в Node.js
import { getFullMeta } from '../filters/checkMutFreez'; // Для получения всех метаданных
import { subsWritPool } from '../helpers/monitoringPrice'; // Для слежения за ценой и записи данных
import { Thread } from 'threads';
import { createObjectCsvWriter } from 'csv-writer'; // Импортируем библиотеку для записи данных в CSV файл

// Определение интерфейса данных, передаваемых в воркер
interface WorkerData {
  logEntry: string;
  poolKeys: { [key: string]: string };
}

// Функция, выполняющая всю работу воркера
async function workerFunction(workerData: WorkerData, worker: Thread) {
  const { logEntry, poolKeys } = workerData;

  // Получаем Токен и кол-во знаков.
  let mint;
  let solDecimal;
  let tokenDecimal;
  let solVault;
  let tokenVault;

  if (poolKeys.baseMint.toString() === 'So11111111111111111111111111111111111111112') {
    mint = poolKeys.quoteMint;
    solDecimal = poolKeys.baseDecimals;
    tokenDecimal = poolKeys.quoteDecimals;
    solVault = poolKeys.baseVault;
    tokenVault = poolKeys.quoteVault;
  } else if (poolKeys.quoteMint.toString() === 'So11111111111111111111111111111111111111112') {
    mint = poolKeys.baseMint;
    solDecimal = poolKeys.quoteDecimals;
    tokenDecimal = poolKeys.baseDecimals;
    solVault = poolKeys.quoteVault;
    tokenVault = poolKeys.baseVault;
  }else{
    mint = poolKeys.quoteMint;
    solDecimal = poolKeys.baseDecimals;
    tokenDecimal = poolKeys.quoteDecimals;
    solVault = poolKeys.baseVault;
    tokenVault = poolKeys.quoteVault;
  }

  // *___ STEP #2 (создаем папку)

  // Определение пути к директории 'outScan', которая находится в главной директории проекта
  const outScanPath = path.join(__dirname, '..', 'outScan'); // Путь к директории 'outScan' (главная директория проекта)

  // Определение пути к директории 'mint' внутри 'outScan'
  const dirPath = path.join(outScanPath, `${mint}`); // Путь к директории 'mint' внутри 'outScan' .. .toString()

  // Проверка существования директории 'outScan' и создание, если её нет
  if (!fs.existsSync(outScanPath)) {
    // Проверяем, существует ли директория 'outScan'
    fs.mkdirSync(outScanPath, { recursive: true }); // Создаем директорию 'outScan', если её нет
  }

  // Проверка существования директории 'mint' и создание, если её нет
  if (!fs.existsSync(dirPath)) {
    // Проверяем, существует ли директория 'mint'
    fs.mkdirSync(dirPath, { recursive: true }); // Создаем директорию 'mint', если её нет
  }

  // *___ STEP #3 (сохраняем ключи в отдельный файл "key.csv")

  // Сохранение ключей в файл "key.csv"
  const keyFilePath = path.join(dirPath, 'key.csv');
  // Создание и запись заголовка с колонками для размеров пула, стартовой цены и времени открытия
  fsPromises.writeFile(
    keyFilePath,
    `id;authority;baseDecimals;baseMint;baseVault;lookupTableAccount;lpDecimals;lpMint;lpVault;marketAsks;marketAuthority;marketBaseVault;marketBids;marketEventQueue;marketId;marketProgramId;marketQuoteVault;marketVersion;openOrders;programId;quoteDecimals;quoteMint;targetOrders;version;withdrawQueue;\n`
  );
  fsPromises.appendFile(
    keyFilePath,
   // `${poolKeys.id.toString()};${poolKeys.authority.toString()};${poolKeys.baseDecimals.toString()};${poolKeys.baseMint.toString()};${poolKeys.baseVault.toString()};${poolKeys.lookupTableAccount.toString()};${poolKeys.lpDecimals.toString()};${poolKeys.lpMint.toString()};${poolKeys.lpVault.toString()};${poolKeys.marketAsks.toString()};${poolKeys.marketAuthority.toString()};${poolKeys.marketBaseVault.toString()};${poolKeys.marketBids.toString()};${poolKeys.marketEventQueue.toString()};${poolKeys.marketId.toString()};${poolKeys.marketProgramId.toString()};${poolKeys.marketQuoteVault.toString()};${poolKeys.marketVersion.toString()};${poolKeys.openOrders.toString()};${poolKeys.programId.toString()};${poolKeys.quoteDecimals.toString()};${poolKeys.quoteMint.toString()};${poolKeys.targetOrders.toString()};${poolKeys.version.toString()};${poolKeys.withdrawQueue.toString()};\n`
    `${poolKeys.id};${poolKeys.authority};${poolKeys.baseDecimals};${poolKeys.baseMint};${poolKeys.baseVault};${poolKeys.lookupTableAccount};${poolKeys.lpDecimals};${poolKeys.lpMint};${poolKeys.lpVault};${poolKeys.marketAsks};${poolKeys.marketAuthority};${poolKeys.marketBaseVault};${poolKeys.marketBids};${poolKeys.marketEventQueue};${poolKeys.marketId};${poolKeys.marketProgramId};${poolKeys.marketQuoteVault};${poolKeys.marketVersion};${poolKeys.openOrders};${poolKeys.programId};${poolKeys.quoteDecimals};${poolKeys.quoteMint};${poolKeys.targetOrders};${poolKeys.version};${poolKeys.withdrawQueue};\n`
  );

  // ___ STEP #4 (получаем метаданные токена mint и сохраняем их в файл "meta")

  // Получаем метаданные
  // console.log('Передаем такой адресс',mint)
  const metadata = await getFullMeta(mint);

  // Сохранение метаданных в файл "meta.json"
  const metaFilePath = path.join(dirPath, 'meta.json');
  // Проверяем есть ли метаданные, и переводим их в json
  if (metadata !== null) {
    const metadataJson = JSON.stringify(metadata, (key, value) => {
      return typeof value === 'bigint' ? value.toString() : value;
    }, 2);
    
    fsPromises.writeFile(metaFilePath, metadataJson);
  } else {
    console.error('Metadata is null');
  }

  // const fullPath = path.join(dirPath, `${mint}`);

  //** Функция записи логов в файл.
  const logTimeoutEventToCsv = async () => {
    // Определяем путь к существующему файлу CSV
    const csvFilePath = path.join(dirPath, 'balances.csv');
  
    // Получаем текущее время и форматируем его
    const currentTime = new Date();
    const formattedTime = `${currentTime.getHours().toString().padStart(2, '0')}:${currentTime.getMinutes().toString().padStart(2, '0')}:${currentTime.getSeconds().toString().padStart(2, '0')}:${Math.floor(currentTime.getMilliseconds() / 10).toString().padStart(2, '0')}`;
  
    // Создаем запись для тайм-аута
    const timeoutRecord = [
      formattedTime, // Время
      'TIMEOUT', // Запись "Timeout" для баланса базового токена
      'TIMEOUT', // Запись "Timeout" для баланса котируемого токена
      'TIMEOUT' // Запись "Timeout" для цены
    ].join(';'); // Используем точку с запятой в качестве разделителя полей
  
    // Добавляем запись в существующий файл
    fs.appendFile(csvFilePath, timeoutRecord + '\n', (err) => {
      if (err) {
        console.error('Ошибка при записи в CSV файл:', err);
      }
    });
  };

  // ___ STEP #5 (запускаем потоки для слежения за ценой и записываем данные в файл)

  // Создаем промис, который выполнится через 5 часов
  const timeoutPromise = new Promise((resolve, reject) => {
    setTimeout(() => {
      reject(new Error('Время ожидания истекло: мониторинг пула превысил 5 часов'));
    }, 5 * 60 * 60 * 1000); // 5 часов в миллисекундах 5 * 60 * 60 * 1000
  });

  // Запускаем мониторинг пула и обрабатываем таймаут
  try {
    await Promise.race([
      subsWritPool(solVault, tokenVault, Number(solDecimal), Number(tokenDecimal), dirPath),
      timeoutPromise
    ]);
    // console.log('Мониторинг пула завершен или превышено время ожидания');

  } catch (error) {
    if (error instanceof Error) {
      if (error.message.includes('Время ожидания истекло')) {
        await logTimeoutEventToCsv(); // Записываем событие тайм-аута в CSV
      }
    }
    console.error('Ошибка во время мониторинга пула:', error);
  } finally {
    // Завершаем поток при завершении мониторинга
    // console.log('Блок finally для завершения веб-сокетов');
  }

  return 'Работа воркера завершена успешно'; // Возвращаем результат выполнения воркера
}

// Экспортируем функцию workerFunction для использования в главном потоке
expose(workerFunction);


