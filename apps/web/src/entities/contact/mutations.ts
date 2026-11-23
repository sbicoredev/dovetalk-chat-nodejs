"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useApi } from "@/lib/api/context";
import type { ContactDto, CreateContactInput, UpdateContactInput } from "@/lib/api/types";
import { keys } from "@/lib/queries/keys";

export function useCreateContact() {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateContactInput) => api.contacts.create(input),
    meta: { silent: true },
    onSuccess: (contact) =>
      qc.setQueryData<ContactDto[]>(keys.contacts, (old) => (old ? [...old, contact] : old)),
  });
}

export function useUpdateContact() {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: UpdateContactInput }) =>
      api.contacts.update(id, input),
    meta: { silent: true },
    onSuccess: (contact) =>
      qc.setQueryData<ContactDto[]>(keys.contacts, (old) =>
        old?.map((c) => (c.id === contact.id ? contact : c)),
      ),
  });
}

export function useDeleteContact() {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.contacts.remove(id),
    onSuccess: (_void, id) => {
      qc.setQueryData<ContactDto[]>(keys.contacts, (old) => old?.filter((c) => c.id !== id));
      // Their chat, group memberships and statuses went with them.
      void qc.invalidateQueries({ queryKey: keys.chats });
      void qc.invalidateQueries({ queryKey: keys.statuses });
    },
  });
}

export function useSetBlocked() {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, blocked }: { id: string; blocked: boolean }) =>
      api.contacts.setBlocked(id, blocked),
    onMutate: async ({ id, blocked }) => {
      await qc.cancelQueries({ queryKey: keys.contacts });
      const previous = qc.getQueryData<ContactDto[]>(keys.contacts);
      qc.setQueryData<ContactDto[]>(keys.contacts, (old) =>
        old?.map((c) => (c.id === id ? { ...c, blocked } : c)),
      );
      return { previous };
    },
    onError: (_error, _vars, context) => {
      if (context?.previous) {
        qc.setQueryData(keys.contacts, context.previous);
      }
    },
    onSuccess: (contact) =>
      qc.setQueryData<ContactDto[]>(keys.contacts, (old) =>
        old?.map((c) => (c.id === contact.id ? contact : c)),
      ),
  });
}
