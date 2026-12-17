import { JsonSerializer } from './json-serializer'
import { VersionedSerializer } from './versioned-serializer'

export * from './i-serializer'
export * from './json-serializer'
export * from './versioned-serializer'

/** Formato usado no localStorage (legível em desenvolvimento). */
export const storageSerializer = new VersionedSerializer(
  new JsonSerializer({ prettyPrint: import.meta.env.DEV })
)

/** Formato dos arquivos de importação/exportação. */
export const fileSerializer = new VersionedSerializer(new JsonSerializer())
