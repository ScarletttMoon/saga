import os
import logging
from typing import Any, Dict, List, Optional

from flask import Flask, jsonify, render_template, request
from dotenv import load_dotenv

try:
    from notion_client import Client
except Exception:  # notion-client may not be installed yet
    Client = None  # type: ignore


# Load environment variables from .env if present (development)
load_dotenv()

app = Flask(__name__, template_folder="templates", static_folder="static")

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("saga")

# Notion configuration
NOTION_API_KEY = os.environ.get("NOTION_API_KEY")
NOTION_DATABASE_ID = os.environ.get("NOTION_DATABASE_ID")

# Constants for property names and allowed values
PROPERTY_NAME = "Name"
PROPERTY_TYPE = "Type"
PROPERTY_STATUS = "Status"
PROPERTY_STORY_SCORE = "Story Score"
PROPERTY_EFFORT = "Effort"
PROPERTY_TAGS = "Tags"
PROPERTY_NOTES = "Notes"

TYPE_QUEST = "Quest 💎"
TYPE_REWARD = "Reward 🎁"

STATUS_INBOX = "📥 Inbox"
STATUS_IN_LAB = "🧪 In The Lab"
STATUS_TODO = "📋 To Do"
STATUS_IN_PROGRESS = "⚙️ In Progress"
STATUS_DONE = "✅ Done"
STATUS_ARCHIVED = "🪦 Archived"
STATUS_CLAIMED = "👑 Claimed"

EFFORT_OPTIONS = ["S", "M", "L", "XL"]


def get_notion_client() -> Optional[Client]:  # type: ignore
    if not NOTION_API_KEY:
        logger.warning("NOTION_API_KEY is not set. Notion-backed endpoints will fail.")
        return None
    if Client is None:
        logger.warning("notion-client is not installed. Install it to enable Notion integration.")
        return None
    return Client(auth=NOTION_API_KEY)  # type: ignore


def extract_plain_title(page: Dict[str, Any]) -> str:
    try:
        title_parts = page["properties"][PROPERTY_NAME]["title"]
        return "".join(part.get("plain_text", "") for part in title_parts)
    except Exception:
        return ""


def extract_select_name(prop: Dict[str, Any]) -> Optional[str]:
    if not prop:
        return None
    select_obj = prop.get("select")
    if select_obj:
        return select_obj.get("name")
    return None


def extract_multi_select_names(prop: Dict[str, Any]) -> List[str]:
    if not prop:
        return []
    return [tag.get("name", "") for tag in prop.get("multi_select", [])]


def extract_number(prop: Dict[str, Any]) -> Optional[float]:
    if not prop:
        return None
    return prop.get("number")


def serialize_page(page: Dict[str, Any]) -> Dict[str, Any]:
    props = page.get("properties", {})
    return {
        "id": page.get("id"),
        "name": extract_plain_title(page),
        "type": extract_select_name(props.get(PROPERTY_TYPE)),
        "status": extract_select_name(props.get(PROPERTY_STATUS)),
        "story_score": extract_number(props.get(PROPERTY_STORY_SCORE)),
        "effort": extract_select_name(props.get(PROPERTY_EFFORT)),
        "tags": extract_multi_select_names(props.get(PROPERTY_TAGS)),
    }


@app.get("/")
def index():
    return render_template("index.html")


@app.get("/quests")
def get_quests():
    notion = get_notion_client()
    if notion is None or not NOTION_DATABASE_ID:
        return jsonify({"items": [], "error": "Notion is not configured"}), 500

    try:
        response = notion.databases.query(
            database_id=NOTION_DATABASE_ID,
            filter={
                "and": [
                    {"property": PROPERTY_TYPE, "select": {"equals": TYPE_QUEST}},
                    {
                        "or": [
                            {"property": PROPERTY_STATUS, "select": {"equals": STATUS_TODO}},
                            {"property": PROPERTY_STATUS, "select": {"equals": STATUS_IN_PROGRESS}},
                        ]
                    },
                ]
            },
            sorts=[{"property": PROPERTY_STATUS, "direction": "ascending"}],
        )
        items = [serialize_page(r) for r in response.get("results", [])]
        return jsonify({"items": items})
    except Exception as exc:
        logger.exception("Failed to fetch quests: %s", exc)
        return jsonify({"items": [], "error": str(exc)}), 500


@app.get("/lab_items")
def get_lab_items():
    notion = get_notion_client()
    if notion is None or not NOTION_DATABASE_ID:
        return jsonify({"items": [], "error": "Notion is not configured"}), 500

    try:
        response = notion.databases.query(
            database_id=NOTION_DATABASE_ID,
            filter={"property": PROPERTY_STATUS, "select": {"equals": STATUS_IN_LAB}},
        )
        items = [serialize_page(r) for r in response.get("results", [])]
        return jsonify({"items": items})
    except Exception as exc:
        logger.exception("Failed to fetch lab items: %s", exc)
        return jsonify({"items": [], "error": str(exc)}), 500


@app.get("/rewards")
def get_rewards():
    notion = get_notion_client()
    if notion is None or not NOTION_DATABASE_ID:
        return jsonify({"items": [], "error": "Notion is not configured"}), 500

    try:
        response = notion.databases.query(
            database_id=NOTION_DATABASE_ID,
            filter={
                "and": [
                    {"property": PROPERTY_TYPE, "select": {"equals": TYPE_REWARD}},
                    {"property": PROPERTY_STATUS, "select": {"equals": STATUS_INBOX}},
                ]
            },
        )
        items = [serialize_page(r) for r in response.get("results", [])]
        return jsonify({"items": items})
    except Exception as exc:
        logger.exception("Failed to fetch rewards: %s", exc)
        return jsonify({"items": [], "error": str(exc)}), 500


@app.post("/create")
def create_item():
    notion = get_notion_client()
    if notion is None or not NOTION_DATABASE_ID:
        return jsonify({"error": "Notion is not configured"}), 500

    payload = request.get_json(silent=True) or {}
    name = (payload.get("name") or "").strip()
    type_name = payload.get("type") or TYPE_QUEST
    destination = (payload.get("destination") or "").strip().lower()

    if not name:
        return jsonify({"error": "Name is required"}), 400

    # Determine initial status based on type and destination
    initial_status = STATUS_IN_LAB if type_name == TYPE_QUEST else STATUS_INBOX

    if destination in {"lab", "the lab", "🧪 in the lab", "send to the lab 🧪"}:
        initial_status = STATUS_IN_LAB
    elif destination in {"todo", "to do", "quest board", "quest board 📋", "📋 to do"}:
        initial_status = STATUS_TODO
    elif destination in {"chest", "treasure", "treasure chest", "treasure chest 🎁"}:
        initial_status = STATUS_INBOX

    try:
        created = notion.pages.create(
            parent={"database_id": NOTION_DATABASE_ID},
            properties={
                PROPERTY_NAME: {"title": [{"type": "text", "text": {"content": name}}]},
                PROPERTY_TYPE: {"select": {"name": type_name}},
                PROPERTY_STATUS: {"select": {"name": initial_status}},
            },
        )
        return jsonify({"ok": True, "id": created.get("id")})
    except Exception as exc:
        logger.exception("Failed to create item: %s", exc)
        return jsonify({"error": str(exc)}), 500


@app.post("/review/<page_id>")
def review_item(page_id: str):
    notion = get_notion_client()
    if notion is None:
        return jsonify({"error": "Notion is not configured"}), 500

    payload = request.get_json(silent=True) or {}
    decision = (payload.get("decision") or "").strip().lower()
    story_score = payload.get("story_score")
    effort = payload.get("effort")

    properties: Dict[str, Any] = {}

    if decision == "approved":
        properties[PROPERTY_STATUS] = {"select": {"name": STATUS_TODO}}
        if isinstance(story_score, (int, float)):
            properties[PROPERTY_STORY_SCORE] = {"number": float(story_score)}
        if isinstance(effort, str) and effort in EFFORT_OPTIONS:
            properties[PROPERTY_EFFORT] = {"select": {"name": effort}}
    elif decision == "archived":
        properties[PROPERTY_STATUS] = {"select": {"name": STATUS_ARCHIVED}}
    else:
        return jsonify({"error": "Decision must be 'approved' or 'archived'"}), 400

    try:
        notion.pages.update(page_id=page_id, properties=properties)
        return jsonify({"ok": True})
    except Exception as exc:
        logger.exception("Failed to review item: %s", exc)
        return jsonify({"error": str(exc)}), 500


@app.post("/complete/<page_id>")
def complete_item(page_id: str):
    notion = get_notion_client()
    if notion is None:
        return jsonify({"error": "Notion is not configured"}), 500

    try:
        notion.pages.update(
            page_id=page_id,
            properties={PROPERTY_STATUS: {"select": {"name": STATUS_DONE}}},
        )
        return jsonify({"ok": True})
    except Exception as exc:
        logger.exception("Failed to complete item: %s", exc)
        return jsonify({"error": str(exc)}), 500


if __name__ == "__main__":
    port = int(os.environ.get("PORT", 3000))
    app.run(host="0.0.0.0", port=port, debug=True)