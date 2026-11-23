"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useCreateContact } from "@/entities/contact";
import { useUi } from "@/lib/stores/ui";

import { type ContactFieldErrors, contactProblems } from "../schemas/contact";

export function AddContactForm() {
  const router = useRouter();
  const closeDialog = useUi((s) => s.closeDialog);
  const createContact = useCreateContact();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [errors, setErrors] = useState<ContactFieldErrors>({});

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const next = contactProblems({ name, phone });
        setErrors(next);
        if (Object.keys(next).length > 0) {
          return;
        }
        createContact.mutate(
          { name: name.trim(), phone: phone.trim() },
          {
            onSuccess: (contact) => {
              closeDialog();
              router.push(`/contacts/${contact.id}`);
            },
          },
        );
      }}
    >
      <label className="block text-sm font-medium" htmlFor="contact-name">
        Name
      </label>
      <Input
        aria-describedby={errors.name ? "contact-name-error" : undefined}
        aria-invalid={!!errors.name}
        autoFocus
        className="mt-1.5"
        id="contact-name"
        onChange={(e) => setName(e.target.value)}
        value={name}
      />
      {errors.name ? (
        <p className="text-danger mt-1 text-xs" id="contact-name-error">
          {errors.name}
        </p>
      ) : null}

      <label className="mt-4 block text-sm font-medium" htmlFor="contact-phone">
        Phone number
      </label>
      <Input
        aria-describedby={errors.phone ? "contact-phone-error" : undefined}
        aria-invalid={!!errors.phone}
        className="mt-1.5"
        id="contact-phone"
        onChange={(e) => setPhone(e.target.value)}
        placeholder="(555) 010-0100"
        type="tel"
        value={phone}
      />
      {errors.phone ? (
        <p className="text-danger mt-1 text-xs" id="contact-phone-error">
          {errors.phone}
        </p>
      ) : null}

      <div className="mt-5 flex justify-end">
        <Button disabled={createContact.isPending} type="submit" variant="primary">
          Add contact
        </Button>
      </div>
    </form>
  );
}
