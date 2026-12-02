(function (global) {
  "use strict";

  const GalleryApp = (global.GalleryApp = global.GalleryApp || {});
  const { firebaseService } = GalleryApp;

  /**
   * Firebase Authentication 기반 인증 및 권한 서비스
   */
  let currentUser = null;
  const authListeners = new Set();
  let initialized = false;
  let authReady = false;

  function getDisplayName(user) {
    if (!user) return "";
    if (user.displayName && user.displayName.trim()) {
      return user.displayName.trim();
    }
    if (user.email) {
      return user.email.split("@")[0];
    }
    return "사용자";
  }

  function formatAuthUser(user) {
    if (!user) return null;
    return {
      uid: user.uid,
      email: user.email || "",
      displayName: getDisplayName(user),
    };
  }

  function notifyListeners() {
    const formatted = formatAuthUser(currentUser);
    authListeners.forEach((listener) => {
      try {
        listener(formatted);
      } catch (error) {
        console.error("인증 상태 리스너 오류:", error);
      }
    });
  }

  function ensureAuthListener() {
    if (initialized) return;
    const auth = firebaseService.getAuth();
    initialized = true;
    currentUser = auth.currentUser || null;
    auth.onAuthStateChanged((user) => {
      currentUser = user || null;
      authReady = true;
      notifyListeners();
    });
  }

  function toFriendlyAuthError(error, fallbackMessage) {
    const code = error && error.code ? String(error.code) : "";
    switch (code) {
      case "auth/email-already-in-use":
        return new Error("이미 가입된 이메일 주소입니다.");
      case "auth/invalid-email":
      case "auth/missing-email":
        return new Error("올바른 이메일 형식이 아닙니다.");
      case "auth/weak-password":
      case "auth/missing-password":
        return new Error("비밀번호는 최소 6자 이상이어야 합니다.");
      case "auth/user-not-found":
      case "auth/wrong-password":
      case "auth/invalid-credential":
      case "auth/invalid-login-credentials":
        return new Error("이메일 또는 비밀번호가 올바르지 않습니다.");
      case "auth/too-many-requests":
        return new Error("요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.");
      case "auth/network-request-failed":
        return new Error("네트워크 연결을 확인한 후 다시 시도해 주세요.");
      case "auth/operation-not-allowed":
        return new Error("Firebase Console에서 이메일/비밀번호 로그인을 활성화해 주세요.");
      case "auth/user-disabled":
        return new Error("비활성화된 계정입니다. 관리자에게 문의해 주세요.");
      case "auth/internal-error":
        return new Error("인증 서버에서 일시적인 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.");
      default:
        return new Error(fallbackMessage || "인증 처리 중 오류가 발생했습니다.");
    }
  }

  const authService = {
    onAuthStateChanged(callback) {
      if (typeof callback !== "function") {
        return function noop() {};
      }
      ensureAuthListener();
      authListeners.add(callback);
      if (authReady) {
        callback(formatAuthUser(currentUser));
      }
      return () => {
        authListeners.delete(callback);
      };
    },

    isAuthReady() {
      return authReady;
    },

    getCurrentUser() {
      ensureAuthListener();
      return formatAuthUser(currentUser);
    },

    async signUpWithEmail(email, password, displayName = "") {
      try {
        const auth = firebaseService.getAuth();
        const credential = await auth.createUserWithEmailAndPassword(email.trim(), password);
        const trimmedName = typeof displayName === "string" ? displayName.trim() : "";
        if (credential.user && trimmedName) {
          await credential.user.updateProfile({ displayName: trimmedName });
        }
        currentUser = auth.currentUser || credential.user;
        notifyListeners();
        return formatAuthUser(currentUser);
      } catch (error) {
        console.error("회원가입 오류:", error);
        throw toFriendlyAuthError(error, "회원가입에 실패했습니다.");
      }
    },

    async signInWithEmail(email, password) {
      try {
        const auth = firebaseService.getAuth();
        const credential = await auth.signInWithEmailAndPassword(email.trim(), password);
        currentUser = credential.user || auth.currentUser;
        notifyListeners();
        return formatAuthUser(currentUser);
      } catch (error) {
        console.error("로그인 오류:", error);
        throw toFriendlyAuthError(error, "로그인에 실패했습니다.");
      }
    },

    async signOut() {
      try {
        const auth = firebaseService.getAuth();
        await auth.signOut();
        currentUser = null;
        notifyListeners();
      } catch (error) {
        console.error("로그아웃 오류:", error);
        throw toFriendlyAuthError(error, "로그아웃 중 오류가 발생했습니다.");
      }
    },

    canCreatePost() {
      ensureAuthListener();
      return Boolean(currentUser && currentUser.uid);
    },

    canEditPost(post) {
      ensureAuthListener();
      return Boolean(
        post &&
          currentUser &&
          currentUser.uid &&
          post.authorId &&
          post.authorId === currentUser.uid
      );
    },

    canDeletePost(post) {
      return this.canEditPost(post);
    },
  };

  GalleryApp.authService = authService;
})(window);
