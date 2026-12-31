/** The values of `T` a change gives: one left out stays, null takes it away. */
export type Changes<T> = { [K in keyof T]?: T[K] | null };
