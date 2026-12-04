"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { forgetPgUserId, requirePgUserId } from "@/lib/user-id";
import { userApiLogger } from "@/lib/logger";
import { checkDisplayName } from "@/lib/display-name";
import { auditedTransaction } from "@/server/db/audit";
import {
  DELETE_ACCOUNT_TIMEOUT_MS,
  deactivateAccount,
  setDisplayName,
} from "@/server/db/postgres/social/account";

export type DisplayNameResult = { ok: true; name: string } | { ok: false; error: string };

const DisplayNameSchema = z.object({ name: z.string().max(200) });

/** Change the name other people see on reviews, comments and the profile. */
export async function updateDisplayNameAction(
  input: z.infer<typeof DisplayNameSchema>
): Promise<DisplayNameResult> {
  try {
    const parsed = DisplayNameSchema.parse(input);
    const check = checkDisplayName(parsed.name);
    if (!check.ok) return check;
    const userId = await requirePgUserId();
    const user = await auditedTransaction(userId, (tx) => setDisplayName(tx, userId, check.name));
    if (user.username) revalidatePath(`/u/${user.username}`);
    return { ok: true, name: check.name };
  } catch (error: unknown) {
    userApiLogger.error({
      action: "updateDisplayName",
      error: error instanceof Error ? error.message : String(error),
    });
    return { ok: false, error: "Couldn't save your name. Try again." };
  }
}

/** The word the user types to confirm. Checked on the server too. */
const DELETE_CONFIRM_WORD = "delete";

const DeleteAccountSchema = z.object({ confirm: z.string().max(40) });

export type DeleteAccountResult = { ok: true } | { ok: false; error: string };

/**
 * "Delete my account": deactivate the signed-in account (see
 * deactivateAccount: the data stays, everything the user made is hidden, and
 * signing in again restores it). The client signs the browser out after this
 * returns ok.
 */
export async function deleteAccountAction(
  input: z.infer<typeof DeleteAccountSchema>
): Promise<DeleteAccountResult> {
  try {
    const { confirm } = DeleteAccountSchema.parse(input);
    if (confirm.trim().toLowerCase() !== DELETE_CONFIRM_WORD) {
      return { ok: false, error: `Type "${DELETE_CONFIRM_WORD}" to confirm.` };
    }
    const userId = await requirePgUserId();
    const account = await auditedTransaction(userId, (tx) => deactivateAccount(tx, userId), {
      timeout: DELETE_ACCOUNT_TIMEOUT_MS,
    });
    if (!account) return { ok: false, error: "Account not found." };

    forgetPgUserId(account.googleId);
    if (account.username) revalidatePath(`/u/${account.username}`);
    userApiLogger.info({ action: "deactivateAccount", userId }, "account deactivated by its owner");
    return { ok: true };
  } catch (error: unknown) {
    userApiLogger.error({
      action: "deactivateAccount",
      error: error instanceof Error ? error.message : String(error),
    });
    return { ok: false, error: "Couldn't delete your account. Try again, or email us." };
  }
}
