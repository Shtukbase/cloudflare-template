export type Source = { name: string; url?: string; fetchedAt: string };
type Provenance = { type: 'Fact'; source: Source };

/** An unavailable source or empty result supplies provenance without a value. */
export type Fact<T> = Provenance & (
  | { sourceStatus: 'ok'; value: T }
  | { sourceStatus: 'unavailable' | 'no_data'; value?: never }
);
