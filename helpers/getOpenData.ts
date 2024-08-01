import { Connection, PublicKey, ConfirmedSignatureInfo } from '@solana/web3.js';

import { url_1 } from '../config';

// Функция для поиска лога транзакции
async function findTransactionLog(marketId: string, connection: Connection): Promise<string | null> {
    try {
        // Получаем подтвержденные подписи для указанного адреса (маркета)
        const signatures: ConfirmedSignatureInfo[] = await connection.getSignaturesForAddress(
            new PublicKey(marketId), // Преобразуем строку в PublicKey
            { limit: 50 }, // Ограничиваем количество подписей
            'confirmed' // Ищем только подтвержденные транзакции
        );

        // Проходим по всем полученным подписям
        for (let i = 0; i < signatures.length; i++) {
            // Проверяем, что транзакция успешная (ошибок нет)
            if (signatures[i].err === null) {
                // Запрашиваем парсинг транзакции
                const trans = await connection.getParsedTransaction(signatures[i].signature, {maxSupportedTransactionVersion: 0})

                // Если транзакция найдена, ищем нужный лог инициализации пула
                if (trans !== null) {
                    // Получаем логи из метаданных транзакции
                    const logs = trans.meta?.logMessages;
                    // Проходимся по логам
                    for (const log of logs ?? []) {
                        // Проверяем наличие искомого лога
                        if (log.includes('Program log: initialize2: InitializeInstruction2')) {
                            // Возвращаем найденный лог
                            return log;
                        }
                    }
                }
            }
        }

        // Если лог не найден, возвращаем null
        return null;
    } catch (error) {
        console.error('Ошибка при выполнении проверки транзакций:', error);
        return null; // В случае ошибки возвращаем null
    }
}

// Функция для парсинга строки лога в словарь
function parseLogToDictionary(log: string): Record<string, any> {
    // Регулярное выражение для нахождения пар ключ: значение
    const regex = /(\w+):\s(\d+)/g;
    const result: Record<string, any> = {};

    // Применяем регулярное выражение ко всей строке
    let match;
    while ((match = regex.exec(log)) !== null) {
        // Извлекаем ключ и значение из текущего совпадения
        const key = match[1]; // Первый элемент группы - это ключ
        const value = parseInt(match[2], 10); // Второй элемент группы - это значение, парсим его в число
        result[key] = value; // Сохраняем ключ-значение в словарь
    }

    // Возвращаем полученный словарь
    return result;
}

// Основная функция, которая использует вспомогательные функции
export async function findInitData(marketId: string): Promise<Record<string, any> | null> {
    try {
        // Создаем соединение с блокчейном
        const connection = new Connection(url_1, 'confirmed');

        // Ищем лог транзакции
        const log = await findTransactionLog(marketId, connection);

        // Если лог найден, парсим его и возвращаем как словарь
        if (log !== null) {
            return parseLogToDictionary(log);
        }

        // Если лог не найден, возвращаем null
        return null;
    } catch (error) {
        console.error('Ошибка при выполнении поиска открытого времени:', error);
        return null; // В случае ошибки возвращаем null
    }
}

// Пример использования функции
// findInitData('CXgKVqyCgUexT4vTZvQQJ4XcpR1EXkZ833DnJAhvoy27').then(result => {
//     if (result) {
//         // Получение значения по ключу через нотацию точки
//         const nonce = result.nonce;
//         console.log('Nonce:', nonce);

//         // Получение значения по ключу через квадратные скобки
//         const openTime = result.open_time;
//         console.log('Open Time:', openTime);

//         const initPcAmount = result.init_pc_amount;
//         console.log('Initial PC Amount:', initPcAmount);

//         const initCoinAmount = result.init_coin_amount;
//         console.log('Initial Coin Amount:', initCoinAmount);
//     } else {
//         console.log('Транзакция не найдена или ошибка при выполнении.');
//     }
// });


// import {
//     PublicKey,
//     Connection,
//     ConfirmedSignatureInfo,
//     ParsedTransactionWithMeta
//   } from '@solana/web3.js';

// import { url_1 } from '../config';

// /**
//  * Функция для проверки количества подтвержденных транзакций для заданного адреса.
//  * @param marketId Адрес (PublicKey) маркета для проверки транзакций.
//  * @returns true, если количество подтвержденных транзакций больше или равно 2; false в противном случае.
//  */
// export async function findOpenTime(marketId: string) {

//     try {

//         // Соединение с макс.подтверждением.
//         const connection = new Connection(url_1, 'finalized')

//         // Получаем подтвержденные подписи для указанного адреса (маркета)
//         const signatures: ConfirmedSignatureInfo[] = await connection.getSignaturesForAddress(
//             new PublicKey(marketId), // Преобразуем строку в PublicKey
//             { limit: 50 }, // Ограничиваем количество подписей
//             'confirmed' // Ищем только подтвержденные транзакции
//         );

//         // Считаем количество успешных транзакций (err === null)
//         for (let i = 0; i < signatures.length; i++) {

//             if (signatures[i].err === null) {
//                 // Запрашивает транзакцию
//                 const trans = await connection.getParsedTransaction(signatures[i].signature)

//                 // Если она не ровна налл , то ищем нужный лог инициализации пула.
//                 if (trans !== null){
//                     let logs = trans.meta?.logMessages
//                     // Проходимся по логам
//                     for(const tag in logs){
//                         if (String(tag) === 'Program log: initialize2: InitializeInstruction2'){
                            
//                         }
//                     }

//                 }
                
//             }
//         }


//     } catch (error) {
//         console.error('Ошибка при выполнении проверки транзакций:', error);
//         return false; // В случае ошибки возвращаем false
//     }
// }

