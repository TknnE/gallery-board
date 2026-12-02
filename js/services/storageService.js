(function (global) {
  "use strict";

  const GalleryApp = (global.GalleryApp = global.GalleryApp || {});
  const { FIRESTORE_COLLECTION, INITIAL_POSTS } = GalleryApp.config;
  const { firebaseService } = GalleryApp;

  /**
   * 게시글 데이터 저장소 서비스 (Firebase Firestore 구현)
   *
   * - 모든 사용자가 동일한 posts 컬렉션을 조회·작성·수정·삭제할 수 있습니다.
   * - subscribePosts()를 통해 실시간 변경 사항을 즉시 화면에 반영합니다.
   */
  function getPostsCollection() {
    return firebaseService.getDb().collection(FIRESTORE_COLLECTION);
  }

  function normalizeTimestamp(value) {
    if (!value) return null;
    if (typeof value.toDate === "function") {
      return value.toDate().toISOString();
    }
    if (value instanceof Date) {
      return value.toISOString();
    }
    if (typeof value === "string") {
      return value;
    }
    return null;
  }

  function mapDocument(doc) {
    const data = doc.data({ serverTimestamps: "estimate" }) || {};
    return {
      id: doc.id,
      title: typeof data.title === "string" ? data.title : "",
      content: typeof data.content === "string" ? data.content : "",
      imageUrl: typeof data.imageUrl === "string" ? data.imageUrl : "",
      imagePublicId: data.imagePublicId ?? null,
      authorId: data.authorId ?? null,
      authorName: typeof data.authorName === "string" ? data.authorName : "",
      authorEmail: typeof data.authorEmail === "string" ? data.authorEmail : "",
      createdAt: normalizeTimestamp(data.createdAt),
      updatedAt: normalizeTimestamp(data.updatedAt),
    };
  }

  function toFriendlyError(error, fallbackMessage) {
    const code = error && error.code ? String(error.code) : "";
    const message = error && error.message ? String(error.message) : "";

    if (code === "permission-denied") {
      return new Error("접근 권한이 없습니다. 로그인 상태 또는 작성자 권한을 확인해 주세요.");
    }
    if (code === "unauthenticated") {
      return new Error("로그인이 필요합니다. 다시 로그인한 후 시도해 주세요.");
    }
    if (code === "unavailable" || /offline/i.test(message)) {
      return new Error("Firestore 서버에 연결할 수 없습니다. 네트워크 상태를 확인해 주세요.");
    }
    if (code === "deadline-exceeded") {
      return new Error("서버 응답 시간이 초과되었습니다. 잠시 후 다시 시도해 주세요.");
    }
    if (code === "resource-exhausted") {
      return new Error("요청 한도를 초과했습니다. 잠시 후 다시 시도해 주세요.");
    }
    if (code === "not-found") {
      return new Error("요청한 게시글을 찾을 수 없습니다.");
    }
    if (code === "invalid-argument") {
      return new Error("입력값이 올바르지 않습니다. 제목과 내용을 다시 확인해 주세요.");
    }
    if (code === "failed-precondition") {
      return new Error("데이터베이스 설정을 확인해 주세요.");
    }
    if (code === "aborted" || code === "cancelled") {
      return new Error("요청이 중단되었습니다. 다시 시도해 주세요.");
    }
    if (/Firebase SDK/i.test(message)) {
      return new Error(message);
    }
    return new Error(fallbackMessage || "데이터 처리 중 오류가 발생했습니다.");
  }

  const storageService = {
    async getPosts() {
      try {
        const snapshot = await getPostsCollection()
          .orderBy("createdAt", "desc")
          .get();
        return snapshot.docs.map(mapDocument);
      } catch (error) {
        console.error("Firestore 게시글 목록 조회 오류:", error);
        throw toFriendlyError(error, "게시글 목록을 불러오지 못했습니다.");
      }
    },

    subscribePosts(onUpdate, onError) {
      try {
        return getPostsCollection()
          .orderBy("createdAt", "desc")
          .onSnapshot(
            (snapshot) => {
              const posts = snapshot.docs.map(mapDocument);
              onUpdate(posts);
            },
            (error) => {
              console.error("Firestore 실시간 구독 오류:", error);
              if (typeof onError === "function") {
                onError(toFriendlyError(error, "게시글을 실시간으로 불러오지 못했습니다."));
              }
            }
          );
      } catch (error) {
        console.error("Firestore 초기화 오류:", error);
        if (typeof onError === "function") {
          onError(toFriendlyError(error, "Firestore 연결에 실패했습니다."));
        }
        return function noop() {};
      }
    },

    async getPostById(id) {
      if (!id) return null;
      try {
        const doc = await getPostsCollection().doc(id).get();
        if (!doc.exists) return null;
        return mapDocument(doc);
      } catch (error) {
        console.error("Firestore 게시글 상세 조회 오류:", error);
        throw toFriendlyError(error, "게시글을 불러오지 못했습니다.");
      }
    },

    async createPost({
      title,
      content,
      imageUrl = "",
      imagePublicId = null,
      authorId = null,
      authorName = "",
      authorEmail = "",
    }) {
      try {
        const FieldValue = firebaseService.getFieldValue();
        const payload = {
          title: title.trim(),
          content: content.trim(),
          imageUrl: typeof imageUrl === "string" ? imageUrl.trim() : "",
          imagePublicId: imagePublicId ?? null,
          authorId,
          authorName: typeof authorName === "string" ? authorName.trim() : "",
          authorEmail: typeof authorEmail === "string" ? authorEmail.trim() : "",
          createdAt: FieldValue.serverTimestamp(),
          updatedAt: null,
        };

        const docRef = await getPostsCollection().add(payload);
        const createdDoc = await docRef.get();
        return mapDocument(createdDoc);
      } catch (error) {
        console.error("Firestore 게시글 생성 오류:", error);
        throw toFriendlyError(error, "게시글을 저장하지 못했습니다.");
      }
    },

    async updatePost(id, { title, content, imageUrl = "", imagePublicId = null }) {
      if (!id) return null;
      try {
        const FieldValue = firebaseService.getFieldValue();
        const docRef = getPostsCollection().doc(id);
        const existing = await docRef.get();
        if (!existing.exists) return null;

        await docRef.update({
          title: title.trim(),
          content: content.trim(),
          imageUrl: typeof imageUrl === "string" ? imageUrl.trim() : "",
          imagePublicId: imagePublicId ?? null,
          updatedAt: FieldValue.serverTimestamp(),
        });

        const updatedDoc = await docRef.get();
        return mapDocument(updatedDoc);
      } catch (error) {
        console.error("Firestore 게시글 수정 오류:", error);
        throw toFriendlyError(error, "게시글을 수정하지 못했습니다.");
      }
    },

    async deletePost(id) {
      if (!id) return false;
      try {
        const docRef = getPostsCollection().doc(id);
        const existing = await docRef.get();
        if (!existing.exists) return false;

        await docRef.delete();
        return true;
      } catch (error) {
        console.error("Firestore 게시글 삭제 오류:", error);
        throw toFriendlyError(error, "게시글을 삭제하지 못했습니다.");
      }
    },

    async resetToSamplePosts(author = null) {
      try {
        const db = firebaseService.getDb();
        const Timestamp = firebaseService.getTimestamp();
        const collection = getPostsCollection();
        const batch = db.batch();

        INITIAL_POSTS.forEach((post) => {
          const docRef = collection.doc();
          const createdDate = new Date(post.createdAt);
          batch.set(docRef, {
            title: post.title,
            content: post.content,
            imageUrl: post.imageUrl,
            imagePublicId: post.imagePublicId ?? null,
            authorId: author && author.uid ? author.uid : post.authorId ?? null,
            authorName: author && author.displayName ? author.displayName : "샘플 작성자",
            authorEmail: author && author.email ? author.email : "",
            createdAt: Timestamp.fromDate(createdDate),
            updatedAt: null,
          });
        });

        await batch.commit();
        return await this.getPosts();
      } catch (error) {
        console.error("Firestore 샘플 게시글 등록 오류:", error);
        throw toFriendlyError(error, "샘플 게시글을 불러오지 못했습니다.");
      }
    },
  };

  GalleryApp.storageService = storageService;
})(window);
