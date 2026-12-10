/** Browsers have no torch, so the web build hides the option. */
export const torchSupported = false;

type PermissionResponse = { granted: boolean; canAskAgain: boolean };

export function useTorchPermissions(): [
  PermissionResponse | null,
  () => Promise<PermissionResponse>,
] {
  const denied: PermissionResponse = { granted: false, canAskAgain: false };
  return [denied, async () => denied];
}

export function Torch(_props: { on: boolean }) {
  return null;
}
