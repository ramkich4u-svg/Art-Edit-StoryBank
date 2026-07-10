# Security Spec - Story Bank Editorial Portal

## 1. Data Invariants

### User Profiles (`/users/{userId}`)
- **Owner-Exclusive Isolation**: Users can only modify their own profiles (unless they are an Admin).
- **Identity Invariant**: The `uid` in the profile document must match the document path variable `userId` and the authenticated `request.auth.uid`.
- **Role Lock**: Non-admin users cannot change their own role. During creation, the default role must be 'Writer' unless bootstrapped.
- **Bootstrapped Admin**: `ramkich4u@gmail.com` with a verified email is always resolved as an Admin.

### Stories (`/stories/{storyId}`)
- **Author Identity Guard**: When a story is created, the `authorId` must strictly match `request.auth.uid` and the author's email must be verified.
- **Immutability Invariant**: The fields `authorId`, `authorName`, and `uploadDate` are immutable after creation.
- **Workflow State Transition**:
  - Writers can only create or edit stories where they are the owner.
  - Editors and Admins can edit and update any story.
  - Status must be strictly `'Draft' | 'Published' | 'Archived'`.

### Categories & Centers (`/categories/{categoryId}`, `/centers/{centerId}`)
- **Taxonomy Isolation**: Only Admins are authorized to create, update, or delete categories and centers. Other authenticated users can only read them.

---

## 2. The "Dirty Dozen" Malicious Payloads

The following payloads attempt to break the rules of Identity, Integrity, and State, and must be strictly blocked:

1. **Self-Promote Privilege Escalation**: A writer attempts to update their own role from 'Writer' to 'Admin'.
2. **Identity Spoofing on Story Creation**: A user attempts to create a story with `authorId` belonging to another user.
3. **Identity Spoofing on Story Update**: A user attempts to edit a story they don't own by claiming to be the author.
4. **Invalid Story Status Poisoning**: Attempting to set `status` to an unsupported value (e.g. `'Secret'`).
5. **Ghost Field Injection (Shadow Update)**: Attempting to inject an unwhitelisted field `isVerifiedByChief: true` on story update.
6. **Immutability Break (Author Modification)**: Attempting to change the `authorId` of an existing story.
7. **Immutability Break (Creation Date Modification)**: Attempting to change `uploadDate` of an existing story.
8. **Anonymized Writer Write**: An unauthenticated or anonymous user attempts to write/create a story.
9. **Unverified Email Story Upload**: An authenticated user with `email_verified == false` attempts to upload a story.
10. **Taxonomy Tampering (Category Creation)**: A non-admin user attempts to create a category.
11. **Taxonomy Tampering (Center Deletion)**: A non-admin user attempts to delete a center.
12. **Malicious Long ID Injection (Denial of Wallet)**: Injecting a 2MB random character string as a document ID for stories or categories.

---

## 3. Test Runner Spec (`firestore.rules.test.ts`)

```typescript
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import * as fs from 'fs';

let testEnv: RulesTestEnvironment;

beforeAll(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: 'art-edit-story-bank',
    firestore: {
      rules: fs.readFileSync('firestore.rules', 'utf8'),
    },
  });
});

afterAll(async () => {
  await testEnv.cleanup();
});

beforeEach(async () => {
  await testEnv.clearFirestore();
});

describe('Story Bank Editorial Portal Rules', () => {
  const adminAuth = { uid: 'admin-uid', email: 'ramkich4u@gmail.com', email_verified: true };
  const writerAuth = { uid: 'writer-uid', email: 'writer@storybank.com', email_verified: true };
  const unverifiedAuth = { uid: 'unverified-uid', email: 'unverified@storybank.com', email_verified: false };

  it('blocks payload 1: Self-Promote Privilege Escalation', async () => {
    const db = testEnv.authenticatedContext(writerAuth.uid, { ...writerAuth }).firestore();
    await assertFails(
      db.doc('users/writer-uid').update({ role: 'Admin' })
    );
  });

  it('blocks payload 2: Identity Spoofing on Story Creation', async () => {
    const db = testEnv.authenticatedContext(writerAuth.uid, { ...writerAuth }).firestore();
    await assertFails(
      db.collection('stories').add({
        title: 'Spoofed Story',
        authorId: 'other-user',
        status: 'Draft',
        uploadDate: new Date().toISOString(),
      })
    );
  });

  it('blocks payload 3: Identity Spoofing on Story Update', async () => {
    const adminDb = testEnv.authenticatedContext(adminAuth.uid, { ...adminAuth }).firestore();
    const storyRef = adminDb.collection('stories').doc('story-1');
    await storyRef.set({
      title: 'Original Title',
      authorId: 'admin-uid',
      status: 'Draft',
      uploadDate: new Date().toISOString(),
    });

    const writerDb = testEnv.authenticatedContext(writerAuth.uid, { ...writerAuth }).firestore();
    await assertFails(
      writerDb.collection('stories').doc('story-1').update({
        title: 'Modified Title',
      })
    );
  });

  it('blocks payload 4: Invalid Story Status Poisoning', async () => {
    const db = testEnv.authenticatedContext(writerAuth.uid, { ...writerAuth }).firestore();
    await assertFails(
      db.collection('stories').doc('new-story').set({
        title: 'Story 1',
        authorId: 'writer-uid',
        status: 'Secret',
        uploadDate: new Date().toISOString(),
      })
    );
  });

  it('blocks payload 5: Ghost Field Injection', async () => {
    const db = testEnv.authenticatedContext(writerAuth.uid, { ...writerAuth }).firestore();
    const storyRef = db.collection('stories').doc('story-1');
    await storyRef.set({
      title: 'Original Title',
      authorId: 'writer-uid',
      status: 'Draft',
      uploadDate: new Date().toISOString(),
    });

    await assertFails(
      db.collection('stories').doc('story-1').update({
        isVerifiedByChief: true,
      })
    );
  });

  it('blocks payload 6: Immutability Break (Author Modification)', async () => {
    const db = testEnv.authenticatedContext(writerAuth.uid, { ...writerAuth }).firestore();
    const storyRef = db.collection('stories').doc('story-1');
    await storyRef.set({
      title: 'Story Title',
      authorId: 'writer-uid',
      status: 'Draft',
      uploadDate: new Date().toISOString(),
    });

    await assertFails(
      db.collection('stories').doc('story-1').update({
        authorId: 'another-writer-id',
      })
    );
  });

  it('blocks payload 7: Immutability Break (Creation Date Modification)', async () => {
    const db = testEnv.authenticatedContext(writerAuth.uid, { ...writerAuth }).firestore();
    const storyRef = db.collection('stories').doc('story-1');
    await storyRef.set({
      title: 'Story Title',
      authorId: 'writer-uid',
      status: 'Draft',
      uploadDate: new Date().toISOString(),
    });

    await assertFails(
      db.collection('stories').doc('story-1').update({
        uploadDate: new Date().toISOString(),
      })
    );
  });

  it('blocks payload 8: Anonymized Writer Write', async () => {
    const db = testEnv.unauthenticatedContext().firestore();
    await assertFails(
      db.collection('stories').add({
        title: 'Anonymous Story',
        authorId: 'anon',
        status: 'Draft',
      })
    );
  });

  it('blocks payload 9: Unverified Email Story Upload', async () => {
    const db = testEnv.authenticatedContext(unverifiedAuth.uid, { ...unverifiedAuth }).firestore();
    await assertFails(
      db.collection('stories').add({
        title: 'Unverified Upload',
        authorId: 'unverified-uid',
        status: 'Draft',
        uploadDate: new Date().toISOString(),
      })
    );
  });

  it('blocks payload 10: Taxonomy Tampering (Category Creation)', async () => {
    const db = testEnv.authenticatedContext(writerAuth.uid, { ...writerAuth }).firestore();
    await assertFails(
      db.collection('categories').add({
        name: 'New Custom Category',
        isDefault: false,
      })
    );
  });

  it('blocks payload 11: Taxonomy Tampering (Center Deletion)', async () => {
    const db = testEnv.authenticatedContext(writerAuth.uid, { ...writerAuth }).firestore();
    await assertFails(
      db.doc('centers/center-1').delete()
    );
  });

  it('blocks payload 12: Malicious Long ID Injection', async () => {
    const db = testEnv.authenticatedContext(writerAuth.uid, { ...writerAuth }).firestore();
    const hugeId = 'a'.repeat(200);
    await assertFails(
      db.doc(`stories/${hugeId}`).set({
        title: 'Story',
        authorId: 'writer-uid',
        status: 'Draft',
      })
    );
  });
});
```
