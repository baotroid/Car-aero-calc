import { z } from 'zod';
import { BODY_TYPES, FUEL_TYPES } from '../src/core/constants';

/** Схемы валидации API. Любой вход проверяется до записи в хранилище. */

const bodyTypeValues = Object.keys(BODY_TYPES) as [string, ...string[]];
const fuelValues = Object.keys(FUEL_TYPES) as [string, ...string[]];

export const idSchema = z
  .string()
  .trim()
  .regex(/^[a-z0-9][a-z0-9-]{2,63}$/, 'id: только строчные латинские буквы, цифры и дефис (3…64)');

/**
 * URL фото: только https, без управляющих символов и опасных схем.
 * Санитизация обязательна — значение потом отображается в карточке и админке.
 */
export const imageUrlSchema = z
  .string()
  .trim()
  .max(500, 'URL длиннее 500 символов')
  .refine(
    (value) => value === '' || /^https:\/\/[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+(?::\d{1,5})?(?:\/[^\s<>"']*)?$/i.test(value),
    'Допустим только абсолютный https URL без пробелов и спецсимволов',
  );

export const modelInputSchema = z
  .object({
    id: idSchema.optional(),
    brand: z.string().trim().min(1, 'Укажите марку').max(40),
    model: z.string().trim().min(1, 'Укажите модель').max(60),
    year: z.number().int().min(1950).max(2100),
    bodyType: z.enum(bodyTypeValues as [string, ...string[]]),
    cd: z.number().min(0.15, 'C_d ниже физического минимума').max(1.0, 'C_d выше физического максимума').nullable(),
    cdSource: z.enum(['manufacturer', 'estimate']),
    frontalAreaM2: z.number().min(0.5).max(10).nullable(),
    widthM: z.number().min(1.0).max(3.0),
    heightM: z.number().min(0.8).max(3.5),
    massKg: z.number().min(200).max(8000),
    clearanceM: z.number().min(0.05).max(0.6),
    powertrain: z.enum(['ice', 'ev', 'hybrid']),
    fuel: z.enum(fuelValues as [string, ...string[]]),
    powerKw: z.number().min(1).max(2000),
    drivetrainEff: z.number().min(0.5).max(1.0),
    engineEff: z.number().min(0.2).max(1.0),
    evEff: z.number().min(0.5).max(1.0),
    verified: z.boolean().default(false),
    imageUrl: imageUrlSchema.nullable().optional(),
  })
  .strict();

export const modelUpdateSchema = modelInputSchema.partial().strict();

export const importSchema = z
  .object({
    cars: z.array(modelInputSchema).min(1, 'Массив cars пуст').max(500, 'Не более 500 записей за импорт'),
    mode: z.enum(['merge', 'replace']).default('merge'),
  })
  .strict();

export const loginSchema = z
  .object({
    username: z.string().trim().min(1, 'Укажите пользователя').max(64),
    password: z.string().min(8, 'Пароль слишком короткий').max(200),
  })
  .strict();

export const searchQuerySchema = z.object({
  q: z.string().trim().max(60).default(''),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

export const verifySchema = z.object({ verified: z.boolean() }).strict();

export type ModelInput = z.infer<typeof modelInputSchema>;
export type ModelUpdate = z.infer<typeof modelUpdateSchema>;
