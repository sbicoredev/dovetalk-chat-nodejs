"use client";

import { useQuery } from "@tanstack/react-query";

import { useApi } from "@/lib/api/context";
import { keys } from "@/lib/queries/keys";

export function useStatuses() {
  const api = useApi();
  return useQuery({ queryKey: keys.statuses, queryFn: () => api.statuses.list() });
}
