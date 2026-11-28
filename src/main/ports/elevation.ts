/** Administrator rights, needed for website blocking. */
export interface Elevation {
  isElevated(): Promise<boolean>;
  /** Starts another copy of the app with administrator rights. Rejects if the user declines. */
  launchElevatedCopy(): Promise<void>;
}
