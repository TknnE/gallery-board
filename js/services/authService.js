(function (global) {
  "use strict";

  const GalleryApp = (global.GalleryApp = global.GalleryApp || {});

  /**
   * 인증/권한 서비스 (현재는 로컬 모드 기본 구현)
   *
   * 추후 Firebase Authentication 연동 시:
   * - getCurrentUser(): 현재 로그인된 Firebase User 반환
   * - canCreatePost(): 로그인 여부 확인
   * - canEditPost(post) / canDeletePost(post): post.authorId === currentUser.uid 비교
   */
  const authService = {
    getCurrentUser() {
      return null;
    },

    canCreatePost() {
      return true;
    },

    canEditPost(/* post */) {
      return true;
    },

    canDeletePost(/* post */) {
      return true;
    },
  };

  GalleryApp.authService = authService;
})(window);
