import { NextResponse } from "next/server";

const SLACK_BOT_TOKEN = process.env.SLACK_BOT_TOKEN;
const SLACK_CHANNEL_ID = process.env.SLACK_CHANNEL_ID;

// GET — fetch team channel messages
export async function GET() {
  if (!SLACK_BOT_TOKEN || !SLACK_CHANNEL_ID) {
    return NextResponse.json(
      { error: "Missing bot token or channel ID" },
      { status: 500 }
    );
  }

  try {
    const slackRes = await fetch(
      `https://slack.com/api/conversations.history?channel=${SLACK_CHANNEL_ID}&limit=50`,
      {
        headers: {
          Authorization: `Bearer ${SLACK_BOT_TOKEN}`,
          "Content-Type": "application/json",
        },
        next: { revalidate: 0 }, // always fresh
      }
    );

    const data = await slackRes.json();

    if (!data.ok) {
      return NextResponse.json({ error: data.error }, { status: 500 });
    }

    // Resolve usernames — cache within this request
    const userCache: Record<string, string> = {};

    const messages = await Promise.all(
      (data.messages || []).map(async (msg: any) => {
        if (!msg.user) {
          return { ...msg, username: msg.bot_id ? "Admin Bot" : "System" };
        }
        if (userCache[msg.user]) {
          return { ...msg, username: userCache[msg.user] };
        }
        try {
          const userRes = await fetch(
            `https://slack.com/api/users.info?user=${msg.user}`,
            { headers: { Authorization: `Bearer ${SLACK_BOT_TOKEN}` } }
          );
          const userData = await userRes.json();
          const username =
            userData.user?.real_name || userData.user?.name || "Unknown";
          userCache[msg.user] = username;
          return { ...msg, username };
        } catch {
          return { ...msg, username: "Unknown" };
        }
      })
    );

    // Return oldest first
    const sorted = messages.sort(
      (a: any, b: any) => parseFloat(a.ts) - parseFloat(b.ts)
    );

    return NextResponse.json(sorted);
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Internal server error" },
      { status: 500 }
    );
  }
}

// POST — admin posts to team channel
export async function POST(req: Request) {
  if (!SLACK_BOT_TOKEN || !SLACK_CHANNEL_ID) {
    return NextResponse.json(
      { ok: false, error: "Missing bot token or channel ID" },
      { status: 500 }
    );
  }

  try {
    const { text } = await req.json();

    if (typeof text !== "string" || !text.trim()) {
      return NextResponse.json(
        { ok: false, error: "Text must be a non-empty string" },
        { status: 400 }
      );
    }

    const slackRes = await fetch("https://slack.com/api/chat.postMessage", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${SLACK_BOT_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        channel: SLACK_CHANNEL_ID,
        text: text.trim(),
      }),
    });

    const data = await slackRes.json();

    if (!data.ok) {
      return NextResponse.json(
        { ok: false, error: data.error },
        { status: 400 }
      );
    }

    return NextResponse.json({ ok: true, ts: data.ts });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Internal server error" },
      { status: 500 }
    );
  }
}