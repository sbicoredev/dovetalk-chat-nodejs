"use client";

import { useState } from "react";

import { uploadLimitBytes } from "@/lib/api";
import { errorMessage } from "@/lib/api/errors";
import type { AttachmentDto } from "@/lib/api/types";
import { prepareUpload } from "@/lib/files";
import { useUploadFile } from "@/lib/hooks/use-upload-file";
import { notify } from "@/lib/stores/ui";

/** The file waiting to be sent: it is resized, uploaded, and then shown above the text box. */
export function useAttachment() {
  const upload = useUploadFile();
  const [attachment, setAttachment] = useState<AttachmentDto | null>(null);
  const [preparing, setPreparing] = useState(false);

  const pickFile = async (file: File | undefined) => {
    if (!file) {
      return;
    }
    setPreparing(true);
    try {
      const prepared = await prepareUpload(file, uploadLimitBytes);
      const uploaded = await upload.mutateAsync({
        file: prepared.blob,
        name: prepared.name,
        width: prepared.width,
        height: prepared.height,
      });
      setAttachment(uploaded);
    } catch (error) {
      notify(errorMessage(error));
    } finally {
      setPreparing(false);
    }
  };

  return { attachment, setAttachment, preparing, pickFile };
}
