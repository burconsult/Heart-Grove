// Browsers can allow reads but reject writes in embedded or quota-limited sessions.
const temporaryValues = new Map<string, string | null>();

export const browserStorage = {
  temporary: false,

  getItem(key: string): string | null {
    if (temporaryValues.has(key)) return temporaryValues.get(key) ?? null;
    try {
      return localStorage.getItem(key);
    } catch {
      this.temporary = true;
      return null;
    }
  },

  setItem(key: string, value: string): void {
    try {
      localStorage.setItem(key, value);
      temporaryValues.delete(key);
    } catch {
      temporaryValues.set(key, value);
      this.temporary = true;
    }
  },

  removeItem(key: string): void {
    try {
      localStorage.removeItem(key);
      temporaryValues.delete(key);
    } catch {
      temporaryValues.set(key, null);
      this.temporary = true;
    }
  },
};
