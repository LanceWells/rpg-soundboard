/**
 * The shape every migratable config shares. A declaration file, so a config's structure type can use
 * it (and the renderer can import that type) without pulling in the file-backed storage classes.
 */
export interface IMigratableConfig {
  version?: number
}
