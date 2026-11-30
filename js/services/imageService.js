(function (global) {
  "use strict";

  const GalleryApp = (global.GalleryApp = global.GalleryApp || {});
  const { SAMPLE_IMAGES, FALLBACK_IMAGE } = GalleryApp.config;

  /**
   * 이미지 제공 서비스 (현재는 샘플 이미지 선택 방식)
   *
   * 추후 Cloudinary 연동 시:
   * - prepareImage({ file, imageUrl })에서 file이 전달되면 Cloudinary Upload API로 업로드하고
   *   { imageUrl: secure_url, imagePublicId: public_id } 형태로 반환하도록 확장할 수 있습니다.
   */
  const imageService = {
    getSampleImages() {
      return SAMPLE_IMAGES.slice();
    },

    getDefaultImage() {
      return SAMPLE_IMAGES[0];
    },

    findSampleByUrl(url) {
      return SAMPLE_IMAGES.find((item) => item.url === url) || null;
    },

    resolveImageUrl(url) {
      return url && typeof url === "string" ? url : FALLBACK_IMAGE;
    },

    async prepareImage({ imageUrl }) {
      return {
        imageUrl: this.resolveImageUrl(imageUrl),
        imagePublicId: null,
      };
    },
  };

  GalleryApp.imageService = imageService;
})(window);
