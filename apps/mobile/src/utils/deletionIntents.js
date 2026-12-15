/**
 * Reads the persisted ids of deletions that were not confirmed remotely yet.
 * A failing or missing cache reads as "none" so the caller can carry on.
 */
export async function readDeletionIds(read, ownerUid) {
  return (
    (await Promise.resolve()
      .then(() => read(ownerUid))
      .catch(() => [])) ?? []
  );
}

export default { readDeletionIds };
