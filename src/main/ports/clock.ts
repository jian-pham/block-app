/** The current time, injected so services can be tested without waiting. */
export interface Clock {
  /** Epoch milliseconds. */
  now(): number;
}
