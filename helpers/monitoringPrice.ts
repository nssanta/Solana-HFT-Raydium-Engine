import { Connection, PublicKey, AccountInfo, Context } from '@solana/web3.js'; // Импортируем необходимые модули из библиотеки @solana/web3.js для работы с Solana
import { createObjectCsvWriter } from 'csv-writer'; // Импортируем библиотеку для записи данных в CSV файл
import * as fs from 'fs'; // Импортируем модуль fs для работы с файловой системой
import path from 'path'; // Импортируем модуль path для работы с путями файлов
import { connection_2 as connection } from '../config';

// Функция для подписки на изменения баланса токенов на аккаунте
export async function subscribeToTokenAccount(
  connection: Connection, // Объект соединения с сетью Solana
  tokenAccountString: string, // Публичный ключ аккаунта токена
  callback: (balance: bigint) => void // Колбэк-функция, которая вызывается при изменении баланса
): Promise<number> {
  const tokenAccountPublicKey = new PublicKey(tokenAccountString);

  const subscriptionId = connection.onAccountChange(
    tokenAccountPublicKey, // Публичный ключ аккаунта, изменения которого отслеживаются
    (accountInfo: AccountInfo<Buffer>, context: Context) => {
      // Извлечение данных аккаунта
      const data = accountInfo.data; // Получаем данные аккаунта в виде буфера
      const balance = data.readBigUInt64LE(64); // Читаем баланс токенов, используя метод readBigUInt64LE, начиная с байта 64

     // console.log(`Token balance for account ${tokenAccountPublicKey.toBase58()}: ${balance}`); // Выводим текущий баланс в консоль
      callback(balance); // Вызываем колбэк-функцию с новым балансом
    },
    'confirmed' // Уровень подтверждения для подписки на изменения (подтвержденный)
  );

 // console.log(`[] Subscribed to token account changes with subscription id: ${subscriptionId}`); // Логируем ID подписки
  return subscriptionId; // Возвращаем ID подписки
}

export async function subsWritPool(
  solToken: string, // Токен SOL (базовый токен)
  quoteToken: string, // Токен USDC (котируемый токен)
  solDecimal: number, // Десятичные разряды для базового токена
  tokenDecimal: number, // Десятичные разряды для котируемого токена
  pathDir: string, // Директория для записи файла CSV
): Promise<void> { // Функция возвращает промис, который завершится, когда работа завершится или возникнет ошибка
 // console.log('subsWritPool ', solToken, quoteToken, solDecimal, tokenDecimal, pathDir); // Логируем начальные параметры функции

  return new Promise<void>(async (resolve, reject) => {
    try {
      // Преобразуем значения десятичных разрядов в числа
      solDecimal = Number(solDecimal);
      tokenDecimal = Number(tokenDecimal);

      // Создаем соединение с Solana через указанный URL
      // const connection = new Connection(
      //   'https://solana-mainnet.core.chainstack.com/9b0c78dd6740b6b86d4b403679e95376',
      //   'confirmed' // Уровень подтверждения для транзакций
      // );

      // Переменные для хранения текущих и предыдущих балансов токенов
      let baseTokenBalance: bigint | null = null; // Текущий баланс базового токена
      let quoteTokenBalance: bigint | null = null; // Текущий баланс котируемого токена
      let previousBaseTokenBalance: bigint | null = null; // Предыдущий баланс базового токена
      let previousQuoteTokenBalance: bigint | null = null; // Предыдущий баланс котируемого токена

      // Создаем путь к файлу CSV для записи данных
      const filePath = path.join(pathDir, 'balances.csv');
      // Проверяем, существует ли файл для записи
      const fileExists = fs.existsSync(filePath);

      // Создаем CSV writer для записи данных в файл
      const csvWriter = createObjectCsvWriter({
        path: filePath, // Путь к файлу CSV
        header: [
          { id: 'time', title: 'Time' }, // Заголовок для столбца времени
          { id: 'baseTokenBalance', title: 'Base Token Balance' }, // Заголовок для столбца баланса базового токена
          { id: 'quoteTokenBalance', title: 'Quote Token Balance' }, // Заголовок для столбца баланса котируемого токена
          { id: 'price', title: 'Price' } // Заголовок для столбца цены
        ],
        append: fileExists, // Добавляем записи в файл, если он существует
        fieldDelimiter: ';' // Устанавливаем разделитель для полей как точку с запятой
      });

      // Функция для записи данных в CSV файл
      const logDataToCsv = async () => {
        // Проверяем, изменились ли данные и валидны ли они для записи
        if (
          baseTokenBalance !== null &&
          quoteTokenBalance !== null &&
          (baseTokenBalance !== previousBaseTokenBalance || quoteTokenBalance !== previousQuoteTokenBalance) &&
          quoteTokenBalance !== BigInt(0)
        ) {
          // Получаем текущее время и форматируем его
          const currentTime = new Date();
          const formattedTime = `${currentTime.getHours().toString().padStart(2, '0')}:${currentTime.getMinutes().toString().padStart(2, '0')}:${currentTime.getSeconds().toString().padStart(2, '0')}:${Math.floor(currentTime.getMilliseconds() / 10).toString().padStart(2, '0')}`;

          // Рассчитываем цену на основе балансов
          const price = ((Number(quoteTokenBalance) / Math.pow(10, solDecimal)) / (Number(baseTokenBalance) / Math.pow(10, tokenDecimal))).toFixed(20);

          // Создаем объект записи для CSV файла
          const record = {
            time: formattedTime, // Время
            baseTokenBalance: baseTokenBalance.toString(), // Баланс базового токена
            quoteTokenBalance: quoteTokenBalance.toString(), // Баланс котируемого токена
            price: price // Цена
          };

          try {
            // Записываем данные в CSV файл
            await csvWriter.writeRecords([record]);
          //  console.log('Data logged:', record); // Логируем запись в консоль

            // Обновляем предыдущие значения балансов
            previousBaseTokenBalance = baseTokenBalance;
            previousQuoteTokenBalance = quoteTokenBalance;
          } catch (error) {
            // Логируем ошибку записи данных
            console.error('Error writing to CSV:', error);
          }
        }
      };

      // Функция для записи специальных событий в CSV
      const logSpecialEventToCsv = async (event: string) => {
        // Получаем текущее время и форматируем его
        const currentTime = new Date();
        const formattedTime = `${currentTime.getHours().toString().padStart(2, '0')}:${currentTime.getMinutes().toString().padStart(2, '0')}:${currentTime.getSeconds().toString().padStart(2, '0')}:${Math.floor(currentTime.getMilliseconds() / 10).toString().padStart(2, '0')}`;

        // Создаем объект записи для CSV файла
        const record = {
          time: formattedTime, // Время
          baseTokenBalance: event, //=== 'Pool of 0' ? '0' : baseTokenBalance?.toString() || '0', // Специальное значение для базового токена
          quoteTokenBalance: event, //=== 'Low SOL balance' ? '< 0.4' : quoteTokenBalance?.toString() || '0', // Специальное значение для котируемого токена
          price: event//'N/A' // Устанавливаем цену как "N/A" для специальных событий
        };

        try {
          // Записываем данные в CSV файл
          await csvWriter.writeRecords([record]);
         // console.log('Special Event Logged:', record); // Логируем запись специального события в консоль
        } catch (error) {
          // Логируем ошибку записи данных
          console.error('Error writing special event to CSV:', error);
        }
      };

      // Подписка на изменения баланса базового токена
      const baseTokenSubscriptionId = await subscribeToTokenAccount(connection, quoteToken, async (balance) => {
        baseTokenBalance = balance; // Обновляем текущий баланс базового токена

        await logDataToCsv(); // Логируем данные в CSV

        if (Number(baseTokenBalance) === 0) {
          logSpecialEventToCsv('END')
          unsubscribeFromTokenAccount(connection, baseTokenSubscriptionId); // Отменяем подписку на базовый токен
          unsubscribeFromTokenAccount(connection, quoteTokenSubscriptionId); // Отменяем подписку на котируемый токен
         // console.log('Pool of 0'); // Логируем информацию о низком балансе
          resolve(); // Завершаем промис успешно
          return; // Завершаем функцию
        }

        
      });

      // Подписка на изменения баланса котируемого токена
      const quoteTokenSubscriptionId = await subscribeToTokenAccount(connection, solToken, async (balance) => {
        quoteTokenBalance = balance; // Обновляем текущий баланс котируемого токена

        await logDataToCsv(); // Логируем данные в CSV

        // Если баланс котируемого токена стал меньше 0.4, завершаем мониторинг
        if (Number(quoteTokenBalance) / Math.pow(10, solDecimal) < 0.4) {
          logSpecialEventToCsv('REMOVE')
          unsubscribeFromTokenAccount(connection, baseTokenSubscriptionId); // Отменяем подписку на базовый токен
          unsubscribeFromTokenAccount(connection, quoteTokenSubscriptionId); // Отменяем подписку на котируемый токен
        //  console.log('Low SOL balance'); // Логируем информацию о низком балансе
          resolve(); // Завершаем промис успешно
          return; // Завершаем функцию
        }

        if (Number(quoteTokenBalance) === 0) {
          logSpecialEventToCsv('END')
          unsubscribeFromTokenAccount(connection, baseTokenSubscriptionId); // Отменяем подписку на базовый токен
          unsubscribeFromTokenAccount(connection, quoteTokenSubscriptionId); // Отменяем подписку на котируемый токен
         // console.log('Pool of 0'); // Логируем информацию о низком балансе
          resolve(); // Завершаем промис успешно
          return; // Завершаем функцию
        }

        
      });

    } catch (error) {
      // Обработка ошибок при подключении к Solana
      console.error('Ошибка при мониторинге в потоке:', error);
      reject(error); // Отвергаем промис в случае ошибки
    }
  });
}

// Функция для отмены подписки
async function unsubscribeFromTokenAccount(connection: Connection, subscriptionId: number): Promise<void> {
  await connection.removeAccountChangeListener(subscriptionId);
 // console.log(`REMOVE LISTENER ${subscriptionId}`)
}

// subsWritPool(('BhNdEGJef9jSqT1iCEkFZ2bYZCdpC1vuiWtqDt87vBVp'),
//              ('4HqAjFKuQX7tnXEkxsjGQha3G4bcgER8qPXRahn9gj8F'),
//              9,9,
//              'pool//mint//'
//             ).catch(console.error); // Запускаем основную функцию и логируем ошибки



// import { Connection, PublicKey, AccountInfo, Context } from '@solana/web3.js'; // Импортируем необходимые модули из библиотеки @solana/web3.js для работы с Solana
// import { createObjectCsvWriter } from 'csv-writer'; // Импортируем библиотеку для записи данных в CSV файл
// import * as fs from 'fs'; // Импортируем модуль fs для работы с файловой системой

// // Функция для подписки на изменения баланса токенов на аккаунте
// export async function subscribeToTokenAccount(
//   connection: Connection, // Объект соединения с сетью Solana
//   tokenAccountString: string, // Публичный ключ аккаунта токена
//   callback: (balance: bigint) => void // Колбэк-функция, которая вызывается при изменении баланса
// ) {

//   const tokenAccountPublicKey = new PublicKey(tokenAccountString)

//   const subscriptionId = connection.onAccountChange(
//     tokenAccountPublicKey, // Публичный ключ аккаунта, изменения которого отслеживаются
//     (accountInfo: AccountInfo<Buffer>, context: Context) => {
//       // Извлечение данных аккаунта
//       const data = accountInfo.data; // Получаем данные аккаунта в виде буфера
//       const balance = data.readBigUInt64LE(64); // Читаем баланс токенов, используя метод readBigUInt64LE, начиная с байта 64

//       console.log(`Token balance for account ${tokenAccountPublicKey.toBase58()}: ${balance}`); // Выводим текущий баланс в консоль
//       callback(balance); // Вызываем колбэк-функцию с новым балансом
//     },
//     'confirmed' // Уровень подтверждения для подписки на изменения (подтвержденный)
//   );

//   console.log(`[] Subscribed to token account changes with subscription id: ${subscriptionId}`); // Логируем ID подписки
//   return subscriptionId; // Возвращаем ID подписки
// }

// export async function subsWritPool(
//   solToken: string, 
//   quoteToken: string, 
//   solDecimal: number , 
//   tokenDecimal: number,
//   pathDir: string,
// ): Promise<void> {

//   console.log('subsWritPool ', solToken, quoteToken, solDecimal, tokenDecimal, pathDir )

//   try {

//     // Преобразуем в формат цифр.
//     solDecimal = Number(solDecimal)
//     tokenDecimal = Number(tokenDecimal)

//     // Создаем соединение с Solana
//     const connection = new Connection(
//       //'https://mainnet.helius-rpc.com/?api-key=${process.env.HELIUS_API_KEY}', // URL для подключения к mainnet через RPC
//       'https://solana-mainnet.core.chainstack.com/9b0c78dd6740b6b86d4b403679e95376',
//       //'https://docs-demo.solana-mainnet.quiknode.pro',
//       'confirmed' // Уровень подтверждения
//     );
    

//     // адреса аккаунтов токенов в Raydium пуле
//     // const baseTokenAccountPublicKey = new PublicKey('BhNdEGJef9jSqT1iCEkFZ2bYZCdpC1vuiWtqDt87vBVp'); // Публичный ключ базового токена
//     // const quoteTokenAccountPublicKey = new PublicKey('4HqAjFKuQX7tnXEkxsjGQha3G4bcgER8qPXRahn9gj8F'); // Публичный ключ котируемого токена

//     // Инициализация переменных для хранения текущего и предыдущего балансов
//     let baseTokenBalance: bigint | null = null; // Текущий баланс базового токена
//     let quoteTokenBalance: bigint | null = null; // Текущий баланс котируемого токена
//     let previousBaseTokenBalance: bigint | null = null; // Предыдущий баланс базового токена
//     let previousQuoteTokenBalance: bigint | null = null; // Предыдущий баланс котируемого токена

//     const path = require('path');
//     const filePath = path.join(pathDir, 'balances.csv');

//     // Проверяем, существует ли файл
//     const fileExists = fs.existsSync(filePath);

//     // Создаем CSV writer с разделителем ";"
//     const csvWriter = createObjectCsvWriter({
//       path: filePath, // Путь к файлу CSV
//       header: [
//         { id: 'time', title: 'Time' }, // Заголовок для столбца времени
//         { id: 'baseTokenBalance', title: 'Base Token Balance' }, // Заголовок для столбца баланса базового токена
//         { id: 'quoteTokenBalance', title: 'Quote Token Balance' }, // Заголовок для столбца баланса котируемого токена
//         { id: 'price', title: 'Price' } // Заголовок для столбца соотношения
//       ],
//       append: fileExists, // Добавляем новые записи в конец файла только если файл существует
//       fieldDelimiter: ';' // Устанавливаем разделитель как точку с запятой
//     });

//     // Функция для логирования данных в CSV
//     const logDataToCsv = async () => {
//       // Проверяем, изменились ли данные перед записью
//       if (
//         baseTokenBalance !== null && // Проверяем, что баланс базового токена не равен null
//         quoteTokenBalance !== null && // Проверяем, что баланс котируемого токена не равен null
//         (baseTokenBalance !== previousBaseTokenBalance || quoteTokenBalance !== previousQuoteTokenBalance) && // Проверяем, изменились ли балансы
//         quoteTokenBalance !== BigInt(0) // Избегаем деления на ноль
//       ) {
//         // Получаем текущее время с миллисекундами
//         const currentTime = new Date();
//         const formattedTime = `${currentTime.getHours().toString().padStart(2, '0')}:${currentTime.getMinutes().toString().padStart(2, '0')}:${currentTime.getSeconds().toString().padStart(2, '0')}:${Math.floor(currentTime.getMilliseconds() / 10).toString().padStart(2, '0')}`; // Форматируем время в виде hh:mm:ss:ms

//         // Вычисляем price
//         const price = ((Number(quoteTokenBalance)/Math.pow(10, solDecimal)) / (Number(baseTokenBalance)/Math.pow(10, tokenDecimal))).toFixed(20); // Преобразуем BigInt в число для вычисления соотношения
//         // console.log((Number(quoteTokenBalance)/10**9), (Number(baseTokenBalance)/10**5))

//         // Создаем запись для логирования
//         const record = {
//           time: formattedTime, // Время с миллисекундами
//           baseTokenBalance: baseTokenBalance.toString(), // Преобразуем BigInt в строку для записи в CSV
//           quoteTokenBalance: quoteTokenBalance.toString(), // Преобразуем BigInt в строку для записи в CSV
//           price: price // price
//         };

//         try {
//           // Записываем данные в CSV
//           await csvWriter.writeRecords([record]); // Записываем новую запись
//           console.log('Data logged:', record); // Выводим в консоль подтверждение логирования

//           // Обновляем предыдущие значения балансов
//           previousBaseTokenBalance = baseTokenBalance;
//           previousQuoteTokenBalance = quoteTokenBalance;
//         } catch (error) {
//           console.error('Error writing to CSV:', error); // Логируем ошибку, если запись не удалась
//         }
//       }
//     };

     

//     // Подписка на изменения баланса базового токена
//     const baseTokenSubscriptionId = await subscribeToTokenAccount(connection, quoteToken, (balance) => {
//       baseTokenBalance = balance; // Обновляем текущий баланс базового токена

//       if (Number(baseTokenBalance) / Math.pow(10, solDecimal) < 0.1) {
//         unsubscribeFromTokenAccount(connection, baseTokenSubscriptionId);
//         unsubscribeFromTokenAccount(connection, quoteTokenSubscriptionId);
        
//         // Отправляем сообщение в основной поток
//         console.log('Subscription stopped due to low SOL balance');
//         // Автоматически завершаем процесс
//         process.exit(0); 
//       }

//       logDataToCsv(); // Логируем данные в CSV
//     });

//     // Подписка на изменения баланса котируемого токена
//     const quoteTokenSubscriptionId = await subscribeToTokenAccount(connection, solToken, (balance) => {
//       quoteTokenBalance = balance; // Обновляем текущий баланс котируемого токена
//       logDataToCsv(); // Логируем данные в CSV
//     });

    

//   } catch (error) {
//     console.error('Error connecting to Solana RPC:', error); // Логируем ошибку подключения к RPC
//   }
// }

// // Функция для отмены подписки
// async function unsubscribeFromTokenAccount(connection: Connection, subscriptionId: number) {
//   await connection.removeAccountChangeListener(subscriptionId);
//   console.log(`REMOVE LISTENER ${subscriptionId}`)
// }

// // subsWritPool(('BhNdEGJef9jSqT1iCEkFZ2bYZCdpC1vuiWtqDt87vBVp'),
// //              ('4HqAjFKuQX7tnXEkxsjGQha3G4bcgER8qPXRahn9gj8F'),
// //              9,9,
// //              'pool//mint//'
// //             ).catch(console.error); // Запускаем основную функцию и логируем ошибки
