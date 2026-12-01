(function (global) {
  "use strict";

  const { config, utils, authService, imageService, storageService } = global.GalleryApp;

  const state = {
    posts: [],
    activePostId: null,
    selectedFile: null,
    previewObjectUrl: null,
    existingImageUrl: "",
    existingImagePublicId: null,
    removeImage: false,
    isSubmitting: false,
    toastTimer: null,
    isLoading: true,
    unsubscribePosts: null,
  };

  // DOM 요소 참조
  const dom = {
    loadingState: document.getElementById("loadingState"),
    galleryGrid: document.getElementById("galleryGrid"),
    emptyState: document.getElementById("emptyState"),
    postCountBadge: document.getElementById("postCountBadge"),

    openCreateBtn: document.getElementById("openCreateBtn"),
    emptyCreateBtn: document.getElementById("emptyCreateBtn"),
    restoreSampleBtn: document.getElementById("restoreSampleBtn"),

    // 상세 보기 모달
    detailModal: document.getElementById("detailModal"),
    detailDialog: document.getElementById("detailDialog"),
    detailMedia: document.getElementById("detailMedia"),
    detailImage: document.getElementById("detailImage"),
    detailDate: document.getElementById("detailDate"),
    detailUpdatedBadge: document.getElementById("detailUpdatedBadge"),
    detailTitle: document.getElementById("detailTitle"),
    detailContent: document.getElementById("detailContent"),
    editPostBtn: document.getElementById("editPostBtn"),
    deletePostBtn: document.getElementById("deletePostBtn"),

    // 작성/수정 모달
    formModal: document.getElementById("formModal"),
    formModalTitle: document.getElementById("formModalTitle"),
    postForm: document.getElementById("postForm"),
    postIdInput: document.getElementById("postIdInput"),
    imageFileInput: document.getElementById("imageFileInput"),
    imageDropzone: document.getElementById("imageDropzone"),
    imagePreviewBox: document.getElementById("imagePreviewBox"),
    selectedImagePreview: document.getElementById("selectedImagePreview"),
    selectedImageLabel: document.getElementById("selectedImageLabel"),
    changeImageBtn: document.getElementById("changeImageBtn"),
    removeImageBtn: document.getElementById("removeImageBtn"),
    uploadProgressBox: document.getElementById("uploadProgressBox"),
    uploadProgressText: document.getElementById("uploadProgressText"),
    uploadProgressPercent: document.getElementById("uploadProgressPercent"),
    uploadProgressBar: document.getElementById("uploadProgressBar"),
    uploadProgressFill: document.getElementById("uploadProgressFill"),
    titleInput: document.getElementById("titleInput"),
    contentInput: document.getElementById("contentInput"),
    imageError: document.getElementById("imageError"),
    titleError: document.getElementById("titleError"),
    contentError: document.getElementById("contentError"),
    cancelFormBtn: document.getElementById("cancelFormBtn"),
    submitPostBtn: document.getElementById("submitPostBtn"),

    // 삭제 확인 모달
    confirmModal: document.getElementById("confirmModal"),
    confirmDeleteBtn: document.getElementById("confirmDeleteBtn"),

    // 토스트
    toast: document.getElementById("toast"),
  };

  /* ==========================================================================
     초기화
     ========================================================================== */

  async function init() {
    bindEvents();
    subscribeToPosts();
  }

  function setLoading(isLoading) {
    state.isLoading = isLoading;
    if (dom.loadingState) {
      dom.loadingState.hidden = !isLoading;
    }
    if (isLoading) {
      dom.galleryGrid.hidden = true;
      dom.emptyState.hidden = true;
    }
  }

  function subscribeToPosts() {
    setLoading(true);
    if (typeof state.unsubscribePosts === "function") {
      state.unsubscribePosts();
    }

    state.unsubscribePosts = storageService.subscribePosts(
      (posts) => {
        state.posts = posts;
        setLoading(false);
        renderGallery();
        syncOpenDetailModal();
      },
      (error) => {
        setLoading(false);
        renderGallery();
        showToast(error.message || "게시글을 불러오는 중 오류가 발생했습니다.");
      }
    );
  }

  function syncOpenDetailModal() {
    if (dom.detailModal.hidden || !state.activePostId) return;
    const latest = state.posts.find((post) => post.id === state.activePostId);
    if (!latest) {
      state.activePostId = null;
      closeModal(dom.confirmModal);
      closeModal(dom.detailModal);
      return;
    }
    populateDetailModal(latest);
  }

  /* ==========================================================================
     갤러리 목록 렌더링
     ========================================================================== */

  function renderCardThumbnail(post, safeTitle) {
    if (imageService.hasImage(post.imageUrl)) {
      const safeImageUrl = utils.escapeHtml(imageService.resolveImageUrl(post.imageUrl));
      return `
        <img
          class="card-thumb"
          src="${safeImageUrl}"
          alt="${safeTitle}"
          loading="lazy"
          onerror="this.onerror=null;this.src='${config.FALLBACK_IMAGE}';"
        />
      `;
    }

    return `
      <div class="card-thumb-placeholder" aria-label="첨부된 이미지 없음">
        <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <rect x="3" y="3" width="18" height="18" rx="3"></rect>
          <circle cx="8.5" cy="8.5" r="1.5"></circle>
          <polyline points="21 15 16 10 5 21"></polyline>
        </svg>
        <span>이미지 없음</span>
      </div>
    `;
  }

  function renderGallery() {
    const count = state.posts.length;
    dom.postCountBadge.textContent = String(count);

    if (count === 0) {
      dom.galleryGrid.innerHTML = "";
      dom.galleryGrid.hidden = true;
      dom.emptyState.hidden = false;
      return;
    }

    dom.galleryGrid.hidden = false;
    dom.emptyState.hidden = true;

    dom.galleryGrid.innerHTML = state.posts
      .map((post) => {
        const safeTitle = utils.escapeHtml(post.title);
        const safeContent = utils.escapeHtml(post.content);
        const safeDate = utils.escapeHtml(utils.formatDate(post.createdAt));

        return `
          <article class="gallery-card" data-post-id="${utils.escapeHtml(post.id)}" tabindex="0" role="button" aria-label="${safeTitle} 상세 보기">
            <div class="card-thumb-wrap">
              ${renderCardThumbnail(post, safeTitle)}
            </div>
            <div class="card-body">
              <h3 class="card-title">${safeTitle}</h3>
              <p class="card-excerpt">${safeContent}</p>
              <div class="card-footer">
                <time datetime="${utils.escapeHtml(post.createdAt)}">${safeDate}</time>
                <span class="card-read-more">자세히 보기</span>
              </div>
            </div>
          </article>
        `;
      })
      .join("");
  }

  /* ==========================================================================
     이미지 선택 · 미리보기 · 업로드 진행 상태
     ========================================================================== */

  function revokePreviewUrl() {
    if (state.previewObjectUrl) {
      URL.revokeObjectURL(state.previewObjectUrl);
      state.previewObjectUrl = null;
    }
  }

  function showImageError(message) {
    dom.imageError.textContent = message;
    dom.imageError.hidden = !message;
  }

  function setUploadProgress(visible, percent = 0, text = "이미지 업로드 중...") {
    dom.uploadProgressBox.hidden = !visible;
    if (!visible) {
      dom.uploadProgressFill.style.width = "0%";
      dom.uploadProgressPercent.textContent = "0%";
      dom.uploadProgressBar.setAttribute("aria-valuenow", "0");
      return;
    }

    dom.uploadProgressText.textContent = text;
    if (typeof percent === "number") {
      const clamped = Math.max(0, Math.min(100, Math.round(percent)));
      dom.uploadProgressPercent.textContent = `${clamped}%`;
      dom.uploadProgressFill.style.width = `${clamped}%`;
      dom.uploadProgressBar.setAttribute("aria-valuenow", String(clamped));
    } else {
      dom.uploadProgressPercent.textContent = "";
      dom.uploadProgressFill.style.width = "100%";
      dom.uploadProgressBar.setAttribute("aria-valuenow", "100");
    }
  }

  function renderImageUploadUI() {
    if (state.selectedFile && state.previewObjectUrl) {
      dom.imageDropzone.hidden = true;
      dom.imagePreviewBox.hidden = false;
      dom.selectedImagePreview.src = state.previewObjectUrl;
      dom.selectedImagePreview.onerror = null;
      const sizeText = imageService.formatFileSize(state.selectedFile.size);
      dom.selectedImageLabel.textContent = sizeText
        ? `${state.selectedFile.name} (${sizeText})`
        : state.selectedFile.name;
      return;
    }

    if (!state.removeImage && imageService.hasImage(state.existingImageUrl)) {
      dom.imageDropzone.hidden = true;
      dom.imagePreviewBox.hidden = false;
      dom.selectedImagePreview.src = imageService.resolveImageUrl(state.existingImageUrl);
      dom.selectedImagePreview.onerror = function () {
        this.onerror = null;
        this.src = config.FALLBACK_IMAGE;
      };
      dom.selectedImageLabel.textContent = "현재 등록된 이미지";
      return;
    }

    dom.imageDropzone.hidden = false;
    dom.imagePreviewBox.hidden = true;
    dom.selectedImagePreview.removeAttribute("src");
    dom.selectedImageLabel.textContent = "";
  }

  function resetImageState() {
    revokePreviewUrl();
    state.selectedFile = null;
    state.existingImageUrl = "";
    state.existingImagePublicId = null;
    state.removeImage = false;
    dom.imageFileInput.value = "";
    dom.imageDropzone.classList.remove("is-dragover");
    setUploadProgress(false);
    showImageError("");
    renderImageUploadUI();
  }

  function handleFileSelected(file) {
    if (!file || state.isSubmitting) return;

    showImageError("");
    const validation = imageService.validateFile(file);
    if (!validation.valid) {
      dom.imageFileInput.value = "";
      showImageError(validation.message);
      return;
    }

    revokePreviewUrl();
    state.selectedFile = file;
    state.removeImage = false;
    state.previewObjectUrl = URL.createObjectURL(file);
    renderImageUploadUI();
  }

  function handleRemoveImage() {
    if (state.isSubmitting) return;

    revokePreviewUrl();
    state.selectedFile = null;
    dom.imageFileInput.value = "";
    if (imageService.hasImage(state.existingImageUrl)) {
      state.removeImage = true;
    }
    showImageError("");
    renderImageUploadUI();
  }

  function setFormSubmitting(isSubmitting, buttonLabel) {
    state.isSubmitting = isSubmitting;
    dom.submitPostBtn.disabled = isSubmitting;
    dom.cancelFormBtn.disabled = isSubmitting;
    dom.changeImageBtn.disabled = isSubmitting;
    dom.removeImageBtn.disabled = isSubmitting;
    dom.titleInput.disabled = isSubmitting;
    dom.contentInput.disabled = isSubmitting;
    dom.imageFileInput.disabled = isSubmitting;

    if (buttonLabel) {
      dom.submitPostBtn.textContent = buttonLabel;
    }
  }

  /* ==========================================================================
     모달 제어
     ========================================================================== */

  function openModal(modalEl) {
    modalEl.hidden = false;
    document.body.classList.add("modal-open");
  }

  function closeModal(modalEl) {
    if (modalEl === dom.formModal && state.isSubmitting) {
      return;
    }

    modalEl.hidden = true;

    if (modalEl === dom.formModal) {
      revokePreviewUrl();
      setUploadProgress(false);
      dom.imageDropzone.classList.remove("is-dragover");
    }

    const anyOpen = [dom.detailModal, dom.formModal, dom.confirmModal].some((el) => !el.hidden);
    if (!anyOpen) {
      document.body.classList.remove("modal-open");
    }
  }

  function closeTopModal() {
    if (!dom.confirmModal.hidden) {
      closeModal(dom.confirmModal);
    } else if (!dom.formModal.hidden) {
      closeModal(dom.formModal);
    } else if (!dom.detailModal.hidden) {
      closeModal(dom.detailModal);
    }
  }

  /* ==========================================================================
     게시글 상세 보기
     ========================================================================== */

  function populateDetailModal(post) {
    state.activePostId = post.id;

    if (imageService.hasImage(post.imageUrl)) {
      dom.detailDialog.classList.remove("no-media");
      dom.detailMedia.hidden = false;
      dom.detailImage.src = imageService.resolveImageUrl(post.imageUrl);
      dom.detailImage.alt = post.title;
      dom.detailImage.onerror = function () {
        this.onerror = null;
        this.src = config.FALLBACK_IMAGE;
      };
    } else {
      dom.detailDialog.classList.add("no-media");
      dom.detailMedia.hidden = true;
      dom.detailImage.removeAttribute("src");
      dom.detailImage.alt = "";
    }

    dom.detailTitle.textContent = post.title;
    dom.detailContent.textContent = post.content;
    dom.detailDate.textContent = utils.formatDateTime(post.createdAt);
    dom.detailDate.setAttribute("datetime", post.createdAt || "");
    dom.detailUpdatedBadge.hidden = !post.updatedAt;

    // 추후 Firebase Authentication 연동 시 권한에 따라 버튼 노출 제어
    dom.editPostBtn.hidden = !authService.canEditPost(post);
    dom.deletePostBtn.hidden = !authService.canDeletePost(post);
  }

  async function openDetailModal(postId) {
    try {
      const post = await storageService.getPostById(postId);
      if (!post) {
        showToast("게시글을 찾을 수 없습니다.");
        return;
      }

      populateDetailModal(post);
      openModal(dom.detailModal);
    } catch (error) {
      console.error("게시글 상세 조회 실패:", error);
      showToast(error.message || "게시글을 불러오는 중 오류가 발생했습니다.");
    }
  }

  /* ==========================================================================
     게시글 작성 / 수정 폼
     ========================================================================== */

  function clearFormErrors() {
    showImageError("");
    dom.titleError.hidden = true;
    dom.contentError.hidden = true;
  }

  function openCreateModal() {
    if (!authService.canCreatePost()) {
      showToast("게시글 작성 권한이 없습니다.");
      return;
    }

    dom.postForm.reset();
    clearFormErrors();
    resetImageState();
    dom.postIdInput.value = "";
    dom.formModalTitle.textContent = "새 게시글 작성";
    dom.submitPostBtn.textContent = "등록하기";

    openModal(dom.formModal);
    dom.titleInput.focus();
  }

  async function openEditModal(postId) {
    try {
      const post = await storageService.getPostById(postId);
      if (!post) {
        showToast("수정할 게시글을 찾을 수 없습니다.");
        return;
      }

      closeModal(dom.detailModal);
      dom.postForm.reset();
      clearFormErrors();
      resetImageState();

      dom.postIdInput.value = post.id;
      dom.titleInput.value = post.title;
      dom.contentInput.value = post.content;
      dom.formModalTitle.textContent = "게시글 수정";
      dom.submitPostBtn.textContent = "수정 완료";

      state.existingImageUrl = post.imageUrl || "";
      state.existingImagePublicId = post.imagePublicId ?? null;
      renderImageUploadUI();

      openModal(dom.formModal);
      dom.titleInput.focus();
    } catch (error) {
      console.error("수정할 게시글 조회 실패:", error);
      showToast(error.message || "게시글을 불러오는 중 오류가 발생했습니다.");
    }
  }

  async function handleFormSubmit(event) {
    event.preventDefault();
    if (state.isSubmitting) return;

    clearFormErrors();

    const postId = dom.postIdInput.value.trim();
    const title = dom.titleInput.value.trim();
    const content = dom.contentInput.value.trim();

    let isValid = true;
    if (!title) {
      dom.titleError.hidden = false;
      isValid = false;
    }
    if (!content) {
      dom.contentError.hidden = false;
      isValid = false;
    }

    if (!isValid) return;

    const defaultBtnLabel = postId ? "수정 완료" : "등록하기";
    const hasNewFile = Boolean(state.selectedFile);

    try {
      if (hasNewFile) {
        setFormSubmitting(true, "이미지 업로드 중...");
        setUploadProgress(true, 0, "Cloudinary에 이미지를 업로드하는 중...");
      } else {
        setFormSubmitting(true, "저장 중...");
      }

      const preparedImage = await imageService.prepareImage({
        file: state.selectedFile,
        existingImageUrl: state.existingImageUrl,
        existingImagePublicId: state.existingImagePublicId,
        removeImage: state.removeImage,
        onProgress: (percent) => {
          const statusText =
            percent === 100
              ? "업로드 완료, 게시글을 저장하는 중..."
              : "Cloudinary에 이미지를 업로드하는 중...";
          setUploadProgress(true, percent, statusText);
        },
      });

      dom.submitPostBtn.textContent = "저장 중...";
      const currentUser = authService.getCurrentUser();

      if (postId) {
        const updated = await storageService.updatePost(postId, {
          title,
          content,
          imageUrl: preparedImage.imageUrl,
          imagePublicId: preparedImage.imagePublicId,
        });
        setFormSubmitting(false, defaultBtnLabel);
        setUploadProgress(false);
        closeModal(dom.formModal);
        if (updated) {
          showToast("게시글이 수정되었습니다.");
          populateDetailModal(updated);
          openModal(dom.detailModal);
        } else {
          showToast("수정할 게시글을 찾을 수 없습니다.");
        }
      } else {
        await storageService.createPost({
          title,
          content,
          imageUrl: preparedImage.imageUrl,
          imagePublicId: preparedImage.imagePublicId,
          authorId: currentUser ? currentUser.uid : null,
        });
        setFormSubmitting(false, defaultBtnLabel);
        setUploadProgress(false);
        closeModal(dom.formModal);
        showToast("새 게시글이 등록되었습니다.");
      }
    } catch (error) {
      console.error("게시글 저장 실패:", error);
      const errorMessage = error.message || "게시글 저장 중 오류가 발생했습니다.";
      if (hasNewFile) {
        showImageError(errorMessage);
      }
      showToast(errorMessage);
    } finally {
      setFormSubmitting(false, defaultBtnLabel);
      setUploadProgress(false);
    }
  }

  /* ==========================================================================
     게시글 삭제
     ========================================================================== */

  function openDeleteConfirm() {
    if (!state.activePostId) return;
    openModal(dom.confirmModal);
  }

  async function handleConfirmDelete() {
    if (!state.activePostId) return;

    try {
      dom.confirmDeleteBtn.disabled = true;
      const deleted = await storageService.deletePost(state.activePostId);
      if (deleted) {
        state.activePostId = null;
        closeModal(dom.confirmModal);
        closeModal(dom.detailModal);
        showToast("게시글이 삭제되었습니다.");
      } else {
        showToast("이미 삭제된 게시글입니다.");
        closeModal(dom.confirmModal);
        closeModal(dom.detailModal);
      }
    } catch (error) {
      console.error("게시글 삭제 실패:", error);
      showToast(error.message || "게시글 삭제 중 오류가 발생했습니다.");
    } finally {
      dom.confirmDeleteBtn.disabled = false;
    }
  }

  /* ==========================================================================
     토스트 알림
     ========================================================================== */

  function showToast(message) {
    if (state.toastTimer) {
      clearTimeout(state.toastTimer);
    }
    dom.toast.textContent = message;
    dom.toast.hidden = false;
    state.toastTimer = setTimeout(() => {
      dom.toast.hidden = true;
    }, 3000);
  }

  /* ==========================================================================
     이벤트 바인딩
     ========================================================================== */

  function triggerFilePicker() {
    if (state.isSubmitting) return;
    dom.imageFileInput.click();
  }

  function bindEvents() {
    // 새 글 작성 버튼
    dom.openCreateBtn.addEventListener("click", openCreateModal);
    dom.emptyCreateBtn.addEventListener("click", openCreateModal);

    // 샘플 데이터 복원 버튼
    dom.restoreSampleBtn.addEventListener("click", async () => {
      try {
        dom.restoreSampleBtn.disabled = true;
        await storageService.resetToSamplePosts();
        showToast("샘플 게시글이 복원되었습니다.");
      } catch (error) {
        console.error("샘플 데이터 복원 실패:", error);
        showToast(error.message || "샘플 게시글을 불러오지 못했습니다.");
      } finally {
        dom.restoreSampleBtn.disabled = false;
      }
    });

    // 갤러리 카드 클릭 / 키보드 접근
    dom.galleryGrid.addEventListener("click", (event) => {
      const card = event.target.closest(".gallery-card");
      if (!card) return;
      openDetailModal(card.dataset.postId);
    });

    dom.galleryGrid.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      const card = event.target.closest(".gallery-card");
      if (!card) return;
      event.preventDefault();
      openDetailModal(card.dataset.postId);
    });

    // 이미지 파일 선택 / 드래그앤드롭 / 변경 / 제거
    dom.imageDropzone.addEventListener("click", triggerFilePicker);
    dom.imageDropzone.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        triggerFilePicker();
      }
    });

    dom.imageDropzone.addEventListener("dragover", (event) => {
      event.preventDefault();
      if (!state.isSubmitting) {
        dom.imageDropzone.classList.add("is-dragover");
      }
    });

    dom.imageDropzone.addEventListener("dragleave", () => {
      dom.imageDropzone.classList.remove("is-dragover");
    });

    dom.imageDropzone.addEventListener("drop", (event) => {
      event.preventDefault();
      dom.imageDropzone.classList.remove("is-dragover");
      if (state.isSubmitting) return;
      const file = event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files[0];
      if (file) {
        handleFileSelected(file);
      }
    });

    dom.imageFileInput.addEventListener("change", (event) => {
      const file = event.target.files && event.target.files[0];
      if (file) {
        handleFileSelected(file);
      }
    });

    dom.changeImageBtn.addEventListener("click", triggerFilePicker);
    dom.removeImageBtn.addEventListener("click", handleRemoveImage);

    // 작성/수정 폼 제출
    dom.postForm.addEventListener("submit", handleFormSubmit);

    // 입력 시 에러 메시지 자동 해제
    dom.titleInput.addEventListener("input", () => {
      if (dom.titleInput.value.trim()) dom.titleError.hidden = true;
    });
    dom.contentInput.addEventListener("input", () => {
      if (dom.contentInput.value.trim()) dom.contentError.hidden = true;
    });

    // 상세 모달 내 수정/삭제 버튼
    dom.editPostBtn.addEventListener("click", () => {
      if (state.activePostId) openEditModal(state.activePostId);
    });
    dom.deletePostBtn.addEventListener("click", openDeleteConfirm);
    dom.confirmDeleteBtn.addEventListener("click", handleConfirmDelete);

    // 모달 닫기 버튼 및 배경 클릭
    document.addEventListener("click", (event) => {
      const closeBtn = event.target.closest("[data-close-modal]");
      if (closeBtn) {
        const targetId = closeBtn.dataset.closeModal;
        const targetModal = document.getElementById(targetId);
        if (targetModal) closeModal(targetModal);
        return;
      }

      if (event.target.classList.contains("modal-backdrop")) {
        closeModal(event.target);
      }
    });

    // ESC 키로 최상단 모달 닫기
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        closeTopModal();
      }
    });

    // 페이지 종료 시 Firestore 실시간 구독 해제 및 미리보기 URL 정리
    global.addEventListener("beforeunload", () => {
      revokePreviewUrl();
      if (typeof state.unsubscribePosts === "function") {
        state.unsubscribePosts();
      }
    });
  }

  document.addEventListener("DOMContentLoaded", init);
})(window);
