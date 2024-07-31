import { MintLayout } from '@solana/spl-token'; // Import MintLayout to decode account data
import { LiquidityPoolKeysV4 } from '@raydium-io/raydium-sdk'; // Import liquidity pool key types from raydium-sdk
import { connection_1 } from '../config'; // Import connection from config

// Execute method performs token freeze check
export async function checkFrezeeToken(poolKeys: LiquidityPoolKeysV4): Promise<boolean | null> {
    try {
        // Get token account information by its key (baseMint)
        const accountInfo = await connection_1.getAccountInfo(poolKeys.baseMint, connection_1.commitment);
        if (!accountInfo?.data) {
            // If account data retrieval failed, return null
            return null;
        }

        // Decode account data using MintLayout
        const deserialize = MintLayout.decode(accountInfo.data);
        // Check if freezeAuthorityOption exists (not equal to 0)
        const freezable = deserialize.freezeAuthorityOption !== 0;
        // Return check result: true if tokens can be frozen, false if not
        return freezable;

    } catch (e) {
        // Return null in case of error
        return null;
    }
}