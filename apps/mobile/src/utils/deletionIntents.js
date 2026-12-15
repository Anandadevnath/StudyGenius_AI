export async function readDeletionIds(read, ownerUid) {
  return (
    (await Promise.resolve()
      .then(() => read(ownerUid))
      .catch(() => [])) ?? []
  );
}

export default { readDeletionIds };
