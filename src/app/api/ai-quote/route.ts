import { NextRequest, NextResponse } from 'next/server'
import Anthropic from '@anthropic-ai/sdk'

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

export async function POST(req: NextRequest) {
  try {
    const { description, trade, state: auState, tone, margin } = await req.json()

    if (!description?.trim()) {
      return NextResponse.json({ error: 'Job description required' }, { status: 400 })
    }

    const prompt = `You are a senior ${trade} contractor based in ${auState}, Australia with 15+ years experience.

A client needs a quote for the following work:
"${description}"

Generate professional quote line items with:
- Description of each specific work item  
- Realistic quantity for the job described
- Unit type (m, m², hr, EA, LS, etc.)
- Unit rate in AUD using current Australian market rates for ${auState}

Also provide scope summary, inclusions, exclusions, and payment terms.
Target ${margin}% gross margin. Tone: ${tone}.

IMPORTANT: Respond ONLY with valid JSON, no markdown, no explanation, no backticks.

{
  "summary": "2-3 sentence scope summary",
  "items": [
    {"description": "Item description", "quantity": 1, "unit": "LS", "unit_rate": 0}
  ],
  "inclusions": ["Inclusion 1", "Inclusion 2", "Inclusion 3"],
  "exclusions": ["Exclusion 1", "Exclusion 2", "Exclusion 3"],
  "payment_terms": "Payment terms string",
  "notes": "Any important notes for this type of work"
}`

    const message = await anthropic.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 1500,
      messages: [{ role: 'user', content: prompt }],
    })

    const text = message.content
      .filter(b => b.type === 'text')
      .map(b => (b as { type: 'text'; text: string }).text)
      .join('')
      .replace(/```json|```/g, '')
      .trim()

    const parsed = JSON.parse(text)

    // Calculate totals
    const subtotal = parsed.items.reduce((s: number, i: { quantity: number; unit_rate: number }) => s + i.quantity * i.unit_rate, 0)
    const gst = subtotal * 0.10

    return NextResponse.json({ ...parsed, subtotal, gst, total: subtotal + gst })
  } catch (err) {
    console.error('AI quote error:', err)
    return NextResponse.json({ error: 'Failed to generate quote. Check API key and try again.' }, { status: 500 })
  }
}
