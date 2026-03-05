import { NextResponse } from "next/server";

const SLACK_ADMIN_TOKEN = process.env.SLACK_ADMIN_TOKEN;
const SLACK_BOT_TOKEN = process.env.SLACK_BOT_TOKEN;
const SLACK_CHANNEL_ID = process.env.SLACK_CHANNEL_ID;

export async function POST(req: Request) {
  try {
    const { channel, text } = await req.json();

    if (typeof text !== "string" || !text.trim()) {
      return NextResponse.json(
        { ok: false, error: "Text must be a non-empty string" },
        { status: 400 }
      );
    }

    if (typeof channel !== "string" || !channel.trim()) {
      return NextResponse.json(
        { ok: false, error: "Channel is required" },
        { status: 400 }
      );
    }

    // Use admin token for DMs (D...), bot token for public channels (C...)
    const isDM = channel.startsWith("D");
    const token = isDM ? SLACK_ADMIN_TOKEN : SLACK_BOT_TOKEN;

    if (!token) {
      return NextResponse.json(
        { ok: false, error: "Missing Slack token" },
        { status: 500 }
      );
    }

    const slackRes = await fetch("https://slack.com/api/chat.postMessage", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ channel, text: text.trim() }),
    });

    const data = await slackRes.json();

    if (!data.ok) {
      return NextResponse.json(
        { ok: false, error: data.error },
        { status: 400 }
      );
    }

    return NextResponse.json({ ok: true, ts: data.ts, channel: data.channel });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Internal server error" },
      { status: 500 }
    );
  }
}