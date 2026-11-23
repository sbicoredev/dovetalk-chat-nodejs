"use client";

import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";

import { useApi } from "@/lib/api/context";
import type { ContactDto } from "@/lib/api/types";
import { keys } from "@/lib/queries/keys";

export function useContacts() {
  const api = useApi();
  return useQuery({ queryKey: keys.contacts, queryFn: () => api.contacts.list() });
}

export function useContactsById() {
  const { data } = useContacts();
  return useMemo(() => new Map<string, ContactDto>((data ?? []).map((c) => [c.id, c])), [data]);
}
