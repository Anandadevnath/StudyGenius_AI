---
name: firestore-collection
description: Add a Firestore collection with a matching owner-scoped rule block and data-model docs.
disable-model-invocation: true
---

Add collection `$ARGUMENTS`.

1. Every document carries `ownerUid`. Use the helpers in `apps/mobile/src/services/firebase/firestoreUtils.js`.
2. Add a rule block to `firestore.rules`: read/write require `ownerUid == request.auth.uid`, and ownership cannot change on update. Default is deny-all, so a missing block breaks the feature.
3. Add composite indexes to `firestore.indexes.json` if queries order by one field and filter on another.
4. Document fields and types in `docs/architecture/data-model.md`.
5. Tell the user to deploy: `firebase deploy --only firestore:rules,firestore:indexes`. Do not deploy yourself.

Note: the PreToolUse hook blocks edits to `firestore.rules`. Ask the user to approve the edit.
