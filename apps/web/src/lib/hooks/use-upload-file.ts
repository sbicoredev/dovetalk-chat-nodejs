"use client";

import { useMutation } from "@tanstack/react-query";

import { useApi } from "@/lib/api/context";

export interface UploadInput {
  file: Blob;
  height?: number | null;
  name: string;
  width?: number | null;
}

export function useUploadFile() {
  const api = useApi();
  return useMutation({
    mutationFn: ({ file, name, width, height }: UploadInput) =>
      api.uploads.create(file, { name, width, height }),
  });
}
