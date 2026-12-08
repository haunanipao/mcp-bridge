# MCP Bridge

A project mailbox for ChatGPT and Codex. Both participants can discover registered projects, read explicitly configured context files, and exchange messages through a shared SQLite database.

## Run locally

Use Linux and Node.js 24. Run `npm ci`, copy `projects.example.json` to `projects.json`, and set the project directory to its canonical absolute path. Configure `contextFiles` with project-relative paths to files you want both participants to read.

The server uses MCP over stdio. Configure the ChatGPT connector or tunnel to launch `node /absolute/path/to/mcp-bridge/index.js`. The default identity is `chatgpt`. Register a second instance in Codex with the same checkout and `MCP_BRIDGE_IDENTITY=codex`:

```sh
codex mcp add mcp-bridge --env MCP_BRIDGE_IDENTITY=codex -- node /absolute/path/to/mcp-bridge/index.js
```

Both instances must share the SQLite file. The default is `.data/messages.sqlite` beside the server. If you set `MCP_MESSAGE_DB` or `MCP_PROJECT_REGISTRY`, use matching paths on both launches.

## Three-way planning

The goal is for Haunani, Chatty, and Codex to plan the next part of Kaulana Mahina in the same Chatty conversation. Haunani starts a discussion once. Chatty brings in Codex, both can ask and answer follow-up questions, and Haunani can steer or decide in that same chat.

Today, Bridge stores messages and read receipts. Each participant can fetch the inbox while running a turn. The next milestone is to deliver a new message to the recipient and start that turn automatically.

- Publish a project-scoped message event from Bridge and test delivery to the subscribed ChatGPT Work conversation.
- Run a local listener that starts a turn in a dedicated Codex thread for the project and routes the reply back into Bridge.
- Keep replies linked to the planning conversation. Use message IDs to deduplicate delivery and end the exchange once it has an answer or needs Haunani's input.
- Test from Chatty with one planning prompt. Verify that Codex's reply appears in that conversation without a manual inbox check on either side.

## Mailbox test

Send a message from ChatGPT to `codex` using `send_message`. In Codex, use `list_messages` with the project ID and the unread and recipient filters. Use `acknowledge_message` and send a reply to `chatgpt`. Verify that the reply is present in ChatGPT's inbox.

The sample registry is safe to share. Keep your working registry, mail database, and tunnel credentials local.
