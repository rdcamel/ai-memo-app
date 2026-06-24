---
name: markdown memo editor
overview: 메모 작성/편집 화면에 React MDEditor 기반의 실시간 마크다운 편집/프리뷰를 추가하고, 상세보기 모달에서는 저장된 마크다운을 렌더링된 문서로 보여줍니다.
todos:
  - id: install-mdeditor
    content: "@uiw/react-md-editor 의존성 설치 및 CSS import 위치 반영"
    status: completed
  - id: replace-content-editor
    content: MemoForm의 textarea를 live preview MDEditor로 교체
    status: completed
  - id: render-markdown-detail
    content: MemoDetailModal 본문을 Markdown preview 렌더링으로 교체
    status: completed
  - id: verify-markdown
    content: 린트 및 기본 동작 검증
    status: completed
isProject: false
---

# 마크다운 편집 및 뷰어 추가 계획

## 접근 방식
- Context7에서 확인한 `/uiwjs/react-md-editor` 문서 기준으로 `@uiw/react-md-editor`를 사용합니다.
- Next.js 클라이언트 환경 호환을 위해 MDEditor와 Markdown preview 컴포넌트는 `next/dynamic` + `ssr: false` 방식으로 로드합니다.
- 저장 데이터 구조는 유지합니다. `Memo.content`에는 기존처럼 문자열을 저장하되, 그 문자열을 마크다운으로 해석해 편집/표시합니다.

## 변경 파일
- [`package.json`](package.json): `@uiw/react-md-editor` 의존성을 추가합니다.
- [`src/app/layout.tsx`](src/app/layout.tsx): MDEditor CSS를 앱 레벨에서 import합니다.
- [`src/components/MemoForm.tsx`](src/components/MemoForm.tsx): 기존 `textarea`를 MDEditor로 교체하고 `preview="live"`를 설정해 작성 중 실시간 프리뷰를 보여줍니다.
- [`src/components/MemoDetailModal.tsx`](src/components/MemoDetailModal.tsx): 기존 `p` 텍스트 렌더링을 `MDEditor.Markdown` 기반 렌더링으로 교체해 상세보기에서 마크다운 문법이 적용되도록 합니다.

## 핵심 구현 메모
- `MDEditor`의 `onChange`는 `string | undefined`를 받을 수 있으므로 저장 상태에는 `value ?? ''`로 반영합니다.
- 모달과 편집기 루트에 `data-color-mode="light"`를 지정해 현재 밝은 UI와 맞춥니다.
- 기존 생성/수정/LocalStorage 흐름은 건드리지 않습니다.

## 검증
- `npm install @uiw/react-md-editor` 후 의존성 설치를 확인합니다.
- 작성 모달에서 `# 제목`, `**굵게**`, 리스트 입력 시 실시간 프리뷰가 보이는지 확인합니다.
- 저장 후 상세보기 모달에서 렌더링된 마크다운이 표시되는지 확인합니다.
- 가능하면 `npm run lint`로 타입/린트 오류를 확인합니다.