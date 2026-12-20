type Listener<T> = (payload: T) => void;

export class EventBus<TEvents extends object> {
  private readonly listeners = new Map<keyof TEvents, Set<Listener<unknown>>>();

  on<TKey extends keyof TEvents>(
    event: TKey,
    listener: Listener<TEvents[TKey]>,
  ): () => void {
    const bucket = this.listeners.get(event) ?? new Set<Listener<unknown>>();
    bucket.add(listener as Listener<unknown>);
    this.listeners.set(event, bucket);

    return () => {
      bucket.delete(listener as Listener<unknown>);
    };
  }

  emit<TKey extends keyof TEvents>(event: TKey, payload: TEvents[TKey]): void {
    const bucket = this.listeners.get(event);
    if (!bucket) {
      return;
    }

    for (const listener of bucket) {
      (listener as Listener<TEvents[TKey]>)(payload);
    }
  }
}
