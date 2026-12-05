import type { getInitiativeResponse } from "@/generated/api.ts";
import { ApiError } from "@/fetcher.ts";

// The generated type of the answer also lists the 404 body. The fetcher throws on any non-2xx
// status, so that body never gets here; this only narrows the type.
export function selectInitiative(res: getInitiativeResponse) {
  if (!("initiative" in res.data)) throw new ApiError(res.status, res.data);
  return res.data.initiative;
}
