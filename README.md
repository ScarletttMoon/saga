# Saga — Life Quest Manager (v1.1)

Start your saga, do what makes the best story.

## 1) Notion Setup
Create a Notion database named `Saga_DB` with EXACT properties:

- Name: Type = Title
- Type: Type = Select; Options: `Quest 💎`, `Reward 🎁`
- Status: Type = Select; Options: `📥 Inbox`, `🧪 In The Lab`, `📋 To Do`, `⚙️ In Progress`, `✅ Done`, `🪦 Archived`, `👑 Claimed`
- Story Score: Type = Number
- Effort: Type = Select; Options: `S`, `M`, `L`, `XL`
- Tags: Type = Multi-select (any values you like)
- Notes: Type = Text (optional)

Then share this database with a Notion Internal Integration and copy:
- NOTION_API_KEY: From your Notion integration (e.g., `secret_xxx`)
- NOTION_DATABASE_ID: The database ID from the Notion URL

## 2) Replit (or local) Secrets
Set environment variables:

- NOTION_API_KEY
- NOTION_DATABASE_ID

In Replit, add these under Tools → Secrets. Locally, you can create a `.env` file in the project root:

```
NOTION_API_KEY=secret_xxx
NOTION_DATABASE_ID=xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
```

## 3) Install & Run

Install dependencies:

```
pip install -r requirements.txt
```

Run the app:

```
python main.py
```

The app will start on `http://localhost:3000` (or Replit’s assigned URL).

## 4) Usage Notes
- Press `C` to open the Capture (creation) modal anywhere in the app.
- The Cockpit shows two columns: `📋 To Do` and `⚙️ In Progress`.
- The Lab lists `🧪 In The Lab` items for review (set Story Score, Effort, Approve or Archive).
- Treasure Chest shows Rewards with `📥 Inbox`.
- Mark a Quest as Done from the Cockpit to trigger the Magic Moment + link to Treasure Chest.

## 5) API Endpoints (Flask)
- GET `/` — Main app shell
- GET `/quests` — Quests with Status `📋 To Do` or `⚙️ In Progress`
- GET `/lab_items` — Items with Status `🧪 In The Lab`
- GET `/rewards` — Rewards with Status `📥 Inbox`
- POST `/create` — Body: `{ name, type, destination }` → creates a new Notion page
- POST `/review/<page_id>` — Body: `{ decision: "approved"|"archived", story_score?, effort? }`
- POST `/complete/<page_id>` — Sets Status to `✅ Done`

## 6) Troubleshooting
- If the UI toasts "Notion is not configured" or fetches fail, verify `NOTION_API_KEY` and `NOTION_DATABASE_ID` are set and the integration has access to the database.
- Ensure the select option names (including emojis) match exactly as listed.