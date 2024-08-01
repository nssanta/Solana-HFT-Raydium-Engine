// Import necessary modules and dependencies
import { parentPort, workerData } from 'worker_threads'; // Import for working with workers in Node.js
import Raydium from '../raydium/raydium'; // Import Raydium class from the module
import fs from 'fs'; // Module for working with the file system in Node.js
import path from 'path'; // Module for working with file paths in Node.js
import { setTimeout as sleep } from 'timers/promises'; // Import setTimeout function to work with promises
import { url_1 } from '../config'; // Import RPC URL from config

// Define interface for data passed to the worker
interface WorkerData {
    baseVault: string; // Base currency address in the pool
    quoteVault: string; // Secondary currency address in the pool
    logEntry: string; // Log entry with information about opening time, initial PC and coin amounts
}

// Extract data passed to the worker
const { baseVault, quoteVault, logEntry } = workerData as WorkerData;

// Create Raydium class instance with specified parameters
const raydium = new Raydium(url_1);

// Function to parse log entry
function parseLogEntry(logEntry: string) {
    // Search for matches using regular expression in log entry
    const match = /open_time:\s(\d+),\sinit_pc_amount:\s(\d+),\sinit_coin_amount:\s(\d+)/.exec(logEntry);
    if (!match) {
        throw new Error('Invalid log entry format');
    }
    // Return object with extracted data
    return {
        openTime: parseInt(match[1], 10), // Pool opening time, converted to number
        initPcAmount: parseInt(match[2], 10), // Initial PC amount, converted to number
        initCoinAmount: parseInt(match[3], 10), // Initial coin amount, converted to number
    };
}

// Extract opening time, initial PC and coin amounts from log entry
const { openTime, initPcAmount, initCoinAmount } = parseLogEntry(logEntry);

// Преобразование openTime из Unix времени в формат ISO и запись в CSV-файл
const openTimeFormatted = new Date(openTime * 1000).toISOString();
// Определение пути к файлу CSV
const csvFilePath = path.join(__dirname, `${openTime}.csv`);

// Вычисление стартовой цены
const startPrice = (initPcAmount / initCoinAmount).toFixed(20);

// Создание и запись заголовка с колонками для размеров пула, стартовой цены и времени открытия
fs.writeFileSync(csvFilePath, `time;price;pool_size_sol;pool_size_token;procent\n`);
fs.appendFileSync(csvFilePath, `${openTimeFormatted};${startPrice};${initPcAmount};${initCoinAmount};${0}\n`);

// Функция для форматирования времени без даты
function formatTimeWithoutDate(timestamp: number) {
    const date = new Date(timestamp);
    const hours = date.getUTCHours().toString().padStart(2, '0'); // Получение часов с добавлением ведущих нулей
    const minutes = date.getUTCMinutes().toString().padStart(2, '0'); // Получение минут с добавлением ведущих нулей
    const seconds = date.getUTCSeconds().toString().padStart(2, '0'); // Получение секунд с добавлением ведущих нулей
    const milliseconds = Math.floor(date.getUTCMilliseconds() / 10).toString().padStart(2, '0'); // Получение первых двух цифр миллисекунд

    return `${hours}:${minutes}:${seconds}.${milliseconds}`; // Форматирование времени в HH:MM:SS.mm
}

// Асинхронная функция для получения цены и записи в CSV-файл
async function getPriceAndWriteToCSV() {
    try {
        const data = await raydium.getPriceOfPool(baseVault, quoteVault); // Получение текущей цены пула
        const timePrice = new Date() // Получаем текущую дату
        const formattedPrice = Number(data.price).toFixed(20); // Преобразование цены в строку с фиксированным числом знаков после запятой
        const percentageDifference = ((Number(formattedPrice) - Number(startPrice)) / Number(startPrice) * 100).toFixed(2); // Вычисление процента разницы от стартовой цены

        const timeWithoutDate = formatTimeWithoutDate(Date.now()); // Получение времени без даты в формате HH:MM:SS

        // Преобразование Unix-времени открытия пула в человеко-читаемый формат
        // const openTimeFormatted = new Date(openTime * 1000).toISOString();

        // Преобразование больших чисел из научной нотации в читаемый формат
        // const poolSizeSolFormatted = (initPcAmount).toExponential(0);
        // const poolSizeTokenFormatted = (initCoinAmount).toExponential(0);

        // Формирование строки данных для записи в CSV
        //`${openTime};${openTimeFormatted};${startPrice};${poolSizeSolFormatted};${poolSizeTokenFormatted};${timeWithoutDate};${formattedPrice};${percentageDifference}%`;
        const newData = `${timeWithoutDate};${formattedPrice};${data.sol / 10 ^ data.decimalSol};${data.token / 10 ^ data.decimalToken};${percentageDifference}`
        // Добавление новой строки в CSV-файл
        fs.appendFileSync(csvFilePath, `${newData}\n`);

        parentPort?.postMessage(`Цена на ${timeWithoutDate}: ${formattedPrice}\n${baseVault} ${quoteVault}`);

    } catch (error) {
        parentPort?.postMessage(`Ошибка при получении цены: ${error}`);
    }
}
// Немедленное выполнение асинхронной функции
(async () => {
    try {
        if (openTime === 0) {
            process.exit(1); // Завершение процесса с кодом ошибки, если openTime равно 0
        }

        const currentTime = Math.floor(Date.now() / 1000); // Текущее время в секундах
        const timeToOpen = openTime - currentTime; // Время до открытия пула в секундах

        if (timeToOpen > 30) {
            await sleep(timeToOpen * 1000); // Ожидание до открытия пула, если осталось более 30 секунд
        }

        const startTime = Math.floor(Date.now() / 1000); // Начальное время выполнения скрипта в секундах
        const endTime = startTime + 10; // Время окончания первого периода работы скрипта (10 секунд)

        while (Math.floor(Date.now() / 1000) < endTime) {
            await getPriceAndWriteToCSV(); // Получение цены и запись в CSV-файл каждую секунду
            await sleep(1000); // Ожидание 1 секунды перед следующим запросом
        }

        while (true) {
            await getPriceAndWriteToCSV(); // Получение цены и запись в CSV-файл каждые 30 секунд
            await sleep(30000); // Ожидание 30 секунд перед следующим запросом
        }
    } catch (error) {
        if (parentPort !== null) {
            parentPort.postMessage(`Ошибка воркера: ${error}`); // Отправка сообщения в главный поток о возникшей ошибке
        }
        process.exit(1); // Завершение процесса с кодом ошибки
    }
})();
