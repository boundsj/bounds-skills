import catalog from "./footage.json";

export type Rotation = 0 | 90 | -90;
export type Shot =
  | { kind: "image"; src: string; rotate?: Rotation }
  | { kind: "video"; src: string; duration: number; from?: number; rate?: number; rotate?: Rotation };

// Only the importer writes this catalog. Keep editorial choices in Tour.tsx.
export const footage: Record<string, Shot> = catalog as Record<string, Shot>;
