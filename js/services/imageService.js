(function (global) {
  "use strict";

  const GalleryApp = (global.GalleryApp = global.GalleryApp || {});
  const { FALLBACK_IMAGE, cloudinary } = GalleryApp.config;

  const ALLOWED_IMAGE_TYPES = [
    "image/jpeg",
    "image/png",
    "image/gif",
    "image/webp",
    "image/avif",
  ];

  const ALLOWED_IMAGE_EXTENSIONS = /\.(jpe?g|png|gif|webp|avif)$/i;

  function toFriendlyUploadError(serverMessage, status) {
    if (serverMessage) {
      if (/upload preset/i.test(serverMessage)) {
        return "Cloudinary 업로드 프리셋 설정을 확인해 주세요.";
      }
      if (/file size/i.test(serverMessage)) {
        const maxMB = (cloudinary && cloudinary.maxFileSizeMB) || 10;
        return `이미지 크기는 최대 ${maxMB}MB까지 업로드할 수 있습니다.`;
      }
      if (/invalid image|unsupported/i.test(serverMessage)) {
        return "지원하지 않는 이미지 형식입니다. JPG, PNG, GIF, WEBP 파일을 선택해 주세요.";
      }
      if (/cloud_name|not found/i.test(serverMessage)) {
        return "Cloudinary 클라우드 설정을 확인해 주세요.";
      }
      return `이미지 업로드에 실패했습니다: ${serverMessage}`;
    }
    if (status === 413) {
      return "이미지 파일 크기가 너무 큽니다. 더 작은 이미지를 선택해 주세요.";
    }
    if (status >= 500) {
      return "이미지 서버에 일시적인 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.";
    }
    return `이미지 업로드에 실패했습니다. (HTTP ${status})`;
  }

  function getMaxFileSizeBytes() {
    const maxMB = (cloudinary && cloudinary.maxFileSizeMB) || 10;
    return maxMB * 1024 * 1024;
  }

  function formatFileSize(bytes) {
    if (!Number.isFinite(bytes) || bytes < 0) return "";
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  /**
   * Cloudinary 이미지 업로드 및 URL 관리 서비스
   */
  const imageService = {
    hasImage(url) {
      if (typeof url !== "string") return false;
      const trimmed = url.trim();
      return /^(https?:\/\/|data:image\/)/i.test(trimmed);
    },

    resolveImageUrl(url) {
      return this.hasImage(url) ? url.trim() : FALLBACK_IMAGE;
    },

    formatFileSize,

    validateFile(file) {
      if (!file) {
        return { valid: true };
      }

      if (file.size === 0) {
        return {
          valid: false,
          message: "빈 파일은 업로드할 수 없습니다. 다른 이미지를 선택해 주세요.",
        };
      }

      const mime = typeof file.type === "string" ? file.type.toLowerCase() : "";
      const fileName = typeof file.name === "string" ? file.name : "";
      const isAllowedMime = ALLOWED_IMAGE_TYPES.includes(mime);
      const isFallbackAllowedExt = !mime && ALLOWED_IMAGE_EXTENSIONS.test(fileName);

      if (!isAllowedMime && !isFallbackAllowedExt) {
        return {
          valid: false,
          message: "이미지 파일(JPG, PNG, GIF, WEBP, AVIF)만 업로드할 수 있습니다.",
        };
      }

      const maxBytes = getMaxFileSizeBytes();
      if (file.size > maxBytes) {
        const maxMB = (cloudinary && cloudinary.maxFileSizeMB) || 10;
        return {
          valid: false,
          message: `이미지 크기는 최대 ${maxMB}MB까지 업로드할 수 있습니다.`,
        };
      }

      return { valid: true };
    },

    uploadToCloudinary(file, onProgress) {
      return new Promise((resolve, reject) => {
        const cloudName = cloudinary && cloudinary.cloudName;
        const uploadPreset = cloudinary && cloudinary.uploadPreset;

        if (!cloudName || !uploadPreset) {
          reject(new Error("Cloudinary 설정 정보(cloudName, uploadPreset)가 누락되었습니다."));
          return;
        }

        const validation = this.validateFile(file);
        if (!validation.valid) {
          reject(new Error(validation.message));
          return;
        }

        const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`;
        const formData = new FormData();
        formData.append("file", file);
        formData.append("upload_preset", uploadPreset);

        const xhr = new XMLHttpRequest();
        xhr.open("POST", endpoint, true);
        xhr.timeout = 60000;

        xhr.upload.onprogress = (event) => {
          if (typeof onProgress === "function") {
            if (event.lengthComputable && event.total > 0) {
              const percent = Math.min(100, Math.round((event.loaded / event.total) * 100));
              onProgress(percent);
            } else {
              onProgress(null);
            }
          }
        };

        xhr.onload = () => {
          let responseData = null;
          try {
            responseData = JSON.parse(xhr.responseText || "{}");
          } catch (_) {
            responseData = null;
          }

          if (xhr.status >= 200 && xhr.status < 300 && responseData && responseData.secure_url) {
            if (typeof onProgress === "function") {
              onProgress(100);
            }
            resolve({
              imageUrl: responseData.secure_url,
              imagePublicId: responseData.public_id || null,
            });
            return;
          }

          const serverMessage =
            responseData && responseData.error && responseData.error.message
              ? responseData.error.message
              : "";

          reject(new Error(toFriendlyUploadError(serverMessage, xhr.status)));
        };

        xhr.onerror = () => {
          reject(new Error("네트워크 오류로 이미지를 업로드하지 못했습니다. 인터넷 연결을 확인해 주세요."));
        };

        xhr.ontimeout = () => {
          reject(new Error("이미지 업로드 시간이 초과되었습니다. 잠시 후 다시 시도해 주세요."));
        };

        xhr.onabort = () => {
          reject(new Error("이미지 업로드가 취소되었습니다."));
        };

        xhr.send(formData);
      });
    },

    async prepareImage({
      file = null,
      existingImageUrl = "",
      existingImagePublicId = null,
      removeImage = false,
      onProgress = null,
    } = {}) {
      if (file) {
        return await this.uploadToCloudinary(file, onProgress);
      }

      if (removeImage) {
        return {
          imageUrl: "",
          imagePublicId: null,
        };
      }

      return {
        imageUrl: this.hasImage(existingImageUrl) ? existingImageUrl.trim() : "",
        imagePublicId: existingImagePublicId ?? null,
      };
    },
  };

  GalleryApp.imageService = imageService;
})(window);
