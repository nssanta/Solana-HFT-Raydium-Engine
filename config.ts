import { Connection } from '@solana/web3.js';

// PROJECT CONSTANTS

// RPC endpoint URLs
// Uncomment and use alternative endpoints if needed:
// export const url_x1 = `https://mainnet.helius-rpc.com/?api-key=${process.env.HELIUS_API_KEY}`
// export const url_x2 = `https://solana-mainnet.core.chainstack.com/${process.env.CHAINSTACK_API_KEY}`

export const url_1 = `https://mainnet.helius-rpc.com/?api-key=${process.env.HELIUS_API_KEY}`
export const url_2 = `https://solana-mainnet.core.chainstack.com/${process.env.CHAINSTACK_API_KEY}`

// Other available endpoints:
// export const url_3 = 'https://api.mainnet-beta.solana.com'
// export const url_4 = 'https://docs-demo.solana-mainnet.quiknode.pro'
// export const url_shyft = `https://rpc.shyft.to?api_key=${process.env.SHYFT_API_KEY}`

// Connection instances
export const connection_1 = new Connection(url_1, 'confirmed')
export const connection_2 = new Connection(url_2, 'confirmed')

/** 
Backup RPC Endpoints:

SOLANA (mainnet)
'https://api.mainnet-beta.solana.com'
'wss://api.mainnet-beta.solana.com'

Helius
Requires API key from https://www.helius.dev/

Chainstack
Requires API key from https://chainstack.com/

QuickNode
wss://docs-demo.solana-mainnet.quiknode.pro

Shyft
Requires API key from https://shyft.to/
*/