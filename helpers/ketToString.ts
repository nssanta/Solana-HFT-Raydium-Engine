import { 
    LiquidityPoolKeysV4
  } from '@raydium-io/raydium-sdk';

// Функция для преобразования всех значений объекта LiquidityPoolKeysV4 в строки
export function convertPoolKeysToStrings(poolKeys: LiquidityPoolKeysV4): Record<string, string> {
    // Используем Object.entries, чтобы получить массив пар [ключ, значение]
    const entries = Object.entries(poolKeys);

    // Применяем .toString() к каждому значению
    const stringEntries = entries.map(([key, value]) => {
        return [key, value.toString()]; // Преобразуем значение в строку
    });

    // Преобразуем массив пар [ключ, значение] обратно в объект
    const stringPoolKeys = Object.fromEntries(stringEntries);

    return stringPoolKeys; // Возвращаем новый объект со строковыми значениями
}
