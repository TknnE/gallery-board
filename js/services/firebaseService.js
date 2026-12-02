(function (global) {
  "use strict";

  const GalleryApp = (global.GalleryApp = global.GalleryApp || {});
  const { firebase: firebaseConfig } = GalleryApp.config;

  /**
   * Firebase 앱 및 서비스 초기화 모듈
   *
   * - Firestore 및 Authentication 인스턴스를 생성하고 공유합니다.
   */
  let appInstance = null;
  let dbInstance = null;
  let authInstance = null;

  function ensureInitialized() {
    if (dbInstance && authInstance) {
      return { app: appInstance, db: dbInstance, auth: authInstance };
    }

    if (!global.firebase || typeof global.firebase.initializeApp !== "function") {
      throw new Error("Firebase SDK가 로드되지 않았습니다. 네트워크 연결을 확인해 주세요.");
    }

    appInstance = global.firebase.apps.length
      ? global.firebase.app()
      : global.firebase.initializeApp(firebaseConfig);

    if (!dbInstance) {
      dbInstance = global.firebase.firestore();
    }
    if (!authInstance && typeof global.firebase.auth === "function") {
      authInstance = global.firebase.auth();
    }

    return { app: appInstance, db: dbInstance, auth: authInstance };
  }

  const firebaseService = {
    getApp() {
      return ensureInitialized().app;
    },

    getDb() {
      return ensureInitialized().db;
    },

    getAuth() {
      const { auth } = ensureInitialized();
      if (!auth) {
        throw new Error("Firebase Authentication SDK가 로드되지 않았습니다.");
      }
      return auth;
    },

    getFieldValue() {
      ensureInitialized();
      return global.firebase.firestore.FieldValue;
    },

    getTimestamp() {
      ensureInitialized();
      return global.firebase.firestore.Timestamp;
    },
  };

  GalleryApp.firebaseService = firebaseService;
})(window);
