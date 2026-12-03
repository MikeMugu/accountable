import { useApi, useDeleteRecord, useSaveRecord } from "../../api/hooks";
import type { ContactDetail, ContactRow } from "../../api/types";
import type { toContactPayload } from "../../lib/validation";

export const useContacts = () => useApi<ContactRow[]>("/contacts");
export const useContact = (id: number) => useApi<ContactDetail>(`/contacts/${id}`);
export const useSaveContact = () =>
  useSaveRecord<ReturnType<typeof toContactPayload>, ContactDetail>("/contacts");
export const useDeleteContact = () => useDeleteRecord("/contacts");
