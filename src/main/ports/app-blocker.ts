/** Stops blocked desktop apps from running. */
export interface AppBlocker {
  /**
   * Called on every tick while blocking is on.
   * @param appNames lower-case image names such as "discord.exe"
   */
  killBlocked(appNames: readonly string[]): Promise<void>;
}
