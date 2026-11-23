"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useApi } from "@/lib/api/context";
import type { MeDto, UpdateMeInput } from "@/lib/api/types";
import { keys } from "@/lib/queries/keys";

export function useUpdateMe() {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateMeInput) => api.me.update(input),
    onMutate: async (input) => {
      await qc.cancelQueries({ queryKey: keys.me });
      const previous = qc.getQueryData<MeDto>(keys.me);
      if (previous) {
        qc.setQueryData<MeDto>(keys.me, {
          ...previous,
          ...(input.name !== undefined && { name: input.name }),
          ...(input.about !== undefined && { about: input.about }),
          ...(input.avatarUrl !== undefined && { avatarUrl: input.avatarUrl }),
          preferences: { ...previous.preferences, ...input.preferences },
        });
      }
      return { previous };
    },
    onError: (_error, _input, context) => {
      if (context?.previous) {
        qc.setQueryData(keys.me, context.previous);
      }
    },
    onSuccess: (me) => qc.setQueryData(keys.me, me),
  });
}
