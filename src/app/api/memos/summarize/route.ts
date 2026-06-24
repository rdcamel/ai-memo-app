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

  if (!content.trim()) {
    return NextResponse.json({ error: '요약할 내용이 없습니다.' }, { status: 400 })
  }

  const ai = new GoogleGenAI({ apiKey })

  const prompt = `다음 메모의 핵심 내용을 한국어로 3개 이내의 bullet point 또는 짧은 문단으로 요약해 주세요.

제목: ${title}

내용:
${content}

요약:`

  try {
    const response = await ai.models.generateContent({
      model: MODEL,
      contents: prompt,
    })

    const summary = response.text ?? ''
    return NextResponse.json({ summary })
  } catch (err) {
    const message = err instanceof Error ? err.message : '알 수 없는 오류가 발생했습니다.'
    return NextResponse.json({ error: `Gemini API 오류: ${message}` }, { status: 502 })
  }
}
