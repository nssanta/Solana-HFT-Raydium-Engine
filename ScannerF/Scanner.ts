import {
  Connection,
  PublicKey,
  LogsCallback,
  Logs,
  ParsedTransactionWithMeta
} from '@solana/web3.js';

import { Worker } from 'worker_threads';
import path from 'path';

import { derivePoolKeys } from './getPoolId'
import { connection_1 } from '../config';

import { checkTokenProperties } from '../filters/checkMutFreez';
import { findInitData } from '../helpers/getOpenData';

// Derive AMM pool ID from market ID
async function getIdPollForMarket(key: string) {
  try {
    // Create PublicKey format from market string
    const marketId = new PublicKey(key);

    // Create buffers for seed, RAY4_BYTES and MARKET_BYTES
    const seed = Buffer.from('amm_associated_seed');
    const RAY4_BYTES = new PublicKey('675kPX9MHTjS2zt1qfr1NYHuzeLXfQM9H24wFSUt1Mp8').toBuffer();
    const MARKET_BYTES = marketId.toBuffer();

    // Derive Pool ID using findProgramAddressSync
    const [ammId, _] = PublicKey.findProgramAddressSync(
      [RAY4_BYTES, MARKET_BYTES, seed],
      new PublicKey('675kPX9MHTjS2zt1qfr1NYHuzeLXfQM9H24wFSUt1Mp8')
    );

    console.log(ammId.toString());
    return ammId;

  } catch (e) {
    console.error(`[${new Date().toISOString()}] Error in getIdPollForMarket: ${e}`);
    return null;
  }
}

/**
 * Validates the required instruction fields and data
 * @param instruction Instruction block
 * @returns Boolean value
 */
function validateInstruction(instruction: any): boolean {
  // Check for accounts, data and programId fields
  if (!instruction.accounts || !instruction.data || !instruction.programId || instruction.stackHeight === undefined) {
    return false;
  }

  // Check for exactly 10 keys in accounts array
  if (!Array.isArray(instruction.accounts) || instruction.accounts.length !== 10) {
    return false;
  }

  // Validate programId matches expected value
  const expectedProgramId = 'srmqPvymJeFKQ4zGQed1GFppgkRHL9kaELCbyksJtPX';
  if (instruction.programId.toString() !== expectedProgramId) {
    return false;
  }

  // All checks passed
  return true;
}

/**
 * Fetches a transaction and validates if it contains required instructions
 * @param signature Transaction hash
 * @returns false or Market ID
 */
async function fetchAndValidateTransaction(signature: string) {
  try {
    // Request transaction by signature
    const trans: ParsedTransactionWithMeta | null = await connection_1.getParsedTransaction(signature, {
      maxSupportedTransactionVersion: 0,
    });

    // Check if transaction exists and has instructions
    if (trans && trans.transaction.message.instructions) {
      // Iterate through transaction instructions
      for (const instruction of trans.transaction.message.instructions) {
        const instr: any = instruction;
        // Validate instruction
        if (validateInstruction(instruction)) {
          console.log('Instruction is valid');
          console.log('DATA = ', instr.data);
          return instr.accounts[0];
        }
      }
    } else {
      console.log('Transaction not found or has no instructions');
      return false;
    }
  } catch (error) {
    console.error('Error fetching transaction', error);
    return false;
  }
}

async function scanner() {
  // Program key
  const RAYDIUM_POOL_V4_PROGRAM_ID = new PublicKey('srmqPvymJeFKQ4zGQed1GFppgkRHL9kaELCbyksJtPX');

  // Callback function
  const handleLogs: LogsCallback = async (txLogs: Logs) => {
    // If no error in logs
    if (txLogs.err == null) {
      // Transaction hash
      const sign = txLogs.signature;
      // Iterate through logs
      for (const instruction of txLogs.logs) {
        // Look for program invocation instructions
        if (instruction === 'Program srmqPvymJeFKQ4zGQed1GFppgkRHL9kaELCbyksJtPX invoke [1]') {
          console.log('Transaction signature:', sign);
          // Validate transaction
          const key = await fetchAndValidateTransaction(sign);
          // If transaction is valid and contains Market ID
          if (key !== false && key !== undefined && key !== "undefined") {
            console.log(`Key ${key} ${typeof (key)}`);
            const idPool = await getIdPollForMarket(key.toString());
            console.log(`[*] POOL ID : ${idPool}`);

            const poolKey = await derivePoolKeys(key);

            if (poolKey) {
              console.log(`POOL KEYS RETRIEVED!!!\n${new Date()}`);

              connection_1.removeOnLogsListener(subscriptionId);

              // Request token metadata
              const MutFreez = await checkTokenProperties(poolKey);
              console.log(MutFreez);

              console.log('TOKEN = ', idPool);
              console.log('\n');
              console.log(poolKey);

              // Prepare worker data
              const logEntry = 'Some log entry';
              const workerData = {
                logEntry,
                poolKeys: poolKey // Pass poolKey to worker
              };

              // Worker file path
              const workerPath = path.resolve(__dirname, '..', 'mthreadings', 'analyzyWork.ts');

              // Create new worker
              const worker = new Worker(workerPath, { workerData });

              // Handle messages from worker
              worker.on('message', (message) => {
                console.log('Message from worker:', message);
              });

              // Handle worker errors
              worker.on('error', (error) => {
                console.error('Worker error:', error);
              });

              // Handle worker exit
              worker.on('exit', (code) => {
                if (code !== 0) {
                  console.error(`Worker stopped with exit code ${code}`);
                }
              });




            }
          }
        }
      }
    }
  };

  // Start listening to logs
  const subscriptionId = connection_1.onLogs(
    RAYDIUM_POOL_V4_PROGRAM_ID,
    handleLogs,
    'confirmed'
  );

  console.log(`Subscribed to logs with subscription id: ${subscriptionId}`);
}


async function main() {
  await scanner();
}

main();