// Импорт необходимых модулей и зависимостей
import { parentPort, workerData } from 'worker_threads'; // Импорт для работы с воркерами в Node.js
import fs from 'fs'; // Модуль для работы с файловой системой в Node.js
import path from 'path'; // Модуль для работы с путями файлов в Node.js
import { setTimeout as sleep } from 'timers/promises'; // Импорт функции setTimeout для работы с промисами
import { LiquidityPoolKeysV4} from '@raydium-io/raydium-sdk'; // Импорт библиотеки радиума

import { findInitData } from '../helpers/getOpenData'; // Поиска данных инициализации пула
import Raydium from '../raydium/raydium'; // Импорт класса Raydium из соответствующего модуля
import { getFullMeta } from '../filters/checkMutFreez'; // Для получения всех методанных
import {subsWritPool} from '../helpers/monitoringPrice' // для слежение за ценой и записи данных

// Определение интерфейса данных, передаваемых в воркер
interface WorkerData {
    logEntry: string;
    poolKeys : LiquidityPoolKeysV4;
}

// *___ STEP #1 (извелаем данные)
// Извлечение данных, переданных в воркер
const { logEntry, poolKeys } = workerData as WorkerData;

// Получаем Токен и кол-во знаков.
let mint;
let solDecimal;
let tokenDecimal;
let solVault;
let tokenVault;

if(poolKeys.baseMint.toString() === 'So11111111111111111111111111111111111111112'){

    mint = poolKeys.quoteMint
    solDecimal = poolKeys.baseDecimals
    tokenDecimal = poolKeys.quoteDecimals
    solVault = poolKeys.baseVault
    tokenVault = poolKeys.quoteMint

}else if(poolKeys.quoteMint.toString() === 'So11111111111111111111111111111111111111112'){

    mint = poolKeys.baseMint
    solDecimal = poolKeys.quoteDecimals
    tokenDecimal = poolKeys.baseDecimals
    solVault = poolKeys.quoteVault
    tokenVault = poolKeys.baseVault
}

// *___ STEP #2 (создаем папку)

// Определение пути к директории 'outScan', которая находится в главной директории проекта
const outScanPath = path.join(__dirname, '..', 'outScan'); // Путь к директории 'outScan' (главная директория проекта)

// Определение пути к директории 'mint' внутри 'outScan'
const dirPath = path.join(outScanPath, `${mint.toString()}`); // Путь к директории 'mint' внутри 'outScan'

// Проверка существования директории 'outScan' и создание, если её нет
if (!fs.existsSync(outScanPath)) { // Проверяем, существует ли директория 'outScan'
    fs.mkdirSync(outScanPath, { recursive: true }); // Создаем директорию 'outScan', если её нет
}

// Проверка существования директории 'mint' и создание, если её нет
if (!fs.existsSync(dirPath)) { // Проверяем, существует ли директория 'mint'
    fs.mkdirSync(dirPath, { recursive: true }); // Создаем директорию 'mint', если её нет
}

// *___ STEP #3 (сохроняем ключи в отдельный файл "key.csv")

// Сохранение ключей в файл "key.csv"
const keyFilePath = path.join(dirPath, 'key.csv');
// Создание и запись заголовка с колонками для размеров пула, стартовой цены и времени открытия
fs.writeFileSync(keyFilePath, 
    `id;authority;baseDecimals;baseMint;baseVault;lookupTableAccount;lpDecimals;lpMint;lpVault;marketAsks
     marketAuthority;marketBaseVault;marketBids;marketEventQueue;marketId;marketProgramId;marketQuoteVault;
     marketVersion;openOrders;programId;quoteDecimals;quoteMint;targetOrders;version;withdrawQueue;
    \n`);
fs.appendFileSync(keyFilePath, 
   `${poolKeys.id.toString()};${poolKeys.authority.toString()};${poolKeys.baseDecimals.toString()};${poolKeys.baseMint.toString()};
    ${poolKeys.baseVault.toString()};${poolKeys.lookupTableAccount.toString()};${poolKeys.lpDecimals.toString()};${poolKeys.lpMint.toString()};
    ${poolKeys.lpVault.toString()};${poolKeys.marketAsks.toString()};${poolKeys.marketAuthority.toString()};${poolKeys.marketBaseVault.toString()};
    ${poolKeys.marketBids.toString()};${poolKeys.marketEventQueue.toString()};${poolKeys.marketId.toString()};${poolKeys.marketProgramId.toString()};
    ${poolKeys.marketQuoteVault.toString()};${poolKeys.marketVersion.toString()};${poolKeys.openOrders.toString()};${poolKeys.programId.toString()};
    ${poolKeys.quoteDecimals.toString()};${poolKeys.quoteMint.toString()};${poolKeys.targetOrders.toString()};${poolKeys.version.toString()};
    ${poolKeys.withdrawQueue.toString()};
    \n`)

// ___ STEP #4 (получаем методанные токена mint и сохроняем их в файл "meta")

// Получаем методанные
const metadata = await getFullMeta(mint)

// Сохранение ключей в файл "meta.json"
const metaFilePath = path.join(dirPath, 'meta.json');
// Проверяем есть ли методанные, и переводим их в json
if (metadata !== null) {
    const metadataJson = JSON.stringify(metadata, null, 2);
    fs.writeFileSync(metaFilePath, metadataJson);
  } else {
    console.error('Metadata is null');
  }


// ___ STEP #5 (запускаем потоки для слежения за ценой и записываем данные в файл)
await subsWritPool(solVault,tokenVault,solDecimal,tokenDecimal,dirPath);

// Немедленное выполнение асинхронной функции
(async () => {
    try {
        
    } catch (error) {
        if (parentPort !== null) {
            parentPort.postMessage(`Ошибка воркера: ${error}`); // Отправка сообщения в главный поток о возникшей ошибке
        }
        process.exit(1); // Завершение процесса с кодом ошибки
    }
})();

 

