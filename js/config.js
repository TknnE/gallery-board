(function (global) {
  "use strict";

  const GalleryApp = (global.GalleryApp = global.GalleryApp || {});

  // 외부 이미지 로드 실패 시 사용할 기본 SVG 이미지
  const FALLBACK_IMAGE =
    "data:image/svg+xml;charset=UTF-8," +
    encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" viewBox="0 0 800 600">
        <rect width="800" height="600" fill="#e5e7eb"/>
        <text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle"
          font-family="sans-serif" font-size="24" fill="#6b7280">이미지를 불러올 수 없습니다</text>
      </svg>`
    );

  // 게시글 작성/수정 시 선택할 수 있는 샘플 이미지 목록
  // 추후 Cloudinary 연동 시 imageService.js에서 업로드 URL로 대체/확장 가능
  const SAMPLE_IMAGES = [
    {
      id: "sample-forest",
      label: "안개 낀 숲길",
      url: "https://picsum.photos/id/10/900/675",
    },
    {
      id: "sample-waterfall",
      label: "계곡과 폭포",
      url: "https://picsum.photos/id/15/900/675",
    },
    {
      id: "sample-mountain",
      label: "설산의 아침",
      url: "https://picsum.photos/id/29/900/675",
    },
    {
      id: "sample-cafe",
      label: "따뜻한 카페 테이블",
      url: "https://picsum.photos/id/42/900/675",
    },
    {
      id: "sample-workspace",
      label: "미니멀 작업 공간",
      url: "https://picsum.photos/id/48/900/675",
    },
    {
      id: "sample-canal",
      label: "유럽 운하 풍경",
      url: "https://picsum.photos/id/164/900/675",
    },
    {
      id: "sample-coast",
      label: "잔잔한 해안선",
      url: "https://picsum.photos/id/16/900/675",
    },
    {
      id: "sample-woods",
      label: "초록빛 숲속 산책",
      url: "https://picsum.photos/id/28/900/675",
    },
  ];

  // 샘플 데이터 복원 시 Firestore에 추가할 초기 샘플 게시글
  const INITIAL_POSTS = [
    {
      id: "seed-1",
      title: "안개 낀 숲길에서의 아침 산책",
      content:
        "이른 아침 공기가 차가웠지만 숲 사이로 스며드는 햇빛이 참 고요했습니다.\n잠시 스마트폰을 내려두고 천천히 걸으며 마음의 여유를 되찾은 하루였습니다.",
      imageUrl: SAMPLE_IMAGES[0].url,
      imagePublicId: null,
      authorId: null,
      createdAt: "2026-11-28T09:15:00.000Z",
      updatedAt: null,
    },
    {
      id: "seed-2",
      title: "주말 오후, 단골 카페에서 읽은 책",
      content:
        "창가 자리에 앉아 따뜻한 드립 커피와 함께 미뤄두었던 에세이를 끝까지 읽었습니다.\n잔잔한 음악과 커피 향이 어우러져 오래 기억에 남을 오후였어요.",
      imageUrl: SAMPLE_IMAGES[3].url,
      imagePublicId: null,
      authorId: null,
      createdAt: "2026-11-27T14:30:00.000Z",
      updatedAt: null,
    },
    {
      id: "seed-3",
      title: "새롭게 정리한 데스크 셋업 기록",
      content:
        "책상 위 불필요한 물건을 모두 비우고 꼭 필요한 도구만 남겨두었습니다.\n시야가 깔끔해지니 작업에 집중하는 시간도 훨씬 길어진 느낌입니다.",
      imageUrl: SAMPLE_IMAGES[4].url,
      imagePublicId: null,
      authorId: null,
      createdAt: "2026-11-25T11:20:00.000Z",
      updatedAt: null,
    },
    {
      id: "seed-4",
      title: "물빛이 반짝이던 운하 마을 여행기",
      content:
        "골목마다 이어지는 작은 다리와 붉은 지붕들이 그림처럼 펼쳐져 있었습니다.\n해 질 무렵 수면 위로 번지던 노을빛이 가장 인상 깊었습니다.",
      imageUrl: SAMPLE_IMAGES[5].url,
      imagePublicId: null,
      authorId: null,
      createdAt: "2026-11-22T18:05:00.000Z",
      updatedAt: null,
    },
    {
      id: "seed-5",
      title: "정상에서 마주한 설산의 능선",
      content:
        "오르는 길은 숨이 찼지만 정상에 닿는 순간 펼쳐진 능선 덕분에 모든 피로가 사라졌습니다.\n맑은 겨울 하늘과 하얀 봉우리의 대비가 선명했습니다.",
      imageUrl: SAMPLE_IMAGES[2].url,
      imagePublicId: null,
      authorId: null,
      createdAt: "2026-11-19T07:45:00.000Z",
      updatedAt: null,
    },
    {
      id: "seed-6",
      title: "파도 소리가 잔잔했던 해안 산책로",
      content:
        "바람이 부드럽게 불던 날, 해안선을 따라 천천히 걸었습니다.\n계절이 바뀌는 냄새와 바닷바람이 기분 좋게 스쳐 지나갔습니다.",
      imageUrl: SAMPLE_IMAGES[6].url,
      imagePublicId: null,
      authorId: null,
      createdAt: "2026-11-16T16:10:00.000Z",
      updatedAt: null,
    },
  ];

  GalleryApp.config = {
    FIRESTORE_COLLECTION: "posts",
    FALLBACK_IMAGE,
    SAMPLE_IMAGES,
    INITIAL_POSTS,
    firebase: {
      apiKey: "AIzaSyBDXgpQcKsEFAj7a9S9o4V05C0XTGzYb0U",
      authDomain: "gallery-board-2bf8b.firebaseapp.com",
      projectId: "gallery-board-2bf8b",
      storageBucket: "gallery-board-2bf8b.firebasestorage.app",
      messagingSenderId: "947830359335",
      appId: "1:947830359335:web:2912169ebc9e4d57fed502",
    },
    cloudinary: {
      cloudName: "esgoq2gu",
      uploadPreset: "gallery-board",
      maxFileSizeMB: 10,
    },
  };
})(window);
