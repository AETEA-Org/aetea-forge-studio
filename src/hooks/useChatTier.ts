import { useCallback } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "./useAuth";
import { getChat, patchChat } from "@/services/api";
import { useLocked } from "./useBilling";

/** The default when a chat has never been sent on. */
export const DEFAULT_TIER = "auto";

type ChatRecord = Awaited<ReturnType<typeof getChat>>;

/** Tier writes still in flight, per chat and user (`${chatId}|${email}`, as in
 *  the query key). `seq` picks out the latest one;
 *  `refetchOwed` records that some write cancelled a chat refetch, which the
 *  latest write re-runs once the server holds its tier. Shared across hook
 *  instances because any of the four pickers can make the next change. */
const pendingTierWrites = new Map<string, { seq: number; refetchOwed: boolean }>();

/** The intelligence tier for one chat, shared by every surface that can send on it.
 *
 *  **There is exactly one copy of this, and it lives in the query cache.** Four
 *  surfaces can start a billable turn — the chat view, the copilot panel, the
 *  deliverable canvas and the campaign canvas — and each used to hold its own
 *  `useState("auto")`. Only the chat view ever read the stored value back, so
 *  picking AETEA Max and then opening a deliverable silently ran the next turn on
 *  whatever Auto chose. The customer was told Max, billed for Auto's pick, and
 *  judged the output as Max's. That is the regression behind "the intelligence
 *  setting keeps reverting" and, we think, most of "quality is worse than before".
 *
 *  Reading through the `["chat", …]` query means the four surfaces cannot disagree:
 *  there is no second copy to drift. A change writes to the cache first, so every
 *  mounted picker moves together, and then persists, so a reload or a new session
 *  opens where the user left off.
 *
 *  The new-project page is deliberately not a caller. No chat exists there yet, so
 *  it holds its own choice and hands it to `createProject`, which is what puts the
 *  tier on the chat in the first place.
 */
export function useChatTier(chatId: string | undefined) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const queryKey = ["chat", chatId, user?.email];

  const { data } = useQuery({
    queryKey,
    queryFn: () => getChat(chatId!),
    enabled: !!chatId && !!user?.email,
    retry: false,
  });

  // A chat saved on Max by someone whose account no longer includes it (a
  // trial, or a chat from before AETEA-AI#146) would send Max on every turn and
  // be refused every time. It reads as Auto instead, which is what the backend
  // would run anyway; the stored value is left alone, so buying a plan brings
  // the choice back.
  const maxLocked = useLocked("max");
  const stored = data?.tier ?? DEFAULT_TIER;
  const tier = maxLocked && stored === "aetea-max" ? DEFAULT_TIER : stored;

  const setTier = useCallback(
    (next: string) => {
      if (!chatId || next === tier) return;
      // A `GET /chats/:id` already in flight (the refetch after every agent
      // reply) was read before this change and would land on top of the cache
      // write below, snapping every picker back to the old tier. Cancel it
      // first. Cancelling is synchronous: the query reverts to its pre-fetch
      // state at once and the late response is kept out of the cache (the
      // request itself still completes, since getChat ignores the AbortSignal).
      // Only when there is a cached record to protect, so a first load is never
      // thrown away.
      const query = queryClient.getQueryCache().find({ queryKey, exact: true });
      const cancelled =
        query?.state.data !== undefined && query.state.fetchStatus !== "idle";
      if (cancelled) void queryClient.cancelQueries({ queryKey, exact: true });

      const writeKey = `${chatId}|${user?.email}`;
      const entry = pendingTierWrites.get(writeKey) ?? { seq: 0, refetchOwed: false };
      entry.seq += 1;
      entry.refetchOwed ||= cancelled;
      pendingTierWrites.set(writeKey, entry);
      const seq = entry.seq;
      /** The entry if this is still the latest write (and clears it), else null. */
      const settle = () => {
        const current = pendingTierWrites.get(writeKey);
        if (current?.seq !== seq) return null;
        pendingTierWrites.delete(writeKey);
        return current;
      };

      // Cache first: every mounted picker reads this, so they all move at once.
      queryClient.setQueryData(queryKey, (old: ChatRecord | undefined) =>
        old ? { ...old, tier: next } : old
      );
      // Then persist. Only the latest change reconciles, so two quick picks
      // cannot flicker through the first one or be reverted by its failure.
      // On success the server row holds this tier. If a refetch was cancelled
      // above (it may have carried a new title or campaign), or one is running
      // now that may have read before the commit, refetch: invalidating
      // replaces a running fetch with one that reads after the commit.
      // Otherwise a refetch may already have landed with the old tier, so put
      // this tier back without a request.
      // On failure, refetch rather than leaving the pickers showing a tier the
      // next turn will not actually run on.
      void patchChat(chatId, { tier: next }).then(
        () => {
          const s = settle();
          if (!s) return;
          const fetching =
            queryClient.getQueryCache().find({ queryKey, exact: true })?.state
              .fetchStatus !== "idle";
          if (s.refetchOwed || fetching) {
            void queryClient.invalidateQueries({ queryKey });
          } else {
            queryClient.setQueryData(queryKey, (old: ChatRecord | undefined) =>
              old && old.tier !== next ? { ...old, tier: next } : old
            );
          }
        },
        () => {
          if (settle()) void queryClient.invalidateQueries({ queryKey });
        }
      );
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [chatId, tier, queryClient, user?.email]
  );

  return { tier, setTier };
}
