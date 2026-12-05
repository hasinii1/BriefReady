import { NextRequest, NextResponse } from 'next/server';
import { ReviewRequestInputSchema } from '@/lib/validation/schemas';
import { checkRateLimit } from '@/lib/security/rate-limit';
import { sanitizeErrorMessage } from '@/lib/security/sanitize';
import { runReviewPipeline } from '@/lib/analysis/pipeline';
import { getGeminiModelName, isGeminiConfigured } from '@/lib/ai/gemini';

function getClientIdentifier(req: NextRequest): string {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) {
    return forwarded.split(',')[0]?.trim() || 'unknown';
  }
  return req.headers.get('x-real-ip') || 'local-client';
}

export async function GET() {
  return NextResponse.json(
    {
      status: 'ok',
      geminiConfigured: isGeminiConfigured(),
      model: getGeminiModelName(),
      storagePolicy: 'No server-side persistence of client requests.',
    },
    { status: 200 }
  );
}

export async function POST(req: NextRequest) {
  try {
    const clientKey = getClientIdentifier(req);
    const limitResult = checkRateLimit(clientKey);
    if (!limitResult.allowed) {
      return NextResponse.json(
        {
          error: `Rate limit exceeded. Please wait ${limitResult.retryAfterSeconds}s before trying again.`,
        },
        {
          status: 429,
          headers: {
            'Retry-After': String(limitResult.retryAfterSeconds),
          },
        }
      );
    }

    const contentLength = Number(req.headers.get('content-length') || '0');
    if (contentLength > 64_000) {
      return NextResponse.json(
        { error: 'Request payload exceeds maximum allowed size.' },
        { status: 413 }
      );
    }

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json(
        { error: 'Invalid JSON request body.' },
        { status: 400 }
      );
    }

    const parsed = ReviewRequestInputSchema.safeParse(body);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0]?.message || 'Invalid request input.';
      return NextResponse.json({ error: firstIssue }, { status: 400 });
    }

    const result = await runReviewPipeline({
      requestText: parsed.data.requestText,
      consistencyRuns: parsed.data.consistencyRuns,
      preferFallback: parsed.data.preferFallback,
    });

    return NextResponse.json(result, {
      status: 200,
      headers: {
        'Cache-Control': 'no-store',
        'X-RateLimit-Remaining': String(limitResult.remaining),
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: sanitizeErrorMessage(err) },
      { status: 500 }
    );
  }
}
