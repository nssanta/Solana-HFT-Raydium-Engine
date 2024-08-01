// Import necessary modules and dependencies
import { expose } from 'threads/worker'; // Import expose function to export worker function
import fs from 'fs'; // Node.js file system module
import path from 'path'; // Node.js path module
import { LiquidityPoolKeysV4 } from '@raydium-io/raydium-sdk'; // Import Raydium library

import { findInitData } from '../helpers/getOpenData'; // Find pool init data
import Raydium from '../raydium/raydium'; // Import Raydium class
import { getFullMeta } from '../filters/checkMutFreez'; // Get all metadata
import { subsWritPool } from '../helpers/monitoringPrice'; // Monitor price and write data

// Define interface for data passed to worker
interface WorkerData {
  logEntry: string;
  poolKeys: LiquidityPoolKeysV4;
}

// Function performing all worker work
async function workerFunction(workerData: WorkerData) {
  const { logEntry, poolKeys } = workerData;

  // Get Token and decimals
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
    tokenVault = poolKeys.quoteMint;
  } else if (poolKeys.quoteMint.toString() === 'So11111111111111111111111111111111111111112') {
    mint = poolKeys.baseMint;
    solDecimal = poolKeys.quoteDecimals;
    tokenDecimal = poolKeys.baseDecimals;
    solVault = poolKeys.quoteVault;
    tokenVault = poolKeys.baseVault;
  }

  // *___ STEP #2 (create folder)

  // Define path to 'outScan' directory in project root
  const outScanPath = path.join(__dirname, '..', 'outScan');

  // Define path to 'mint' directory inside 'outScan'
  const dirPath = path.join(outScanPath, `${mint.toString()}`);

  // Check 'outScan' existence and create if not exists
  if (!fs.existsSync(outScanPath)) {
    fs.mkdirSync(outScanPath, { recursive: true });
  }

  // Check 'mint' directory existence and create if not exists
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }

  // *___ STEP #3 (save keys to separate file "key.csv")

  // Save keys to "key.csv"
  const keyFilePath = path.join(dirPath, 'key.csv');
  // Create and write header with columns
  fs.writeFileSync(
    keyFilePath,
    `id;authority;baseDecimals;baseMint;baseVault;lookupTableAccount;lpDecimals;lpMint;lpVault;marketAsks;marketAuthority;marketBaseVault;marketBids;marketEventQueue;marketId;marketProgramId;marketQuoteVault;marketVersion;openOrders;programId;quoteDecimals;quoteMint;targetOrders;version;withdrawQueue;\n`
  );
  fs.appendFileSync(
    keyFilePath,
    `${poolKeys.id.toString()};${poolKeys.authority.toString()};${poolKeys.baseDecimals.toString()};${poolKeys.baseMint.toString()};${poolKeys.baseVault.toString()};${poolKeys.lookupTableAccount.toString()};${poolKeys.lpDecimals.toString()};${poolKeys.lpMint.toString()};${poolKeys.lpVault.toString()};${poolKeys.marketAsks.toString()};${poolKeys.marketAuthority.toString()};${poolKeys.marketBaseVault.toString()};${poolKeys.marketBids.toString()};${poolKeys.marketEventQueue.toString()};${poolKeys.marketId.toString()};${poolKeys.marketProgramId.toString()};${poolKeys.marketQuoteVault.toString()};${poolKeys.marketVersion.toString()};${poolKeys.openOrders.toString()};${poolKeys.programId.toString()};${poolKeys.quoteDecimals.toString()};${poolKeys.quoteMint.toString()};${poolKeys.targetOrders.toString()};${poolKeys.version.toString()};${poolKeys.withdrawQueue.toString()};\n`
  );

  // ___ STEP #4 (get mint token metadata and save to "meta.json")

  // Get metadata
  const metadata = await getFullMeta(mint);

  // Save metadata to "meta.json"
  const metaFilePath = path.join(dirPath, 'meta.json');
  // Check if metadata exists and convert to json
  if (metadata !== null) {
    const metadataJson = JSON.stringify(metadata, null, 2);
    fs.writeFileSync(metaFilePath, metadataJson);
  } else {
    console.error('Metadata is null');
  }

  // ___ STEP #5 (start threads to monitor price and write data to file)
  await subsWritPool(solVault, tokenVault, solDecimal, tokenDecimal, dirPath);

  return 'Worker completed successfully'; // Return worker execution result
}

// Export workerFunction for use in main thread
expose(workerFunction);