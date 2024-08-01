import { Connection, PublicKey, AccountInfo, Context } from '@solana/web3.js';

// Функция для создания подписки на изменения баланса аккаунта
export async function subscribeToAccountBalance(
  connection: Connection, // Соединение с RPC
  accountPublicKey: PublicKey, // Публичный ключ аккаунта
  threshold: number, // Пороговое значение баланса в лампортах
  callback: (isAboveThreshold: boolean, balance: number) => void // Функция обратного вызова
) {
  // Подписка на изменения аккаунта
  const subscriptionId = connection.onAccountChange(
    accountPublicKey, // Публичный ключ аккаунта для подписки
    (accountInfo: AccountInfo<Buffer>, context: Context) => { // Обработчик изменений
      const balance = accountInfo.lamports; // Получение текущего баланса в лампортах
     // console.log(`New balance: ${balance}`); // Вывод нового баланса в консоль

      // Проверка, если баланс меньше порогового значения
      if (balance < threshold) {
        callback(false, balance); // Вызов обратного вызова с false
      } else {
        callback(true, balance); // Вызов обратного вызова с true
      }
    }
  );
  // Выводим в консоль сообщение о подписке с временной меткой
    console.log(`[] Subscribed to balance logs with subscription id: ${subscriptionId}`);

  // Возвращение идентификатора подписки
  return subscriptionId;
}

// // Пример использования функции
// const solanaEndpoint = 'https://api.mainnet-beta.solana.com';
// const connection = new Connection(solanaEndpoint); // Создание соединения с RPC
// const poolVaultPublicKey = new PublicKey('6v7qoEiVXpHnxq3RkVmoNNPmUy2ZBLBcYcNyZKMtQwWT'); // Публичный ключ аккаунта пула
// const threshold = 10_000_000; // Пороговое значение баланса

// // Вызов функции для создания подписки на изменения баланса
// const subscriptionId = createBalanceSubscription(connection, poolVaultPublicKey, threshold, (isAboveThreshold, balance) => {
//   if (!isAboveThreshold) {
//     console.log(`Пул выгружен?: ${balance}`); // Сообщение, если баланс ниже порога
//   } else {
//     console.log(`Пул в норме: ${balance}`); // Сообщение, если баланс выше порога
//   }
// });

// console.log(`Subscription ID: ${subscriptionId}`); // Вывод идентификатора подписки в консоль
