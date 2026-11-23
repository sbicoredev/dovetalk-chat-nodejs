"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useApi } from "@/lib/api/context";
import type { CreateStatusInput, StatusDto } from "@/lib/api/types";
import { keys } from "@/lib/queries/keys";

export function useCreateStatus() {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateStatusInput) => api.statuses.create(input),
    onSuccess: (status) =>
      qc.setQueryData<StatusDto[]>(keys.statuses, (old) => (old ? [...old, status] : old)),
  });
}

export function useDeleteStatus() {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.statuses.remove(id),
    onMutate: async (id) => {
      await qc.cancelQueries({ queryKey: keys.statuses });
      const previous = qc.getQueryData<StatusDto[]>(keys.statuses);
      qc.setQueryData<StatusDto[]>(keys.statuses, (old) => old?.filter((s) => s.id !== id));
      return { previous };
    },
    onError: (_error, _id, context) => {
      if (context?.previous) {
        qc.setQueryData(keys.statuses, context.previous);
      }
    },
  });
}

export function useMarkStatusSeen() {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.statuses.markSeen(id),
    meta: { silent: true },
    onMutate: (id) =>
      qc.setQueryData<StatusDto[]>(keys.statuses, (old) =>
        old?.map((s) => (s.id === id && !s.seen ? { ...s, seen: true } : s)),
      ),
  });
}
