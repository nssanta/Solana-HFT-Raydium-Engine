import {
    Connection,
    PublicKey,
    LogsCallback,
    Logs,
    ParsedTransactionWithMeta
} from '@solana/web3.js';

// Функция для получения текущего форматированного времени
function getCurrentFormattedTime(): string {
    const now = new Date();
    const hours = String(now.getHours()).padStart(2, '0'); // Форматирование часов
    const minutes = String(now.getMinutes()).padStart(2, '0'); // Форматирование минут
    const seconds = String(now.getSeconds()).padStart(2, '0'); // Форматирование секунд
    const milliseconds = String(now.getMilliseconds()).padStart(3, '0').slice(0, 2); // Форматирование миллисекунд

    // Возвращаем время в формате ЧЧ:ММ:СС:МС
    return `${hours}:${minutes}:${seconds}:${milliseconds}`;
}

/**
 * Функция подписывается на логи аккаунта
 *
 * @param connection соединение с RPC
 * @param account публичный ключ аккаунта
 * @param callback функция обратного вызова для проверки состояния пула
 * @returns id подписки
 */
export async function subscribeToAccountLogs(connection: Connection, account: PublicKey, callback: (isUnloaded: boolean) => void) {
    // Определяем функцию обратного вызова для обработки логов аккаунта
    const handleAccountLogs: LogsCallback = (txLogs: Logs) => {
        // Получаем текущее форматированное время
        let timestamp = getCurrentFormattedTime();

        // Проверяем наличие ошибок в логах транзакции
        if (txLogs.err == null) {
            // Получаем хеш (подпись) транзакции
            const sign = txLogs.signature;
            // Выводим в консоль хеш транзакции с временной меткой
            console.log(`[${timestamp}] Transaction signature: ${sign}`);

            // Переменная счетчик для общего количества нужных логов
            let countLog = 0;
            // Счетчики для конкретных логов
            let transferCount = 0;
            // Счетчик сжигания 
            let burnCount = 0;
            // Счетчик raylog
            let rayCount = 0;

            // Проходимся по каждому логу транзакции
            for (const log of txLogs.logs) {
                // Выводим каждый лог с временной меткой
                console.log(`[${timestamp}] Log: ${log}`);

                // # ПЕРВЫЙ БЛОК ПРОВЕРОК. (если это AMM)
                if (log.startsWith('Program log: ray_log:')) {
                    console.log('[***] log +1 ', log);
                    countLog += 1; // Увеличиваем счетчик общего количества логов
                    rayCount += 1;
                }
                if (log.startsWith('Program log: Instruction: Transfer')) {
                    console.log('[***] log +1 ', log);
                    transferCount += 1; // Увеличиваем счетчик для инструкций Transfer
                    countLog += 1;
                }
                if (log.startsWith('Program log: Instruction: Burn')) {
                    console.log('[***] log +1 ', log);
                    countLog += 1; // Увеличиваем счетчик общего количества логов
                    burnCount +=1;
                }
                
                // # ВТОРОЙ БЛОК ПРОВЕРОК. (если это CAMM)
                if (log.startsWith('Program log: Instruction: Withdraw')) {
                    console.log('[***] log +1 ', log);
                    countLog += 1; // Увеличиваем счетчик общего количества логов
                    rayCount +=1;
                }
                // if (log.startsWith('Program log: Instruction: Burn')) {
                //     console.log('[***] log +1 ', log);
                //     countLog += 1; // Увеличиваем счетчик общего количества логов
                //     burnCount +=1;
                // }
                if (log.startsWith('Program log: Instruction: TransferChecked')) {
                    console.log('[***] log +1 ', log);
                    transferCount += 1; // Увеличиваем счетчик для инструкций TransferChecked
                    countLog += 1; // Увеличиваем счетчик общего количества логов
                
                }
            }

            // Выводим количество собранных логов и транзакций
            console.log('countLog = ', countLog);
            console.log('transferCount = ', transferCount);

            // Получаем текущее форматированное время
            timestamp = getCurrentFormattedTime();

            // Проверяем собрали ли мы нужные логи, означающие что пул выгружен
            if (countLog >= 4 && transferCount === 2) {
                console.log(`[${timestamp}] Пул выгружен!`);
                callback(true); // Вызываем обратный вызов с true, если пул выгружен
            } else {
                console.log(`[${timestamp}] Пул не выгружен, условия не выполнены.`);
                callback(false); // Вызываем обратный вызов с false, если пул не выгружен
            }
        } else {
            // Выводим ошибку в логах с временной меткой
            console.error(`[${timestamp}] Error in transaction logs: ${txLogs.err}`);
        }
    };

    // Подписываемся на логи указанного аккаунта
    const subscriptionId = connection.onLogs(
        account, // Аккаунт для подписки на логи
        handleAccountLogs, // Функция обратного вызова для обработки логов
        'confirmed' // Уровень подтверждения транзакции
    );

    // Выводим в консоль сообщение о подписке с временной меткой
    console.log(`[${getCurrentFormattedTime()}] Subscribed to account logs with subscription id: ${subscriptionId}`);

    // Возвращаем идентификатор подписки для возможности отмены подписки в будущем
    return subscriptionId;
}
