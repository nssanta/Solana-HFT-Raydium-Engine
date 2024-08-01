import { Connection, PublicKey, AccountInfo, Context } from '@solana/web3.js'; // Импортируем необходимые модули из библиотеки @solana/web3.js для работы с Solana
import { createObjectCsvWriter } from 'csv-writer'; // Импортируем библиотеку для записи данных в CSV файл
import * as fs from 'fs'; // Импортируем модуль fs для работы с файловой системой

// Функция для подписки на изменения баланса токенов на аккаунте
export async function subscribeToTokenAccount(
  connection: Connection, // Объект соединения с сетью Solana
  tokenAccountPublicKey: PublicKey, // Публичный ключ аккаунта токена
  callback: (balance: bigint) => void // Колбэк-функция, которая вызывается при изменении баланса
) {
  const subscriptionId = connection.onAccountChange(
    tokenAccountPublicKey, // Публичный ключ аккаунта, изменения которого отслеживаются
    (accountInfo: AccountInfo<Buffer>, context: Context) => {
      // Извлечение данных аккаунта
      const data = accountInfo.data; // Получаем данные аккаунта в виде буфера
      const balance = data.readBigUInt64LE(64); // Читаем баланс токенов, используя метод readBigUInt64LE, начиная с байта 64

      console.log(`Token balance for account ${tokenAccountPublicKey.toBase58()}: ${balance}`); // Выводим текущий баланс в консоль
      callback(balance); // Вызываем колбэк-функцию с новым балансом
    },
    'confirmed' // Уровень подтверждения для подписки на изменения (подтвержденный)
  );

  console.log(`[] Subscribed to token account changes with subscription id: ${subscriptionId}`); // Логируем ID подписки
  return subscriptionId; // Возвращаем ID подписки
}

async function subsWritPool(
  solToken: PublicKey, 
  quoteToken: PublicKey, 
  solDecimal: number, 
  tokenDecimal: number,
  pathDir: string
) {

  try {
    // Создаем соединение с Solana
    const connection = new Connection(
      'https://mainnet.helius-rpc.com/?api-key=${process.env.HELIUS_API_KEY}', // URL для подключения к mainnet через RPC
      //'https://solana-mainnet.core.chainstack.com/9b0c78dd6740b6b86d4b403679e95376',
      //'https://docs-demo.solana-mainnet.quiknode.pro',
      'confirmed' // Уровень подтверждения
    );

    // адреса аккаунтов токенов в Raydium пуле
    // const baseTokenAccountPublicKey = new PublicKey('BhNdEGJef9jSqT1iCEkFZ2bYZCdpC1vuiWtqDt87vBVp'); // Публичный ключ базового токена
    // const quoteTokenAccountPublicKey = new PublicKey('4HqAjFKuQX7tnXEkxsjGQha3G4bcgER8qPXRahn9gj8F'); // Публичный ключ котируемого токена

    // Инициализация переменных для хранения текущего и предыдущего балансов
    let baseTokenBalance: bigint | null = null; // Текущий баланс базового токена
    let quoteTokenBalance: bigint | null = null; // Текущий баланс котируемого токена
    let previousBaseTokenBalance: bigint | null = null; // Предыдущий баланс базового токена
    let previousQuoteTokenBalance: bigint | null = null; // Предыдущий баланс котируемого токена

    const filePath = pathDir+'balances.csv'; // Путь к файлу CSV

    // Проверяем, существует ли файл
    const fileExists = fs.existsSync(filePath);

    // Создаем CSV writer с разделителем ";"
    const csvWriter = createObjectCsvWriter({
      path: filePath, // Путь к файлу CSV
      header: [
        { id: 'time', title: 'Time' }, // Заголовок для столбца времени
        { id: 'baseTokenBalance', title: 'Base Token Balance' }, // Заголовок для столбца баланса базового токена
        { id: 'quoteTokenBalance', title: 'Quote Token Balance' }, // Заголовок для столбца баланса котируемого токена
        { id: 'ratio', title: 'Ratio' } // Заголовок для столбца соотношения
      ],
      append: fileExists, // Добавляем новые записи в конец файла только если файл существует
      fieldDelimiter: ';' // Устанавливаем разделитель как точку с запятой
    });

    // Функция для логирования данных в CSV
    const logDataToCsv = async () => {
      // Проверяем, изменились ли данные перед записью
      if (
        baseTokenBalance !== null && // Проверяем, что баланс базового токена не равен null
        quoteTokenBalance !== null && // Проверяем, что баланс котируемого токена не равен null
        (baseTokenBalance !== previousBaseTokenBalance || quoteTokenBalance !== previousQuoteTokenBalance) && // Проверяем, изменились ли балансы
        quoteTokenBalance !== BigInt(0) // Избегаем деления на ноль
      ) {
        // Получаем текущее время с миллисекундами
        const currentTime = new Date();
        const formattedTime = `${currentTime.getHours().toString().padStart(2, '0')}:${currentTime.getMinutes().toString().padStart(2, '0')}:${currentTime.getSeconds().toString().padStart(2, '0')}:${Math.floor(currentTime.getMilliseconds() / 10).toString().padStart(2, '0')}`; // Форматируем время в виде hh:mm:ss:ms

        // Вычисляем соотношение
        const ratio = (Number(quoteTokenBalance)/Math.pow(10, solDecimal)) / (Number(baseTokenBalance)/Math.pow(10, tokenDecimal)); // Преобразуем BigInt в число для вычисления соотношения
        // console.log((Number(quoteTokenBalance)/10**9), (Number(baseTokenBalance)/10**5))
        // Создаем запись для логирования
        const record = {
          time: formattedTime, // Время с миллисекундами
          baseTokenBalance: baseTokenBalance.toString(), // Преобразуем BigInt в строку для записи в CSV
          quoteTokenBalance: quoteTokenBalance.toString(), // Преобразуем BigInt в строку для записи в CSV
          ratio: ratio // Соотношение
        };

        try {
          // Записываем данные в CSV
          await csvWriter.writeRecords([record]); // Записываем новую запись
          console.log('Data logged:', record); // Выводим в консоль подтверждение логирования

          // Обновляем предыдущие значения балансов
          previousBaseTokenBalance = baseTokenBalance;
          previousQuoteTokenBalance = quoteTokenBalance;
        } catch (error) {
          console.error('Error writing to CSV:', error); // Логируем ошибку, если запись не удалась
        }
      }
    };

    // Подписка на изменения баланса базового токена
    subscribeToTokenAccount(connection, quoteToken, (balance) => {
      baseTokenBalance = balance; // Обновляем текущий баланс базового токена
      logDataToCsv(); // Логируем данные в CSV
    });

    // Подписка на изменения баланса котируемого токена
    subscribeToTokenAccount(connection, solToken, (balance) => {
      quoteTokenBalance = balance; // Обновляем текущий баланс котируемого токена
      logDataToCsv(); // Логируем данные в CSV
    });

  } catch (error) {
    console.error('Error connecting to Solana RPC:', error); // Логируем ошибку подключения к RPC
  }
}

// subsWritPool(new PublicKey('BhNdEGJef9jSqT1iCEkFZ2bYZCdpC1vuiWtqDt87vBVp'),
//              new PublicKey('4HqAjFKuQX7tnXEkxsjGQha3G4bcgER8qPXRahn9gj8F'),
//              9,5,
//              'pool//mint//'
//             ).catch(console.error); // Запускаем основную функцию и логируем ошибки
