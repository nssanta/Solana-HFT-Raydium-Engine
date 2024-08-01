import {
    Connection,
    PublicKey,
    LogsCallback,
    Logs,
    ParsedTransactionWithMeta
} from '@solana/web3.js';

import path from 'path';

import {derivePoolKeys} from './getPoolId'
import { checkTokenProperties } from '../filters/checkMutFreez';
import { findInitData } from '../helpers/getOpenData';
import { spawn, Thread, Worker, Pool } from 'threads';
import {convertPoolKeysToStrings} from '../helpers/ketToString'

import { connection_1 as connection } from '../config';


async function getIdPollForMarket(key: string) {

  // // Время начала выполнения функции
  // const startTime = new Date();
  // console.log('Start Time = ', startTime);

  try {
      // Делаем формат публичного ключа маркета из строки
      const marketId = new PublicKey(key);

      // Получаем информацию об аккаунте, связанном с заданным публичным ключом маркета
      // const accountInfo = await connection.getParsedAccountInfo(marketId);
      // const marketInfo = accountInfo.value?.data;

      // Проверяем, что данные аккаунта представляют собой буфер
      // if (!marketInfo || !Buffer.isBuffer(marketInfo)) {
      //     throw new Error('Account data is not a buffer or is undefined');
      // }

      // Формируем буферы для seed, RAY4_BYTES и MARKET_BYTES
      const seed = Buffer.from('amm_associated_seed');
      const RAY4_BYTES = new PublicKey('675kPX9MHTjS2zt1qfr1NYHuzeLXfQM9H24wFSUt1Mp8').toBuffer();
      const MARKET_BYTES = marketId.toBuffer();

      // Выводим в консоль значения RAY4_BYTES и MARKET_BYTES
      // console.log(RAY4_BYTES, MARKET_BYTES);

      // Вычисляем id Пула с использованием метода findProgramAddressSync у публичного ключа
      const [ammId, _] = PublicKey.findProgramAddressSync([RAY4_BYTES, MARKET_BYTES, seed], new PublicKey('675kPX9MHTjS2zt1qfr1NYHuzeLXfQM9H24wFSUt1Mp8'));

      // // Время окончания выполнения функции
      // const endTime = new Date();
      // console.log('End Time = ', endTime);
      // // Выводим в консоль время выполнения функции в миллисекундах
      // console.log('Execution Time: ', endTime.getTime() - startTime.getTime());

      // Выводим в консоль строковое представление ammId
      console.log(ammId.toString());

      return ammId

  } catch (e) {
      // Выводим в консоль ошибку, если она произошла
      console.error(`[${new Date().toISOString()}] ошибка в функции getIdPollForMarket: ${e}`);

      return null
  }

}

/**
 * Функция для проверку нужной инструкции, нужные поля и нужные данные.
 * @param instruction один блок инструкций
 * @returns булевское значение
 */
function validateInstruction(instruction: any): boolean {
    // Проверка наличия полей accounts, data и programId
    if (!instruction.accounts || !instruction.data || !instruction.programId || instruction.stackHeight === undefined) {
     // console.log(instruction); // Выводим содержимое инструкции для отладки
      //console.log('Missing required fields'); // Вывод сообщения, если отсутствуют обязательные поля
      return false; // Возврат false, если проверка не пройдена
    }
  
    // Проверка наличия 10 ключей в accounts
    if (!Array.isArray(instruction.accounts) || instruction.accounts.length !== 10) {
      //console.log(instruction); // Выводим содержимое инструкции для отлад'
      //console.log('Accounts array does not contain 10 keys'); // Вывод сообщения, если в accounts не 10 ключей
      return false; // Возврат false, если проверка не пройдена
    }
  
    // Проверка соответствия programId ожидаемому значению
    const expectedProgramId = 'srmqPvymJeFKQ4zGQed1GFppgkRHL9kaELCbyksJtPX'; // Ожидаемое значение programId
    if (instruction.programId.toString() !== expectedProgramId) {
      //console.log(instruction); // Выводим содержимое инструкции для отладки
      //console.log(`ProgramId does not match expected value: ${expectedProgramId}`); // Вывод сообщения, если programId не соответствует ожидаемому значению
      return false; // Возврат false, если проверка не пройдена
    }
  
    // Все проверки пройдены
    return true // Возврат true, если все проверки пройдены
  }

/**
 * Функция запрашивает транзакцию, и проверяет есть ли в ней нужные инструкции.
 * @param signature хеш транзакции
 * @returns false или id Market
 */
async function fetchAndValidateTransaction(signature: string) {
    try {
      // Запрос транзакции по её подписи
      const trans: ParsedTransactionWithMeta | null = await connection.getParsedTransaction(signature, {
        maxSupportedTransactionVersion: 0,
      });
      // Проверка наличия транзакции и её инструкций
      if (trans && trans.transaction.message.instructions) {
        //console.log('Transaction found:', trans); // Выводим транзакцию для отладки
        // Перебор инструкций в транзакции
        for (const instruction of trans.transaction.message.instructions) {
          //console.log('Instruction:', instruction); // Выводим инструкцию для отладки
            const instr: any = instruction
            // Валидация инструкции
            if (validateInstruction(instruction)) {
                console.log('Instruction is valid'); // :, instruction Вывод сообщения, если инструкция валидна
                //console.log(`Транзакция где есть инициализация пула. ${instr.accounts[0]}`);

                //console.log('DATA = ', instr.data)

                return instr.accounts[0];
            } else {
                //console.log('Invalid instruction:', ); // Вывод сообщения, если инструкция не валидна instruction
            }
        }
      } else {
        //console.log('Transaction not found or has no instructions'); // Вывод сообщения, если транзакция не найдена или у неё нет инструкций
        return false;
      }
    } catch (error) {
      //console.error('Error fetching transaction', error); // Вывод сообщения об ошибке, если запрос транзакции завершился неудачей
      return false;
    }
  }

// Переменная для хранения идентификатора подписки на логи
let subscriptionId: number;

// Функция для обработки ключа пула
const processPoolKey = async (poolKey: any) => {
 // console.log('Starting processing for pool key:', poolKey);

  try {
    // Подготовка данных для передачи в воркер
    const workerData = {
      logEntry: 'Some log entry',
      poolKeys: convertPoolKeysToStrings(poolKey), // Преобразование ключей пула в строки
    };

    // Путь к файлу воркера
    const workerPath = './analyzyWork.ts';

    // Создание нового воркера и выполнение функции
    const worker = await spawn(new Worker(workerPath), { timeout: 30000 });
    try {
        const result = await worker(workerData);
        //console.log('Worker result:', result);
    } catch (workerError) {
        //console.error('Worker execution error:', workerError);
    } finally {
        await Thread.terminate(worker);
    }

  } catch (error) {
    console.error('Worker error:', error); // Ловим и выводим ошибки воркера
  }
};

// Функция для обработки логов транзакций
const handleLogs: LogsCallback = async (txLogs: Logs) => {
  if (txLogs.err == null) { // Если ошибок нет
    const sign = txLogs.signature; // Получаем подпись транзакции
    const tasks = []; // Массив для хранения задач

    for (const instruction of txLogs.logs) {
      // Проверяем, если инструкция соответствует нужному типу
      if (instruction === 'Program srmqPvymJeFKQ4zGQed1GFppgkRHL9kaELCbyksJtPX invoke [1]') {
      //  console.log('Transaction signature:', sign);

        try {
          // Проверяем, валидна ли транзакция
          const key = await fetchAndValidateTransaction(sign);

          if (key !== false && key !== undefined && key !== "undefined") {
          //  console.log(`Ключ ${key} ${typeof(key)}`);
            // Получаем ID пула для рынка
            //const idPool = await getIdPollForMarket(key.toString());
           // console.log(`[*] POOL ID : ${idPool}`);

            // Получаем ключи пула
            const poolKey = await derivePoolKeys(key);

            if (poolKey) {
           //   console.log(`КЛЮЧИ ПОЛУЧЕНЫ!!!!!!!!!!!!!!!!!!!!!!!\n${new Date()}`);

              const MutFreez = await checkTokenProperties(poolKey)
            //  console.log(`MutFreez = ${MutFreez}`)
              // Если токене не заморожен и не мутабельны методанные
              if(MutFreez.isFreezable === false && MutFreez.isMutable === false){
                
                // Удаляем слушателя логов, если он существует
                if (subscriptionId) {
                  connection.removeOnLogsListener(subscriptionId);
                }

                // Добавляем задачу на обработку ключа пула в массив задач
                tasks.push(processPoolKey(poolKey));
              }
            }
          }
        } catch (error) {
          console.error('Error processing transaction:', error); // Ловим и выводим ошибки при обработке транзакции
        }
      }
    }

    // Выполняем все задачи параллельно
    try {
      await Promise.all(tasks);
    } catch (error) {
      console.error('Error processing pool keys:', error); // Ловим и выводим ошибки при выполнении задач
    }
  }
};

// Основная функция для настройки и запуска подписки на логи
const scanner = async () => {
  // Идентификатор программы Raydium для подписки на логи
  const RAYDIUM_POOL_V4_PROGRAM_ID = new PublicKey('srmqPvymJeFKQ4zGQed1GFppgkRHL9kaELCbyksJtPX');
  // Подписка на логи указанной программы
  subscriptionId = connection.onLogs(
    RAYDIUM_POOL_V4_PROGRAM_ID,
    handleLogs, // Функция для обработки логов
    'confirmed' // Уровень подтверждения
  );

  console.log(`Subscribed to logs with subscription id: ${subscriptionId}`);
};

// Запуск основной функции
const main = async () => {
  await scanner();
};

main();


// async function scanner() {
//     // Подключение
//     const connection = new Connection('https://mainnet.helius-rpc.com/?api-key=${process.env.HELIUS_API_KEY}', { commitment: 'confirmed' });
//     // Ключ программы
//     const RAYDIUM_POOL_V4_PROGRAM_ID = new PublicKey('srmqPvymJeFKQ4zGQed1GFppgkRHL9kaELCbyksJtPX');

//     let pot = 0

//     // Функция колбэк
//     const handleLogs: LogsCallback = async (txLogs: Logs) => {
//       // Если нет ошибки в логах
//       if (txLogs.err == null) {
//           // Хеш транзакции
//           const sign = txLogs.signature;
//           // Итерируем по логам
//           for (const instruction of txLogs.logs) {
//               // Ищем инструкции вызова программы
//               if (instruction === 'Program srmqPvymJeFKQ4zGQed1GFppgkRHL9kaELCbyksJtPX invoke [1]') {
//                   // console.log('Valid log:', instruction);
//                   console.log('Transaction signature:', sign);
//                   // Проверяем валидна ли транзакция
//                   const key = await fetchAndValidateTransaction(sign);
//                   //console.log(`Ключ ${key}`);

//                   // Если транзакция валидна и содержит Market ID
//                   if (key !== false && key !== undefined && key !== "undefined") {
//                     console.log(`Ключ ${key} ${typeof(key)}`);
//                     const idPool = await getIdPollForMarket(key.toString())
//                     console.log(`[*] POOL ID : ${idPool}`)
//                     //if(idPool){

//                       // const poolKeys = await formatAmmKeysById(idPool.toString())
//                       // console.log(`КЛЮЧИ ПОЛУЧЕНЫ!!!!!!!!!!!!!!!!!!!!!!!\n idPool = ${idPool} \n${new Date()}`)

//                       // console.log(poolKeys)

//                     const poolKey = await derivePoolKeys(key)
                    
//                     if(poolKey){
//                       console.log(`КЛЮЧИ ПОЛУЧЕНЫ!!!!!!!!!!!!!!!!!!!!!!!\n${new Date()}`)
//                       pot++;
//                       connection.removeOnLogsListener(subscriptionId)

//                       //console.log(poolKey)
//                       //console.log(poolKey)

//                       // const frezeeB = await checkFrezeeToken(poolKey)
//                       // console.log('FREZEE = ' , frezeeB)
//                       // const mutable = await checkMutableDate(poolKey)
//                       // console.log('MUTABLE = ' , mutable)

//                       // Запрашиваем методанные токена.
//                       // const MutFreez = await checkTokenProperties(poolKey)
//                       // console.log(MutFreez)

//                       // Если токене не заморожен и не мутабельны методанные
//                       //if(MutFreez.isFreezable === false && MutFreez.isMutable === false){
//                         console.log('TOKEN = ',idPool )
//                         console.log('\n')
//                         console.log(poolKey)

//                         try {
//                           // Подготовка данных для воркера
//                           const logEntry = 'Some log entry';
//                           const workerData = {
//                             logEntry,
//                             poolKeys: convertPoolKeysToStrings(poolKey), // Передаем poolKey воркеру
//                           };

//                           // Путь к файлу воркера
//                           const workerPath = './analyzyWork.ts'//path.resolve(__dirname, 'analyzyWork.ts'); //'..', 'mthreadings',

//                           // Создание нового воркера и выполнение функции
//                           const worker = await spawn(new Worker(workerPath));

//                           // Выполнение функции воркера и получение результата
//                           const result = await worker(workerData);
//                           console.log('!*!*!*!*!*!*!*!*!*!*!*!*!*!*!*:', result);

//                           //Завершение потока воркера
//                           await Thread.terminate(worker);
                          
//                         } catch (error) {
//                           console.error('Worker error:', error);
//                         }

//                     }
//                     // }
                      
//                   }
//               }   
//           }
//       }
//     };

//     // Начинаем слушать логи
//     const subscriptionId = connection.onLogs(
//         RAYDIUM_POOL_V4_PROGRAM_ID,
//         handleLogs,
//         'confirmed'
//     );

//     console.log(`Subscribed to logs with subscription id: ${subscriptionId}`);
// }

// async function main() {
//     await scanner();
// }

// main();

// Иногда есть вот такая ошибка:
// Worker error: Error: Timeout: Did not receive an init message from worker after 10000ms. Make sure the worker calls expose().
//     at Timeout._onTimeout (F:\___PROGRAMS\TypeScript\scanner_parser\node_modules\threads\dist\master\spawn.js:35:53)
//     at listOnTimeout (node:internal/timers:573:17)
//     at processTimers (node:internal/timers:514:7)



// [*] POOL ID : mkLjzXVEq6xMYMc88bMUSNyyXuDV23cwG4BSe5YKX8X
// КЛЮЧИ ПОЛУЧЕНЫ!!!!!!!!!!!!!!!!!!!!!!!
// Sat Jul 20 2024 09:48:42 GMT+0700 (Красноярск, стандартное время)
// { isMutable: true, isFreezable: null }
// TOKEN =  PublicKey [PublicKey(mkLjzXVEq6xMYMc88bMUSNyyXuDV23cwG4BSe5YKX8X)] {
//   _bn: <BN: b768f8a8802174867efeb314c066e8400852a5d88e8715153f803aa18908fec>
// }


// {
//   keg: PublicKey [PublicKey(TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA)] {
//     _bn: <BN: 6ddf6e1d765a193d9cbe146ceeb79ac1cb485ed5f5b37913a8cf5857eff00a9>
//   },
//   version: 4,
//   marketVersion: 3,
//   programId: PublicKey [PublicKey(675kPX9MHTjS2zt1qfr1NYHuzeLXfQM9H24wFSUt1Mp8)] {
//     _bn: <BN: 4bd949c43602c33f207790ed16a3524ca1b9975cf121a2a90cffec7df8b68acd>
//   },
//   baseMint: PublicKey [PublicKey(CHhV9JrnCP7RbxkTvg21utGXK3Gp95hgs8pCQtZw11rK)] {
//     _bn: <BN: a7b7a03cdbabc70d5d9c862149b4e84720f59b3d018f60750788657082b93dcc>
//   },
//   quoteMint: PublicKey [PublicKey(So11111111111111111111111111111111111111112)] {
//     _bn: <BN: 69b8857feab8184fb687f634618c035dac439dc1aeb3b5598a0f00000000001>
//   },
//   ownerBaseAta: PublicKey [PublicKey(CKt6hvFcFMEG3cgLJH1ToetZkbpzxbPqrJ49686HLJFW)] {
//     _bn: <BN: a846c9b18320e0d04e034e4a42ba56c408ee3925e497a44d43006f3242817305>
//   },
//   ownerQuoteAta: PublicKey [PublicKey(AfGvksrfVfEQWcQy5dyf77DCyHnhXNU2cvPWce3q3XMz)] {
//     _bn: <BN: 8f8742f9131d7d9636917a5febd4d0eb37f632b737031a1cf40f3f74ddd68d49>
//   },
//   baseDecimals: 9,
//   quoteDecimals: 9,
//   lpDecimals: 9,
//   authority: PublicKey [PublicKey(5Q544fKrFoe6tsEbD7S8EmxGTJYAKtTVhAW5Q5pge4j1)] {
//     _bn: <BN: 4157b0580f31c5fce44a62582dbcf9d78ee75943a084a393b350368d22899308>
//   },
//   marketAuthority: PublicKey [PublicKey(8uriEq1bTh9JvhpZn2PoZTc3sRAR48Y1Y6Y5L4eXAVah)] {
//     _bn: <BN: 758c380e7ffac91281150977aedf245dff7e3e629e8ab7eb56ba337026775b3a>
//   },
//   marketProgramId: PublicKey [PublicKey(srmqPvymJeFKQ4zGQed1GFppgkRHL9kaELCbyksJtPX)] {
//     _bn: <BN: d0751a8282da61305fe299c37b998e58471db1135037310f8be1045a60af6ee>
//   },
//   marketId: PublicKey [PublicKey(8t78m8VWAAETNQWAGdb1oVQn8RBH1NeCTgqTmo6MsqTH)] {
//     _bn: <BN: 75195d820f129a454a71d9544fbd510ed145b5ee2b3970ddd73b7df2e3956d64>
//   },
//   marketBids: PublicKey [PublicKey(Bk8fd3KqMv2Yj2DFAoqtZzELUcT5K8NaFG1gQaDKvAp)] {
//     _bn: <BN: 2c093ea225a191c3b186827003f338534ec8e401f1b4c4463e7cbda68d6371d>
//   },
//   marketAsks: PublicKey [PublicKey(5mqY7Y43Dq1SwM3f57NBrrCCK2HsnQVzqBrVheBUh8eV)] {
//     _bn: <BN: 46eb2f0175123949a36dd1ce5316b687ba556d194a40c949578e63f2c7c32cea>
//   },
//   marketQuoteVault: PublicKey [PublicKey(GuvkkaXdpqpp25WzfQsfBcGeZABxq4Qw7rmseXjeNvD5)] {
//     _bn: <BN: ec6e49437ac589db181c61f04b1c63cea6c5711f8ad423b7dcb99b3921046e08>
//   },
//   marketBaseVault: PublicKey [PublicKey(AHW8FVaQa5MieYio8eLGj9tNoRwvhtyN1LEzNBU6yAGG)] {
//     _bn: <BN: 89f368329ec4f6e8e00eb076562fe1735834816c7f89ecc439c0642a7fc0fda9>
//   },
//   marketEventQueue: PublicKey [PublicKey(5t46krpTrNrD4HwsjYKV4zjQSfidBSLKLxavHvBeMdGP)] {
//     _bn: <BN: 4882df9048157f82d7d166dc9fb17272805c7877c0092f9937c9f9b688eb997c>
//   },
//   id: PublicKey [PublicKey(mkLjzXVEq6xMYMc88bMUSNyyXuDV23cwG4BSe5YKX8X)] {
//     _bn: <BN: b768f8a8802174867efeb314c066e8400852a5d88e8715153f803aa18908fec>
//   },
//   baseVault: PublicKey [PublicKey(8yzBCK7TqgpmmwSv4CYm9tj1tsRTsC1Md21cVX4gwBke)] {
//     _bn: <BN: 769afb8ee7965e3b6b53cd54e9258d31d4e5b77dbd46b0cee47dd9d1d82eb88b>
//   },
//   coinVault: PublicKey [PublicKey(Gp3Zv1bXo3sKsHyVrW11nQvYeXXnV1X98soJv7FvzYaR)] {
//     _bn: <BN: eaec814694e33e2f127cb015b53576a2400fe37ad112245c35c064caacbf43e6>
//   },
//   lpMint: PublicKey [PublicKey(CEzEqJyvzBajsZMB7vCGdmzmtDAfPTugfH3W5L7LW93S)] {
//     _bn: <BN: a705d39481f2b9724bd465e3f73f3740ab6ec41093914015221f980019e32be5>
//   },
//   lpVault: PublicKey [PublicKey(ETxcTk1CoTTTFowauu9KBS24ReRC5ojReixpmeyqM7bX)] {
//     _bn: <BN: c80fe93cf28a77f26822fa232e4d07ddfb1d5403f844148adc23e19cafbef60a>
//   },
//   targetOrders: PublicKey [PublicKey(A8GqjJ9SY2rNrA94YSXMFCPaNvgA17r8S248GccNM1AD)] {
//     _bn: <BN: 879628952602c39ea9699097eae65dfdbf3149cbdf555ed18eaf0f99272f3da6>
//   },
//   withdrawQueue: PublicKey [PublicKey(3F6qUo4ZZXk1fk4AMMiXvv5ZfbDfM2JJL16fai8nbFpU)] {
//     _bn: <BN: 21541a9248de5e702b8fed5251bf4e5f7ffe433fc16e1c91f3285042426129f9>
//   },
//   openOrders: PublicKey [PublicKey(FNkJhX95XHJXLLekLEHBSmvBfmFpZW9S1Pjd4YfMEbLz)] {
//     _bn: <BN: d595c77cbc1adc369c4c5ab62ebcc1970e40d703cd23f4d667bd5503abc92397>
//   },
//   quoteVault: PublicKey [PublicKey(Gp3Zv1bXo3sKsHyVrW11nQvYeXXnV1X98soJv7FvzYaR)] {
//     _bn: <BN: eaec814694e33e2f127cb015b53576a2400fe37ad112245c35c064caacbf43e6>
//   },
//   lookupTableAccount: PublicKey [PublicKey(11111111111111111111111111111111)] {
//     _bn: <BN: 0>
//   }
// }