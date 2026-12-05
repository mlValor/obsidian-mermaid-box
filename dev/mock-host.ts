import { MockHostActions } from "../src/adapters/browser/mock-host";
import type { HostSnapshot } from "../src/types/host";

export function createHarnessMockHost(
  initialSnapshot: HostSnapshot
): MockHostActions {
  return new MockHostActions(initialSnapshot);
}