"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useContacts, useUpdateContact } from "@/entities/contact";
import { notify, useUi } from "@/lib/stores/ui";

import { type ContactFieldErrors, contactProblems } from "../schemas/contact";

export function EditContactForm() {
  const dialogData = useUi((s) => s.dialogData);
  const closeDialog = useUi((s) => s.closeDialog);
  const { data: contacts } = useContacts();
  const updateContact = useUpdateContact();
  const contact = contacts?.find((c) => c.id === dialogData.contactId);
  const [name, setName] = useState(contact?.name ?? "");
  const [phone, setPhone] = useState(contact?.phone ?? "");
  const [about, setAbout] = useState(contact?.about ?? "");
  const [errors, setErrors] = useState<ContactFieldErrors>({});

  if (!contact) {
    return <p className="text-muted-foreground text-sm">This contact no longer exists.</p>;
  }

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
        updateContact.mutate(
          {
            id: contact.id,
            input: { name: name.trim(), phone: phone.trim(), about: about.trim() },
          },
          {
            onSuccess: () => {
              notify("Contact saved");
              closeDialog();
            },
          },
        );
      }}
    >
      <label className="block text-sm font-medium" htmlFor="edit-name">
        Name
      </label>
      <Input
        aria-describedby={errors.name ? "edit-name-error" : undefined}
        aria-invalid={!!errors.name}
        autoFocus
        className="mt-1.5"
        id="edit-name"
        onChange={(e) => setName(e.target.value)}
        value={name}
      />
      {errors.name ? (
        <p className="text-danger mt-1 text-xs" id="edit-name-error">
          {errors.name}
        </p>
      ) : null}

      <label className="mt-4 block text-sm font-medium" htmlFor="edit-phone">
        Phone number
      </label>
      <Input
        aria-describedby={errors.phone ? "edit-phone-error" : undefined}
        aria-invalid={!!errors.phone}
        className="mt-1.5"
        id="edit-phone"
        onChange={(e) => setPhone(e.target.value)}
        type="tel"
        value={phone}
      />
      {errors.phone ? (
        <p className="text-danger mt-1 text-xs" id="edit-phone-error">
          {errors.phone}
        </p>
      ) : null}

      <label className="mt-4 block text-sm font-medium" htmlFor="edit-about">
        About
      </label>
      <Input
        className="mt-1.5"
        id="edit-about"
        maxLength={80}
        onChange={(e) => setAbout(e.target.value)}
        value={about}
      />

      <div className="mt-5 flex justify-end">
        <Button type="submit" variant="primary">
          Save contact
        </Button>
      </div>
    </form>
  );
}
