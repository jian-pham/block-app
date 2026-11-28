/** Starting the app when the user logs in. */
export interface Autostart {
  /** False when the current build cannot register itself (for example in development). */
  readonly available: boolean;
  isEnabled(): Promise<boolean>;
  setEnabled(enabled: boolean): Promise<void>;
}
