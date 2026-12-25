export interface StoreAdapter {
  get<T>(key: string): Promise<T | undefined>;
  has(key: string): Promise<boolean>;
  set(key: string, value: unknown): Promise<unknown>;
  delete(key: string): Promise<unknown>;
  save(): Promise<unknown>;
}

type Entry = readonly [string, unknown];

// One queue owns every read-modify-write operation on this Store.
export function createStoreQueue(store: StoreAdapter) {
  let tail: Promise<unknown> = Promise.resolve();
  let blocked = false;
  async function commit(entries: readonly Entry[]) {
    const previous = await Promise.all(entries.map(async ([key]) => ({
      key, present: await store.has(key), value: structuredClone(await store.get(key))
    })));
    try {
      for (const [key, value] of entries) await store.set(key, structuredClone(value));
      await store.save();
    } catch (error) {
      let rollbackFailed = false;
      for (const item of previous) {
        try {
          if (item.present) await store.set(item.key, item.value);
          else await store.delete(item.key);
        } catch { rollbackFailed = true; }
      }
      if (rollbackFailed) {
        blocked = true;
        throw new Error("Store inconsistent: rollback failed. Restart the application before saving again.");
      }
      throw new Error(`Save failed; memory restored. Disk recovery is not guaranteed: ${String(error)}`);
    }
  }
  return {
    run<T>(operation: (commit: (entries: readonly Entry[]) => Promise<void>) => Promise<T>): Promise<T> {
      const result = tail.then(async () => {
        if (blocked) throw new Error("Saving blocked after failed rollback. Restart the application.");
        return operation(commit);
      });
      tail = result.then(() => undefined, () => undefined);
      return result;
    }
  };
}
