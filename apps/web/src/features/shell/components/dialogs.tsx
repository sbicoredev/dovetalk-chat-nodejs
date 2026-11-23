"use client";

import { Modal } from "@/components/ui/modal";
import { ForwardForm, GroupInfoForm, NewChatForm, NewGroupForm } from "@/features/chats";
import { AddContactForm, EditContactForm } from "@/features/contacts";
import { SettingsForm } from "@/features/profile";
import { AddStatusForm } from "@/features/statuses";
import { useUi } from "@/lib/stores/ui";

export function Dialogs() {
  const dialog = useUi((s) => s.dialog);
  const closeDialog = useUi((s) => s.closeDialog);
  const onOpenChange = (open: boolean) => {
    if (!open) {
      closeDialog();
    }
  };

  return (
    <>
      <Modal
        description="Choose a contact to start a conversation."
        onOpenChange={onOpenChange}
        open={dialog === "newChat"}
        title="New chat"
      >
        <NewChatForm />
      </Modal>
      <Modal
        description="Name your group and add at least two people."
        onOpenChange={onOpenChange}
        open={dialog === "newGroup"}
        title="Create group"
      >
        <NewGroupForm />
      </Modal>
      <Modal
        description="Share a short update. Your contacts will see it in the status row."
        onOpenChange={onOpenChange}
        open={dialog === "addStatus"}
        title="Add status"
      >
        <AddStatusForm />
      </Modal>
      <Modal
        description="Save a name and phone number to your contacts."
        onOpenChange={onOpenChange}
        open={dialog === "addContact"}
        title="Add contact"
      >
        <AddContactForm />
      </Modal>
      <Modal
        description="Your profile and preferences."
        onOpenChange={onOpenChange}
        open={dialog === "settings"}
        title="Settings"
      >
        <SettingsForm />
      </Modal>
      <Modal
        description="Choose the chats to send this message to."
        onOpenChange={onOpenChange}
        open={dialog === "forward"}
        title="Forward message"
      >
        <ForwardForm />
      </Modal>
      <Modal
        description="Rename the group and manage who is in it."
        onOpenChange={onOpenChange}
        open={dialog === "groupInfo"}
        title="Group info"
      >
        <GroupInfoForm />
      </Modal>
      <Modal
        description="Update this contact's name, number and about line."
        onOpenChange={onOpenChange}
        open={dialog === "editContact"}
        title="Edit contact"
      >
        <EditContactForm />
      </Modal>
    </>
  );
}
