import { createInitialSeedState, type MockDatabaseState } from './seedData';

const STORAGE_KEY = 'farmgate_demo_state_v1';

class MockStore {
  private state: MockDatabaseState;
  private listeners = new Set<() => void>();

  constructor() {
    this.state = this.loadFromStorage();
  }

  private loadFromStorage(): MockDatabaseState {
    try {
      if (typeof window === 'undefined' || !window.localStorage) {
        return createInitialSeedState();
      }
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return createInitialSeedState();
      const parsed = JSON.parse(raw) as MockDatabaseState;
      if (!parsed || parsed.schemaVersion !== 1 || !parsed.users || !parsed.hub) {
        return createInitialSeedState();
      }
      return parsed;
    } catch {
      return createInitialSeedState();
    }
  }

  private saveToStorage(): void {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
      }
    } catch {
      // Ignore storage quota errors in demo mode
    }
  }

  public getState(): MockDatabaseState {
    return this.state;
  }

  public update(mutator: (draft: MockDatabaseState) => void): MockDatabaseState {
    mutator(this.state);
    this.saveToStorage();
    this.notify();
    return this.state;
  }

  public resetDemo(): void {
    this.state = createInitialSeedState(this.state.businessDate || '2026-12-05');
    this.saveToStorage();
    this.notify();
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(): void {
    for (const listener of this.listeners) {
      listener();
    }
  }
}

export const mockStore = new MockStore();
