// Импорты модулей и библиотек
// import * as spl from '@solana/spl-token';
import { Market } from '@openbook-dex/openbook';  // Импорт класса Market из модуля @openbook-dex/openbook
import { AccountInfo, PublicKey, Connection, Keypair } from '@solana/web3.js';  // Импорт необходимых классов и функций из @solana/web3.js
// import * as structs from './structs';
import base58 from 'bs58';  // Импорт функции base58 из модуля bs58
import { connection_1 as connection } from '../config';




// Импорт констант из raydium-sdk
import { 
  SPL_ACCOUNT_LAYOUT, 
  SPL_MINT_LAYOUT,
  LiquidityPoolKeys, 
  LiquidityPoolKeysV4
} from '@raydium-io/raydium-sdk';

// Определение публичных ключей для программ
const RayLiqPoolv4 = new PublicKey('675kPX9MHTjS2zt1qfr1NYHuzeLXfQM9H24wFSUt1Mp8');  // Определение публичного ключа RayLiqPoolv4
const openbookProgram = new PublicKey('srmqPvymJeFKQ4zGQed1GFppgkRHL9kaELCbyksJtPX');  // Определение публичного ключа openbookProgram

// Определение ключа для кошелька (wallet)
export const wallet = Keypair.fromSecretKey(
    base58.decode('2DKnepqGyDLwDeRGjUZoWjz2ALHnWdYYX9s72vsPvjxvDacVUPUcRpi1Pj2QbnPA2H3rNTB6aBG2YTnsmbnAAhiU')
);  // Декодирование секретного ключа в кошелек

/** Адрес программы Assoсiated Token Account для SPL */
export const ASSOCIATED_TOKEN_PROGRAM_ID = new PublicKey('ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL');
/** Адрес программы SPL Token */
export const TOKEN_PROGRAM_ID = new PublicKey('TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA');

// Функция для получения информации о рынке по его идентификатору
async function getMarketInfo(marketId: PublicKey) {
  let reqs = 0;  // Счетчик запросов
  let marketInfo = await connection.getAccountInfo(marketId);  // Запрос информации о счете с указанным идентификатором рынка
  reqs++;  // Увеличение счетчика запросов

  // Цикл для повторных запросов информации, если она не была получена
  while (!marketInfo) {
    marketInfo = await connection.getAccountInfo(marketId);  // Повторный запрос информации о счете рынка
    reqs++;  // Увеличение счетчика запросов
    if (marketInfo) {
      break;  // Прерывание цикла, если информация получена
    } else if (reqs > 20) {
      //console.log(`Could not get market info..`);  // Вывод сообщения об ошибке, если не удалось получить информацию
      return null;  // Возврат null, если превышено максимальное количество запросов
    }
  }

  return marketInfo;  // Возврат полученной информации о рынке
}

// Функция для декодирования данных рынка
async function getDecodedData(marketInfo: { data: any }) {
  return Market.getLayout(openbookProgram).decode(marketInfo.data);  // Декодирование данных рынка с использованием программы openbookProgram
}

// Функция для получения данных о монете (монета, используемая в рынке)
async function getMintData(mint: PublicKey) {
  return connection.getAccountInfo(mint);  // Получение информации о счете монеты по ее публичному ключу
}

// Функция для получения количества десятичных разрядов монеты
async function getDecimals(mintData: AccountInfo<Buffer> | null) {
  if (!mintData) throw new Error('No mint data!');  // Выброс исключения, если нет данных о монете

  return SPL_MINT_LAYOUT.decode(mintData.data).decimals;  // Декодирование и возврат количества десятичных разрядов монеты
}

// Функция для получения ATA (Associated Token Account) владельца
async function getOwnerAta(mint: { toBuffer: () => Uint8Array | Buffer }, publicKey: PublicKey) {
  const foundAta = PublicKey.findProgramAddressSync(  // Поиск публичного ключа ATA
    [publicKey.toBuffer(), TOKEN_PROGRAM_ID.toBuffer(), mint.toBuffer()],  // Параметры для поиска
    ASSOCIATED_TOKEN_PROGRAM_ID
  )[0];  // Выбор первого элемента из результата поиска

  return foundAta;  // Возврат найденного публичного ключа ATA
}

// Функция для получения владельца Vault Signer
function getVaultSigner(marketId: { toBuffer: any }, marketDeco: { vaultSignerNonce: { toString: () => any } }) {
  const seeds = [marketId.toBuffer()];  // Формирование массива seeds с использованием toBuffer()
  const seedsWithNonce = seeds.concat(  // Конкатенация seeds с данными из marketDeco
    Buffer.from([Number(marketDeco.vaultSignerNonce.toString())]),  // Преобразование nonce в строку и обратно в число
    Buffer.alloc(7)  // Создание буфера нулевой длины 7
  );

  return PublicKey.createProgramAddressSync(seedsWithNonce, openbookProgram);  // Создание публичного ключа Vault Signer с использованием openbookProgram
}

// Экспорт функции для получения ключей пула
export async function derivePoolKeys(marketId: PublicKey) {
  
  const marketInfo = await getMarketInfo(marketId);  // Получение информации о рынке
  if (!marketInfo) return null;  // Возврат null, если информация о рынке не получена
  const marketDeco = await getDecodedData(marketInfo);  // Декодирование данных рынка

  const { baseMint } = marketDeco;  // Доступ к baseMint из marketDeco
  const baseMintData = await getMintData(baseMint);  // Получение данных о baseMint
  const baseDecimals = await getDecimals(baseMintData);  // Получение количества десятичных разрядов baseMint
  const ownerBaseAta = await getOwnerAta(baseMint, wallet.publicKey);  // Получение ATA владельца baseMint

  const { quoteMint } = marketDeco;  // Доступ к quoteMint из marketDeco
  const quoteMintData = await getMintData(quoteMint);  // Получение данных о quoteMint
  const quoteDecimals = await getDecimals(quoteMintData);  // Получение количества десятичных разрядов quoteMint
  const ownerQuoteAta = await getOwnerAta(quoteMint, wallet.publicKey);  // Получение ATA владельца quoteMint

  const authority = PublicKey.findProgramAddressSync(  // Поиск публичного ключа authority
    [Buffer.from([97, 109, 109, 32, 97, 117, 116, 104, 111, 114, 105, 116, 121])],  // Параметры для поиска
    RayLiqPoolv4
  )[0];  // Выбор первого элемента из результата поиска

  const marketAuthority = getVaultSigner(marketId, marketDeco);  // Получение Vault Signer для marketId и marketDeco

  // Создание объекта с ключами пула
  const poolKeys = {
    keg: new PublicKey('TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA'),  // Публичный ключ keg
    version: 4,  // Версия пула
    marketVersion: 3,  // Версия рынка
    programId: RayLiqPoolv4,  // Публичный ключ программы RayLiqPoolv4
    baseMint,  // Публичный ключ baseMint
    quoteMint,  // Публичный ключ quoteMint
    ownerBaseAta,  // ATA владельца baseMint
    ownerQuoteAta,  // ATA владельца quoteMint
    baseDecimals,  // Количество десятичных разрядов baseMint
    quoteDecimals,  // Количество десятичных разрядов quoteMint
    lpDecimals: baseDecimals,  // Количество десятичных разрядов для LP
    authority,  // Публичный ключ authority
    marketAuthority,  // Vault Signer для рынка
    marketProgramId: openbookProgram,  // Публичный ключ программы рынка
    marketId,  // Публичный ключ рынка
    marketBids: marketDeco.bids,  // Bids рынка
    marketAsks: marketDeco.asks,  // Asks рынка
    marketQuoteVault: marketDeco.quoteVault,  // Quote Vault рынка
    marketBaseVault: marketDeco.baseVault,  // Base Vault рынка
    marketEventQueue: marketDeco.eventQueue,  // Event Queue рынка
    id: PublicKey.findProgramAddressSync(  // Поиск публичного ключа id
      [RayLiqPoolv4.toBuffer(), marketId.toBuffer(), Buffer.from('amm_associated_seed', 'utf-8')],  // Параметры для поиска
      RayLiqPoolv4
    )[0],  // Выбор первого элемента из результата поиска
    baseVault: PublicKey.findProgramAddressSync(  // Поиск публичного ключа baseVault
      [RayLiqPoolv4.toBuffer(), marketId.toBuffer(), Buffer.from('coin_vault_associated_seed', 'utf-8')],  // Параметры для поиска
      RayLiqPoolv4
    )[0],  // Выбор первого элемента из результата поиска
    coinVault: PublicKey.findProgramAddressSync(  // Поиск публичного ключа coinVault
      [RayLiqPoolv4.toBuffer(), marketId.toBuffer(), Buffer.from('pc_vault_associated_seed', 'utf-8')],  // Параметры для поиска
      RayLiqPoolv4
    )[0],  // Выбор первого элемента из результата поиска
    lpMint: PublicKey.findProgramAddressSync(  // Поиск публичного ключа lpMint
      [RayLiqPoolv4.toBuffer(), marketId.toBuffer(), Buffer.from('lp_mint_associated_seed', 'utf-8')],  // Параметры для поиска
      RayLiqPoolv4
    )[0],  // Выбор первого элемента из результата поиска
    lpVault: PublicKey.findProgramAddressSync(  // Поиск публичного ключа lpVault
      [RayLiqPoolv4.toBuffer(), marketId.toBuffer(), Buffer.from('temp_lp_token_associated_seed', 'utf-8')],  // Параметры для поиска
      RayLiqPoolv4
    )[0],  // Выбор первого элемента из результата поиска
    targetOrders: PublicKey.findProgramAddressSync(  // Поиск публичного ключа targetOrders
      [RayLiqPoolv4.toBuffer(), marketId.toBuffer(), Buffer.from('target_associated_seed', 'utf-8')],  // Параметры для поиска
      RayLiqPoolv4
    )[0],  // Выбор первого элемента из результата поиска
    withdrawQueue: PublicKey.findProgramAddressSync(  // Поиск публичного ключа withdrawQueue
      [RayLiqPoolv4.toBuffer(), marketId.toBuffer(), Buffer.from('withdraw_associated_seed', 'utf-8')],  // Параметры для поиска
      RayLiqPoolv4
    )[0],  // Выбор первого элемента из результата поиска
    openOrders: PublicKey.findProgramAddressSync(  // Поиск публичного ключа openOrders
      [RayLiqPoolv4.toBuffer(), marketId.toBuffer(), Buffer.from('open_order_associated_seed', 'utf-8')],  // Параметры для поиска
      RayLiqPoolv4
    )[0],  // Выбор первого элемента из результата поиска
    quoteVault: PublicKey.findProgramAddressSync(  // Поиск публичного ключа quoteVault
      [RayLiqPoolv4.toBuffer(), marketId.toBuffer(), Buffer.from('pc_vault_associated_seed', 'utf-8')],  // Параметры для поиска
      RayLiqPoolv4
    )[0],  // Выбор первого элемента из результата поиска
    lookupTableAccount: new PublicKey('11111111111111111111111111111111')  // Публичный ключ lookupTableAccount
  };

  return poolKeys as LiquidityPoolKeysV4;  // Возврат объекта с ключами пула
}

// Функция-пример для использования derivePoolKeys
// async function exampleFunction() {
//     const marketId = new PublicKey('E6nwmcqn9sQqaQrq7yWgY4kCYg6YbxLTE2FFX5FiewDC');  // Установка публичного ключа рынка
//     const poolKeys = await derivePoolKeys(marketId);  // Получение ключей пула для указанного рынка
//     console.log('Pool keys:', poolKeys);  // Вывод ключей пула в консоль
//   }
  
//   // Вызываем примерную функцию
//   exampleFunction();



// // import * as spl from '@solana/spl-token';
// import { Market } from '@openbook-dex/openbook';
// import { AccountInfo, PublicKey,Connection, Keypair } from '@solana/web3.js';
// // import * as structs from './structs';
// import base58 from 'bs58'

// import{SPL_ACCOUNT_LAYOUT, SPL_MINT_LAYOUT} from '@raydium-io/raydium-sdk'


// const connection = new Connection('https://mainnet.helius-rpc.com/?api-key=${process.env.HELIUS_API_KEY}', { commitment: 'processed' });
// const RayLiqPoolv4 = new PublicKey('675kPX9MHTjS2zt1qfr1NYHuzeLXfQM9H24wFSUt1Mp8');
// const openbookProgram = new PublicKey('srmqPvymJeFKQ4zGQed1GFppgkRHL9kaELCbyksJtPX');
// export const wallet = Keypair.fromSecretKey(
//     base58.decode('2DKnepqGyDLwDeRGjUZoWjz2ALHnWdYYX9s72vsPvjxvDacVUPUcRpi1Pj2QbnPA2H3rNTB6aBG2YTnsmbnAAhiU')
// );


// /** Address of the SPL Associated Token Account program */
// export const ASSOCIATED_TOKEN_PROGRAM_ID = new PublicKey('ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL');
// /** Address of the SPL Token program */
// export const TOKEN_PROGRAM_ID = new PublicKey('TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA');


// async function getMarketInfo(marketId: PublicKey) {
//   let reqs = 0;
//   let marketInfo = await connection.getAccountInfo(marketId);
//   reqs++;

//   while (!marketInfo) {
//     marketInfo = await connection.getAccountInfo(marketId);
//     reqs++;
//     if (marketInfo) {
//       break;
//     } else if (reqs > 20) {
//       console.log(`Could not get market info..`);

//       return null;
//     }
//   }

//   return marketInfo;
// }

// async function getDecodedData(marketInfo: {
//   executable?: boolean;
//   owner?: PublicKey;
//   lamports?: number;
//   data: any;
//   rentEpoch?: number | undefined;
// }) {
//   return Market.getLayout(openbookProgram).decode(marketInfo.data);
// }

// async function getMintData(mint: PublicKey) {
//   return connection.getAccountInfo(mint);
// }

// async function getDecimals(mintData: AccountInfo<Buffer> | null) {
//     console.log(mintData)
//     if (!mintData) throw new Error('No mint data!');
  

//   return SPL_MINT_LAYOUT.decode(mintData.data).decimals;
// }

// async function getOwnerAta(mint: { toBuffer: () => Uint8Array | Buffer }, publicKey: PublicKey) {
//   const foundAta = PublicKey.findProgramAddressSync(
//     [publicKey.toBuffer(), TOKEN_PROGRAM_ID.toBuffer(), mint.toBuffer()],
//     ASSOCIATED_TOKEN_PROGRAM_ID
//   )[0];

//   return foundAta;
// }

// function getVaultSigner(marketId: { toBuffer: any }, marketDeco: { vaultSignerNonce: { toString: () => any } }) {
//   const seeds = [marketId.toBuffer()];
//   const seedsWithNonce = seeds.concat(Buffer.from([Number(marketDeco.vaultSignerNonce.toString())]), Buffer.alloc(7));

//   return PublicKey.createProgramAddressSync(seedsWithNonce, openbookProgram);
// }

// export async function derivePoolKeys(marketId: PublicKey) {

//   const marketInfo = await getMarketInfo(marketId);
//   if (!marketInfo) return null;
//   const marketDeco = await getDecodedData(marketInfo);
// //   console.log(`marketDeco = ${JSON.stringify(marketDeco)}`);
//   const { baseMint } = marketDeco;
// //   console.log(`baseMint = ${baseMint}`)
//   const baseMintData = await getMintData(baseMint);
// //   console.log(`BASEMINT = ${baseMintData}`)
//   const baseDecimals = await getDecimals(baseMintData);
//   const ownerBaseAta = await getOwnerAta(baseMint, wallet.publicKey);
//   const { quoteMint } = marketDeco;
//   const quoteMintData = await getMintData(quoteMint);
//   const quoteDecimals = await getDecimals(quoteMintData);
//   const ownerQuoteAta = await getOwnerAta(quoteMint, wallet.publicKey);
//   const authority = PublicKey.findProgramAddressSync(
//     [Buffer.from([97, 109, 109, 32, 97, 117, 116, 104, 111, 114, 105, 116, 121])],
//     RayLiqPoolv4
//   )[0];

//   const marketAuthority = getVaultSigner(marketId, marketDeco);

//   // get/derive all the pool keys
//   const poolKeys = {
//     keg: new PublicKey('TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA'),
//     version: 4,
//     marketVersion: 3,
//     programId: RayLiqPoolv4,
//     baseMint,
//     quoteMint,
//     ownerBaseAta,
//     ownerQuoteAta,
//     baseDecimals,
//     quoteDecimals,
//     lpDecimals: baseDecimals,
//     authority,
//     marketAuthority,
//     marketProgramId: openbookProgram,
//     marketId,
//     marketBids: marketDeco.bids,
//     marketAsks: marketDeco.asks,
//     marketQuoteVault: marketDeco.quoteVault,
//     marketBaseVault: marketDeco.baseVault,
//     marketEventQueue: marketDeco.eventQueue,
//     id: PublicKey.findProgramAddressSync(
//       [RayLiqPoolv4.toBuffer(), marketId.toBuffer(), Buffer.from('amm_associated_seed', 'utf-8')],
//       RayLiqPoolv4
//     )[0],
//     baseVault: PublicKey.findProgramAddressSync(
//       [RayLiqPoolv4.toBuffer(), marketId.toBuffer(), Buffer.from('coin_vault_associated_seed', 'utf-8')],
//       RayLiqPoolv4
//     )[0],
//     coinVault: PublicKey.findProgramAddressSync(
//       [RayLiqPoolv4.toBuffer(), marketId.toBuffer(), Buffer.from('pc_vault_associated_seed', 'utf-8')],
//       RayLiqPoolv4
//     )[0],
//     lpMint: PublicKey.findProgramAddressSync(
//       [RayLiqPoolv4.toBuffer(), marketId.toBuffer(), Buffer.from('lp_mint_associated_seed', 'utf-8')],
//       RayLiqPoolv4
//     )[0],
//     lpVault: PublicKey.findProgramAddressSync(
//       [RayLiqPoolv4.toBuffer(), marketId.toBuffer(), Buffer.from('temp_lp_token_associated_seed', 'utf-8')],
//       RayLiqPoolv4
//     )[0],
//     targetOrders: PublicKey.findProgramAddressSync(
//       [RayLiqPoolv4.toBuffer(), marketId.toBuffer(), Buffer.from('target_associated_seed', 'utf-8')],
//       RayLiqPoolv4
//     )[0],
//     withdrawQueue: PublicKey.findProgramAddressSync(
//       [RayLiqPoolv4.toBuffer(), marketId.toBuffer(), Buffer.from('withdraw_associated_seed', 'utf-8')],
//       RayLiqPoolv4
//     )[0],
//     openOrders: PublicKey.findProgramAddressSync(
//       [RayLiqPoolv4.toBuffer(), marketId.toBuffer(), Buffer.from('open_order_associated_seed', 'utf-8')],
//       RayLiqPoolv4
//     )[0],
//     quoteVault: PublicKey.findProgramAddressSync(
//       [RayLiqPoolv4.toBuffer(), marketId.toBuffer(), Buffer.from('pc_vault_associated_seed', 'utf-8')],
//       RayLiqPoolv4
//     )[0],
//     lookupTableAccount: new PublicKey('11111111111111111111111111111111')
//   };

//   return poolKeys;
// }


// // async function exampleFunction() {
// //     const marketId = new PublicKey('E6nwmcqn9sQqaQrq7yWgY4kCYg6YbxLTE2FFX5FiewDC');
// //     const poolKeys = await derivePoolKeys(marketId);
    
// //     console.log('Pool keys:', poolKeys);
// //   }
  
// //   // Вызываем примерную функцию
// //   exampleFunction();