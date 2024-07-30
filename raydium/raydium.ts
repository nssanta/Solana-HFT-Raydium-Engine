import {
  Connection,
  PublicKey,
  Keypair,
  Transaction,
  VersionedTransaction,
  TransactionMessage,
  GetProgramAccountsResponse,
  BlockhashWithExpiryBlockHeight,
} from '@solana/web3.js'

import {
  Liquidity,
  LiquidityPoolKeys,
  jsonInfo2PoolKeys,
  LiquidityPoolJsonInfo,
  TokenAccount,
  Token,
  TokenAmount,
  TOKEN_PROGRAM_ID,
  Percent,
  SPL_ACCOUNT_LAYOUT,
  LIQUIDITY_STATE_LAYOUT_V4,
  MARKET_STATE_LAYOUT_V3,
  Market,
} from '@raydium-io/raydium-sdk'

import { Wallet } from '@project-serum/anchor'
import base58 from 'bs58'
import { existsSync } from 'fs'
import { readFile, writeFile } from 'fs/promises'

class Raydium {
  // Program V4 ID
  static RAYDIUM_V4_PROGRAM_ID = '675kPX9MHTjS2zt1qfr1NYHuzeLXfQM9H24wFSUt1Mp8';
  // Connection variable
  connection: Connection
  //wallet : Wallet

  constructor(RPC_URL: string) {

    this.connection = new Connection(RPC_URL, { commitment: 'confirmed' })
   // this.wallet = new Wallet(Keypair.fromSecretKey(base58.decode(WALLET_PRIVATE_KEY)))
  }

  /**
   * Function receives data, programs associated with the passed tokens
   * @param baseMint 
   * @param quoteMint 
   * @returns 
   */
  private async _getProgramAccounts(baseMint: string, quoteMint: string): Promise<GetProgramAccountsResponse> {
    // Layout for decoding data
    const layout = LIQUIDITY_STATE_LAYOUT_V4
    // Get all program accounts associated with our token
    return this.connection.getProgramAccounts(new PublicKey(Raydium.RAYDIUM_V4_PROGRAM_ID), {
      filters: [
        { dataSize: layout.span },
        {
          memcmp: {
            offset: layout.offsetOf('baseMint'),
            bytes: new PublicKey(baseMint).toBase58(),
          },
        },
        {
          memcmp: {
            offset: layout.offsetOf('quoteMint'),
            bytes: new PublicKey(quoteMint).toBase58(),
          },
        },
      ],
    })
  }

  /**
   * Get data of coin pools
   * @param baseMint 
   * @param quoteMint 
   * @returns 
   */
  async getProgramAccounts(baseMint: string, quoteMint: string) {
    // Make two requests simultaneously, for both coins in both directions
    const response = await Promise.all([
      this._getProgramAccounts(baseMint, quoteMint),
      this._getProgramAccounts(quoteMint, baseMint),
    ])

    // Filter result and return coin pool data
    return response.filter((r) => r.length > 0)[0] || []
  }

   /**
    * Function takes coin pool keys and returns necessary keys for swap
    * @param baseMint 
    * @param quoteMint 
    * @returns 
    */
   async findRaydiumPoolInfo(baseMint: string, quoteMint: string): Promise<LiquidityPoolKeys | undefined> {
    // Declare program ID
    const RAYDIUM_V4_PROGRAM_ID = '675kPX9MHTjS2zt1qfr1NYHuzeLXfQM9H24wFSUt1Mp8'
    // Variable storing layout
    const layout = LIQUIDITY_STATE_LAYOUT_V4
    // Load account data passed as parameters
    const programData = await this.getProgramAccounts(baseMint, quoteMint)
    // Form data and collect into one array
    const collectedPoolResults = programData
      .map((info) => ({
        id: new PublicKey(info.pubkey),
        version: 4,
        programId: new PublicKey(RAYDIUM_V4_PROGRAM_ID),
        ...layout.decode(info.account.data),
      }))
      .flat()
    // Take first argument storing data from array
    const pool = collectedPoolResults[0]
    // If no information, return undefined
    if (!pool) return undefined
    // Request pool (market) information via pool ID, receive and decode it
    const market = await this.connection.getAccountInfo(pool.marketId).then((item) => {
        if (item) {
          return {
            programId: item.owner,
            ...MARKET_STATE_LAYOUT_V3.decode(item.data),
          };
        } else {
          throw new Error('Account information could not be retrieved');
        }
      });
    // Get authorization key for working with pool (liquidity). For transactions
    const authority = Liquidity.getAssociatedAuthority({programId: new PublicKey(RAYDIUM_V4_PROGRAM_ID),}).publicKey
    // Market program ID
    const marketProgramId = market.programId
    // Collect and create all market information. And return it for executing transactions
    const poolKeys = {
      id: pool.id,
      baseMint: pool.baseMint,
      quoteMint: pool.quoteMint,
      lpMint: pool.lpMint,
      baseDecimals: Number.parseInt(pool.baseDecimal.toString()),
      quoteDecimals: Number.parseInt(pool.quoteDecimal.toString()),
      lpDecimals: Number.parseInt(pool.baseDecimal.toString()),
      version: pool.version,
      programId: pool.programId,
      openOrders: pool.openOrders,
      targetOrders: pool.targetOrders,
      baseVault: pool.baseVault,
      quoteVault: pool.quoteVault,
      marketVersion: 3,
      authority: authority,
      marketProgramId,
      marketId: market.ownAddress,
      marketAuthority: Market.getAssociatedAuthority({
        programId: marketProgramId,
        marketId: market.ownAddress,
      }).publicKey,
      marketBaseVault: market.baseVault,
      marketQuoteVault: market.quoteVault,
      marketBids: market.bids,
      marketAsks: market.asks,
      marketEventQueue: market.eventQueue,
      withdrawQueue: pool.withdrawQueue,
      lpVault: pool.lpVault,
      lookupTableAccount: PublicKey.default,
    } as LiquidityPoolKeys

    // Return keys in object form << LiquidityPoolKeys >>
    // console.log(poolKeys)
    return poolKeys
}

/**
 * Function receives pool keys and returns Vault accounts containing token amounts in the pool
 * @param baseMint Base coin
 * @param quoteMint Quote coin
 * @returns 
 */
async getVaultKeys(baseMint: string, quoteMint: string) {
  // Declare program ID
  const RAYDIUM_V4_PROGRAM_ID = '675kPX9MHTjS2zt1qfr1NYHuzeLXfQM9H24wFSUt1Mp8'
  // Variable storing layout
  const layout = LIQUIDITY_STATE_LAYOUT_V4

  try{
    // Load account data passed as parameters
    const programData = await this.getProgramAccounts(baseMint, quoteMint)
    // Form data and collect into one array
    const collectedPoolResults = programData
      .map((info) => ({
        id: new PublicKey(info.pubkey),
        version: 4,
        programId: new PublicKey(RAYDIUM_V4_PROGRAM_ID),
        ...layout.decode(info.account.data),
      }))
      .flat()
    // Take first argument storing data from array
    const pool = collectedPoolResults[0]
    // Get necessary keys and return them
    const baseVault = pool.baseVault
    const  quoteVault = pool.quoteVault
    const output = {
      "baseVault":baseVault,
      "quoteVault":quoteVault,
    }

    return output

  }catch(error){
    // If error return null
    const output = {
      "baseVault":null,
      "quoteVault":null,
    }

    return output
  }

}
/**
 * Function to get token price
 * @param baseVault Base coin
 * @param quoteVault Quote coin
 */
async getPriceOfPool(base: string, quote: string){

  try {

    let baseM
    let quoteM

    if(base === 'So11111111111111111111111111111111111111112'){
      quoteM = base
      baseM = quote

    }else{
      quoteM = quote
      baseM = base

    }

    // Get vault keys
    const keysPool = await this.getVaultKeys(baseM, quoteM)

    if (keysPool.baseVault != null){
      // Get token balance in vault
      const [baseBalance, quoteBalance] = await Promise.all([
      this.connection.getTokenAccountBalance(keysPool.baseVault),
      this.connection.getTokenAccountBalance(keysPool.quoteVault),
    ]);

      if (baseBalance?.value?.uiAmount != null && quoteBalance?.value?.uiAmount != null){
        const pricePool =  quoteBalance.value.uiAmount / baseBalance.value.uiAmount 
        
        const output = {
          'price': pricePool,
          'sol': quoteBalance.value.uiAmount,
          'token': baseBalance.value.uiAmount,
          'decimalSol':quoteBalance.value.decimals,
          'decimalToken': baseBalance.value.decimals
        }

        return output

      }else{
        const output = {
          'price': 0,
          'sol': 0,
          'token': 0,
          'decimalSol':0,
          'decimalToken': 0
        }

        return output
      }
    
    }else{
      const output = {
        'price': 0,
        'sol': 0,
        'token': 0,
        'decimalSol': 0,
        'decimalToken': 0
      }

      return output
    }

  } catch (error) {
    console.error("Error getting balances:", error);

    const output = {
      'price': 0,
      'sol': 0,
      'token': 0,
      'decimalSol': 0,
      'decimalToken': 0
    }

    return output
  }
}

async confirm(signature: string) {
  try {
    const checkInterval = 1000; // Check interval in milliseconds (1 second)
    const maxChecks = 15; // Maximum number of checks
    
    for (let i = 0; i < maxChecks; i++) {
      // Request transaction
      const confirmation = await this.connection.getParsedTransaction(
        signature,
        {
          commitment: 'finalized',
          maxSupportedTransactionVersion: 0,
        }
      );
      // Check if there is an error, if not, return confirmation
      if (confirmation != null){
        if (confirmation?.meta?.err == null) {
         // console.log('Transaction confirmed:', confirmation);
          return { confirmed: true, };//confirmation };
        }
      }
      // If max checks reached, return error
      if (i === maxChecks - 1) {
        console.log('Timeout reached, transaction not confirmed.');
        return { confirmed: false, error: 'Transaction not confirmed due to timeout.' };
      }
      // Wait 1 second before next check
      await new Promise(resolve => setTimeout(resolve, checkInterval));
    }
  } catch (error) {
    console.error('Error confirming transaction:', error);
    return { confirmed: false, error}
    //throw new Error('Failed to confirm transaction');
  }
}


}

export default Raydium
