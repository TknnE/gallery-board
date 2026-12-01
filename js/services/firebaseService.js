(function (global) {
  "use strict";

  const GalleryApp = (global.GalleryApp = global.GalleryApp || {});
  const { firebase: firebaseConfig } = GalleryApp.config;

  /**
   * Firebase 앱 및 서비스 초기화 모듈
   *
   * - Firestore 인스턴스를 생성하고 공유합니다.
   * - 추후 Firebase Authentication 연동 시 같은 Firebase 앱 인스턴스에서
   *   firebase.auth()를 함께 노출할 수 있습니다.
   */
  let appInstance = null;
  let dbInstance = null;

  function ensureInitialized() {
    if (dbInstance) {
      return { app: appInstance, db: dbInstance };
    }

    if (!global.firebase || typeof global.firebase.initializeApp !== "function") {
      throw new Error("Firebase SDK가 로드되지 않았습니다. 네트워크 연결을 확인해 주세요.");
    }

    appInstance = global.firebase.apps.length
      ? global.firebase.app()
      : global.firebase.initializeApp(firebaseConfig);

    dbInstance = global.firebase.firestore();
    return { app: appInstance, db: dbInstance };
  }

  const firebaseService = {
    getApp() {
      return ensureInitialized().app;
    },

    getDb() {
      return ensureInitialized().db;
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
