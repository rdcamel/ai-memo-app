import { GoogleGenAI } from '@google/genai'
import { NextRequest, NextResponse } from 'next/server'

const MODEL = 'gemini-2.5-flash-lite'

export async function POST(request: NextRequest) {
  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) {
    return NextResponse.json(
      { error: 'GEMINI_API_KEY 환경 변수가 설정되지 않았습니다.' },
      { status: 500 },
    )
  }

  let title: unknown
  let content: unknown
  try {
    const body = await request.json()
    title = body.title
    content = body.content
  } catch {
    return NextResponse.json({ error: '잘못된 요청 형식입니다.' }, { status: 400 })
  }

  if (typeof title !== 'string' || typeof content !== 'string') {
    return NextResponse.json(
      { error: 'title과 content는 문자열이어야 합니다.' },
      { status: 400 },
    )
  }

  if (!title.trim() && !content.trim()) {
    return NextResponse.json({ error: '제목 또는 내용을 입력해주세요.' }, { status: 400 })
  }

  const ai = new GoogleGenAI({ apiKey })

  const prompt = `다음 메모에 어울리는 태그를 한국어로 3~5개 생성해 주세요.
태그는 짧고 간결한 단어 또는 짧은 구문으로, 각 태그는 쉼표(,)로만 구분하여 한 줄로 출력하세요.
앞뒤에 #, 따옴표, 번호 등 추가 기호 없이 단어만 출력하세요.

예시 출력: 개발, Next.js, 학습, 프론트엔드

제목: ${title}

내용:
${content}

태그:`

  try {
    const response = await ai.models.generateContent({
      model: MODEL,
      contents: prompt,
    })

    const raw = response.text ?? ''
    const tags = raw
      .split(',')
      .map(t => t.trim().replace(/^#/, ''))
      .filter(t => t.length > 0)

    return NextResponse.json({ tags })
  } catch (err) {
    const message = err instanceof Error ? err.message : '알 수 없는 오류가 발생했습니다.'
    return NextResponse.json({ error: `Gemini API 오류: ${message}` }, { status: 502 })
  }
}
