interface DocentProbeState {
  active: {
    reason: string;
    kind: string;
    label: string | null;
    modal: boolean;
  };
  topicIds: string[];
  pageHostInteractive: boolean;
  modalHostInteractive: boolean;
}

interface DocentProbe {
  state(): DocentProbeState;
  sync(): void;
  dispose(): void;
}

interface DocentPerfHarness {
  open(): void;
  close(): void;
  forceRescans(n: number): Promise<void>;
  scrollMain(ms: number): Promise<void>;
  scanCount(): number;
}

interface DocentFixture {
  scanCount(): number;
}

interface StorageCounts {
  setItem: number;
  removeItem: number;
  clear: number;
  cookie: number;
  indexedDB: number;
  caches: number;
  beacon: number;
}

interface CspHit {
  directive: string;
  blocked: string;
  sample: string;
}

declare global {
  interface Window {
    __docentProbe?: DocentProbe;
    __docentPerf?: DocentPerfHarness;
    __docentFixture?: DocentFixture;
    __docentStorageCounts?: StorageCounts;
    __docentProbeError?: string;
    __docentCsp?: CspHit[];
  }
}

export {};
