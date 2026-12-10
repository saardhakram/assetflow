import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import {
  GeminiConfigError,
  generateSqlFromQuestion,
  summarizeQueryResult,
} from '@/lib/gemini';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    const supabase = createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: 'Please sign in to use AssetFlow AI.' },
        { status: 401 }
      );
    }

    const body = (await request.json().catch(() => null)) as {
      question?: unknown;
    } | null;
    const question =
      typeof body?.question === 'string' ? body.question.trim() : '';

    if (!question) {
      return NextResponse.json(
        { error: 'Please enter a question to ask AssetFlow AI.' },
        { status: 400 }
      );
    }

    if (question.length > 500) {
      return NextResponse.json(
        { error: 'Question is too long. Please keep it under 500 characters.' },
        { status: 400 }
      );
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single();
    const isAdmin = profile?.role === 'admin';

    const MAX_SQL_RETRIES = 2;
    let sql = '';
    let data: unknown = null;
    let lastErrorMessage = '';
    let previousAttempt: { sql: string; error: string } | undefined;

    for (let attempt = 0; attempt <= MAX_SQL_RETRIES; attempt += 1) {
      sql = await generateSqlFromQuestion(question, previousAttempt);

      const { data: rpcData, error: rpcError } = await supabase.rpc(
        'run_readonly_ai_query',
        { sql_query: sql }
      );

      if (!rpcError) {
        data = rpcData;
        lastErrorMessage = '';
        break;
      }

      lastErrorMessage = rpcError.message;
      console.error('[api/ask] Rejected or failed SQL:', {
        attempt: attempt + 1,
        question,
        sql,
        error: rpcError.message,
      });

      previousAttempt = { sql, error: rpcError.message };
    }

    if (lastErrorMessage) {
      return NextResponse.json(
        {
          error:
            'Could not run that query safely. Try rephrasing your question.',
          details: lastErrorMessage,
        },
        { status: 400 }
      );
    }

    const rows = Array.isArray(data)
      ? (data as Record<string, unknown>[])
      : [];

    const answer = await summarizeQueryResult(question, sql, rows, isAdmin);

    return NextResponse.json({ answer, rows, sql });
  } catch (err) {
    if (err instanceof GeminiConfigError) {
      return NextResponse.json(
        {
          error:
            'AI Assistant is not configured yet. Please set GEMINI_API_KEY in .env.local on the server.',
        },
        { status: 503 }
      );
    }

    const message =
      err instanceof Error ? err.message : 'Unexpected error calling AI Assistant.';
    return NextResponse.json(
      { error: `AI Assistant could not complete your request: ${message}` },
      { status: 500 }
    );
  }
}
