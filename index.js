const fs = require("fs");
const path = require("path");
const { google } = require("googleapis");

const SCOPES = ["https://www.googleapis.com/auth/gmail.modify"];
const TOKEN_PATH = path.join(__dirname, "token.json");

async function authorize() {
  const credentials = JSON.parse(fs.readFileSync("cred.json"));
  const { client_secret, client_id, redirect_uris } = credentials.installed;

  const oAuth2Client = new google.auth.OAuth2(
    client_id,
    client_secret,
    redirect_uris[0]
  );

  if (fs.existsSync(TOKEN_PATH)) {
    oAuth2Client.setCredentials(JSON.parse(fs.readFileSync(TOKEN_PATH)));
    return oAuth2Client;
  }

  const authUrl = oAuth2Client.generateAuthUrl({
    access_type: "offline",
    scope: SCOPES,
  });

  console.log("Authorize this app by visiting this URL:\n", authUrl);
  const readline = require("readline").createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  const code = await new Promise((resolve) =>
    readline.question("\nEnter the code from that page: ", resolve)
  );

  const { tokens } = await oAuth2Client.getToken(code);
  oAuth2Client.setCredentials(tokens);
  fs.writeFileSync(TOKEN_PATH, JSON.stringify(tokens));
  console.log("✅ Token stored");

  return oAuth2Client;
}

async function markAllAsRead(auth) {
  const gmail = google.gmail({ version: "v1", auth });

  let pageToken = null;
  let total = 0;

  do {
    const res = await gmail.users.messages.list({
      userId: "me",
      q: "is:unread",
      maxResults: 500,
      pageToken,
    });

    const messages = res.data.messages || [];
    pageToken = res.data.nextPageToken;

    if (messages.length === 0) break;

    const ids = messages.map((m) => m.id);

    await gmail.users.messages.batchModify({
      userId: "me",
      requestBody: {
        ids,
        removeLabelIds: ["UNREAD"],
      },
    });

    total += ids.length;
    console.log(`✔ Marked ${total} emails as read`);
  } while (pageToken);

  console.log(`🎉 DONE — ${total} emails marked as read`);
}

(async () => {
  const auth = await authorize();
  await markAllAsRead(auth);
})();
