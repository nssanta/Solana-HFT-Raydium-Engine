"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
// Импорт необходимых модулей и зависимостей
const worker_1 = require("threads/worker"); // Импорт функции expose для экспорта функции воркера
const fs_1 = __importDefault(require("fs")); // Модуль для работы с файловой системой в Node.js
const path_1 = __importDefault(require("path")); // Модуль для работы с путями файлов в Node.js
const checkMutFreez_1 = require("../filters/checkMutFreez"); // Для получения всех метаданных
const monitoringPrice_1 = require("../helpers/monitoringPrice"); // Для слежения за ценой и записи данных
// Функция, выполняющая всю работу воркера
function workerFunction(workerData, worker) {
    return __awaiter(this, void 0, void 0, function* () {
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
        }
        else if (poolKeys.quoteMint.toString() === 'So11111111111111111111111111111111111111112') {
            mint = poolKeys.baseMint;
            solDecimal = poolKeys.quoteDecimals;
            tokenDecimal = poolKeys.baseDecimals;
            solVault = poolKeys.quoteVault;
            tokenVault = poolKeys.baseVault;
        }
        else {
            mint = poolKeys.quoteMint;
            solDecimal = poolKeys.baseDecimals;
            tokenDecimal = poolKeys.quoteDecimals;
            solVault = poolKeys.baseVault;
            tokenVault = poolKeys.quoteVault;
        }
        // *___ STEP #2 (создаем папку)
        // Определение пути к директории 'outScan', которая находится в главной директории проекта
        const outScanPath = path_1.default.join(__dirname, '..', 'outScan'); // Путь к директории 'outScan' (главная директория проекта)
        // Определение пути к директории 'mint' внутри 'outScan'
        const dirPath = path_1.default.join(outScanPath, `${mint}`); // Путь к директории 'mint' внутри 'outScan' .. .toString()
        // Проверка существования директории 'outScan' и создание, если её нет
        if (!fs_1.default.existsSync(outScanPath)) {
            // Проверяем, существует ли директория 'outScan'
            fs_1.default.mkdirSync(outScanPath, { recursive: true }); // Создаем директорию 'outScan', если её нет
        }
        // Проверка существования директории 'mint' и создание, если её нет
        if (!fs_1.default.existsSync(dirPath)) {
            // Проверяем, существует ли директория 'mint'
            fs_1.default.mkdirSync(dirPath, { recursive: true }); // Создаем директорию 'mint', если её нет
        }
        // *___ STEP #3 (сохраняем ключи в отдельный файл "key.csv")
        // Сохранение ключей в файл "key.csv"
        const keyFilePath = path_1.default.join(dirPath, 'key.csv');
        // Создание и запись заголовка с колонками для размеров пула, стартовой цены и времени открытия
        fs_1.default.writeFileSync(keyFilePath, `id;authority;baseDecimals;baseMint;baseVault;lookupTableAccount;lpDecimals;lpMint;lpVault;marketAsks;marketAuthority;marketBaseVault;marketBids;marketEventQueue;marketId;marketProgramId;marketQuoteVault;marketVersion;openOrders;programId;quoteDecimals;quoteMint;targetOrders;version;withdrawQueue;\n`);
        fs_1.default.appendFileSync(keyFilePath, 
        // `${poolKeys.id.toString()};${poolKeys.authority.toString()};${poolKeys.baseDecimals.toString()};${poolKeys.baseMint.toString()};${poolKeys.baseVault.toString()};${poolKeys.lookupTableAccount.toString()};${poolKeys.lpDecimals.toString()};${poolKeys.lpMint.toString()};${poolKeys.lpVault.toString()};${poolKeys.marketAsks.toString()};${poolKeys.marketAuthority.toString()};${poolKeys.marketBaseVault.toString()};${poolKeys.marketBids.toString()};${poolKeys.marketEventQueue.toString()};${poolKeys.marketId.toString()};${poolKeys.marketProgramId.toString()};${poolKeys.marketQuoteVault.toString()};${poolKeys.marketVersion.toString()};${poolKeys.openOrders.toString()};${poolKeys.programId.toString()};${poolKeys.quoteDecimals.toString()};${poolKeys.quoteMint.toString()};${poolKeys.targetOrders.toString()};${poolKeys.version.toString()};${poolKeys.withdrawQueue.toString()};\n`
        `${poolKeys.id};${poolKeys.authority};${poolKeys.baseDecimals};${poolKeys.baseMint};${poolKeys.baseVault};${poolKeys.lookupTableAccount};${poolKeys.lpDecimals};${poolKeys.lpMint};${poolKeys.lpVault};${poolKeys.marketAsks};${poolKeys.marketAuthority};${poolKeys.marketBaseVault};${poolKeys.marketBids};${poolKeys.marketEventQueue};${poolKeys.marketId};${poolKeys.marketProgramId};${poolKeys.marketQuoteVault};${poolKeys.marketVersion};${poolKeys.openOrders};${poolKeys.programId};${poolKeys.quoteDecimals};${poolKeys.quoteMint};${poolKeys.targetOrders};${poolKeys.version};${poolKeys.withdrawQueue};\n`);
        // ___ STEP #4 (получаем метаданные токена mint и сохраняем их в файл "meta")
        // Получаем метаданные
        console.log('Передаем такой адресс', mint);
        const metadata = yield (0, checkMutFreez_1.getFullMeta)(mint);
        // Сохранение метаданных в файл "meta.json"
        const metaFilePath = path_1.default.join(dirPath, 'meta.json');
        // Проверяем есть ли метаданные, и переводим их в json
        if (metadata !== null) {
            const metadataJson = JSON.stringify(metadata, (key, value) => {
                return typeof value === 'bigint' ? value.toString() : value;
            }, 2);
            fs_1.default.writeFileSync(metaFilePath, metadataJson);
        }
        else {
            console.error('Metadata is null');
        }
        // const fullPath = path.join(dirPath, `${mint}`);
        // ___ STEP #5 (запускаем потоки для слежения за ценой и записываем данные в файл)
        // Создаем промис, который выполнится через 5 часов
        const timeoutPromise = new Promise((resolve, reject) => {
            setTimeout(() => {
                reject(new Error('Время ожидания истекло: мониторинг пула превысил 5 часов'));
            }, 1200000); // 5 часов в миллисекундах 5 * 60 * 60 * 1000
        });
        // Запускаем мониторинг пула и обрабатываем таймаут
        try {
            yield Promise.race([
                (0, monitoringPrice_1.subsWritPool)(solVault, tokenVault, Number(solDecimal), Number(tokenDecimal), dirPath),
                timeoutPromise
            ]);
            console.log('Мониторинг пула завершен или превышено время ожидания');
        }
        catch (error) {
            console.error('Ошибка во время мониторинга пула:', error);
        }
        finally {
            // Завершаем поток при завершении мониторинга
            console.log('Блок finally для завершения веб-сокетов');
        }
        return 'Работа воркера завершена успешно'; // Возвращаем результат выполнения воркера
    });
}
// Экспортируем функцию workerFunction для использования в главном потоке
(0, worker_1.expose)(workerFunction);
