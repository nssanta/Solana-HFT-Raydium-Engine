import { LiquidityPoolKeysV4, getPdaMetadataKey } from '@raydium-io/raydium-sdk'; // Import necessary types and functions from raydium-sdk
import { MetadataAccountData, MetadataAccountDataArgs, getMetadataAccountDataSerializer } from '@metaplex-foundation/mpl-token-metadata'; // Import metadata data types and serializer method
import { Serializer } from '@metaplex-foundation/umi/serializers'; // Import serializer for metadata
import { connection_1 } from '../config'; // Import connection from config

// Create metadata serializer
const metadataSerializer: Serializer<MetadataAccountDataArgs, MetadataAccountData> = getMetadataAccountDataSerializer();

export async function checkMutableDate(poolKeys: LiquidityPoolKeysV4): Promise<boolean | null> {
    try {
        // Get PDA (Program Derived Address) for metadata
        const metadataPDA = getPdaMetadataKey(poolKeys.baseMint);
        // Get metadata account information by PDA
        const metadataAccount = await connection_1.getAccountInfo(metadataPDA.publicKey, connection_1.commitment);

        // Check if account data was retrieved
        if (!metadataAccount?.data) {
            return null;
        }

        // Deserialize metadata data
        const deserialize = metadataSerializer.deserialize(metadataAccount.data);
        // Check if metadata is mutable
        const mutable = deserialize[0].isMutable;

        // Return true if metadata is not mutable, otherwise false
        return !mutable;
    } catch (e) {
        // Log error if something went wrong during check
        console.error('Error checking mutability:', e);
        return null;
    }
}
