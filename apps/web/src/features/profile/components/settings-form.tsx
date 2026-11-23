"use client";

import { Camera } from "lucide-react";
import { useRef, useState } from "react";

import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { useContacts, useSetBlocked } from "@/entities/contact";
import { useLogout } from "@/features/auth";
import { errorMessage } from "@/lib/api/errors";
import { useMe } from "@/lib/auth/me";
import { useUpdateMe } from "@/lib/auth/use-update-me";
import { prepareAvatar } from "@/lib/files";
import { useUploadFile } from "@/lib/hooks/use-upload-file";
import { notify, useUi } from "@/lib/stores/ui";

export function SettingsForm() {
  const me = useMe();
  const closeDialog = useUi((s) => s.closeDialog);
  const updateMe = useUpdateMe();
  const upload = useUploadFile();
  const logout = useLogout();
  const setBlocked = useSetBlocked();
  const { data: contacts = [] } = useContacts();
  const settings = {
    ...me.preferences,
    name: me.name,
    about: me.about,
    hue: me.hue,
    avatarUrl: me.avatarUrl,
  };
  const [name, setName] = useState(me.name);
  const [about, setAbout] = useState(me.about);
  const [error, setError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const blocked = contacts.filter((c) => c.blocked);

  const dirty = name.trim() !== settings.name || about.trim() !== settings.about;

  const saveProfile = () => {
    if (!name.trim()) {
      setError("Enter a name.");
      return;
    }
    setError("");
    updateMe.mutate(
      { name: name.trim(), about: about.trim() },
      { onSuccess: () => notify("Profile saved") },
    );
  };

  const pickPhoto = async (file: File | undefined) => {
    if (!file) {
      return;
    }
    try {
      const blob = await prepareAvatar(file);
      const uploaded = await upload.mutateAsync({
        file: blob,
        name: "avatar.jpg",
        width: 256,
        height: 256,
      });
      updateMe.mutate({ avatarUrl: uploaded.url });
    } catch (e) {
      notify(errorMessage(e));
    }
  };

  return (
    <div className="space-y-6">
      <section aria-label="Profile" className="space-y-3">
        <div className="flex items-center gap-4">
          <Avatar
            hue={settings.hue}
            name={name || "You"}
            size="lg"
            src={settings.avatarUrl ?? undefined}
          />
          <div className="flex flex-wrap gap-2">
            <input
              accept="image/*"
              aria-label="Choose a profile photo"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                void pickPhoto(file);
              }}
              ref={fileRef}
              type="file"
            />
            <Button onClick={() => fileRef.current?.click()} size="sm">
              <Camera className="size-4" />
              {settings.avatarUrl ? "Change photo" : "Add photo"}
            </Button>
            {settings.avatarUrl ? (
              <Button
                onClick={() => updateMe.mutate({ avatarUrl: null })}
                size="sm"
                variant="ghost"
              >
                Remove photo
              </Button>
            ) : null}
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium" htmlFor="profile-name">
            Your name
          </label>
          <Input
            aria-describedby={error ? "profile-name-error" : undefined}
            aria-invalid={!!error}
            className="mt-1.5"
            id="profile-name"
            maxLength={40}
            onChange={(e) => setName(e.target.value)}
            value={name}
          />
          {error ? (
            <p className="text-danger mt-1 text-xs" id="profile-name-error">
              {error}
            </p>
          ) : null}
        </div>
        <div>
          <label className="block text-sm font-medium" htmlFor="profile-about">
            About
          </label>
          <Input
            className="mt-1.5"
            id="profile-about"
            maxLength={80}
            onChange={(e) => setAbout(e.target.value)}
            value={about}
          />
        </div>
        <div className="flex justify-end">
          <Button disabled={!dirty} onClick={saveProfile} size="sm" variant="primary">
            Save profile
          </Button>
        </div>
      </section>

      <section aria-label="Preferences" className="border-border space-y-1 border-t pt-4">
        <h3 className="font-display pb-1 text-sm font-semibold">Preferences</h3>
        {(
          [
            ["sounds", "Message sounds", "Play a chime when a new message arrives."],
            [
              "previews",
              "Message previews",
              "Show message text in the chat list. Off shows “New message”.",
            ],
            [
              "enterToSend",
              "Enter sends message",
              "Off means Ctrl+Enter sends and Enter adds a new line.",
            ],
          ] as const
        ).map(([key, label, hint]) => (
          <div className="flex items-center justify-between gap-4 py-2" key={key}>
            <div>
              <label className="text-sm font-medium" htmlFor={`pref-${key}`}>
                {label}
              </label>
              <p className="text-muted-foreground text-xs">{hint}</p>
            </div>
            <Switch
              checked={settings[key]}
              id={`pref-${key}`}
              onCheckedChange={(checked) => updateMe.mutate({ preferences: { [key]: checked } })}
            />
          </div>
        ))}
      </section>

      <section aria-label="Blocked contacts" className="border-border border-t pt-4">
        <h3 className="font-display pb-2 text-sm font-semibold">Blocked contacts</h3>
        {blocked.length === 0 ? (
          <p className="text-muted-foreground text-sm">
            No one is blocked. Block someone from their contact page or a chat menu.
          </p>
        ) : (
          <ul className="space-y-1">
            {blocked.map((c) => (
              <li className="flex items-center gap-3" key={c.id}>
                <Avatar hue={c.hue} name={c.name} size="xs" src={c.avatarUrl ?? undefined} />
                <span className="flex-1 text-sm">{c.name}</span>
                <Button onClick={() => setBlocked.mutate({ id: c.id, blocked: false })} size="sm">
                  Unblock
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="flex justify-between gap-2">
        <Button
          disabled={logout.isPending}
          onClick={() => {
            closeDialog();
            logout.mutate();
          }}
        >
          Sign out
        </Button>
        <Button onClick={closeDialog} variant="primary">
          Done
        </Button>
      </div>
    </div>
  );
}
