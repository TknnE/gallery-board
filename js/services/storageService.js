(function (global) {
  "use strict";

  const GalleryApp = (global.GalleryApp = global.GalleryApp || {});
  const { STORAGE_KEY, INITIAL_POSTS } = GalleryApp.config;
  const { generateId } = GalleryApp.utils;

  /**
   * 게시글 데이터 저장소 서비스 (현재: Local Storage 구현)
   *
   * 추후 Firebase Firestore 연동 시:
   * - 모든 메서드가 이미 Promise(async)를 반환하므로,
   *   이 파일 내부 구현만 Firestore CRUD(getDocs, getDoc, addDoc, updateDoc, deleteDoc)로
   *   교체하면 UI 코드(app.js)를 거의 수정하지 않고 전환할 수 있습니다.
   */
  function readRawPosts() {
    try {
      const raw = global.localStorage.getItem(STORAGE_KEY);
      if (raw === null) {
        const seeded = INITIAL_POSTS.map((post) => ({ ...post }));
        writeRawPosts(seeded);
        return seeded;
      }
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (error) {
      console.error("Local Storage 읽기 오류:", error);
      return INITIAL_POSTS.map((post) => ({ ...post }));
    }
  }

  function writeRawPosts(posts) {
    try {
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(posts));
    } catch (error) {
      console.error("Local Storage 저장 오류:", error);
      throw new Error("브라우저 저장 공간에 데이터를 저장하지 못했습니다.");
    }
  }

  function sortByNewest(posts) {
    return posts.slice().sort((a, b) => {
      const timeA = new Date(a.createdAt || 0).getTime();
      const timeB = new Date(b.createdAt || 0).getTime();
      return timeB - timeA;
    });
  }

  const storageService = {
    async getPosts() {
      return sortByNewest(readRawPosts());
    },

    async getPostById(id) {
      const posts = readRawPosts();
      return posts.find((post) => post.id === id) || null;
    },

    async createPost({ title, content, imageUrl, imagePublicId = null, authorId = null }) {
      const posts = readRawPosts();
      const newPost = {
        id: generateId(),
        title: title.trim(),
        content: content.trim(),
        imageUrl,
        imagePublicId,
        authorId,
        createdAt: new Date().toISOString(),
        updatedAt: null,
      };
      posts.unshift(newPost);
      writeRawPosts(posts);
      return newPost;
    },

    async updatePost(id, { title, content, imageUrl, imagePublicId = null }) {
      const posts = readRawPosts();
      const index = posts.findIndex((post) => post.id === id);
      if (index === -1) return null;

      const updatedPost = {
        ...posts[index],
        title: title.trim(),
        content: content.trim(),
        imageUrl,
        imagePublicId,
        updatedAt: new Date().toISOString(),
      };

      posts[index] = updatedPost;
      writeRawPosts(posts);
      return updatedPost;
    },

    async deletePost(id) {
      const posts = readRawPosts();
      const filtered = posts.filter((post) => post.id !== id);
      if (filtered.length === posts.length) return false;

      writeRawPosts(filtered);
      return true;
    },

    async resetToSamplePosts() {
      const seeded = INITIAL_POSTS.map((post) => ({ ...post }));
      writeRawPosts(seeded);
      return sortByNewest(seeded);
    },
  };

  GalleryApp.storageService = storageService;
})(window);
