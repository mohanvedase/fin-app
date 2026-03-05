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
    const email = searchParams.get("email");

    const dmRes = await fetch(
      "https://slack.com/api/conversations.list?types=im&limit=200",
      { headers: { Authorization: `Bearer ${SLACK_ADMIN_TOKEN}` } }
    );
    const dmData = await dmRes.json();

    if (!dmData.ok) {
      return NextResponse.json({ error: dmData.error }, { status: 500 });
    }

    if (!dmData.channels || !Array.isArray(dmData.channels)) {
      return NextResponse.json({ channels: [] });
    }

    // Filter out slackbot (USLACKBOT)
    const realDMs = dmData.channels.filter(
      (dm: any) => dm.user && dm.user !== "USLACKBOT"
    );

    const users = await Promise.all(
      realDMs.map(async (dm: { id: string; user: string }) => {
        try {
          const userRes = await fetch(
            `https://slack.com/api/users.info?user=${dm.user}`,
            { headers: { Authorization: `Bearer ${SLACK_ADMIN_TOKEN}` } }
          );
          const userData = await userRes.json();
          if (!userData.ok) throw new Error(userData.error);

          return {
            id: dm.id,
            user: dm.user,
            username: userData.user?.real_name || userData.user?.name || "Unknown",
            email: userData.user?.profile?.email || "N/A",
          };
        } catch {
          return { id: dm.id, user: dm.user, username: "Unknown", email: "N/A" };
        }
      })
    );

    if (email) {
      const targetUser = users.find(
        (u) => u.email.toLowerCase() === email.toLowerCase()
      );
      return NextResponse.json({ channels: users, targetUser: targetUser || null });
    }

    return NextResponse.json({ channels: users });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Internal server error" },
      { status: 500 }
    );
  }
}