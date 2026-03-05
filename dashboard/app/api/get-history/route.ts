import { NextResponse } from "next/server";

const SLACK_ADMIN_TOKEN = process.env.SLACK_ADMIN_TOKEN;

export async function GET(req: Request) {
  if (!SLACK_ADMIN_TOKEN) {
    return NextResponse.json(
      { error: "Missing Slack admin token" },
      { status: 500 }
    );
  }

  try {
    const { searchParams } = new URL(req.url);
    const channel = searchParams.get("channel");

    if (!channel) {
      return NextResponse.json(
        { error: "Missing channel parameter" },
        { status: 400 }
      );
    }

    const historyRes = await fetch(
      `https://slack.com/api/conversations.history?channel=${channel}&limit=50`,
      { headers: { Authorization: `Bearer ${SLACK_ADMIN_TOKEN}` } }
    );
    const historyData = await historyRes.json();

    if (!historyData.ok) {
      return NextResponse.json({ error: historyData.error }, { status: 500 });
    }

    const userCache: Record<string, string> = {};

    const messages = await Promise.all(
      (historyData.messages || []).map(async (msg: any) => {
        if (!msg.user || msg.bot_id) {
          return { ...msg, username: msg.bot_id ? "Admin" : "System" };
        }
        if (userCache[msg.user]) {
          return { ...msg, username: userCache[msg.user] };
        }
        try {
          const userRes = await fetch(
            `https://slack.com/api/users.info?user=${msg.user}`,
            { headers: { Authorization: `Bearer ${SLACK_ADMIN_TOKEN}` } }
          );
          const userData = await userRes.json();
          const username =
            userData.user?.real_name || userData.user?.name || "Unknown";
          if (userData.ok) userCache[msg.user] = username;
          return { ...msg, username };
        } catch {
          return { ...msg, username: "Unknown" };
        }
      })
    );

    const sorted = messages.sort(
      (a: any, b: any) => parseFloat(a.ts) - parseFloat(b.ts)
    );

    return NextResponse.json({ messages: sorted });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Internal server error" },
      { status: 500 }
    );
  }
}