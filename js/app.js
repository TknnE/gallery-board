(function (global) {
  "use strict";

  const { config, utils, authService, imageService, storageService } = global.GalleryApp;

  const state = {
    posts: [],
    activePostId: null,
    selectedImageUrl: "",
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
    selectedImagePreview: document.getElementById("selectedImagePreview"),
    selectedImageLabel: document.getElementById("selectedImageLabel"),
    sampleImageGrid: document.getElementById("sampleImageGrid"),
    titleInput: document.getElementById("titleInput"),
    contentInput: document.getElementById("contentInput"),
    imageError: document.getElementById("imageError"),
    titleError: document.getElementById("titleError"),
    contentError: document.getElementById("contentError"),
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
    renderSampleImagePicker();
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

  async function loadAndRenderPosts() {
    try {
      state.posts = await storageService.getPosts();
      renderGallery();
    } catch (error) {
      console.error("게시글 목록 갱신 실패:", error);
      showToast(error.message || "게시글을 불러오는 중 오류가 발생했습니다.");
    }
  }

  /* ==========================================================================
     갤러리 목록 렌더링
     ========================================================================== */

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
        const safeImageUrl = utils.escapeHtml(imageService.resolveImageUrl(post.imageUrl));

        return `
          <article class="gallery-card" data-post-id="${utils.escapeHtml(post.id)}" tabindex="0" role="button" aria-label="${safeTitle} 상세 보기">
            <div class="card-thumb-wrap">
              <img
                class="card-thumb"
                src="${safeImageUrl}"
                alt="${safeTitle}"
                loading="lazy"
                onerror="this.onerror=null;this.src='${config.FALLBACK_IMAGE}';"
              />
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
     샘플 이미지 선택기
     ========================================================================== */

  function renderSampleImagePicker() {
    const samples = imageService.getSampleImages();
    dom.sampleImageGrid.innerHTML = samples
      .map((sample) => {
        const safeUrl = utils.escapeHtml(sample.url);
        const safeLabel = utils.escapeHtml(sample.label);
        return `
          <button
            type="button"
            class="sample-option"
            data-image-url="${safeUrl}"
            data-image-label="${safeLabel}"
            role="radio"
            aria-checked="false"
            aria-label="${safeLabel}"
            title="${safeLabel}"
          >
            <img
              src="${safeUrl}"
              alt="${safeLabel}"
              loading="lazy"
              onerror="this.onerror=null;this.src='${config.FALLBACK_IMAGE}';"
            />
          </button>
        `;
      })
      .join("");
  }

  function selectSampleImage(imageUrl) {
    const samples = imageService.getSampleImages();
    const matched = imageService.findSampleByUrl(imageUrl) || samples[0];

    state.selectedImageUrl = imageUrl || matched.url;
    dom.selectedImagePreview.src = imageService.resolveImageUrl(state.selectedImageUrl);
    dom.selectedImagePreview.onerror = function () {
      this.onerror = null;
      this.src = config.FALLBACK_IMAGE;
    };
    dom.selectedImageLabel.textContent = matched ? matched.label : "선택된 이미지";

    const buttons = dom.sampleImageGrid.querySelectorAll(".sample-option");
    buttons.forEach((btn) => {
      const isSelected = btn.dataset.imageUrl === state.selectedImageUrl;
      btn.classList.toggle("is-selected", isSelected);
      btn.setAttribute("aria-checked", isSelected ? "true" : "false");
    });

    dom.imageError.hidden = true;
  }

  /* ==========================================================================
     모달 제어
     ========================================================================== */

  function openModal(modalEl) {
    modalEl.hidden = false;
    document.body.classList.add("modal-open");
  }

  function closeModal(modalEl) {
    modalEl.hidden = true;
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
    dom.detailImage.src = imageService.resolveImageUrl(post.imageUrl);
    dom.detailImage.alt = post.title;
    dom.detailImage.onerror = function () {
      this.onerror = null;
      this.src = config.FALLBACK_IMAGE;
    };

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
    dom.imageError.hidden = true;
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
    dom.postIdInput.value = "";
    dom.formModalTitle.textContent = "새 게시글 작성";
    dom.submitPostBtn.textContent = "등록하기";

    const defaultImage = imageService.getDefaultImage();
    selectSampleImage(defaultImage.url);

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
      clearFormErrors();

      dom.postIdInput.value = post.id;
      dom.titleInput.value = post.title;
      dom.contentInput.value = post.content;
      dom.formModalTitle.textContent = "게시글 수정";
      dom.submitPostBtn.textContent = "수정 완료";

      selectSampleImage(post.imageUrl);

      openModal(dom.formModal);
      dom.titleInput.focus();
    } catch (error) {
      console.error("수정할 게시글 조회 실패:", error);
      showToast(error.message || "게시글을 불러오는 중 오류가 발생했습니다.");
    }
  }

  async function handleFormSubmit(event) {
    event.preventDefault();
    clearFormErrors();

    const postId = dom.postIdInput.value.trim();
    const title = dom.titleInput.value.trim();
    const content = dom.contentInput.value.trim();
    const imageUrl = state.selectedImageUrl;

    let isValid = true;
    if (!imageUrl) {
      dom.imageError.hidden = false;
      isValid = false;
    }
    if (!title) {
      dom.titleError.hidden = false;
      isValid = false;
    }
    if (!content) {
      dom.contentError.hidden = false;
      isValid = false;
    }

    if (!isValid) return;

    try {
      dom.submitPostBtn.disabled = true;
      const preparedImage = await imageService.prepareImage({ imageUrl });
      const currentUser = authService.getCurrentUser();

      if (postId) {
        const updated = await storageService.updatePost(postId, {
          title,
          content,
          imageUrl: preparedImage.imageUrl,
          imagePublicId: preparedImage.imagePublicId,
        });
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
        closeModal(dom.formModal);
        showToast("새 게시글이 등록되었습니다.");
      }
    } catch (error) {
      console.error("게시글 저장 실패:", error);
      showToast(error.message || "게시글 저장 중 오류가 발생했습니다.");
    } finally {
      dom.submitPostBtn.disabled = false;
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
    }, 2600);
  }

  /* ==========================================================================
     이벤트 바인딩
     ========================================================================== */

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

    // 샘플 이미지 선택
    dom.sampleImageGrid.addEventListener("click", (event) => {
      const optionBtn = event.target.closest(".sample-option");
      if (!optionBtn) return;
      selectSampleImage(optionBtn.dataset.imageUrl);
    });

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

    // 페이지 종료 시 Firestore 실시간 구독 해제
    global.addEventListener("beforeunload", () => {
      if (typeof state.unsubscribePosts === "function") {
        state.unsubscribePosts();
      }
    });
  }

  document.addEventListener("DOMContentLoaded", init);
})(window);
