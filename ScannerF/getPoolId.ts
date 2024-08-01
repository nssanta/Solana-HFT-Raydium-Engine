// Module and library imports
import { Market } from '@openbook-dex/openbook';
import { AccountInfo, PublicKey, Keypair } from '@solana/web3.js';
import base58 from 'bs58';
import { connection_1 } from '../config';

// Import constants from raydium-sdk
import { 
  SPL_MINT_LAYOUT,
  LiquidityPoolKeysV4
} from '@raydium-io/raydium-sdk';

// Define public keys for programs
const RayLiqPoolv4 = new PublicKey('675kPX9MHTjS2zt1qfr1NYHuzeLXfQM9H24wFSUt1Mp8');
const openbookProgram = new PublicKey('srmqPvymJeFKQ4zGQed1GFppgkRHL9kaELCbyksJtPX');

// Define wallet keypair from environment variable
export const wallet = Keypair.fromSecretKey(
    base58.decode(process.env.WALLET_PRIVATE_KEY || '')
);

/** Address of the SPL Associated Token Account program */
export const ASSOCIATED_TOKEN_PROGRAM_ID = new PublicKey('ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL');
/** Address of the SPL Token program */
export const TOKEN_PROGRAM_ID = new PublicKey('TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA');

// Function to get market information by its ID
async function getMarketInfo(marketId: PublicKey) {
  let reqs = 0;
  let marketInfo = await connection_1.getAccountInfo(marketId);
  reqs++;

  // Loop for retry requests if information was not received
  while (!marketInfo) {
    marketInfo = await connection_1.getAccountInfo(marketId);
    reqs++;
    if (marketInfo) {
      break;
    } else if (reqs > 20) {
      console.log(`Could not get market info..`);
      return null;
    }
  }

  return marketInfo;
}

// Function to decode market data
async function getDecodedData(marketInfo: { data: any }) {
  return Market.getLayout(openbookProgram).decode(marketInfo.data);
}

// Function to get mint (coin used in the market) data
async function getMintData(mint: PublicKey) {
  return connection_1.getAccountInfo(mint);
}

// Function to get the number of decimal places for the mint
async function getDecimals(mintData: AccountInfo<Buffer> | null) {
  if (!mintData) throw new Error('No mint data!');

  return SPL_MINT_LAYOUT.decode(mintData.data).decimals;
}

// Function to get owner's ATA (Associated Token Account)
async function getOwnerAta(mint: { toBuffer: () => Uint8Array | Buffer }, publicKey: PublicKey) {
  const foundAta = PublicKey.findProgramAddressSync(
    [publicKey.toBuffer(), TOKEN_PROGRAM_ID.toBuffer(), mint.toBuffer()],
    ASSOCIATED_TOKEN_PROGRAM_ID
  )[0];

  return foundAta;
}

// Function to get Vault Signer owner
function getVaultSigner(marketId: { toBuffer: any }, marketDeco: { vaultSignerNonce: { toString: () => any } }) {
  const seeds = [marketId.toBuffer()];
  const seedsWithNonce = seeds.concat(
    Buffer.from([Number(marketDeco.vaultSignerNonce.toString())]),
    Buffer.alloc(7)
  );

  return PublicKey.createProgramAddressSync(seedsWithNonce, openbookProgram);
}

// Export function to derive pool keys
export async function derivePoolKeys(marketId: PublicKey) {
  
  const marketInfo = await getMarketInfo(marketId);
  if (!marketInfo) return null;
  const marketDeco = await getDecodedData(marketInfo);

  const { baseMint } = marketDeco;
  const baseMintData = await getMintData(baseMint);
  const baseDecimals = await getDecimals(baseMintData);
  const ownerBaseAta = await getOwnerAta(baseMint, wallet.publicKey);

  const { quoteMint } = marketDeco;
  const quoteMintData = await getMintData(quoteMint);
  const quoteDecimals = await getDecimals(quoteMintData);
  const ownerQuoteAta = await getOwnerAta(quoteMint, wallet.publicKey);

  const authority = PublicKey.findProgramAddressSync(
    [Buffer.from([97, 109, 109, 32, 97, 117, 116, 104, 111, 114, 105, 116, 121])],
    RayLiqPoolv4
  )[0];

  const marketAuthority = getVaultSigner(marketId, marketDeco);

  // Create pool keys object
  const poolKeys = {
    keg: new PublicKey('TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA'),
    version: 4,
    marketVersion: 3,
    programId: RayLiqPoolv4,
    baseMint,
    quoteMint,
    ownerBaseAta,
    ownerQuoteAta,
    baseDecimals,
    quoteDecimals,
    lpDecimals: baseDecimals,
    authority,
    marketAuthority,
    marketProgramId: openbookProgram,
    marketId,
    marketBids: marketDeco.bids,
    marketAsks: marketDeco.asks,
    marketQuoteVault: marketDeco.quoteVault,
    marketBaseVault: marketDeco.baseVault,
    marketEventQueue: marketDeco.eventQueue,
    id: PublicKey.findProgramAddressSync(
      [RayLiqPoolv4.toBuffer(), marketId.toBuffer(), Buffer.from('amm_associated_seed', 'utf-8')],
      RayLiqPoolv4
    )[0],
    baseVault: PublicKey.findProgramAddressSync(
      [RayLiqPoolv4.toBuffer(), marketId.toBuffer(), Buffer.from('coin_vault_associated_seed', 'utf-8')],
      RayLiqPoolv4
    )[0],
    coinVault: PublicKey.findProgramAddressSync(
      [RayLiqPoolv4.toBuffer(), marketId.toBuffer(), Buffer.from('pc_vault_associated_seed', 'utf-8')],
      RayLiqPoolv4
    )[0],
    lpMint: PublicKey.findProgramAddressSync(
      [RayLiqPoolv4.toBuffer(), marketId.toBuffer(), Buffer.from('lp_mint_associated_seed', 'utf-8')],
      RayLiqPoolv4
    )[0],
    lpVault: PublicKey.findProgramAddressSync(
      [RayLiqPoolv4.toBuffer(), marketId.toBuffer(), Buffer.from('temp_lp_token_associated_seed', 'utf-8')],
      RayLiqPoolv4
    )[0],
    targetOrders: PublicKey.findProgramAddressSync(
      [RayLiqPoolv4.toBuffer(), marketId.toBuffer(), Buffer.from('target_associated_seed', 'utf-8')],
      RayLiqPoolv4
    )[0],
    withdrawQueue: PublicKey.findProgramAddressSync(
      [RayLiqPoolv4.toBuffer(), marketId.toBuffer(), Buffer.from('withdraw_associated_seed', 'utf-8')],
      RayLiqPoolv4
    )[0],
    openOrders: PublicKey.findProgramAddressSync(
      [RayLiqPoolv4.toBuffer(), marketId.toBuffer(), Buffer.from('open_order_associated_seed', 'utf-8')],
      RayLiqPoolv4
    )[0],
    quoteVault: PublicKey.findProgramAddressSync(
      [RayLiqPoolv4.toBuffer(), marketId.toBuffer(), Buffer.from('pc_vault_associated_seed', 'utf-8')],
      RayLiqPoolv4
    )[0],
    lookupTableAccount: new PublicKey('11111111111111111111111111111111')
  };

  return poolKeys as LiquidityPoolKeysV4;
}
