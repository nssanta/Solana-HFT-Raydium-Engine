import { Connection, PublicKey } from '@solana/web3.js'; // Импорт класса Connection для взаимодействия с Solana
import { LiquidityPoolKeysV4, getPdaMetadataKey } from '@raydium-io/raydium-sdk'; // Импорт необходимых типов и функций из raydium-sdk
import { MetadataAccountData, MetadataAccountDataArgs, getMetadataAccountDataSerializer } from '@metaplex-foundation/mpl-token-metadata'; // Импорт типов данных для метаданных и метода создания сериализатора
import { Serializer } from '@metaplex-foundation/umi/serializers'; // Импорт сериализатора для метаданных
import { MintLayout } from '@solana/spl-token'; // Импорт MintLayout для декодирования данных аккаунта
import  bs58  from 'bs58'
import { connection_1 as connection } from '../config';

// Создаем сериализатор для метаданных
const metadataSerializer: Serializer<MetadataAccountDataArgs, MetadataAccountData> = getMetadataAccountDataSerializer();

// Функция для проверки изменяемости метаданных и возможности замораживания токенов
export async function checkTokenProperties(poolKeys: LiquidityPoolKeysV4): Promise<{ isMutable: boolean | null, isFreezable: boolean | null }> {
    try {

        // Получаем Токен
        let mint;
        if(poolKeys.baseMint.toString() === 'So11111111111111111111111111111111111111112'){
            mint = poolKeys.quoteMint
        }else if(poolKeys.quoteMint.toString() === 'So11111111111111111111111111111111111111112'){
            mint = poolKeys.baseMint
        }
        
        if(mint !== undefined){

            // Получаем PDA (Program Derived Address) для метаданных
        const metadataPDA = getPdaMetadataKey(mint);

        // Запрашиваем информацию об аккаунте метаданных и токена параллельно
        const [metadataAccountInfo, tokenAccountInfo] = await Promise.all([
            connection.getAccountInfo(metadataPDA.publicKey, connection.commitment),
            connection.getAccountInfo(mint, connection.commitment)
        ]);

        // Проверяем изменяемость метаданных
        let isMutable: boolean | null = null;
        if (metadataAccountInfo?.data) {
            const deserializedMetadata = metadataSerializer.deserialize(metadataAccountInfo.data);
            // isMutable будет true, если метаданные можно изменить
            // isMutable будет false, если метаданные неизменяемы
            isMutable = deserializedMetadata[0].isMutable;
            
        }

        // Проверяем возможность замораживания токенов
        let isFreezable: boolean | null = null;
        if (tokenAccountInfo?.data) {
            const deserializedToken = MintLayout.decode(tokenAccountInfo.data);
            // isFreezable будет true, если токены можно заморозить (freezeAuthorityOption не равен 0)
            // isFreezable будет false, если токены нельзя заморозить (freezeAuthorityOption равен 0)
            isFreezable = deserializedToken.freezeAuthorityOption !== 0;
            
        }

        // Возвращаем результаты обеих проверок
        return { isMutable, isFreezable };

        }else{
            return { isMutable: null, isFreezable: null };
        }
        
    } catch (e) {
        // Логируем ошибку и возвращаем null значения в случае ошибки
        console.error('Error checking token properties:', e);
        return { isMutable: null, isFreezable: null };
    }
}
/**
 * Функция получает весь набор методанных
 * @param mint монета
 * @returns 
 */
export async function getFullMeta(mint1:any ) {
    
    const result: Record<string, any> = {};

    try {
        
        const mint = new PublicKey(mint1)

        // console.log('MINT = ', mint.toString())
        // console.log('MINT = ', JSON.stringify(mint))
        // console.log('MINT = ', typeof(mint))
          
        if (mint !== undefined) {
            // Получаем PDA (Program Derived Address) для метаданных
            const metadataPDA = await getPdaMetadataKey(mint);

            // Запрашиваем информацию об аккаунте метаданных и токена параллельно
            const [metadataAccountInfo, tokenAccountInfo] = await Promise.all([
                connection.getAccountInfo(metadataPDA.publicKey, connection.commitment),
                connection.getAccountInfo(mint, connection.commitment)
            ]);

            if (metadataAccountInfo?.data) {
                const metadata = metadataSerializer.deserialize(metadataAccountInfo.data)[0];
                // Заполняем результат данными метаданных
                result.mint = metadata.mint.toString();
                result.creators = metadata.creators ? JSON.stringify(metadata.creators, null, 2) : 'null';
                result.editionNonce = metadata.editionNonce !== null ? metadata.editionNonce : 'null';
                result.isMutable = metadata.isMutable;
                result.key = metadata.key;
                result.name = metadata.name;
                result.primarySaleHappened = metadata.primarySaleHappened;
                result.programmableConfig = metadata.programmableConfig ? JSON.stringify(metadata.programmableConfig, null, 2) : 'null';
                result.sellerFeeBasisPoints = metadata.sellerFeeBasisPoints;
                result.symbol = metadata.symbol;
                result.tokenStandard = metadata.tokenStandard ? JSON.stringify(metadata.tokenStandard, null, 2) : 'null';
                result.updateAuthority = metadata.updateAuthority;
                result.uri = metadata.uri;
                result.uses = metadata.uses ? JSON.stringify(metadata.uses, null, 2) : 'null';
            }

            if (tokenAccountInfo?.data) {
                const token = MintLayout.decode(tokenAccountInfo.data);
                // Заполняем результат данными токена
                result.decimals = token.decimals;
                result.freezeAuthority = token.freezeAuthority ? token.freezeAuthority.toString() : 'null';
                // isFreezable будет true, если токены можно заморозить (freezeAuthorityOption не равен 0)
                // isFreezable будет false, если токены нельзя заморозить (freezeAuthorityOption равен 0)
                result.freezeAuthorityOption = token.freezeAuthorityOption;
                result.supply = token.supply;
                
            }

            return result;

        }else{

            return null
        }

    } catch (e) {
        console.error('Error checking token properties:', e);
        // Заполняем результат ошибкой
        //result.error = e;

        return null
    }

    
}

// // Пример использования
// const tokenMintAddress = new PublicKey('5LafQUrVco6o7KMz42eqVEJ9LW31StPyGjeeu5sKoMtA');
// getFullMeta(tokenMintAddress).then(result => {
//     console.log(result);
// }).catch(error => {
//     console.error(error);
// });