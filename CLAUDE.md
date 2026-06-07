# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

Chat UI for demoing the Ascend Approval Workflow Engine's AI agent. Connects to the backend at `http://localhost:8080` (the `ascend` repo). Built with React 18 + TypeScript + Vite.

## Commands

```bash
npm run dev      # Start dev server at http://localhost:5173
npm run build    # TypeScript check + production build
npm run preview  # Serve the production build
```

The backend must be running at `localhost:8080` before starting the UI. See `/Users/yanwang/Work/ascend/README.md` for backend setup.

## Architecture

Single-page app with no routing. All state lives in `App.tsx`.

**Key files:**
- `src/App.tsx` — entire UI (user switcher, chat window, input, session state)
- `src/api.ts` — two functions: `login()` and `chat()`
- `src/types.ts` — `Role`, `UserProfile`, `Message`, `UserSession` types
- `vite.config.ts` — proxies `/api/*` to `http://localhost:8080`

**State model:** Each of the 5 users (Admin, Manager, Finance, VP, Requester) has an independent `UserSession` holding their JWT token, agent `sessionId`, and message history. Switching users in the sidebar simply changes `activeRole`; the other sessions are preserved.

**Auth flow:** The first chat message sent as a given user triggers `login()` automatically (password is hardcoded as `password123`). The returned JWT is stored per-user and reused for subsequent turns.

**Agent session:** `sessionId` is `null` for the first message and then persisted from the API response. "New chat" resets the entire `UserSession` back to `emptySession()`.

## Demo users

| Role      | Email                    |
|-----------|--------------------------|
| Admin     | admin@ascend.com         |
| Manager   | manager@ascend.com       |
| Finance   | finance@ascend.com       |
| VP        | vp@ascend.com            |
| Requester | requester@ascend.com     |

Password for all: `password123`
